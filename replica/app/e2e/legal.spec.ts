// Consent at sign-up, the two legal pages, and the PDPL right to a copy of your data.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { addMed, axe, guard, signIn } from './helpers';

test('L-N1 sign-up needs consent', async ({ page }) => {
  const g = guard(page);
  await page.goto('/');
  await page.getByLabel('اسمك').fill('سارة');
  await page.getByRole('button', { name: 'ابدأ' }).click();
  await expect(page.getByText('يلزم موافقتك للمتابعة')).toBeVisible();
  await expect(page.getByText('لا أدوية اليوم')).toHaveCount(0);
  await axe(page);
  g.check();
});

for (const [doc, title, link] of [['privacy', 'سياسة الخصوصية', 'سياسة الخصوصية'], ['terms', 'شروط الاستخدام', 'شروط الاستخدام']] as const) {
  test(`L-H1 ${doc} page opens from sign-in, without an account`, async ({ page }) => {
    const g = guard(page);
    await page.goto('/');
    await page.getByRole('button', { name: link }).click();
    await expect(page.getByRole('heading', { name: title }).filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByText('REVIEW')).toHaveCount(0); // the reviewer note is stripped
    await axe(page);
    g.check();
  });
}

test('L-H2 the terms say it is not medical advice and give the emergency numbers', async ({ page }) => {
  await page.goto('/legal/terms');
  await expect(page.getByText(/٩٩٧/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'التطبيق ليس نصيحة طبية' })).toBeVisible();
});

test('L-H3 download a copy of my data (PDPL access right)', async ({ page }) => {
  const g = guard(page);
  await signIn(page);
  await addMed(page, { name: 'دواء للتصدير', times: ['23:59'] });
  await page.getByRole('tab', { name: 'حسابي' }).click();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'تنزيل نسخة من بياناتي' }).click()]);
  const json = JSON.parse(readFileSync(await dl.path(), 'utf-8'));
  expect(json.medications.map((m: { name: string }) => m.name)).toContain('دواء للتصدير');
  await expect(page.getByText('جُهّز ملف بياناتك')).toBeVisible();
  g.check();
});
