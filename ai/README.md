# Aharavanam AI — Milestone 1: Enquiry-to-Lead Management

This is a separate development implementation for Aharavanam. It does not connect to or share any ElderJoy or 1CrClub systems.

## Included

- `schema.sql`: D1 tables for leads and activity history.
- `functions/api/ai/leads.js`: private lead API.
- `admin/leads.html`: owner lead-review dashboard.
- `login.html` and `auth.js`: password login with an 8-hour signed, HttpOnly, Secure, SameSite=Strict session cookie.
- Rule-based category and priority suggestions. The owner makes all business decisions.

## Current state and safeguards

The public Aharavanam enquiry form and its existing Google Apps Script / Google Sheet workflow have not been changed. No live enquiry data has been imported. No production domain, DNS, or production Worker has been modified.

The dashboard is not ready for use until the two Worker secrets below are configured and the development deployment is tested. Never place either secret in source code, GitHub, a chat message, or a browser page.

## Required Worker secrets

Set these secrets on the dedicated development Worker `aharavanam-ai-lab`:

- `AI_OWNER_PASSWORD`: choose a unique password of at least 16 characters. Do not reuse an email, website, or Cloudflare password.
- `AI_SESSION_SECRET`: a separate random secret of at least 32 random bytes. Generate it with a trusted password manager's random generator. Keep it private.

Both must be configured as Worker secrets (not plain-text variables). The authorised owner account is fixed to `elderjoyy@gmail.com`. Do not send the password or session secret to anyone.

The Worker uses HMAC-SHA256 to sign sessions, checks expiry on every protected request, and sets an HttpOnly, Secure, SameSite=Strict cookie. The session expires after 8 hours. Login and logout requests require same-origin requests. Keep the development hostname private and do not add a public custom domain.

## Database

The dedicated Aharavanam AI D1 database is:
- Name: `aharavanam-ai-dev`
- ID: `ad14ded5-b7a1-4096-a88a-a50c800ca9d4`

The Worker configuration binds it as `DB`. Never select a database used by ElderJoy, 1CrClub or another project.

## Existing enquiry form and data

Keep the current website form and Google Apps Script destination intact during this phase. This milestone does not import existing Sheet rows automatically. Before moving personal data, agree the import process and retention/access policy. Do not paste real people's contact details into chat or commit them to GitHub.

## Lead workflow

Statuses: New → Contacted → Qualified → Proposal → Converted / Closed. On hold is available when a lead is waiting.

Categories are suggested from the interest/message text: Institution, Land partner, Home grower, Community, Experience, General. Institution and land-partner enquiries are initially marked as high-priority suggestions. The owner can change these values.

## Not included

- Automatic Google Sheets sync.
- Sending emails or WhatsApp messages.
- Automatic follow-up messages or reminders.
- Public AI chatbot.
- Quotes, project returns, yield forecasts or commitments.
- Production deployment.
