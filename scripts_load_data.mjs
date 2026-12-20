import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';

// Load .env.local manually
const env = fs.readFileSync('.env.local', 'utf8');
const getEnv = (key) => {
  const match = env.match(new RegExp(`^${key}=(.*)$`, 'm'));
  return match ? match[1].trim() : null;
};

const supabase = createClient(
  getEnv('NEXT_PUBLIC_SUPABASE_URL'),
  getEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY')
);

function parseCSV(filename) {
  const text = fs.readFileSync(path.join(process.cwd(), 'data', filename), 'utf8').trim();
  const lines = text.split('\n');
  const headers = lines[0].split(',');
  return lines.slice(1).map((line) => {
    const values = line.split(',');
    const obj = {};
    headers.forEach((h, i) => { obj[h] = values[i] === '' ? null : values[i]; });
    return obj;
  });
}

async function run() {
  const webForms = parseCSV('web_forms.csv');
  const { error: e1 } = await supabase.from('source_web_forms').upsert(webForms, { onConflict: 'form_id' });
  if (e1) return console.error('Error web_forms:', e1);
  console.log(`Loaded ${webForms.length} rows into source_web_forms`);

  const appts = parseCSV('appointments.csv');
  const { error: e2 } = await supabase.from('source_appointments').upsert(appts, { onConflict: 'appointment_id' });
  if (e2) return console.error('Error appointments:', e2);
  console.log(`Loaded ${appts.length} rows into source_appointments`);

  const billing = parseCSV('billing.csv');
  const { error: e3 } = await supabase.from('source_billing').upsert(billing, { onConflict: 'invoice_id' });
  if (e3) return console.error('Error billing:', e3);
  console.log(`Loaded ${billing.length} rows into source_billing`);
}

run();
