-- Allow saving Retirement plans to accounts. (Also allows the Goal planner and SIP returns, so it can replace those scripts.)
-- Run once in the Supabase SQL Editor on projects created before this change.
-- (New projects get it from schema.sql.) Changes no saved calculations. Safe to re-run.
alter table public.calculations drop constraint if exists calculations_type_check;
alter table public.calculations
  add constraint calculations_type_check
  check (type in ('compound', 'loan', 'simple', 'portfolio', 'strategy', 'goal', 'sip', 'retire'));
