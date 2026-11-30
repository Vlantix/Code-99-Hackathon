-- The AI triage pipeline writes the model's urgency and manual-review status
-- after intake, because the citizen insert policy only allows a new row to
-- start as priority 'normal' and status 'pending'. That post-insert patch runs
-- with the service-role client, and this project's tightened default
-- privileges leave service_role without implicit table grants, so it needs an
-- explicit one on complaints.

grant select, update on public.complaints to service_role;
