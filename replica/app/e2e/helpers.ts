import { expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** Fails the test on any console error, page error or 5xx. Call first in every test. */
export function guard(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('response', (r) => { if (r.status() >= 500) errors.push(`${r.status()} ${r.url()}`); });
  return { check: () => expect(errors, errors.join('\n')).toEqual([]) };
}

/** Wall-clock HH:MM in Riyadh, offsetMin from now, rounded down to the time picker's 5-minute step. */
export function riyadh(offsetMin: number) {
  const step = 5 * 60e3;
  const d = new Date(Math.floor((Date.now() + 3 * 3600e3 + offsetMin * 60e3) / step) * step);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

const AR = (n: number) => String(n).replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[Number(x)]);

/** Sets dose time n (1-based) to "HH:MM" (minutes in 5-minute steps) through the time picker. */
export async function setTime(page: Page, n: number, hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number);
  const field = page.getByRole('button', { name: new RegExp(`^الجرعة ${AR(n)}: `) });
  // only one picker is open at a time; open this one unless adding it already did
  if ((await page.getByRole('radio', { name: 'صباحًا', exact: true }).count()) === 0) await field.click();
  await page.getByRole('radio', { name: h >= 12 ? 'مساءً' : 'صباحًا', exact: true }).click();
  await page.getByRole('radio', { name: `الساعة ${AR(h % 12 || 12)}`, exact: true }).click();
  await page.getByRole('radio', { name: `الدقيقة ${AR(m)}`, exact: true }).click();
  await field.click(); // close it
}

export async function signIn(page: Page, name = 'سارة') {
  await page.goto('/');
  await page.getByLabel('اسمك').fill(name);
  await page.getByRole('checkbox', { name: /أوافق على شروط الاستخدام/ }).click();
  await page.getByRole('button', { name: 'ابدأ' }).click();
  await expect(page.getByText('لا أدوية اليوم')).toBeVisible();
}

export async function addMed(page: Page, o: { name: string; times?: string[]; kind?: string; stock?: string; threshold?: string; weekdays?: string[]; everyN?: string }) {
  await page.goto('/med/new');
  await page.getByLabel('اسم الدواء').fill(o.name);
  if (o.kind) await page.getByRole('radio', { name: o.kind }).click();
  for (const d of o.weekdays ?? []) await page.getByRole('radio', { name: d }).click();
  if (o.everyN) await page.getByLabel('كل كم يوم؟').fill(o.everyN);
  const times = o.times ?? [];
  for (let i = 0; i < times.length; i++) {
    if (i > 0) await page.getByRole('button', { name: 'إضافة موعد' }).click();
    await setTime(page, i + 1, times[i]);
  }
  if (o.stock) await page.getByLabel('الكمية المتوفرة لديك (اختياري)').fill(o.stock);
  if (o.threshold) await page.getByLabel('نبّهني عندما يتبقى (اختياري)').fill(o.threshold);
  await page.getByRole('button', { name: 'حفظ الدواء' }).click();
}

/** WCAG 2 A/AA scan of the current screen. */
export async function axe(page: Page) {
  // @axe-core/playwright types its Page from its own playwright-core copy; the runtime object is the same.
  const r = await new AxeBuilder({ page: page as never }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.length} (${v.nodes[0]?.target})`)).toEqual([]);
}
