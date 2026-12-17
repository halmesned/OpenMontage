import { createClient } from 'jsr:@supabase/supabase-js@2';
import { handleRevenueCat, type SubscriptionStore } from '../_shared/revenuecat.ts';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const secret = Deno.env.get('REVENUECAT_WEBHOOK_SECRET') ?? '';

const store: SubscriptionStore = {
  async get(userId) {
    const { data, error } = await db.from('subscriptions').select('last_event_id,last_event_at,entitlement').eq('user_id', userId).maybeSingle();
    if (error) throw error;
    return data;
  },
  async upsert(row) {
    const { error } = await db.from('subscriptions').upsert(row, { onConflict: 'user_id' });
    if (error) throw error;
  },
};

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  let body: unknown;
  try { body = await req.json(); } catch { return new Response('bad json', { status: 400 }); }
  const r = await handleRevenueCat({ authorization: req.headers.get('authorization'), body }, secret, store);
  return new Response(r.body, { status: r.status });
});
