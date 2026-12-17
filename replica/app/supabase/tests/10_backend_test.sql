-- Backend tests. Run by run.sh against a fresh database. Any failed assertion stops the run.
\set ON_ERROR_STOP 1
create or replace function pg_temp.check(cond boolean, msg text) returns void language plpgsql as
$$ begin if not coalesce(cond, false) then raise exception 'FAIL: %', msg; end if; raise notice 'ok: %', msg; end $$;
create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as
$$ begin perform set_config('request.jwt.claim.sub', coalesce(u::text, ''), false); end $$;

-- users: A (patient), B (caregiver), C (stranger)
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a@example.test', '{"display_name":"سارة","timezone":"Asia/Riyadh"}'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'b@example.test', '{"display_name":"نورة"}'),
  ('cccccccc-0000-0000-0000-000000000003', 'c@example.test', '{"timezone":"Not/AZone"}');

select pg_temp.check((select count(*) from app_users) = 3, 'sign-up trigger creates app_users');
select pg_temp.check((select count(*) from profiles where relation = 'self') = 3, 'sign-up trigger creates a self profile');
select pg_temp.check((select timezone from profiles where owner_user_id = 'cccccccc-0000-0000-0000-000000000003') = 'Asia/Riyadh', 'invalid time zone falls back to Asia/Riyadh');

-- time zones: same answers as app/src/domain/schedule.test.ts
select pg_temp.check(zoned_to_utc('2026-12-17', '08:00', 'Asia/Riyadh') = '2026-12-17 05:00+00', 'Riyadh 08:00 = 05:00 UTC');
select pg_temp.check(zoned_to_utc('2026-03-08', '02:30', 'America/New_York') = '2026-03-08 07:00+00', 'DST gap 02:30 -> 03:00 local');
select pg_temp.check(zoned_to_utc('2026-11-01', '01:30', 'America/New_York') = '2026-11-01 05:30+00', 'DST overlap -> first 01:30');

-- A adds a medication with two times: 2 hours ago and in 1 hour (Riyadh wall clock)
grant execute on function pg_temp.check(boolean, text), pg_temp.as_user(uuid) to authenticated;
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
insert into medications (id, profile_id, name, stock_qty, refill_threshold)
  select '11111111-0000-0000-0000-000000000001', id, 'سيمفاستاتين', 6, 5 from profiles where relation = 'self';
insert into schedules (id, medication_id, kind, times, start_date, timezone)
  values ('22222222-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'daily',
          array[to_char((now() at time zone 'Asia/Riyadh') - interval '2 hours', 'HH24:MI')::time,
                to_char((now() at time zone 'Asia/Riyadh') + interval '1 hour', 'HH24:MI')::time],
          ((now() at time zone 'Asia/Riyadh') - interval '1 day')::date, 'Asia/Riyadh');
select pg_temp.check((select count(*) from medications) = 1, 'owner sees own medication');
reset role;

-- jobs run as the database owner (pg_cron)
select pg_temp.check(materialise_doses(interval '3 hours') = 1, 'materialise creates the upcoming dose');
select materialise_doses(interval '48 hours');
select pg_temp.check(materialise_doses(interval '48 hours') = 0, 'materialise is idempotent');

-- the dose 2 hours ago was never materialised (window starts 1h back); the device logs it as taken offline
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select log_dose('33333333-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000001',
  zoned_to_utc(((now() at time zone 'Asia/Riyadh') - interval '2 hours')::date, to_char((now() at time zone 'Asia/Riyadh') - interval '2 hours', 'HH24:MI')::time, 'Asia/Riyadh'),
  'taken', now(), null, 1);
select pg_temp.check((select stock_qty from medications) = 5, 'taking a dose lowers stock');
-- the upcoming (already materialised) dose logged from a second device with a different client id -> same row
select log_dose(gen_random_uuid(), '11111111-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000001',
  (select min(scheduled_at) from dose_events where scheduled_at > now()), 'skipped', null, null, 1);
select pg_temp.check((select count(*) from dose_events where scheduled_at > now() and scheduled_at < now() + interval '2 hours') = 1, 'logging a materialised slot updates it, no duplicate');
select pg_temp.check((select status from dose_events where scheduled_at > now() order by scheduled_at limit 1) = 'skipped', 'status is updated');
-- undo the taken dose gives stock back
select log_dose('33333333-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000001',
  (select scheduled_at from dose_events where id = '33333333-0000-0000-0000-000000000001'), 'pending', null, null, 1);
select pg_temp.check((select stock_qty from medications) = 6, 'undo gives stock back');
do $$ begin
  perform log_dose(gen_random_uuid(), '11111111-0000-0000-0000-000000000001', null, null, 'missed', null, null, 1);
  raise exception 'FAIL: client may not set missed';
exception when sqlstate '22023' then raise notice 'ok: client cannot set status missed';
end $$;

-- invites: A invites B as caregiver
select create_invite((select id from profiles where relation = 'self'), 'caregiver') as tok \gset
select pg_temp.check(length(:'tok') >= 32, 'invite token returned');
select pg_temp.check((select token_hash from invites) <> :'tok', 'only the hash is stored');
do $$ begin perform accept_invite('wrong-token'); raise exception 'FAIL: bad token accepted';
exception when sqlstate 'P0002' then raise notice 'ok: bad token rejected'; end $$;

select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002');
do $$ begin perform create_invite((select id from profiles where owner_user_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 'manager');
  raise exception 'FAIL: non-owner created an invite';
exception when sqlstate '42501' then raise notice 'ok: only the owner can invite'; end $$;
select accept_invite(:'tok');
select pg_temp.check((select count(*) from profile_members) = 1, 'caregiver joined');
update profile_members set alert_delay_minutes = 0;  -- B cannot change it (owner-only policy): checked below
select pg_temp.check((select alert_delay_minutes from profile_members) = 30, 'caregiver cannot change their own alert settings');
select pg_temp.check((select count(*) from medications) = 0, 'alerts-only caregiver sees no medications');
select pg_temp.check((select count(*) from dose_events) = 0, 'alerts-only caregiver sees no doses');
select pg_temp.check((select count(*) from profiles where owner_user_id = 'aaaaaaaa-0000-0000-0000-000000000001') = 1, 'caregiver sees the patient profile name');
do $$ begin perform log_dose(gen_random_uuid(), '11111111-0000-0000-0000-000000000001', null, null, 'taken', now(), null, 1);
  raise exception 'FAIL: caregiver logged a dose';
exception when sqlstate 'P0002' then raise notice 'ok: caregiver cannot log a dose (medication not visible)'; end $$;
do $$ begin perform list_members((select id from profiles where owner_user_id = 'aaaaaaaa-0000-0000-0000-000000000001'));
  raise exception 'FAIL: caregiver listed members';
exception when sqlstate '42501' then raise notice 'ok: only the owner lists caregivers'; end $$;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.check((select display_name from list_members((select id from profiles where owner_user_id = 'aaaaaaaa-0000-0000-0000-000000000001'))) = 'نورة', 'owner sees the caregiver name');
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002');

-- stranger C
select pg_temp.as_user('cccccccc-0000-0000-0000-000000000003');
select pg_temp.check((select count(*) from medications) + (select count(*) from dose_events) + (select count(*) from schedules) + (select count(*) from invites) = 0, 'stranger sees nothing');
do $$ begin
  insert into medications (profile_id, name) select id, 'x' from profiles where owner_user_id = 'aaaaaaaa-0000-0000-0000-000000000001';
  if found then raise exception 'FAIL: stranger inserted'; end if;
  raise notice 'ok: stranger cannot see the profile to insert into it';
exception when insufficient_privilege then raise notice 'ok: stranger insert blocked by RLS'; end $$;
do $$ begin perform accept_invite('anything'); raise exception 'FAIL';
exception when sqlstate 'P0002' then raise notice 'ok: used/unknown invite rejected'; end $$;
reset role;

-- missed-dose detection and alerts (owner sets delay 0)
update profile_members set alert_delay_minutes = 0;
select pg_temp.check(detect_missed() = 1, 'the unlogged dose 2h ago is missed and one alert is queued');
select pg_temp.check((select count(*) from dose_events where status = 'missed') = 1, 'dose marked missed');
select pg_temp.check(detect_missed() = 0, 'detect_missed is idempotent (no duplicate alert)');
select pg_temp.check((select user_id from outbound_alerts where kind = 'missed_dose') = 'bbbbbbbb-0000-0000-0000-000000000002', 'alert goes to the caregiver');
select pg_temp.check((select count(*) from alert_queue where kind = 'missed_dose' and patient_name = 'سارة' and email = 'b@example.test') = 1, 'alert_queue gives the sender name and email only');
select pg_temp.check(refill_low() = 0, 'no refill alert above threshold');
update medications set stock_qty = 2;
select pg_temp.check(refill_low() = 1, 'refill alert when stock <= threshold');
select pg_temp.check(refill_low() = 0, 'refill alert once per refill cycle');

-- editing a schedule drops future untouched pending rows, keeps logged history
insert into dose_events (medication_id, schedule_id, profile_id, scheduled_at, status, qty)
select medication_id, id, (select profile_id from medications m where m.id = medication_id), now() + interval '5 hours', 'pending', 1 from schedules limit 1;
insert into dose_events (medication_id, schedule_id, profile_id, scheduled_at, status, actual_at, qty)
select medication_id, id, (select profile_id from medications m where m.id = medication_id), now() + interval '6 hours', 'taken', now(), 1 from schedules limit 1;
update schedules set times = array['09:30'::time];
select pg_temp.check((select count(*) from dose_events where scheduled_at > now() and status = 'pending') = 0, 'schedule edit drops stale future pending doses');
select pg_temp.check((select count(*) from dose_events where scheduled_at > now() and status = 'taken') = 1, 'schedule edit keeps logged doses');
delete from dose_events where scheduled_at > now();
update medications set stock_qty = stock_qty; -- status unchanged: trigger must not fire
select pg_temp.check(materialise_doses() > 0, 'materialise fills the new plan after an edit');
update medications set status = 'paused';
select pg_temp.check((select count(*) from dose_events where scheduled_at > now() and status = 'pending') = 0, 'pausing a medication drops its future pending doses');
update medications set status = 'active';
delete from dose_events where scheduled_at > now();

update medications set stock_qty = 5;
insert into refill_events (medication_id, profile_id, qty_added) select id, profile_id, 30 from medications;
select pg_temp.check((select stock_qty from medications) = 35, 'a refill adds to the stock (refill_stock trigger)');

-- retention (privacy policy section 7)
insert into audit_log (profile_id, action, entity, at) select id, 'test', 'test', now() - interval '400 days' from profiles limit 1;
update outbound_alerts set status = 'sent', sent_at = now() - interval '100 days' where id = (select id from outbound_alerts limit 1);
select pg_temp.check(purge_old() >= 2, 'purge_old removes old alerts and audit rows');
select pg_temp.check((select count(*) from audit_log where at < now() - interval '365 days') = 0, 'no audit row older than a year');
select pg_temp.check((select count(*) from outbound_alerts where status <> 'queued' and sent_at < now() - interval '90 days') = 0, 'no sent alert older than 90 days');

-- devices
set role authenticated;
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002');
select register_device('tok-1', 'ios', 'Asia/Riyadh');
select pg_temp.as_user('cccccccc-0000-0000-0000-000000000003');
select register_device('tok-1', 'ios', 'Asia/Dubai');
reset role;
select pg_temp.check((select user_id from devices where push_token = 'tok-1') = 'cccccccc-0000-0000-0000-000000000003', 'a push token moves to the new owner of the phone');

-- export and delete
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.check(jsonb_array_length(export_my_data()->'medications') = 1, 'export includes my medications');
select pg_temp.check((select count(*) from audit_log) > 0, 'owner can read the audit log of their profile');
select delete_my_account();
reset role;
select pg_temp.check((select count(*) from auth.users where id = 'aaaaaaaa-0000-0000-0000-000000000001') = 0, 'auth user deleted');
select pg_temp.check((select count(*) from medications) + (select count(*) from dose_events) + (select count(*) from profile_members)
  + (select count(*) from invites) + (select count(*) from outbound_alerts where profile_id is not null) = 0, 'every row of the deleted account is gone');
select pg_temp.check((select count(*) from app_users) = 2, 'other accounts untouched');
\echo ALL BACKEND TESTS PASSED
