-- Schema for the Knight Frank investment portal prototype.
-- Every row is fictional sample data. Row-level security is in 0002_rls.sql.

create schema if not exists app;

create table public.advisors (
  id text primary key,
  name text not null,
  regions text[] not null default '{}'
);

create table public.fx_rates (
  id int primary key default 1 check (id = 1),
  as_of date not null,
  note text,
  usd_per_unit jsonb not null
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  company text,
  relationship_manager_id text references public.advisors (id),
  role text not null default 'investor' check (role in ('investor', 'admin')),
  mandate jsonb,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- For a confidential asset, name holds the public (code) name, latitude and longitude are rounded to
-- 2 decimals and main_occupier is null. The real values live in property_secrets.
create table public.properties (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique,
  slug text not null unique,
  name text not null,
  confidential boolean not null default false,
  city text not null,
  country text not null,
  region text not null check (region in ('asia', 'australia', 'europe', 'uk', 'usa', 'africa', 'middle_east', 'rest_of_world')),
  latitude numeric(9, 4) not null,
  longitude numeric(9, 4) not null,
  asset_class text not null check (asset_class in ('industrial_logistics_dc', 'retail', 'offices', 'hotels', 'mixed_use', 'other')),
  subtype text not null,
  summary text not null,
  highlights text[] not null default '{}',
  currency text not null,
  asking_price numeric,
  net_income numeric,
  yield_pct numeric(5, 2),
  yield_basis text not null,
  buying_costs_pct numeric(5, 2) not null,
  strategy text not null check (strategy in ('core', 'core_plus', 'value_add', 'opportunistic')),
  tenure text not null check (tenure in ('freehold', 'leasehold')),
  lease_years_remaining int,
  size_sqm numeric not null,
  size_basis text not null check (size_basis in ('GLA', 'NLA', 'GIA')),
  wault_years numeric(5, 1),
  occupancy_pct numeric(5, 1),
  main_occupier text,
  advisor_id text not null references public.advisors (id),
  status text not null check (status in ('available', 'under_offer')),
  offers_due date,
  listed_on date not null,
  photos text[] not null default '{}',
  as_of date not null,
  is_sample boolean not null default true,
  archived boolean not null default false,
  created_by uuid references auth.users (id),
  updated_at timestamptz not null default now()
);
create index properties_region_idx on public.properties (region);
create index properties_asset_class_idx on public.properties (asset_class);
create index properties_advisor_idx on public.properties (advisor_id);

create table public.access_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  property_id uuid not null references public.properties (id) on delete cascade,
  kind text not null check (kind in ('im', 'nda')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (user_id, property_id, kind)
);
create index access_requests_property_idx on public.access_requests (property_id);

create table public.property_secrets (
  property_id uuid primary key references public.properties (id) on delete cascade,
  real_name text not null,
  exact_latitude numeric(9, 5) not null,
  exact_longitude numeric(9, 5) not null,
  main_occupier text
);

create table public.shortlist_items (
  user_id uuid not null references auth.users (id) on delete cascade,
  property_id uuid not null references public.properties (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (user_id, property_id)
);

create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  property_id uuid references public.properties (id) on delete set null,
  advisor_id text not null references public.advisors (id),
  message text not null check (char_length(message) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table public.requirements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  filters jsonb not null,
  note text check (note is null or char_length(note) <= 1000),
  created_at timestamptz not null default now()
);

create table public.activity_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('viewed', 'saved', 'unsaved', 'im_requested', 'nda_signed', 'enquiry', 'asked', 'searched', 'requirement')),
  property_id uuid references public.properties (id) on delete set null,
  detail jsonb not null default '{}'::jsonb,
  at timestamptz not null default now()
);
create index activity_events_user_idx on public.activity_events (user_id, at desc);
create index activity_events_property_idx on public.activity_events (property_id);

create table public.portfolio_holdings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  region text not null,
  asset_class text not null,
  country text not null,
  acquired_on date not null,
  acquisition_price_usd numeric not null,
  valuation_usd numeric not null,
  net_income_usd numeric not null,
  lease_expiry date not null
);
create index portfolio_holdings_user_idx on public.portfolio_holdings (user_id);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties (id) on delete cascade,
  kind text not null check (kind in ('im', 'photo')),
  path text not null,
  created_at timestamptz not null default now()
);
create index documents_property_idx on public.documents (property_id);

-- Written only by /api/keepalive with the secret key; no policies and no grants.
create table public.heartbeat (
  id int primary key default 1 check (id = 1),
  at timestamptz not null default now()
);

-- A user may hold at most four shortlisted assets. The advisory lock makes two tabs saving at once safe.
create function public.enforce_shortlist_limit() returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.user_id::text));
  if (select count(*) from public.shortlist_items where user_id = new.user_id) >= 4 then
    raise exception 'shortlist_full' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger shortlist_limit before insert on public.shortlist_items
  for each row execute function public.enforce_shortlist_limit();

create function public.touch_updated_at() returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger properties_touch before update on public.properties
  for each row execute function public.touch_updated_at();
