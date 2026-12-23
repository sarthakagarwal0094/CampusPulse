-- The create-coordinator Edge Function checks the caller's admin role, then
-- uses its server-only service_role client to upsert the new coordinator role.
-- These grants do not let browser users write roles.
grant usage on schema public to service_role;
grant select, insert, update on table public.user_roles to service_role;
