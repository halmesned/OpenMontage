import { describe, expect, it } from 'vitest';
import { sendAlerts, inQuietHours, MAX_ATTEMPTS, type AlertStore, type QueuedAlert } from './sendAlerts';
import { handleRevenueCat, authorised, type SubscriptionStore } from './revenuecat';
import { alertMessage } from './messages';

const alert = (o: Partial<QueuedAlert> = {}): QueuedAlert => ({ id: 'a1', kind: 'missed_dose', channel: 'push', attempts: 0, patient_name: 'سارة', recipient_tz: 'Asia/Riyadh', push_tokens: ['t1'], email: null, ...o });
function memStore(items: QueuedAlert[]) {
  const log: string[] = [];
  const store: AlertStore = {
    async fetchDue() { return items; },
    async markSent(id) { log.push(`sent:${id}`); },
    async markFailed(id, n, _e, next) { log.push(`${next ? 'failed' : 'dead'}:${id}:${n}`); },
  };
  return { store, log };
}

describe('alert messages', () => {
  it('never include a drug name', () => {
    const m = alertMessage('missed_dose', 'سارة');
    expect(m.body).toContain('سارة');
    expect(alertMessage('refill_low', null).body).not.toMatch(/ملغ/);
  });
});

describe('sendAlerts', () => {
  const noon = new Date('2026-12-17T09:00:00Z'); // 12:00 Riyadh
  it('sends a missed-dose push and marks it sent', async () => {
    const { store, log } = memStore([alert()]);
    const sent: string[][] = [];
    const r = await sendAlerts({ store, push: { async send(t) { sent.push(t); } }, email: null, now: noon });
    expect(r.sent).toBe(1); expect(sent).toEqual([['t1']]); expect(log).toEqual(['sent:a1']);
  });
  it('retries with backoff, then dead-letters after the last attempt', async () => {
    const failing = { async send() { throw new Error('boom'); } };
    let m = memStore([alert({ attempts: 0 })]);
    expect((await sendAlerts({ store: m.store, push: failing, email: null, now: noon })).failed).toBe(1);
    expect(m.log).toEqual(['failed:a1:1']);
    m = memStore([alert({ attempts: MAX_ATTEMPTS - 1 })]);
    expect((await sendAlerts({ store: m.store, push: failing, email: null, now: noon })).dead).toBe(1);
  });
  it('fails cleanly when the user has no device', async () => {
    const m = memStore([alert({ push_tokens: [] })]);
    await sendAlerts({ store: m.store, push: { async send() {} }, email: null, now: noon });
    expect(m.log).toEqual(['failed:a1:1']);
  });
  it('holds refill reminders at night, never missed-dose alerts', () => {
    const night = new Date('2026-12-17T20:00:00Z'); // 23:00 Riyadh
    expect(inQuietHours('refill_low', night, 'Asia/Riyadh')).toBe(true);
    expect(inQuietHours('missed_dose', night, 'Asia/Riyadh')).toBe(false);
    expect(inQuietHours('refill_low', noon, 'Asia/Riyadh')).toBe(false);
  });
});

describe('revenuecat webhook', () => {
  const uid = '0b8f5a2e-4c1d-4e7a-9f3b-2a6c8d9e1f00';
  const ev = (o: Record<string, unknown> = {}) => ({ event: { id: 'e1', type: 'INITIAL_PURCHASE', app_user_id: uid, product_id: 'premium_monthly', entitlement_ids: ['premium'], store: 'APP_STORE', expiration_at_ms: Date.parse('2027-01-17T00:00:00Z'), event_timestamp_ms: Date.parse('2026-12-17T00:00:00Z'), price_in_purchased_currency: 19.99, currency: 'SAR', ...o } });
  function mem(): SubscriptionStore & { rows: Map<string, any> } {
    const rows = new Map<string, any>();
    return { rows, async get(u) { return rows.get(u) ?? null; }, async upsert(r) { rows.set(r.user_id, r); } };
  }
  it('rejects a wrong secret', async () => {
    expect((await handleRevenueCat({ authorization: 'Bearer nope', body: ev() }, 's3cret', mem())).status).toBe(401);
    expect(authorised('Bearer s3cret', 's3cret')).toBe(true);
    expect(authorised(null, 's3cret')).toBe(false);
  });
  it('stores a purchase and ignores the same event twice', async () => {
    const s = mem();
    expect((await handleRevenueCat({ authorization: 'Bearer s', body: ev() }, 's', s)).body).toBe('ok');
    expect(s.rows.get(uid)).toMatchObject({ entitlement: 'premium', status: 'active', store: 'app_store', price_cents: 1999, currency: 'SAR' });
    expect((await handleRevenueCat({ authorization: 'Bearer s', body: ev() }, 's', s)).body).toBe('duplicate');
  });
  it('ignores events older than the stored one, and expires to free', async () => {
    const s = mem();
    await handleRevenueCat({ authorization: 'Bearer s', body: ev({ id: 'e2', type: 'EXPIRATION', event_timestamp_ms: Date.parse('2027-02-01T00:00:00Z') }) }, 's', s);
    expect(s.rows.get(uid)).toMatchObject({ entitlement: 'free', status: 'expired' });
    expect((await handleRevenueCat({ authorization: 'Bearer s', body: ev({ id: 'e3', type: 'RENEWAL' }) }, 's', s)).body).toBe('stale');
  });
  it('rejects a bad payload and ignores anonymous ids', async () => {
    expect((await handleRevenueCat({ authorization: 'Bearer s', body: { nope: 1 } }, 's', mem())).status).toBe(400);
    expect((await handleRevenueCat({ authorization: 'Bearer s', body: ev({ app_user_id: '$RCAnonymousID:abc' }) }, 's', mem())).body).toMatch(/ignored/);
  });
});
