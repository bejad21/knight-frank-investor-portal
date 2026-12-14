-- Row-level security and grants. Nothing is granted to anon. Since 30 October 2026 new tables are not
-- exposed to the Data API automatically, so every table is granted explicitly here.

-- Admin check lives in a schema that the Data API does not expose.
create function app.is_admin() returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;
revoke all on function app.is_admin() from public;
grant usage on schema app to authenticated;
grant execute on function app.is_admin() to authenticated;

alter table public.advisors enable row level security;
alter table public.fx_rates enable row level security;
alter table public.profiles enable row level security;
alter table public.properties enable row level security;
alter table public.property_secrets enable row level security;
alter table public.access_requests enable row level security;
alter table public.shortlist_items enable row level security;
alter table public.enquiries enable row level security;
alter table public.requirements enable row level security;
alter table public.activity_events enable row level security;
alter table public.portfolio_holdings enable row level security;
alter table public.documents enable row level security;
alter table public.heartbeat enable row level security;

-- Reference data: any signed-in user reads; only admins write advisors.
grant select on public.advisors, public.fx_rates to authenticated;
create policy advisors_read on public.advisors for select to authenticated using (true);
create policy fx_read on public.fx_rates for select to authenticated using (true);

-- Profiles: own row (or any row for admins). Users can change only their own display fields, never the role.
grant select on public.profiles to authenticated;
grant update (full_name, company, mandate, preferences) on public.profiles to authenticated;
create policy profiles_read on public.profiles for select to authenticated
  using ((select auth.uid()) = id or (select app.is_admin()));
create policy profiles_update on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Properties: everyone signed in reads live rows (confidential rows already carry public values only).
grant select, insert, update, delete on public.properties to authenticated;
create policy properties_read on public.properties for select to authenticated
  using (not archived or (select app.is_admin()));
create policy properties_insert on public.properties for insert to authenticated
  with check ((select app.is_admin()));
create policy properties_update on public.properties for update to authenticated
  using ((select app.is_admin())) with check ((select app.is_admin()));
create policy properties_delete on public.properties for delete to authenticated
  using ((select app.is_admin()));

-- Confidential details: withheld by the database unless the user has an approved NDA for that asset.
grant select, insert, update, delete on public.property_secrets to authenticated;
create policy secrets_read on public.property_secrets for select to authenticated
  using (
    (select app.is_admin())
    or exists (
      select 1 from public.access_requests r
      where r.property_id = property_secrets.property_id
        and r.user_id = (select auth.uid())
        and r.kind = 'nda'
        and r.status = 'approved'
    )
  );
create policy secrets_insert on public.property_secrets for insert to authenticated
  with check ((select app.is_admin()));
create policy secrets_update on public.property_secrets for update to authenticated
  using ((select app.is_admin())) with check ((select app.is_admin()));
create policy secrets_delete on public.property_secrets for delete to authenticated
  using ((select app.is_admin()));

-- Access requests: users create their own pending request; only admins decide it.
grant select, insert, update on public.access_requests to authenticated;
create policy requests_read on public.access_requests for select to authenticated
  using ((select auth.uid()) = user_id or (select app.is_admin()));
create policy requests_insert on public.access_requests for insert to authenticated
  with check ((select auth.uid()) = user_id and status = 'pending' and decided_at is null);
create policy requests_decide on public.access_requests for update to authenticated
  using ((select app.is_admin())) with check ((select app.is_admin()));

-- Shortlist: own rows. Admins read all rows for interest counts.
grant select, insert, delete on public.shortlist_items to authenticated;
create policy shortlist_read on public.shortlist_items for select to authenticated
  using ((select auth.uid()) = user_id or (select app.is_admin()));
create policy shortlist_insert on public.shortlist_items for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy shortlist_delete on public.shortlist_items for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Enquiries, requirements, activity: own rows; admins read all.
grant select, insert on public.enquiries to authenticated;
create policy enquiries_read on public.enquiries for select to authenticated
  using ((select auth.uid()) = user_id or (select app.is_admin()));
create policy enquiries_insert on public.enquiries for insert to authenticated
  with check ((select auth.uid()) = user_id);

grant select, insert, delete on public.requirements to authenticated;
create policy requirements_read on public.requirements for select to authenticated
  using ((select auth.uid()) = user_id or (select app.is_admin()));
create policy requirements_insert on public.requirements for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy requirements_delete on public.requirements for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert on public.activity_events to authenticated;
create policy activity_read on public.activity_events for select to authenticated
  using ((select auth.uid()) = user_id or (select app.is_admin()));
create policy activity_insert on public.activity_events for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- Sample portfolio: read only for its owner.
grant select on public.portfolio_holdings to authenticated;
create policy holdings_read on public.portfolio_holdings for select to authenticated
  using ((select auth.uid()) = user_id);

-- Documents: signed-in users list them; only admins write. Memoranda are served by signed URL.
grant select, insert, update, delete on public.documents to authenticated;
create policy documents_read on public.documents for select to authenticated using (true);
create policy documents_insert on public.documents for insert to authenticated
  with check ((select app.is_admin()));
create policy documents_update on public.documents for update to authenticated
  using ((select app.is_admin())) with check ((select app.is_admin()));
create policy documents_delete on public.documents for delete to authenticated
  using ((select app.is_admin()));

-- heartbeat: RLS on, no policies, no grants.
revoke all on public.heartbeat from anon, authenticated;

-- Trigger functions are not meant to be called through the API.
revoke execute on function public.enforce_shortlist_limit() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
