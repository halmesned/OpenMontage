// F02 take a dose, F03 skip / reschedule, undo.
import { test, expect } from '@playwright/test';
import { addMed, axe, guard, riyadh, signIn } from './helpers';

test.describe('F02/F03 dose card', () => {
  test('F02-H1 take a due dose from Today; stock goes down; undo restores it', async ({ page }) => {
    const g = guard(page);
    await signIn(page);
    await addMed(page, { name: 'أسبرين', times: [riyadh(-5)], stock: '20' });
    await page.getByRole('button', { name: /أسبرين، الآن/ }).click();
    await axe(page);
    await page.getByRole('button', { name: /تسجيل جرعة أسبرين/ }).click();
    await expect(page.getByRole('button', { name: /أسبرين، أُخذت/ })).toBeVisible();
    await page.getByRole('tab', { name: 'أدويتي' }).click();
    await expect(page.getByText(/المتبقي ١٩/)).toBeVisible();
    await page.getByRole('tab', { name: 'اليوم' }).click();
    await page.getByRole('button', { name: /أسبرين، أُخذت/ }).click();
    await page.getByRole('button', { name: 'تراجع' }).click();
    await page.getByRole('tab', { name: 'أدويتي' }).click();
    await expect(page.getByText(/المتبقي ٢٠/)).toBeVisible();
    g.check();
  });

  test('F02-E1 double tap on أُخذت logs once (stock -1, not -2)', async ({ page }) => {
    const g = guard(page);
    await signIn(page);
    await addMed(page, { name: 'وارفارين', times: [riyadh(-3)], stock: '10' });
    await page.getByRole('button', { name: /وارفارين، الآن/ }).click();
    const take = page.getByRole('button', { name: /تسجيل جرعة وارفارين/ });
    await take.dblclick();
    await page.getByRole('tab', { name: 'أدويتي' }).click();
    await expect(page.getByText(/المتبقي ٩/)).toBeVisible();
    g.check();
  });

  test('F03-H1 skip, and reschedule by 30 minutes', async ({ page }) => {
    const g = guard(page);
    await signIn(page);
    await addMed(page, { name: 'دواء أ', times: [riyadh(-6), riyadh(-1)] });
    await page.getByRole('button', { name: /دواء أ، الآن/ }).first().click();
    await page.getByRole('button', { name: 'تخطٍّ' }).click();
    await expect(page.getByRole('button', { name: /دواء أ، تخطّيتها/ })).toBeVisible();
    await page.getByRole('button', { name: /دواء أ، الآن/ }).click();
    await page.getByRole('button', { name: 'تأجيل' }).click();
    await page.getByRole('button', { name: 'بعد ٣٠ دقيقة' }).click();
    await expect(page.getByRole('button', { name: /دواء أ، مؤجّلة/ })).toBeVisible();
    g.check();
  });

  test('F02-E2 refresh keeps logged doses (local persistence)', async ({ page }) => {
    const g = guard(page);
    await signIn(page);
    await addMed(page, { name: 'ب', times: [riyadh(-4)] });
    await page.getByRole('button', { name: /ب، الآن/ }).click();
    await page.getByRole('button', { name: /تسجيل جرعة ب/ }).click();
    await page.reload();
    await expect(page.getByRole('button', { name: /ب، أُخذت/ })).toBeVisible();
    g.check();
  });
});
