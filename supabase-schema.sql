-- Run this in your Supabase Dashboard -> SQL Editor

-- 1. Profiles table (stores user info and coin balance starting at 0)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  coins integer not null default 0 check (coins >= 0),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Users can read their own profile, but CANNOT directly update coins from the client
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

-- 2. Offer conversions log (prevents duplicate OGAds postback credits)
create table if not exists public.offer_conversions (
  tx_id text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  coins_awarded integer not null default 1,
  payout numeric(10, 4),
  created_at timestamptz not null default now()
);

alter table public.offer_conversions enable row level security;

-- 3. Automatically create a profile with 0 coins on user registration
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, coins)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    0
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 4. Atomic, idempotent token credit function (called by OGAds postback endpoint)
create or replace function public.credit_user_tokens(
  p_user_id uuid,
  p_amount integer,
  p_tx_id text,
  p_payout numeric default null
)
returns integer
language plpgsql
security definer set search_path = public
as $$
declare
  v_new_coins integer;
begin
  insert into public.offer_conversions (tx_id, user_id, coins_awarded, payout)
  values (p_tx_id, p_user_id, p_amount, p_payout)
  on conflict (tx_id) do nothing;

  if not found then
    select coins into v_new_coins from public.profiles where id = p_user_id;
    return coalesce(v_new_coins, 0);
  end if;

  update public.profiles
  set coins = coins + p_amount
  where id = p_user_id
  returning coins into v_new_coins;

  return coalesce(v_new_coins, 0);
end;
$$;

-- 5. Atomic token spend function (called when running a paid search)
create or replace function public.spend_user_token(p_user_id uuid)
returns integer
language plpgsql
security definer set search_path = public
as $$
declare
  v_new_coins integer;
begin
  update public.profiles
  set coins = coins - 1
  where id = p_user_id and coins >= 1
  returning coins into v_new_coins;

  if not found then
    return -1;
  end if;

  return v_new_coins;
end;
$$;
