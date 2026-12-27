-- Saved calculations for signed-in users.
-- Run once in your Supabase project: Dashboard → SQL Editor → New query → paste → Run.
-- Safe to re-run.

create table if not exists public.calculations (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 120),
  type        text not null check (type in ('compound', 'loan', 'simple', 'portfolio', 'strategy', 'goal', 'sip', 'retire')),
  inputs      jsonb not null check (jsonb_typeof(inputs) = 'object' and pg_column_size(inputs) <= 200000),
  summary     text not null default '' check (char_length(summary) <= 300),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists calculations_user_updated_idx
  on public.calculations (user_id, updated_at desc);

-- Keep updated_at current on every change.
create or replace function public.calculations_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.user_id := old.user_id;       -- a row can never be moved to another user
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists calculations_touch on public.calculations;
create trigger calculations_touch
  before update on public.calculations
  for each row execute function public.calculations_touch();

-- Row-level security: each signed-in user sees and changes only their own rows.
-- Anonymous visitors (the public anon key) get nothing.
alter table public.calculations enable row level security;

drop policy if exists "Read own calculations" on public.calculations;
create policy "Read own calculations" on public.calculations
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Add own calculations" on public.calculations;
create policy "Add own calculations" on public.calculations
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Change own calculations" on public.calculations;
create policy "Change own calculations" on public.calculations
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Delete own calculations" on public.calculations;
create policy "Delete own calculations" on public.calculations
  for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.calculations from anon;
grant select, insert, update, delete on public.calculations to authenticated;
