# Clínica Dental Sonrisa — CRM (Single Source of Truth)

Individual project for **Data-Driven Marketing 2026-27**. A working, publicly deployed CRM built from scratch using **Next.js**, **Supabase (PostgreSQL)**, and **Vercel**.

All data in this project is 100% synthetic (invented).

## Key Results
- **392 source rows** ingested from 3 disconnected systems:
  - `source_web_forms`: 172 rows
  - `source_appointments`: 120 rows (no email)
  - `source_billing`: 100 rows (no name or phone)
- **160 unique contacts** resolved in the master `contact` table.
- **12,895 €** total billing linked to customer profiles.
- **10 ambiguous cases** flagged in `identity_review_queue` (two emails sharing the same phone number).

## Documentation
- [Data Model & Identity Resolution](docs/DATA_MODEL.md)
- [Activation Plan](docs/ACTIVATION.md)
- [AI Usage Log](docs/AI_LOG.md)

## Repository Structure
- `data/` — Synthetic CSV source files (`web_forms.csv`, `appointments.csv`, `billing.csv`)
- `scripts_generate_data.mjs` — Generates the CSVs with injected defects
- `scripts_load_data.mjs` — Loads the CSVs into Supabase
- `scripts_resolve_identities.mjs` — Normalization & 5-pass Identity Resolution pipeline
- `app/page.tsx` — Live CRM dashboard UI
