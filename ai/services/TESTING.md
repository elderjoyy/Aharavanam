# Aharavanam AI — Project workspace milestone

## Added on development branch
- `ai/services/schema.sql`: service project, monitoring observation and report tables.
- `functions/api/ai/services.js`: owner-session protected project list/create/update API.
- `functions/api/ai/monitoring.js`: owner-session protected monitoring observation API.
- `ai/admin/projects.html`: private project intake, project list/status and monitoring note form.
- `worker.js`: routes the new API endpoints.
- `ai/admin/services.html`: service cards now link to the project workspace.
- `ai/admin/leads.html`: link to the services overview.

## Database migration required before testing
Apply `ai/services/schema.sql` ONLY to Cloudflare D1 database `aharavanam-ai-dev` (ID `ad14ded5-b7a1-4096-a88a-a50c800ca9d4`). Do not apply to production or any ElderJoy / 1CrClub database.

## Testing sequence
1. Deploy the `aharavanam-ai-dev` branch to the already-isolated `aharavanam-ai-lab` Worker only.
2. Confirm owner login still works.
3. Open `/ai/admin/projects.html`.
4. Create one fictional project for each of the three service types using dummy contact details.
5. Change a project's status and refresh to confirm it persists.
6. Create a fictional Farm Monitoring project, add a dated observation and confirm it saves.
7. Verify unauthenticated requests receive HTTP 401.
8. Check browser console and Worker logs for errors.

## Still not built
- AI report generation / model integration.
- Report preview, source citations and owner approval/delivery workflow.
- Image or document upload.
- Customer portal, payments, notifications or live website form integration.

## Safety
All records entered into this dev database must be test or explicitly approved development data. Never store credentials, real landowner documents or unnecessary personal data in GitHub.
