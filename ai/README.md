# Aharavanam AI — Milestone 1: Enquiry-to-Lead Management

This is a separate development implementation for Aharavanam. It does not connect to, reuse, or share any ElderJoy or 1CrClub systems.

## What is included

- `schema.sql`: D1 tables for leads and a simple activity history.
- `functions/api/ai/leads.js`: private API to list, add and update leads.
- `admin/leads.html`: a responsive lead review dashboard.
- Rule-based category and priority suggestions. These are aids for the owner, not automated business decisions.

## Important current state

The public Aharavanam website form currently submits to the existing Google Apps Script / Google Sheet workflow. That process has deliberately not been changed. This Milestone 1 code does **not** yet import those existing Sheet rows automatically.

The dashboard and API are not ready to deploy until the Cloudflare setup below is complete. Do not publish the dashboard as a public page.

## Required Cloudflare setup before deployment

1. Create a **new, dedicated D1 database for Aharavanam AI**. Do not select a database used by ElderJoy, 1CrClub or any other project.
2. Apply `schema.sql` to that new database.
3. Add a D1 binding named `DB` to this Aharavanam Pages project, pointing only to the new Aharavanam AI database.
4. Configure Cloudflare Access with an allow policy for the owner's authorised email address, protecting both:
   - `/ai/admin/*`
   - `/api/ai/*`
5. Set Pages Function environment variables:
   - `CF_ACCESS_TEAM_DOMAIN`: the exact Cloudflare Access team issuer URL, e.g. `https://your-team.cloudflareaccess.com` (no trailing slash).
   - `CF_ACCESS_AUD`: the Application Audience (AUD) tag for the protected Access application.
6. Deploy only the development branch and test with dummy records first.

The API verifies the Cloudflare Access JWT signature, issuer, audience and expiry. The browser dashboard does not contain an API key or password. The Access policy must protect the page and API routes; the code is not a substitute for configuring that policy.

## Existing enquiry form and data

Keep the current website form and Google Apps Script destination intact during this phase. Before moving real personal data, agree the import process and retention/access policy. A CSV export from the existing registration Sheet can be used for a controlled first import after the database is provisioned and tested. Do not paste real people's contact details into chat or commit them to GitHub.

## Lead workflow

Statuses: New → Contacted → Qualified → Proposal → Converted / Closed. On hold is available when a lead is waiting.

Lead categories are suggested from the interest/message text:
- Institution
- Land partner
- Home grower
- Community
- Experience
- General

Institution and land-partner enquiries are initially marked as high-priority suggestions. The owner can change priority and status at any time.

## Not included yet

- Automatic sync with Google Sheets.
- Sending emails or WhatsApp messages.
- Automatic follow-up messages or reminders.
- Public AI chatbot.
- Quotes, project returns, yield forecasts or commitments.
- Production deployment or Cloudflare account changes.

These should be added only after the owner reviews the prototype and confirms the next step.
