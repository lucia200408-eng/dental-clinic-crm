# Data Model & Identity Resolution — Clínica Dental Sonrisa

## 1. Source Tables (Raw Data)
Three synthetic CSV files were generated and loaded into Supabase without altering the raw records:
1. **`source_web_forms` (172 rows):** Web appointment requests containing `form_id`, `full_name`, `email`, `phone`, `city`, `treatment_interest`, `submitted_at`, and `consent_marketing`.
2. **`source_appointments` (120 rows):** Reception agenda (**no email**), containing `appointment_id`, `patient_name`, `mobile`, `city`, `treatment_type`, `appointment_date`, and `status`.
3. **`source_billing` (100 rows):** TPV / Billing records (**no name or phone**), containing `invoice_id`, `patient_email`, `billed_at`, `treatment_code`, `amount_eur`, and `payment_method`.

## 2. Injected Data Quality Defects (Ground Truth)
- 20 mixed-case or padded emails
- 24 uppercase accented names
- 12 cases with two different emails sharing the same phone number
- 50 dates formatted as `dd/mm/yyyy`
- 15 empty emails in web forms
- 10 exact duplicate rows in web forms

## 3. Core CRM Tables (Single Source of Truth)
- **`contact`:** Master table of unique people (`contact_id`, `email_norm`, `phone_norm`, `first_name`, `last_name`, `city`, `lifecycle_stage`, `consent_marketing`, `consent_source`, `consent_date`, `next_treatment_due`, `payer_name`, `merged_into`, `created_at`).
- **`contact_source_link`:** Audit trail linking every source row to its master `contact_id`, recording `match_method` and `match_score`.
- **`interaction`:** Unified timeline of web submissions, clinic appointments, and invoices (`occurred_at`, `type`, `amount_eur`, `channel`).
- **`identity_review_queue`:** Ambiguous records flagged for manual review (e.g., two different emails sharing the same phone number).
- **`segment`:** Table prepared for marketing segmentation criteria.

## 4. Normalization & Identity Resolution (5 Passes)
1. **Normalization:** Lowercase/trimmed emails, accent-stripped names, 9-digit normalized phones, and ISO `YYYY-MM-DD` dates.
2. **Pass 1 (`exact_email`):** Matches records with identical normalized email (10 matches).
3. **Pass 2 (`exact_phone`):** Matches records by normalized 9-digit phone (126 matches). If two different emails share the same phone, the case is pushed to `identity_review_queue` (10 flagged).
4. **Pass 3 (`billing_email`):** Links billing invoices to existing contacts by email and upgrades `lifecycle_stage` to `customer` (81 matches).
5. **Pass 4 (`name_city`):** Fallback match on normalized full name + city (15 matches).
6. **Pass 5 (`new_contact`):** Unmatched records create a new unique contact (160 contacts total).
