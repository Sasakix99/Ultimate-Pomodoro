-- Shared 30-day reading challenge. The first validation starts the period.
-- Existing accounts use custom username/PIN login, not Supabase Auth.
-- Keep all challenge tables private; the RPC checks the actual password on
-- every call. Never accept a profile ID or a date chosen by the browser.
create schema if not exists challenge_private;
revoke all on schema challenge_private from public, anon, authenticated;

-- Pin challenge membership and credentials at provisioning. The legacy public
-- profiles table is client-writable, so it must not authorize this feature.
-- A future password-reset feature must also update this private credential.
create table challenge_private.reading_participants (
  username text primary key check (username in ('ab', 'moaad')),
  user_id uuid not null unique references public.profiles(id),
  pin_hash text not null
);
insert into challenge_private.reading_participants (username, user_id, pin_hash)
  select username, id, pin_hash from public.profiles where username in ('ab', 'moaad');
alter table challenge_private.reading_participants enable row level security;

create table challenge_private.reading_challenge (
  id boolean primary key default true check (id),
  starts_on date
);
insert into challenge_private.reading_challenge (id) values (true);

create table challenge_private.reading_days (
  user_id uuid not null references public.profiles(id),
  day date not null,
  validated_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table challenge_private.reading_challenge enable row level security;
alter table challenge_private.reading_days enable row level security;
revoke all on all tables in schema challenge_private from public, anon, authenticated;

-- SECURITY DEFINER is required for the existing custom login model: anon has
-- no table access, and auth.uid() is not populated by this app's PIN login.
-- The fixed search path and password check protect this narrow RPC endpoint.
create or replace function public.reading_challenge_state(
  p_username text, p_code text, p_validate boolean default false
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid;
  v_start date;
  v_today date := (statement_timestamp() at time zone 'UTC')::date;
  v_inserted integer := 0;
begin
  if p_username is null or p_username not in ('ab', 'moaad')
     or p_code is null or p_code = '' then
    raise exception 'Challenge access denied' using errcode = '42501';
  end if;
  select user_id into v_user_id from challenge_private.reading_participants
  where username = p_username
    and pin_hash = pg_catalog.encode(extensions.digest(p_code, 'sha256'), 'hex');
  if v_user_id is null then
    raise exception 'Challenge access denied' using errcode = '42501';
  end if;

  if p_validate then
    -- Lock the single shared period so simultaneous first validations agree.
    update challenge_private.reading_challenge
      set starts_on = coalesce(starts_on, v_today)
      where id = true returning starts_on into v_start;
    if v_today < v_start or v_today >= v_start + 30 then
      raise exception 'Challenge finished' using errcode = '22023';
    end if;
    insert into challenge_private.reading_days (user_id, day)
      values (v_user_id, v_today) on conflict (user_id, day) do nothing;
    get diagnostics v_inserted = row_count;
    if v_inserted > 0 then
      -- Only an invalidation signal is public; no identity or reading data.
      perform realtime.send('{}'::jsonb, 'refresh', 'reading-challenge-refresh', false);
    end if;
  else
    select starts_on into v_start from challenge_private.reading_challenge where id = true;
  end if;

  return jsonb_build_object(
    'starts_on', v_start, 'today', v_today, 'length', 30, 'timezone', 'UTC',
    'new_validation', v_inserted > 0,
    'participants', (
      select jsonb_agg(jsonb_build_object('username', p.username, 'days', (
        select coalesce(jsonb_agg(d.day order by d.day), '[]'::jsonb)
        from challenge_private.reading_days d where d.user_id = p.user_id
      )) order by p.username)
      from challenge_private.reading_participants p
    )
  );
end;
$$;
revoke all on function public.reading_challenge_state(text, text, boolean) from public;
grant execute on function public.reading_challenge_state(text, text, boolean) to anon, authenticated;

