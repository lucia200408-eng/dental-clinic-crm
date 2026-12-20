# AI Usage Log — Clínica Dental Sonrisa CRM

- **Assistant used:** Gemini.
- **How it was used:**
  1. **Architecture & Schema Design:** Designed the 8-table relational schema in Supabase separating raw sources (`source_*`) from master CRM entities (`contact`, `contact_source_link`, `interaction`, `identity_review_queue`, `segment`).
  2. **Synthetic Data Generation:** Created `scripts_generate_data.mjs` to produce 3 realistic CSV files with controlled data-quality defects (`Ground Truth`).
  3. **ETL & Identity Resolution:** Wrote `scripts_load_data.mjs` and `scripts_resolve_identities.mjs` to normalize fields and execute the 5-pass matching algorithm.
  4. **Frontend Dashboard:** Built the Next.js (`app/page.tsx`) dashboard displaying live KPIs, searchable contact directory, manual review queue, and matching rule breakdown.
  5. **Debugging & Deployment:** Assisted with Supabase API key configuration, `anon` schema permissions (`GRANT ALL`), and Vercel environment variable fallback for production build.
- **Manual verification:** All Supabase table columns, CSV row counts (172 / 120 / 100), identity resolution stats (160 unique contacts, 392 links, 10 flagged reviews), and live Vercel deployment were checked and verified directly.
