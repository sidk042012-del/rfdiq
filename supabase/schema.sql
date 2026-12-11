-- Offflow database. Paste this whole file into Supabase > SQL Editor > New query > Run.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text not null default '',
  role text not null default 'Competitor',
  school text not null default '',
  events text[] not null default '{}',
  goals text[] not null default '{}',
  notify boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.ballots (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.judges (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null,
  data jsonb not null,
  primary key (user_id, key)
);

-- Written only by the payment webhook (service role). Users can read their own row, never edit it.
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text,
  status text not null default 'none',
  interval text,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.ballots enable row level security;
alter table public.judges enable row level security;
alter table public.subscriptions enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "own ballots" on public.ballots;
create policy "own ballots" on public.ballots for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own judges" on public.judges;
create policy "own judges" on public.judges for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "read own subscription" on public.subscriptions;
create policy "read own subscription" on public.subscriptions for select to authenticated
  using (auth.uid() = user_id);

-- Free plan limit, enforced on the server so it cannot be bypassed in the browser.
-- To change the limit, edit the number below AND CFG.freeBallots in index.html.
create or replace function public.enforce_free_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int; pro boolean; lim int := 15;
begin
  if exists (select 1 from public.ballots where user_id = new.user_id and id = new.id) then
    return new; -- editing an existing ballot is always allowed
  end if;
  select exists (select 1 from public.subscriptions
    where user_id = new.user_id and status in ('active','trialing')) into pro;
  if pro then return new; end if;
  select count(*) into n from public.ballots where user_id = new.user_id;
  if n >= lim then raise exception 'free_limit'; end if;
  return new;
end $$;

drop trigger if exists ballots_free_limit on public.ballots;
create trigger ballots_free_limit before insert on public.ballots
  for each row execute function public.enforce_free_limit();
