-- Run once in the Supabase SQL Editor for the Phukien665 project.
-- Product overrides are private to the server; the service role is the only role
-- allowed to read/write them. Public pages access them through the Vercel API.
create table if not exists public.pk665_products (
  id text primary key check (id ~ '^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,139}$'),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  updated_at timestamptz not null default now()
);

alter table public.pk665_products enable row level security;
revoke all on table public.pk665_products from anon, authenticated;
grant all on table public.pk665_products to service_role;
