import fs from 'fs';
import path from 'path';

const dir = path.join(process.cwd(), 'data');
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

const firstNames = ['Lucia', 'Carlos', 'Maria', 'Javier', 'Elena', 'Diego', 'Sofia', 'Pablo', 'Laura', 'Adrian', 'Marta', 'David', 'Paula', 'Daniel', 'Claudia'];
const lastNames = ['Garcia', 'Lopez', 'Martinez', 'Sanchez', 'Perez', 'Gomez', 'Martin', 'Jimenez', 'Ruiz', 'Hernandez', 'Diaz', 'Moreno', 'Alvarez', 'Romero', 'Torres'];
const cities = ['Madrid', 'Barcelona', 'Valencia', 'Sevilla', 'Bilbao', 'Malaga'];
const webTreatments = ['Cleaning', 'Whitening', 'Orthodontics', 'Checkup', 'Implant Consultation'];
const apptTreatments = ['Cleaning', 'Checkup', 'Filling', 'Whitening', 'Orthodontics Adjustment'];
const billingCodes = [
  { code: 'CLN-01', amount: 65 },
  { code: 'CHK-01', amount: 40 },
  { code: 'WHT-02', amount: 280 },
  { code: 'FIL-01', amount: 90 },
  { code: 'ORT-03', amount: 150 }
];
const payMethods = ['Card', 'Cash', 'Transfer'];

// Deterministic pseudo-random helper
let seed = 42;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}
function pick(arr) { return arr[Math.floor(rand() * arr.length)]; }

// Generate 150 base fictional people
const people = [];
for (let i = 1; i <= 150; i++) {
  const fn = pick(firstNames);
  const ln = pick(lastNames);
  const city = pick(cities);
  const email = `${fn.toLowerCase()}.${ln.toLowerCase()}${i}@example.com`;
  const phone = `6${String(10000000 + i * 54321).slice(0, 8)}`;
  const consent = rand() > 0.25 ? 'true' : 'false';
  people.push({ id: i, fn, ln, city, email, phone, consent });
}

const webRows = [];
const apptRows = [];
const billRows = [];

let webId = 1, apptId = 1, invId = 1;

// Defects counter (Ground Truth)
const defects = {
  mixedCaseOrSpacesEmails: 0,
  accentedUpperNames: 0,
  twoEmailsSamePhone: 0,
  ddmmyyyyDates: 0,
  emptyEmailsWeb: 0,
  exactDuplicatesWeb: 0
};

// 1. Web Forms (180 rows)
for (let i = 0; i < 150; i++) {
  const p = people[i];
  let name = `${p.fn} ${p.ln}`;
  let email = p.email;
  let phone = p.phone;
  let dateStr = `2026-${String(1 + (i % 11)).padStart(2, '0')}-${String(1 + (i % 27)).padStart(2, '0')}`;

  if (i < 20) {
    email = `  ${email.toUpperCase()}  `;
    defects.mixedCaseOrSpacesEmails++;
  }
  if (i >= 20 && i < 35) {
    email = '';
    defects.emptyEmailsWeb++;
  }
  if (i >= 35 && i < 47) {
    // Same phone, different email (injected second email later)
    defects.twoEmailsSamePhone++;
  }
  if (i % 3 === 0) {
    const parts = dateStr.split('-');
    dateStr = `${parts[2]}/${parts[1]}/${parts[0]}`;
    defects.ddmmyyyyDates++;
  }

  webRows.push(`WEB-${String(webId++).padStart(4, '0')},${name},${email},${phone},${p.city},${pick(webTreatments)},${dateStr},${p.consent}`);
}

// Add 12 second-email rows for the same phone numbers
for (let i = 35; i < 47; i++) {
  const p = people[i];
  const altEmail = `alt.${p.fn.toLowerCase()}${i}@example.org`;
  webRows.push(`WEB-${String(webId++).padStart(4, '0')},${p.fn} ${p.ln},${altEmail},${p.phone},${p.city},${pick(webTreatments)},2026-10-15,${p.consent}`);
}

// Add 10 exact duplicates in web forms (different form_id)
for (let i = 0; i < 10; i++) {
  const p = people[i];
  webRows.push(`WEB-${String(webId++).padStart(4, '0')},${p.fn} ${p.ln},${p.email},${p.phone},${p.city},Cleaning,2026-05-12,${p.consent}`);
  defects.exactDuplicatesWeb++;
}

// 2. Appointments (NO email at all) - 120 rows
for (let i = 0; i < 120; i++) {
  const p = people[i];
  let name = `${p.fn} ${p.ln}`;
  let phone = p.phone;
  if (i % 5 === 0) {
    name = name.toUpperCase().replace('A', 'Á').replace('E', 'É').replace('I', 'Í');
    defects.accentedUpperNames++;
  }
  if (i % 4 === 0) {
    phone = `+34 ${phone.slice(0,3)} ${phone.slice(3,6)} ${phone.slice(6)}`;
  }
  const dateStr = `2026-${String(1 + (i % 11)).padStart(2, '0')}-${String(2 + (i % 25)).padStart(2, '0')}`;
  const status = rand() > 0.15 ? 'completed' : 'no-show';
  apptRows.push(`APP-${String(apptId++).padStart(4, '0')},${name},${phone},${p.city},${pick(apptTreatments)},${dateStr},${status}`);
}

// 3. Billing (NO phone, NO name) - 100 rows
for (let i = 0; i < 100; i++) {
  const p = people[i];
  let email = p.email;
  if (i < 15) {
    email = email.toUpperCase();
  }
  const item = pick(billingCodes);
  const dateStr = `${String(1 + (i % 27)).padStart(2, '0')}/${String(1 + (i % 11)).padStart(2, '0')}/2026`;
  billRows.push(`INV-${String(invId++).padStart(4, '0')},${email},${dateStr},${item.code},${item.amount},${pick(payMethods)}`);
}

fs.writeFileSync(path.join(dir, 'web_forms.csv'), 'form_id,full_name,email,phone,city,treatment_interest,submitted_at,consent_marketing\n' + webRows.join('\n'));
fs.writeFileSync(path.join(dir, 'appointments.csv'), 'appointment_id,patient_name,mobile,city,treatment_type,appointment_date,status\n' + apptRows.join('\n'));
fs.writeFileSync(path.join(dir, 'billing.csv'), 'invoice_id,patient_email,billed_at,treatment_code,amount_eur,payment_method\n' + billRows.join('\n'));

console.log('CSV files created in /data!');
console.log('Row counts:', { web_forms: webRows.length, appointments: apptRows.length, billing: billRows.length });
console.log('Ground Truth Defects:', defects);
