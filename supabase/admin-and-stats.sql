-- Run this whole file once in Supabase > SQL Editor. It adds:
--  1. a real count of accounts for the "debaters use Offflow" section
--  2. a safe admin code that unlocks full Pro (the code is never stored in the website)

create extension if not exists pgcrypto with schema extensions;

-- 1. Public account count (returns only a number)
create or replace function public.debater_count() returns int
language sql security definer set search_path = public stable as $$
  select count(*)::int from public.profiles
$$;
grant execute on function public.debater_count() to anon, authenticated;

-- 2. Admin codes. Only a scrambled (hashed) copy is stored, and nobody can read the table.
create table if not exists public.admin_codes (
  code_hash text primary key,
  note text,
  created_at timestamptz not null default now()
);
create table if not exists public.admin_code_attempts (
  id bigserial primary key,
  user_id uuid not null,
  at timestamptz not null default now()
);
alter table public.admin_codes enable row level security;
alter table public.admin_code_attempts enable row level security;

create or replace function public.redeem_admin_code(code text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := auth.uid(); fails int;
begin
  if uid is null then return 'invalid'; end if;
  select count(*) into fails from public.admin_code_attempts
    where user_id = uid and at > now() - interval '1 hour';
  if fails >= 5 then return 'locked'; end if;
  if exists (select 1 from public.admin_codes
             where code_hash = encode(digest(code, 'sha256'), 'hex')) then
    insert into public.subscriptions (user_id, status, interval)
      values (uid, 'active', 'admin')
      on conflict (user_id) do update
        set status = 'active', interval = 'admin', updated_at = now();
    return 'ok';
  end if;
  insert into public.admin_code_attempts (user_id) values (uid);
  return 'invalid';
end $$;
revoke all on function public.redeem_admin_code(text) from public;
grant execute on function public.redeem_admin_code(text) to authenticated;
