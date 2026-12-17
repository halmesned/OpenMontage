// F04 refill, F05 report with filters, F06 caregivers (local mode), account.
import { test, expect } from '@playwright/test';
import { addMed, axe, guard, riyadh, signIn } from './helpers';

test('F04-H1 low stock warning, refill adds to stock', async ({ page }) => {
  const g = guard(page);
  await signIn(page);
  await addMed(page, { name: 'ليفوثيروكسين', times: ['23:55'], stock: '3', threshold: '5' });
  await page.getByRole('tab', { name: 'أدويتي' }).click();
  await page.getByRole('button', { name: /^ليفوثيروكسين/ }).click();
  await expect(page.getByText('المخزون منخفض')).toBeVisible();
  await page.getByRole('button', { name: 'إعادة تعبئة' }).click();
  await page.getByLabel('كم حبة أضفت؟').fill('٣٠');
  await page.getByRole('button', { name: 'إضافة للمخزون' }).click();
  await expect(page.getByText('المخزون الآن ٣٣')).toBeVisible();
  await expect(page.getByText('المخزون منخفض')).toHaveCount(0);
  await axe(page);
  g.check();
});

test('F04-E1 refill rejects zero', async ({ page }) => {
  const g = guard(page);
  await signIn(page);
  await addMed(page, { name: 'ج', times: ['23:55'] });
  await page.getByRole('tab', { name: 'أدويتي' }).click();
  await page.getByRole('button', { name: /^ج يوميًا/ }).click();
  await page.getByRole('button', { name: 'إعادة تعبئة' }).click();
  await page.getByLabel('كم حبة أضفت؟').fill('0');
  await page.getByRole('button', { name: 'إضافة للمخزون' }).click();
  await expect(page.getByText('أدخل رقمًا أكبر من صفر')).toBeVisible();
  g.check();
});

test('F05-H1 report: period and medication filters', async ({ page }) => {
  const g = guard(page);
  await signIn(page);
  await addMed(page, { name: 'دواء س', times: [riyadh(-3)] });
  await addMed(page, { name: 'دواء ص', times: [riyadh(-2)] });
  await page.getByRole('button', { name: /دواء س، الآن/ }).click();
  await page.getByRole('button', { name: /تسجيل جرعة دواء س/ }).click();
  await page.getByRole('button', { name: /دواء ص، الآن/ }).click();
  await page.getByRole('button', { name: 'تخطٍّ' }).click();
  await page.getByRole('tab', { name: 'التقارير' }).click();
  await expect(page.getByText('آخر ٧ أيام').first()).toBeVisible();
  await expect(page.getByText('٥٠٪')).toBeVisible(); // 1 taken, 1 skipped
  await page.getByRole('radio', { name: 'دواء س' }).click();
  await expect(page.getByText('١٠٠٪')).toBeVisible();
  await page.getByRole('radio', { name: 'آخر ٣٠ يومًا' }).click();
  await expect(page.getByText('آخر ٣٠ يومًا').nth(1)).toBeVisible();
  await axe(page);
  g.check();
});

test('F05-E1 report with no data', async ({ page }) => {
  const g = guard(page);
  await signIn(page);
  await page.getByRole('tab', { name: 'التقارير' }).click();
  await expect(page.getByText('لا جرعات مسجلة في هذه الفترة بعد')).toBeVisible();
  g.check();
});

test('F06-N1 caregivers need an account: local mode explains it', async ({ page }) => {
  const g = guard(page);
  await signIn(page);
  await page.getByRole('tab', { name: 'حسابي' }).click();
  await page.getByRole('link', { name: 'المرافقون' }).click();
  await expect(page.getByText(/يحتاجون حسابًا بالبريد/)).toBeVisible();
  await axe(page);
  g.check();
});

test('tabs are اليوم / أدويتي / التقارير / حسابي (not the original’s set)', async ({ page }) => {
  const g = guard(page);
  await signIn(page);
  const names = await page.getByRole('tab').allTextContents();
  expect(names.map((n) => n.trim())).toEqual(['اليوم', 'أدويتي', 'التقارير', 'حسابي']);
  // right-to-left: the first tab sits on the right (bug B07)
  expect(await page.evaluate(() => [document.documentElement.dir, document.documentElement.lang])).toEqual(['rtl', 'ar']);
  const first = await page.getByRole('tab', { name: 'اليوم' }).boundingBox();
  const last = await page.getByRole('tab', { name: 'حسابي' }).boundingBox();
  expect(first!.x).toBeGreaterThan(last!.x);
  await axe(page);
  g.check();
});

test('account delete wipes local data', async ({ page }) => {
  const g = guard(page);
  await signIn(page);
  await addMed(page, { name: 'د', times: ['23:55'] });
  await page.getByRole('tab', { name: 'حسابي' }).click();
  await page.getByRole('button', { name: 'حذف الحساب وكل البيانات' }).click();
  await page.getByRole('button', { name: 'نعم، احذف نهائيًا' }).click();
  await expect(page.getByText('أهلًا بك')).toBeVisible();
  await page.reload();
  await expect(page.getByText('أهلًا بك')).toBeVisible();
  g.check();
});
