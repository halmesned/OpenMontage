// Called every minute by pg_cron (pg_net) or an external scheduler, with the service-role key.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { sendAlerts, type AlertStore, type QueuedAlert } from '../_shared/sendAlerts.ts';
import { expoPush, resendEmail } from '../_shared/providers.ts';

const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const cronSecret = Deno.env.get('CRON_SECRET') ?? '';

Deno.serve(async (req) => {
  if (req.method !== 'POST' || req.headers.get('x-cron-secret') !== cronSecret || !cronSecret) return new Response('forbidden', { status: 403 });
  const db = createClient(url, serviceKey, { auth: { persistSession: false } });
  const store: AlertStore = {
    async fetchDue(limit) {
      const { data, error } = await db.from('alert_queue').select('*').limit(limit);
      if (error) throw error;
      return data as QueuedAlert[];
    },
    async markSent(id) {
      const { error } = await db.from('outbound_alerts').update({ status: 'sent', sent_at: new Date().toISOString(), error: null }).eq('id', id);
      if (error) throw error;
    },
    async markFailed(id, attempts, err, next) {
      const { error } = await db.from('outbound_alerts').update({ status: next ? 'failed' : 'dead', attempts, error: err, next_attempt_at: (next ?? new Date()).toISOString() }).eq('id', id);
      if (error) throw error;
    },
  };
  const resendKey = Deno.env.get('RESEND_API_KEY');
  const result = await sendAlerts({
    store,
    push: expoPush(Deno.env.get('EXPO_ACCESS_TOKEN') ?? undefined),
    email: resendKey ? resendEmail(resendKey, Deno.env.get('EMAIL_FROM') ?? '') : null,
  });
  return Response.json(result);
});
