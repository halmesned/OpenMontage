// RevenueCat webhook -> subscriptions table. Pure logic, unit-tested.
// Docs: RevenueCat "Webhooks" (event types and fields). The app must call Purchases.logIn(<our user id>)
// so app_user_id is our auth user id.
import { z } from 'zod';

export const eventSchema = z.object({
  api_version: z.string().optional(),
  event: z.object({
    id: z.string().min(1),
    type: z.string(),
    app_user_id: z.string(),
    product_id: z.string().optional().nullable(),
    entitlement_ids: z.array(z.string()).optional().nullable(),
    store: z.string().optional().nullable(),
    expiration_at_ms: z.number().optional().nullable(),
    event_timestamp_ms: z.number(),
    price_in_purchased_currency: z.number().optional().nullable(),
    currency: z.string().optional().nullable(),
  }),
});
export type RcEvent = z.infer<typeof eventSchema>['event'];

export interface SubscriptionRow {
  user_id: string; entitlement: 'free' | 'premium' | 'family'; store: string | null; product_id: string | null;
  status: 'active' | 'in_grace' | 'expired' | 'cancelled' | 'billing_issue'; current_period_end: string | null;
  price_cents: number | null; currency: string | null; last_event_id: string; last_event_at: string;
}
export interface SubscriptionStore {
  get(userId: string): Promise<{ last_event_id: string | null; last_event_at: string | null; entitlement: string } | null>;
  upsert(row: SubscriptionRow): Promise<void>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Constant-time compare of the Authorization header with the configured secret. */
export function authorised(header: string | null, secret: string): boolean {
  const want = `Bearer ${secret}`;
  if (!header || !secret || header.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= header.charCodeAt(i) ^ want.charCodeAt(i);
  return diff === 0;
}

function mapStore(s: string | null | undefined): string | null {
  if (s === 'APP_STORE' || s === 'MAC_APP_STORE') return 'app_store';
  if (s === 'PLAY_STORE') return 'play_store';
  if (s === 'STRIPE') return 'stripe';
  if (s === 'PROMOTIONAL') return 'promo';
  return null;
}

export function toRow(e: RcEvent, prev: { entitlement: string } | null): SubscriptionRow | null {
  const ent: SubscriptionRow['entitlement'] = e.entitlement_ids?.includes('family') ? 'family' : e.entitlement_ids?.includes('premium') ? 'premium' : (prev?.entitlement as SubscriptionRow['entitlement']) ?? 'premium';
  const status: SubscriptionRow['status'] | null =
    ['INITIAL_PURCHASE', 'RENEWAL', 'UNCANCELLATION', 'PRODUCT_CHANGE', 'NON_RENEWING_PURCHASE', 'SUBSCRIPTION_EXTENDED', 'TEMPORARY_ENTITLEMENT_GRANT'].includes(e.type) ? 'active'
    : e.type === 'CANCELLATION' ? 'cancelled' // still entitled until current_period_end
    : e.type === 'EXPIRATION' ? 'expired'
    : e.type === 'BILLING_ISSUE' ? 'billing_issue'
    : null; // TEST, TRANSFER, SUBSCRIBER_ALIAS, ...: nothing to store
  if (!status) return null;
  return {
    user_id: e.app_user_id,
    entitlement: status === 'expired' ? 'free' : ent,
    store: mapStore(e.store), product_id: e.product_id ?? null, status,
    current_period_end: e.expiration_at_ms ? new Date(e.expiration_at_ms).toISOString() : null,
    price_cents: e.price_in_purchased_currency != null ? Math.round(e.price_in_purchased_currency * 100) : null,
    currency: e.currency ?? null, last_event_id: e.id, last_event_at: new Date(e.event_timestamp_ms).toISOString(),
  };
}

export async function handleRevenueCat(req: { authorization: string | null; body: unknown }, secret: string, store: SubscriptionStore): Promise<{ status: number; body: string }> {
  if (!authorised(req.authorization, secret)) return { status: 401, body: 'unauthorised' };
  const parsed = eventSchema.safeParse(req.body);
  if (!parsed.success) return { status: 400, body: 'bad payload' };
  const e = parsed.data.event;
  if (!UUID.test(e.app_user_id)) return { status: 200, body: 'ignored: anonymous or foreign user id' }; // 200 so RevenueCat stops retrying
  const prev = await store.get(e.app_user_id);
  if (prev?.last_event_id === e.id) return { status: 200, body: 'duplicate' };
  if (prev?.last_event_at && Date.parse(prev.last_event_at) > e.event_timestamp_ms) return { status: 200, body: 'stale' };
  const row = toRow(e, prev);
  if (!row) return { status: 200, body: `ignored: ${e.type}` };
  await store.upsert(row);
  return { status: 200, body: 'ok' };
}
