-- The server-side secret key uses the service_role. Grants are explicit since 30 October 2026.
grant usage on schema app to service_role;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Supabase's own event-trigger helper should not be callable through the API.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
