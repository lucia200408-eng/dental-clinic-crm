import fs from 'fs';
import { createClient } from '@supabase/supabase-js';

// Cargar credenciales de .env.local
const env = fs.readFileSync('.env.local', 'utf8');
const getEnv = (key) => {
  const match = env.match(new RegExp(`^${key}=(.*)$`, 'm'));
  return match ? match[1].trim() : null;
};

const supabase = createClient(
  getEnv('NEXT_PUBLIC_SUPABASE_URL'),
  getEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY')
);

// Funciones de normalización
const normEmail = (e) => (e ? e.trim().toLowerCase() : null);
const normPhone = (p) => {
  if (!p) return null;
  const digits = p.replace(/\D/g, '');
  return digits.length >= 9 ? digits.slice(-9) : digits;
};
const normName = (n) => {
  if (!n) return null;
  return n
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
};
const normCity = (c) => (c ? normName(c) : null);

const splitName = (full) => {
  if (!full) return { first_name: null, last_name: null };
  const parts = full.trim().split(/\s+/);
  return {
    first_name: parts[0] || null,
    last_name: parts.slice(1).join(' ') || null,
  };
};

// Normalizar fechas (dd/mm/yyyy o yyyy-mm-dd -> yyyy-mm-dd)
const normDate = (d) => {
  if (!d) return null;
  const clean = d.trim();
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(clean)) {
    const [day, month, year] = clean.split('/');
    return `${year}-${month}-${day}`;
  }
  return clean.slice(0, 10);
};

async function run() {
  console.log('1. Leyendo datos brutos de Supabase...');
  const { data: webForms, error: e1 } = await supabase.from('source_web_forms').select('*');
  const { data: appts, error: e2 } = await supabase.from('source_appointments').select('*');
  const { data: billing, error: e3 } = await supabase.from('source_billing').select('*');

  if (e1 || e2 || e3) {
    console.error('Error leyendo fuentes:', e1 || e2 || e3);
    return;
  }

  console.log(`Leídos: web_forms=${webForms.length}, appointments=${appts.length}, billing=${billing.length}`);

  // Limpiar tablas destino antes de recalcular (100% reproducible)
  console.log('2. Limpiando tablas destino...');
  await supabase.from('contact_source_link').delete().neq('link_id', '00000000-0000-0000-0000-000000000000');
  await supabase.from('identity_review_queue').delete().neq('review_id', '00000000-0000-0000-0000-000000000000');
  await supabase.from('interaction').delete().neq('interaction_id', '00000000-0000-0000-0000-000000000000');
  await supabase.from('contact').delete().neq('contact_id', '00000000-0000-0000-0000-000000000000');

  const contacts = [];
  const byEmail = new Map();
  const byPhone = new Map();
  const byNameCity = new Map();
  const links = [];
  const interactions = [];
  const reviewQueue = [];
  const stats = {
    pass1_exact_email: 0,
    pass2_exact_phone: 0,
    pass3_billing_email: 0,
    pass4_name_city: 0,
    pass5_new_contact: 0,
    flagged_two_emails_same_phone: 0,
    skipped_duplicates_web: 0,
  };

  const seenWeb = new Set();

  function registerContact(c) {
    contacts.push(c);
    if (c.email_norm) byEmail.set(c.email_norm, c);
    if (c.phone_norm) byPhone.set(c.phone_norm, c);
    if (c.name_norm && c.city_norm) byNameCity.set(`${c.name_norm}|${c.city_norm}`, c);
  }

  // --- PROCESAR WEB FORMS ---
  for (const row of webForms) {
    const email_norm = normEmail(row.email);
    const phone_norm = normPhone(row.phone);
    const name_norm = normName(row.full_name);
    const city_norm = normCity(row.city);
    const date_norm = normDate(row.submitted_at);
    const { first_name, last_name } = splitName(row.full_name);

    const dupKey = `${email_norm}|${phone_norm}|${row.treatment_interest}|${date_norm}`;
    if (seenWeb.has(dupKey)) {
      stats.skipped_duplicates_web++;
      continue;
    }
    seenWeb.add(dupKey);

    let matched = null;
    let method = '';
    let score = 1.0;

    if (email_norm && byEmail.has(email_norm)) {
      matched = byEmail.get(email_norm);
      method = 'exact_email';
      stats.pass1_exact_email++;
    } else if (phone_norm && byPhone.has(phone_norm)) {
      matched = byPhone.get(phone_norm);
      method = 'exact_phone';
      score = 0.9;
      stats.pass2_exact_phone++;

      if (email_norm && matched.email_norm && email_norm !== matched.email_norm) {
        reviewQueue.push({
          source_name: 'source_web_forms',
          source_row_id: row.form_id,
          temp_candidate_id: matched.temp_id,
          reason: `two_emails_same_phone: ${matched.email_norm} vs ${email_norm}`,
          status: 'pending',
        });
        stats.flagged_two_emails_same_phone++;
      }
    } else if (name_norm && city_norm && byNameCity.has(`${name_norm}|${city_norm}`)) {
      matched = byNameCity.get(`${name_norm}|${city_norm}`);
      method = 'name_city';
      score = 0.75;
      stats.pass4_name_city++;
    } else {
      matched = {
        temp_id: `C-${contacts.length + 1}`,
        email_norm,
        phone_norm,
        first_name: first_name || 'Sin nombre',
        last_name,
        city: row.city?.trim() || null,
        city_norm,
        name_norm,
        lifecycle_stage: 'lead',
        consent_marketing: row.consent_marketing === 'true' || row.consent_marketing === true,
        consent_source: 'web_form',
        consent_date: date_norm,
      };
      registerContact(matched);
      method = 'new_contact';
      stats.pass5_new_contact++;
    }

    links.push({
      temp_contact_id: matched.temp_id,
      source_name: 'source_web_forms',
      source_row_id: row.form_id,
      match_method: method,
      match_score: score,
    });

    interactions.push({
      temp_contact_id: matched.temp_id,
      occurred_at: date_norm,
      type: 'web_form_submission',
      amount_eur: 0,
      channel: 'web',
      source_name: 'source_web_forms',
      source_row_id: row.form_id,
    });
  }

  // --- PROCESAR APPOINTMENTS (sin email) ---
  for (const row of appts) {
    const phone_norm = normPhone(row.mobile);
    const name_norm = normName(row.patient_name);
    const city_norm = normCity(row.city);
    const date_norm = normDate(row.appointment_date);
    const { first_name, last_name } = splitName(row.patient_name);

    let matched = null;
    let method = '';
    let score = 1.0;

    if (phone_norm && byPhone.has(phone_norm)) {
      matched = byPhone.get(phone_norm);
      method = 'exact_phone';
      score = 0.9;
      stats.pass2_exact_phone++;
    } else if (name_norm && city_norm && byNameCity.has(`${name_norm}|${city_norm}`)) {
      matched = byNameCity.get(`${name_norm}|${city_norm}`);
      method = 'name_city';
      score = 0.75;
      stats.pass4_name_city++;
    } else {
      matched = {
        temp_id: `C-${contacts.length + 1}`,
        email_norm: null,
        phone_norm,
        first_name: first_name || 'Paciente',
        last_name,
        city: row.city?.trim() || null,
        city_norm,
        name_norm,
        lifecycle_stage: 'patient',
        consent_marketing: false,
        consent_source: null,
        consent_date: null,
      };
      registerContact(matched);
      method = 'new_contact';
      stats.pass5_new_contact++;
    }

    links.push({
      temp_contact_id: matched.temp_id,
      source_name: 'source_appointments',
      source_row_id: row.appointment_id,
      match_method: method,
      match_score: score,
    });

    interactions.push({
      temp_contact_id: matched.temp_id,
      occurred_at: date_norm,
      type: `appointment_${(row.status || 'scheduled').toLowerCase()}`,
      amount_eur: 0,
      channel: 'clinic',
      source_name: 'source_appointments',
      source_row_id: row.appointment_id,
    });
  }

  // --- PROCESAR BILLING (solo email) ---
  for (const row of billing) {
    const email_norm = normEmail(row.patient_email);
    const date_norm = normDate(row.billed_at);

    let matched = null;
    let method = '';

    if (email_norm && byEmail.has(email_norm)) {
      matched = byEmail.get(email_norm);
      method = 'billing_email';
      matched.lifecycle_stage = 'customer';
      stats.pass3_billing_email++;
    } else {
      matched = {
        temp_id: `C-${contacts.length + 1}`,
        email_norm,
        phone_norm: null,
        first_name: email_norm ? email_norm.split('@')[0] : 'Cliente',
        last_name: null,
        city: null,
        city_norm: null,
        name_norm: null,
        lifecycle_stage: 'customer',
        consent_marketing: false,
        consent_source: null,
        consent_date: null,
      };
      registerContact(matched);
      method = 'new_contact';
      stats.pass5_new_contact++;
    }

    links.push({
      temp_contact_id: matched.temp_id,
      source_name: 'source_billing',
      source_row_id: row.invoice_id,
      match_method: method,
      match_score: 1.0,
    });

    interactions.push({
      temp_contact_id: matched.temp_id,
      occurred_at: date_norm,
      type: 'invoice',
      amount_eur: Number(row.amount_eur) || 0,
      channel: row.payment_method || 'tpv',
      source_name: 'source_billing',
      source_row_id: row.invoice_id,
    });
  }

  console.log('3. Insertando contactos maestros en Supabase...');
  const toInsertContacts = contacts.map((c) => ({
    email_norm: c.email_norm,
    phone_norm: c.phone_norm,
    first_name: c.first_name,
    last_name: c.last_name,
    city: c.city,
    lifecycle_stage: c.lifecycle_stage,
    consent_marketing: c.consent_marketing,
    consent_source: c.consent_source,
    consent_date: c.consent_date,
  }));

  const { data: insertedContacts, error: ce } = await supabase
    .from('contact')
    .insert(toInsertContacts)
    .select('contact_id');

  if (ce) {
    console.error('Error insertando contact:', ce);
    return;
  }

  const tempToRealId = new Map();
  contacts.forEach((c, i) => tempToRealId.set(c.temp_id, insertedContacts[i].contact_id));

  console.log('4. Insertando contact_source_link...');
  const toInsertLinks = links.map((l) => ({
    contact_id: tempToRealId.get(l.temp_contact_id),
    source_name: l.source_name,
    source_row_id: l.source_row_id,
    match_method: l.match_method,
    match_score: l.match_score,
  }));
  const { error: le } = await supabase.from('contact_source_link').insert(toInsertLinks);
  if (le) console.error('Error insertando contact_source_link:', le);

  console.log('5. Insertando interaction...');
  const toInsertInteractions = interactions.map((i) => ({
    contact_id: tempToRealId.get(i.temp_contact_id),
    occurred_at: i.occurred_at,
    type: i.type,
    amount_eur: i.amount_eur,
    channel: i.channel,
    source_name: i.source_name,
    source_row_id: i.source_row_id,
  }));
  const { error: ie } = await supabase.from('interaction').insert(toInsertInteractions);
  if (ie) console.error('Error insertando interaction:', ie);

  if (reviewQueue.length > 0) {
    console.log('6. Insertando identity_review_queue...');
    const toInsertQueue = reviewQueue.map((q) => ({
      source_name: q.source_name,
      source_row_id: q.source_row_id,
      candidate_contact_id: tempToRealId.get(q.temp_candidate_id),
      reason: q.reason,
      status: q.status,
    }));
    const { error: qe } = await supabase.from('identity_review_queue').insert(toInsertQueue);
    if (qe) console.error('Error insertando identity_review_queue:', qe);
  }

  console.log('\n=== IDENTITY RESOLUTION COMPLETADO ===');
  console.log('Total contactos únicos creados:', contacts.length);
  console.log('Total enlaces (contact_source_link):', links.length);
  console.log('Total interacciones:', interactions.length);
  console.log('Casos enviados a revisión manual:', reviewQueue.length);
  console.log('Desglose de reglas:', stats);
}

run();
