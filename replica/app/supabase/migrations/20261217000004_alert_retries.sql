-- Retries and a dead-letter state for outbound alerts; subscription event ordering.
alter table outbound_alerts add column attempts int not null default 0;
alter table outbound_alerts add column next_attempt_at timestamptz not null default now();
alter table outbound_alerts drop constraint outbound_alerts_status_check;
alter table outbound_alerts add constraint outbound_alerts_status_check check (status in ('queued','sent','failed','dead'));
drop index if exists queued_alerts;
create index queued_alerts on outbound_alerts (next_attempt_at) where status in ('queued','failed');
alter table subscriptions add column last_event_at timestamptz;

-- What the sender needs, without any health data: recipient channels and the patient's display name only.
create or replace view alert_queue with (security_invoker = true) as
select a.id, a.kind, a.channel, a.attempts, a.user_id, a.profile_id,
       p.name as patient_name, u.timezone as recipient_tz, u.locale as recipient_locale,
       (select coalesce(array_agg(d.push_token), '{}') from devices d where d.user_id = a.user_id) as push_tokens,
       (select au.email from auth.users au where au.id = a.user_id) as email
from outbound_alerts a
join app_users u on u.id = a.user_id
left join profiles p on p.id = a.profile_id
where a.status in ('queued','failed') and a.next_attempt_at <= now();
revoke all on alert_queue from public, anon, authenticated;
grant select on alert_queue to service_role;
