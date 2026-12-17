-- Server-side logic: sign-up bootstrap, dose logging, jobs, invites, account deletion/export, audit.
-- Jobs are plain SQL functions so pg_cron can call them and they can be tested without HTTP.

-- ---------------------------------------------------------------- time zones (same rules as app/src/domain/time.ts)
-- The instant at which the clock in tz shows d t.
-- Gap (spring forward): the first instant after the gap. Overlap (fall back): the first of the two.
create or replace function zoned_to_utc(d date, t time, tz text) returns timestamptz
language plpgsql immutable as $$
declare
  guess timestamptz := (d + t) at time zone 'UTC';
  off_a interval := ((guess - interval '12 hours') at time zone tz) - ((guess - interval '12 hours') at time zone 'UTC');
  off_b interval := ((guess + interval '12 hours') at time zone tz) - ((guess + interval '12 hours') at time zone 'UTC');
  ca timestamptz := guess - off_a;
  cb timestamptz := guess - off_b;
  want timestamp := d + t;
  ok_a boolean := date_trunc('minute', ca at time zone tz) = want;
  ok_b boolean := date_trunc('minute', cb at time zone tz) = want;
  lo timestamptz; hi timestamptz; mid timestamptz; off_lo interval;
begin
  if ok_a and ok_b then return least(ca, cb); end if;
  if ok_a then return ca; end if;
  if ok_b then return cb; end if;
  lo := least(ca, cb); hi := greatest(ca, cb);
  off_lo := (lo at time zone tz) - (lo at time zone 'UTC');
  while hi - lo > interval '1 minute' loop
    mid := lo + date_trunc('minute', (hi - lo) / 2);
    if (mid at time zone tz) - (mid at time zone 'UTC') = off_lo then lo := mid; else hi := mid; end if;
  end loop;
  return hi;
end $$;

-- ---------------------------------------------------------------- sign-up bootstrap
-- Every new auth user gets an app_users row and a "self" profile.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_name text := coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), split_part(coalesce(new.email, ''), '@', 1), '');
  v_tz text := coalesce(new.raw_user_meta_data->>'timezone', 'Asia/Riyadh');
  v_locale text := coalesce(new.raw_user_meta_data->>'locale', 'ar');
begin
  if not exists (select 1 from pg_timezone_names where name = v_tz) then v_tz := 'Asia/Riyadh'; end if;
  insert into app_users (id, display_name, locale, timezone) values (new.id, v_name, v_locale, v_tz);
  insert into profiles (owner_user_id, name, relation, timezone) values (new.id, v_name, 'self', v_tz);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- ---------------------------------------------------------------- logging a dose (S02, notification action)
-- One call for take / skip / reschedule / undo. Upserts on the slot, so a dose the server already
-- materialised and a dose the device logged offline end up as one row. RLS applies (security invoker).
create or replace function log_dose(
  p_client_id uuid, p_medication uuid, p_schedule uuid, p_scheduled_at timestamptz,
  p_status text, p_actual_at timestamptz, p_rescheduled_to timestamptz, p_qty numeric, p_skip_reason text default null
) returns dose_events
language plpgsql security invoker set search_path = public as $$
declare
  v_profile uuid;
  v_row dose_events;
begin
  select profile_id into v_profile from medications where id = p_medication;
  if v_profile is null then raise exception 'medication not found' using errcode = 'P0002'; end if;
  if p_status not in ('pending','taken','skipped','rescheduled') then
    raise exception 'invalid status %', p_status using errcode = '22023';
  end if;

  if p_schedule is null then
    insert into dose_events as d (id, medication_id, schedule_id, profile_id, scheduled_at, status, actual_at, rescheduled_to, qty, skip_reason, logged_by)
    values (p_client_id, p_medication, null, v_profile, p_scheduled_at, p_status, p_actual_at, p_rescheduled_to, p_qty, p_skip_reason, auth.uid())
    on conflict (id) do update set status = excluded.status, actual_at = excluded.actual_at,
      rescheduled_to = excluded.rescheduled_to, qty = excluded.qty, skip_reason = excluded.skip_reason, logged_by = excluded.logged_by
    returning * into v_row;
  else
    insert into dose_events as d (id, medication_id, schedule_id, profile_id, scheduled_at, status, actual_at, rescheduled_to, qty, skip_reason, logged_by)
    values (p_client_id, p_medication, p_schedule, v_profile, p_scheduled_at, p_status, p_actual_at, p_rescheduled_to, p_qty, p_skip_reason, auth.uid())
    on conflict on constraint one_dose_per_slot do update set status = excluded.status, actual_at = excluded.actual_at,
      rescheduled_to = excluded.rescheduled_to, qty = excluded.qty, skip_reason = excluded.skip_reason, logged_by = excluded.logged_by
    returning * into v_row;
  end if;
  return v_row;
end $$;

-- ---------------------------------------------------------------- job: materialise_doses (hourly)
-- Creates 'pending' rows for every scheduled dose in the next p_horizon, in the right zone.
create or replace function materialise_doses(p_horizon interval default interval '48 hours') returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  with s as (
    select sc.*, m.profile_id,
           case when sc.tz_mode = 'fixed' then sc.timezone else p.timezone end as tz
    from schedules sc
    join medications m on m.id = sc.medication_id and m.status = 'active'
    join profiles p on p.id = m.profile_id
    where sc.kind <> 'as_needed'
  ),
  days as (
    select s.*, gd::date as d
    from s, generate_series((now() at time zone s.tz)::date - 1, ((now() + p_horizon) at time zone s.tz)::date + 1, interval '1 day') gd
  ),
  slots as (
    select days.*, zoned_to_utc(days.d, tm, days.tz) as at
    from days, unnest(days.times) tm
    where days.d >= days.start_date
      and (days.end_date is null or days.d <= days.end_date)
      and (days.kind = 'daily'
        or (days.kind = 'weekdays' and extract(dow from days.d)::smallint = any(days.weekdays))
        or (days.kind = 'every_n_days' and (days.d - days.start_date) % days.every_n_days = 0))
  )
  insert into dose_events (medication_id, schedule_id, profile_id, scheduled_at, status, qty)
  select medication_id, id, profile_id, at, 'pending', qty_per_dose
  from slots where at >= now() - interval '1 hour' and at < now() + p_horizon
  on conflict on constraint one_dose_per_slot do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------- job: detect_missed (every 5 minutes)
-- Marks unlogged doses missed after the grace period, then queues one alert per medfriend per channel.
-- Safe to run twice: the alert idempotency key is unique.
create or replace function detect_missed(p_grace interval default interval '60 minutes') returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update dose_events set status = 'missed'
  where (status = 'pending' and scheduled_at < now() - p_grace)
     or (status = 'rescheduled' and rescheduled_to < now() - p_grace);

  with due as (
    select d.id as dose_id, d.profile_id, m.user_id, ch
    from dose_events d
    join profile_members m on m.profile_id = d.profile_id and m.role = 'medfriend'
    cross join lateral unnest(m.alert_channels) ch
    where d.status = 'missed'
      and coalesce(d.rescheduled_to, d.scheduled_at) > now() - interval '24 hours'
      and coalesce(d.rescheduled_to, d.scheduled_at) + p_grace + make_interval(mins => m.alert_delay_minutes) <= now()
  )
  insert into outbound_alerts (user_id, profile_id, dose_event_id, kind, channel, idempotency_key)
  select user_id, profile_id, dose_id, 'missed_dose', ch, 'missed:' || dose_id || ':' || user_id || ':' || ch
  from due
  on conflict (idempotency_key) do nothing;
  get diagnostics n = row_count;

  update dose_events d set medfriend_alerted_at = now()
  where d.medfriend_alerted_at is null and exists (select 1 from outbound_alerts a where a.dose_event_id = d.id and a.kind = 'missed_dose');
  return n;
end $$;

-- ---------------------------------------------------------------- job: refill_low (hourly; the sender respects quiet hours)
create or replace function refill_low() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into outbound_alerts (user_id, profile_id, kind, channel, idempotency_key)
  select p.owner_user_id, p.id, 'refill_low', 'push',
         'refill:' || m.id || ':' || coalesce((select max(r.refilled_at) from refill_events r where r.medication_id = m.id), m.created_at)::text
  from medications m join profiles p on p.id = m.profile_id
  where m.status = 'active' and m.stock_qty is not null and m.refill_threshold is not null and m.stock_qty <= m.refill_threshold
  on conflict (idempotency_key) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------- job: expire_invites (daily)
create or replace function expire_invites() returns int
language sql security definer set search_path = public as $$
  with x as (update invites set status = 'expired' where status = 'pending' and expires_at < now() returning 1)
  select count(*)::int from x;
$$;

-- ---------------------------------------------------------------- invites (S14, S18)
-- Only the profile owner invites. Returns the raw token once; only its hash is stored.
create or replace function create_invite(p_profile uuid, p_role text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare v_token text;
begin
  if not is_profile_owner(p_profile) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_role not in ('manager','medfriend') then raise exception 'invalid role' using errcode = '22023'; end if;
  if (select count(*) from invites where created_by = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'too many invites today' using errcode = '54000';
  end if;
  v_token := translate(encode(gen_random_bytes(24), 'base64'), '+/', '-_');
  insert into invites (profile_id, created_by, role, token_hash)
  values (p_profile, auth.uid(), p_role, encode(digest(v_token, 'sha256'), 'hex'));
  return v_token;
end $$;

create or replace function accept_invite(p_token text) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare v_inv invites;
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  select * into v_inv from invites
  where token_hash = encode(digest(p_token, 'sha256'), 'hex') and status = 'pending' and expires_at > now()
  for update;
  if v_inv.id is null then raise exception 'invite not valid' using errcode = 'P0002'; end if;
  if is_profile_owner(v_inv.profile_id) then raise exception 'cannot accept your own invite' using errcode = '22023'; end if;
  insert into profile_members (profile_id, user_id, role)
  values (v_inv.profile_id, auth.uid(), v_inv.role)
  on conflict (profile_id, user_id) do update set role = excluded.role;
  update invites set status = 'accepted', accepted_by = auth.uid() where id = v_inv.id;
  return v_inv.profile_id;
end $$;

-- ---------------------------------------------------------------- devices (push tokens)
create or replace function register_device(p_token text, p_platform text, p_timezone text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  delete from devices where push_token = p_token and user_id <> auth.uid();  -- a phone that changed hands
  insert into devices (user_id, platform, push_token, timezone)
  values (auth.uid(), p_platform, p_token, p_timezone)
  on conflict (push_token) do update set timezone = excluded.timezone, last_seen_at = now();
end $$;

-- ---------------------------------------------------------------- account export and deletion (PDPL / GDPR, App Store 5.1.1(v))
create or replace function export_my_data() returns jsonb
language sql security definer set search_path = public stable as $$
  select jsonb_build_object(
    'exported_at', now(),
    'account', (select to_jsonb(u) from app_users u where u.id = auth.uid()),
    'profiles', (select coalesce(jsonb_agg(to_jsonb(p)), '[]') from profiles p where p.owner_user_id = auth.uid()),
    'medications', (select coalesce(jsonb_agg(to_jsonb(m)), '[]') from medications m join profiles p on p.id = m.profile_id where p.owner_user_id = auth.uid()),
    'schedules', (select coalesce(jsonb_agg(to_jsonb(s)), '[]') from schedules s join medications m on m.id = s.medication_id join profiles p on p.id = m.profile_id where p.owner_user_id = auth.uid()),
    'dose_events', (select coalesce(jsonb_agg(to_jsonb(d)), '[]') from dose_events d join profiles p on p.id = d.profile_id where p.owner_user_id = auth.uid()),
    'refill_events', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from refill_events r join profiles p on p.id = r.profile_id where p.owner_user_id = auth.uid()),
    'measurements', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from measurements x join profiles p on p.id = x.profile_id where p.owner_user_id = auth.uid()),
    'memberships', (select coalesce(jsonb_agg(to_jsonb(pm)), '[]') from profile_members pm where pm.user_id = auth.uid())
  );
$$;

-- Deletes the auth user; every owned row goes with it (on delete cascade). Audit rows keep no actor.
create or replace function delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  insert into audit_log (actor_user_id, action, entity, entity_id) values (null, 'account.delete', 'app_users', null);
  delete from auth.users where id = v_uid;
end $$;

-- ---------------------------------------------------------------- audit (writes to health data)
create or replace function audit_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_profile uuid; v_id uuid;
begin
  if tg_op = 'DELETE' then v_id := old.id; else v_id := new.id; end if;
  v_profile := case tg_table_name
    when 'medications' then coalesce(new.profile_id, old.profile_id)
    when 'dose_events' then coalesce(new.profile_id, old.profile_id)
    when 'profile_members' then coalesce(new.profile_id, old.profile_id)
    else null end;
  if not exists (select 1 from profiles where id = v_profile) then v_profile := null; end if;  -- profile being deleted
  insert into audit_log (actor_user_id, profile_id, action, entity, entity_id)
  values ((select id from app_users where id = auth.uid()), v_profile, tg_table_name || '.' || lower(tg_op), tg_table_name, v_id);
  return null;
end $$;
create trigger audit_medications after insert or update or delete on medications for each row execute function audit_write();
create trigger audit_dose_events after insert or update or delete on dose_events for each row execute function audit_write();
create trigger audit_members after insert or update or delete on profile_members for each row execute function audit_write();

-- ---------------------------------------------------------------- who may call what
revoke execute on function materialise_doses(interval), detect_missed(interval), refill_low(), expire_invites(), handle_new_user(), audit_write()
  from public;
grant execute on function log_dose(uuid, uuid, uuid, timestamptz, text, timestamptz, timestamptz, numeric, text),
  create_invite(uuid, text), accept_invite(text), register_device(text, text, text), export_my_data(), delete_my_account(), adherence(uuid, timestamptz, timestamptz, uuid[])
  to authenticated;
