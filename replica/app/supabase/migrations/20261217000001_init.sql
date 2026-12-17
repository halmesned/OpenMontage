-- Medication reminder app (rebuild of Medisafe's core features)
-- Target: Postgres 15+ on Supabase. Depends on auth.users and auth.uid() (Supabase Auth).
-- All times are timestamptz in UTC. Schedule times are local wall-clock + an IANA zone.
-- Access: row level security on every table, via can_access_profile().

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- helpers
create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ---------------------------------------------------------------- 1. app_users
-- One row per signed-up account (1-1 with auth.users).
create table app_users (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  locale text not null default 'en',                 -- 'ar', 'en', ...
  timezone text not null default 'UTC',              -- IANA, last seen on device
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- 2. profiles
-- A person whose meds are tracked: the user themself or a dependent (S18).
create table profiles (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references app_users(id) on delete cascade,
  name text not null,
  relation text not null default 'self'
    check (relation in ('self','child','parent','partner','other')),
  birth_year int check (birth_year between 1900 and 2100),
  avatar_path text,                                   -- storage key, not a URL
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on profiles (owner_user_id);
create unique index one_self_profile on profiles (owner_user_id) where relation = 'self';

-- ---------------------------------------------------------------- 3. profile_members
-- Who else can see / act on a profile: family co-managers and Medfriends (F06, F08).
create table profile_members (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  user_id uuid not null references app_users(id) on delete cascade,
  role text not null check (role in ('manager','medfriend')),
  -- what a medfriend is told: only missed-dose alerts, or the full schedule
  visibility text not null default 'alerts_only' check (visibility in ('alerts_only','full')),
  alert_delay_minutes int not null default 30 check (alert_delay_minutes between 0 and 1440),
  alert_channels text[] not null default '{push}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, user_id)
);
create index on profile_members (user_id);

-- access check used by every RLS policy
-- min_role: 'read' (any member incl. medfriend with full visibility) | 'write' (owner or manager)
create or replace function can_access_profile(p_profile uuid, min_role text default 'read')
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles p where p.id = p_profile and p.owner_user_id = auth.uid()
  ) or exists (
    select 1 from profile_members m
    where m.profile_id = p_profile and m.user_id = auth.uid()
      and (m.role = 'manager'
           or (min_role = 'read' and m.visibility = 'full'))
  );
$$;

-- helpers that read profiles / profile_members without going through their RLS
-- (avoids policy recursion between the two tables)
create or replace function is_profile_owner(p_profile uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles p where p.id = p_profile and p.owner_user_id = auth.uid());
$$;
create or replace function is_profile_member(p_profile uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profile_members m where m.profile_id = p_profile and m.user_id = auth.uid());
$$;

-- ---------------------------------------------------------------- 4. invites
-- Medfriend / co-manager invite by link (S14). Token is stored hashed.
create table invites (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  created_by uuid not null references app_users(id) on delete cascade,
  role text not null check (role in ('manager','medfriend')),
  token_hash text not null unique,
  status text not null default 'pending' check (status in ('pending','accepted','revoked','expired')),
  accepted_by uuid references app_users(id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on invites (profile_id);
create index on invites (created_by);
create index on invites (accepted_by);

-- ---------------------------------------------------------------- 5. medications
create table medications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  name text not null check (length(name) between 1 and 200),
  rxcui text,                                         -- optional RxNorm code, for future interaction checks
  strength numeric(12,3) check (strength > 0),
  strength_unit text check (strength_unit in ('mg','mcg','g','ml','iu','unit','%','puff','drop','other')),
  form text not null default 'pill'
    check (form in ('pill','capsule','liquid','injection','inhaler','drops','cream','patch','spray','other')),
  shape text not null default 'round',
  color text not null default '#E8736C',
  instructions text not null default '',              -- e.g. "with food"
  stock_qty numeric(10,2) check (stock_qty >= 0),     -- null = not tracking stock
  refill_threshold numeric(10,2) check (refill_threshold >= 0),
  source text not null default 'manual' check (source in ('manual','health_records')),
  status text not null default 'active' check (status in ('active','paused','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on medications (profile_id, status);

-- ---------------------------------------------------------------- 6. schedules
-- Times are local wall-clock ('08:00','20:00'). tz_mode decides which zone:
--   'fixed'  -> always schedule.timezone (time-critical meds; keep the same absolute interval when travelling)
--   'local'  -> the profile's current timezone (follows the traveller)
create table schedules (
  id uuid primary key default gen_random_uuid(),
  medication_id uuid not null references medications(id) on delete cascade,
  kind text not null check (kind in ('daily','weekdays','every_n_days','as_needed')),
  times time[] not null default '{}',
  weekdays smallint[] check (weekdays <@ array[0,1,2,3,4,5,6]::smallint[]),  -- 0 = Sunday
  every_n_days int check (every_n_days between 2 and 365),
  qty_per_dose numeric(8,2) not null default 1 check (qty_per_dose > 0),
  start_date date not null default current_date,
  end_date date,
  tz_mode text not null default 'local' check (tz_mode in ('local','fixed')),
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint end_after_start check (end_date is null or end_date >= start_date),
  constraint kind_fields check (
    (kind = 'as_needed') or cardinality(times) > 0)
  , constraint weekdays_needed check (kind <> 'weekdays' or cardinality(weekdays) > 0)
  , constraint n_needed check (kind <> 'every_n_days' or every_n_days is not null)
);
create index on schedules (medication_id);

-- ---------------------------------------------------------------- 7. dose_events
-- One row per dose occurrence. Created ahead by the materialise job (status 'pending'),
-- or by the client when the user acts. id is generated on the device so offline
-- writes are idempotent (upsert on id).
create table dose_events (
  id uuid primary key default gen_random_uuid(),
  medication_id uuid not null references medications(id) on delete cascade,
  schedule_id uuid references schedules(id) on delete set null,   -- null = unscheduled (Add Dose)
  profile_id uuid not null references profiles(id) on delete cascade,  -- denormalised for RLS & reports
  scheduled_at timestamptz,                                       -- null for as-needed doses
  status text not null default 'pending'
    check (status in ('pending','taken','skipped','missed','rescheduled')),
  actual_at timestamptz,
  rescheduled_to timestamptz,
  qty numeric(8,2) not null default 1 check (qty > 0),
  skip_reason text,
  logged_by uuid references app_users(id) on delete set null,
  medfriend_alerted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint taken_has_time check (status <> 'taken' or actual_at is not null),
  constraint resched_has_time check (status <> 'rescheduled' or rescheduled_to is not null)
);
-- one occurrence per schedule slot: two devices cannot create the same dose twice.
-- A plain constraint (not a partial index) so ON CONFLICT can target it; NULL schedule_id rows never collide.
alter table dose_events add constraint one_dose_per_slot unique (schedule_id, scheduled_at);
create index on dose_events (profile_id, scheduled_at);
create index on dose_events (medication_id, scheduled_at desc);
create index pending_due on dose_events (scheduled_at) where status = 'pending';
create index on dose_events (logged_by);

-- ---------------------------------------------------------------- 8. refill_events
create table refill_events (
  id uuid primary key default gen_random_uuid(),
  medication_id uuid not null references medications(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  qty_added numeric(10,2) not null check (qty_added > 0),
  refilled_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on refill_events (medication_id, refilled_at desc);
create index on refill_events (profile_id);

-- ---------------------------------------------------------------- 9. measurements
create table measurements (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  type text not null check (type in
    ('blood_glucose','blood_pressure','weight','pulse','temperature','ldl','hba1c','other')),
  value numeric(10,3) not null,
  value2 numeric(10,3),                 -- diastolic for blood_pressure
  unit text not null,                   -- 'mg/dL','mmol/L','mmHg','kg','bpm','C'
  measured_at timestamptz not null,
  source text not null default 'manual' check (source in ('manual','healthkit','health_connect')),
  external_id text,                     -- HealthKit sample UUID, to avoid duplicate imports
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bp_needs_two check (type <> 'blood_pressure' or value2 is not null)
);
create index on measurements (profile_id, type, measured_at desc);
create unique index measurement_external on measurements (profile_id, source, external_id)
  where external_id is not null;

-- ---------------------------------------------------------------- 10. devices
-- Push tokens, for Medfriend alerts and silent "re-plan your reminders" pushes.
create table devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_users(id) on delete cascade,
  platform text not null check (platform in ('ios','android','web')),
  push_token text not null unique,
  timezone text not null default 'UTC',
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on devices (user_id);

-- ---------------------------------------------------------------- 11. outbound_alerts
-- Every push / SMS / email sent. idempotency_key makes the missed-dose job safe to re-run.
create table outbound_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_users(id) on delete cascade,   -- recipient
  profile_id uuid references profiles(id) on delete cascade,
  dose_event_id uuid references dose_events(id) on delete cascade,
  kind text not null check (kind in ('missed_dose','refill_low','invite','report','system')),
  channel text not null check (channel in ('push','sms','email')),
  idempotency_key text not null unique,
  status text not null default 'queued' check (status in ('queued','sent','failed')),
  error text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on outbound_alerts (user_id, created_at desc);
create index on outbound_alerts (profile_id);
create index on outbound_alerts (dose_event_id);
create index queued_alerts on outbound_alerts (created_at) where status = 'queued';

-- ---------------------------------------------------------------- 12. subscriptions
-- Mirror of the store entitlement (App Store / Google Play via RevenueCat). Written by webhook only.
create table subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references app_users(id) on delete cascade,
  entitlement text not null default 'free' check (entitlement in ('free','premium','family')),
  store text check (store in ('app_store','play_store','stripe','promo')),
  product_id text,
  status text not null default 'active' check (status in ('active','in_grace','expired','cancelled','billing_issue')),
  current_period_end timestamptz,
  price_cents int check (price_cents >= 0),
  currency char(3),
  last_event_id text,                   -- RevenueCat event id, for idempotency
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- 13. audit_log
-- Who read or changed health data. Append-only. Needed for HIPAA-style accountability.
create table audit_log (
  id bigint generated always as identity primary key,
  actor_user_id uuid references app_users(id) on delete set null,
  profile_id uuid references profiles(id) on delete set null,
  action text not null,                 -- 'medication.update', 'report.export', 'member.add', ...
  entity text not null,
  entity_id uuid,
  at timestamptz not null default now()
);
create index on audit_log (profile_id, at desc);
create index on audit_log (actor_user_id, at desc);

-- ---------------------------------------------------------------- updated_at triggers
do $$
declare t text;
begin
  foreach t in array array['app_users','profiles','profile_members','invites','medications','schedules',
                           'dose_events','refill_events','measurements','devices','outbound_alerts','subscriptions']
  loop
    execute format('create trigger %I_updated before update on %I for each row execute function set_updated_at()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------- stock follows doses
-- Taking a dose decrements stock; undoing it gives it back.
create or replace function apply_dose_to_stock() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE' and old.status = 'taken' and new.status <> 'taken' then
    update medications set stock_qty = stock_qty + old.qty where id = old.medication_id and stock_qty is not null;
  end if;
  if new.status = 'taken' and (tg_op = 'INSERT' or old.status <> 'taken') then
    update medications set stock_qty = greatest(stock_qty - new.qty, 0) where id = new.medication_id and stock_qty is not null;
  end if;
  return new;
end $$;
create trigger dose_stock after insert or update of status on dose_events
  for each row execute function apply_dose_to_stock();

create or replace function apply_refill_to_stock() returns trigger
language plpgsql as $$
begin
  update medications set stock_qty = coalesce(stock_qty,0) + new.qty_added where id = new.medication_id;
  return new;
end $$;
create trigger refill_stock after insert on refill_events
  for each row execute function apply_refill_to_stock();

-- ---------------------------------------------------------------- row level security
alter table app_users enable row level security;
alter table profiles enable row level security;
alter table profile_members enable row level security;
alter table invites enable row level security;
alter table medications enable row level security;
alter table schedules enable row level security;
alter table dose_events enable row level security;
alter table refill_events enable row level security;
alter table measurements enable row level security;
alter table devices enable row level security;
alter table outbound_alerts enable row level security;
alter table subscriptions enable row level security;
alter table audit_log enable row level security;

create policy self_rw on app_users for all using (id = auth.uid()) with check (id = auth.uid());

-- any member (even an alerts-only medfriend) sees the profile's name, so alerts make sense
create policy read_profile on profiles for select using (owner_user_id = auth.uid() or is_profile_member(id));
create policy own_profile on profiles for insert with check (owner_user_id = auth.uid());
create policy edit_profile on profiles for update using (owner_user_id = auth.uid());
create policy delete_profile on profiles for delete using (owner_user_id = auth.uid());

-- members: the profile owner manages; a member can see and leave their own membership
create policy members_read on profile_members for select
  using (user_id = auth.uid() or can_access_profile(profile_id, 'write'));
create policy members_owner_write on profile_members for all
  using (is_profile_owner(profile_id)) with check (is_profile_owner(profile_id));
create policy members_leave on profile_members for delete using (user_id = auth.uid());

create policy invites_rw on invites for all
  using (can_access_profile(profile_id, 'write')) with check (can_access_profile(profile_id, 'write'));
-- accepting an invite goes through the accept_invite server function (service role), not RLS

create policy meds_read on medications for select using (can_access_profile(profile_id, 'read'));
create policy meds_write on medications for all
  using (can_access_profile(profile_id, 'write')) with check (can_access_profile(profile_id, 'write'));

create policy sched_read on schedules for select
  using (exists (select 1 from medications m where m.id = medication_id and can_access_profile(m.profile_id, 'read')));
create policy sched_write on schedules for all
  using (exists (select 1 from medications m where m.id = medication_id and can_access_profile(m.profile_id, 'write')))
  with check (exists (select 1 from medications m where m.id = medication_id and can_access_profile(m.profile_id, 'write')));

create policy doses_read on dose_events for select using (can_access_profile(profile_id, 'read'));
create policy doses_write on dose_events for all
  using (can_access_profile(profile_id, 'write')) with check (can_access_profile(profile_id, 'write'));

create policy refills_read on refill_events for select using (can_access_profile(profile_id, 'read'));
create policy refills_write on refill_events for all
  using (can_access_profile(profile_id, 'write')) with check (can_access_profile(profile_id, 'write'));

create policy meas_read on measurements for select using (can_access_profile(profile_id, 'read'));
create policy meas_write on measurements for all
  using (can_access_profile(profile_id, 'write')) with check (can_access_profile(profile_id, 'write'));

create policy devices_own on devices for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy alerts_own_read on outbound_alerts for select using (user_id = auth.uid());
create policy subs_own_read on subscriptions for select using (user_id = auth.uid());
create policy audit_read on audit_log for select using (can_access_profile(profile_id, 'write'));
-- no insert/update/delete policies on outbound_alerts, subscriptions, audit_log:
-- only server code with the service role writes them.

-- ---------------------------------------------------------------- report query (S12)
-- Adherence for a profile over a period. Called as rpc('adherence', ...).
create or replace function adherence(p_profile uuid, p_from timestamptz, p_to timestamptz,
                                     p_meds uuid[] default null)
returns table (taken bigint, missed bigint, skipped bigint, pct numeric)
language sql stable security invoker as $$
  select count(*) filter (where status = 'taken'),
         count(*) filter (where status = 'missed'),
         count(*) filter (where status = 'skipped'),
         round(100.0 * count(*) filter (where status = 'taken')
               / nullif(count(*) filter (where status in ('taken','missed','skipped')), 0), 1)
  from dose_events
  where profile_id = p_profile
    and scheduled_at >= p_from and scheduled_at < p_to
    and (p_meds is null or medication_id = any(p_meds));
$$;
