// Provider adapters (Deno / fetch). Keys come from the function's environment, never the app.
import type { EmailSender, PushSender } from './sendAlerts.ts';

/** Expo push service. Development default only: before launch replace it with direct APNs / FCM
 *  (architecture.md: one fewer intermediary). Payloads carry no health data either way. */
export function expoPush(accessToken?: string): PushSender {
  return {
    async send(tokens, title, body, data) {
      const res = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}) },
        body: JSON.stringify(tokens.map((to) => ({ to, title, body, data, sound: 'default', priority: 'high' }))),
      });
      if (!res.ok) throw new Error(`expo push ${res.status}`);
      const json = await res.json() as { data?: { status: string; message?: string }[] };
      const bad = json.data?.find((d) => d.status === 'error');
      if (bad) throw new Error(`expo push: ${bad.message ?? 'error'}`);
    },
  };
}

/** Resend transactional email from your own verified domain. */
export function resendEmail(apiKey: string, from: string): EmailSender {
  return {
    async send(to, subject, text) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ from, to, subject, text }),
      });
      if (!res.ok) throw new Error(`resend ${res.status}`);
    },
  };
}
