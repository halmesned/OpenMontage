// Sends queued alerts. Pure logic: the database and the providers are passed in, so it is unit-tested.
import { alertMessage, type AlertKind } from './messages.ts';

export interface QueuedAlert {
  id: string; kind: AlertKind; channel: 'push' | 'sms' | 'email'; attempts: number;
  patient_name: string | null; recipient_tz: string; push_tokens: string[]; email: string | null;
}
export interface AlertStore {
  fetchDue(limit: number): Promise<QueuedAlert[]>;
  markSent(id: string): Promise<void>;
  markFailed(id: string, attempts: number, error: string, nextAttemptAt: Date | null): Promise<void>; // null = dead letter
}
export interface PushSender { send(tokens: string[], title: string, body: string, data: Record<string, string>): Promise<void> }
export interface EmailSender { send(to: string, subject: string, text: string): Promise<void> }

export const MAX_ATTEMPTS = 5;
/** Refill reminders are not urgent: hold them outside 09:00-21:00 in the recipient's zone. Missed-dose alerts go any time. */
export function inQuietHours(kind: AlertKind, now: Date, tz: string): boolean {
  if (kind === 'missed_dose') return false;
  const h = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: tz }).format(now));
  return h < 9 || h >= 21;
}
export function backoff(attempts: number, now: Date): Date {
  return new Date(now.getTime() + Math.min(60, 2 ** attempts) * 60_000); // 2, 4, 8, 16, 32 min
}

export async function sendAlerts(deps: { store: AlertStore; push: PushSender; email: EmailSender | null; now?: Date; limit?: number }) {
  const now = deps.now ?? new Date();
  const due = await deps.store.fetchDue(deps.limit ?? 100);
  const result = { sent: 0, failed: 0, dead: 0, held: 0 };
  for (const a of due) {
    if (inQuietHours(a.kind, now, a.recipient_tz)) { result.held++; continue; }
    const msg = alertMessage(a.kind, a.patient_name);
    try {
      if (a.channel === 'push') {
        if (!a.push_tokens.length) throw new Error('no device registered');
        await deps.push.send(a.push_tokens, msg.title, msg.body, { alertId: a.id, kind: a.kind });
      } else if (a.channel === 'email') {
        if (!deps.email || !a.email) throw new Error('email not configured');
        await deps.email.send(a.email, msg.title, msg.body);
      } else {
        throw new Error('sms not implemented');
      }
      await deps.store.markSent(a.id);
      result.sent++;
    } catch (e) {
      const attempts = a.attempts + 1;
      const dead = attempts >= MAX_ATTEMPTS;
      await deps.store.markFailed(a.id, attempts, String((e as Error).message ?? e).slice(0, 500), dead ? null : backoff(attempts, now));
      if (dead) result.dead++; else result.failed++;
    }
  }
  return result;
}
