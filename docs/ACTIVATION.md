# Activation Plan — Clínica Dental Sonrisa

With 392 source rows resolved into **160 unique contacts** and **12,895 €** in tracked billing, the clinic can activate three high-impact marketing workflows:

## 1. Hygiene & Checkup Reactivation (Customer Retention)
- **Target Segment:** Contacts with `lifecycle_stage = 'customer'` who have an invoice in `source_billing` and no upcoming appointment in the last 6 months.
- **Channel:** Email / WhatsApp (respecting `consent_marketing`).
- **Offer:** Annual dental cleaning & checkup reminder with priority booking.

## 2. Lead-to-Appointment Conversion (Web Forms)
- **Target Segment:** Contacts with `lifecycle_stage = 'lead'` coming from `source_web_forms` who have no matching record in `source_appointments`.
- **Channel:** Email + SMS follow-up within 24 hours.
- **Offer:** Free first diagnostic consultation for their requested treatment (`treatment_interest`).

## 3. Data Hygiene & Manual Review Workflow
- **Target:** The **10 flagged cases** in `identity_review_queue` where two different email addresses share the same phone number.
- **Action:** Reception staff reviews whether both emails belong to the same patient (merge) or to two family members sharing a contact number (keep separate).
