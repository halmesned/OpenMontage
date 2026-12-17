-- Retention, as promised in replica/legal/privacy-policy.md section 7. Runs daily.
--   alerts that were sent, failed or gave up: 90 days
--   invites no longer pending (accepted, revoked, expired): 30 days after they stop being pending
--   audit log: 365 days
-- Medications, schedules and dose history stay until the user deletes them or the account.
create or replace function purge_old() returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; k int;
begin
  delete from outbound_alerts where status <> 'queued' and coalesce(sent_at, updated_at) < now() - interval '90 days';
  get diagnostics k = row_count; n := n + k;
  delete from invites where status <> 'pending' and updated_at < now() - interval '30 days';
  get diagnostics k = row_count; n := n + k;
  delete from audit_log where at < now() - interval '365 days';
  get diagnostics k = row_count; n := n + k;
  return n;
end $$;
revoke execute on function purge_old() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('purge-old', '41 2 * * *', 'select public.purge_old()');
  end if;
end $$;
