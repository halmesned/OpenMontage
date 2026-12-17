-- Schedules the jobs with pg_cron (available on Supabase, self-hosted included).
-- Skipped silently where pg_cron is not installed (local test databases).
-- send-alerts is an Edge Function: call it every minute with pg_net, or from an external scheduler
-- with the service-role key. See replica/backend.md.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('materialise-doses', '7 * * * *',   'select public.materialise_doses()');
    perform cron.schedule('detect-missed',     '*/5 * * * *', 'select public.detect_missed()');
    perform cron.schedule('refill-low',        '17 * * * *',  'select public.refill_low()');
    perform cron.schedule('expire-invites',    '23 3 * * *',  'select public.expire_invites()');
  else
    raise notice 'pg_cron not available: jobs not scheduled';
  end if;
end $$;
