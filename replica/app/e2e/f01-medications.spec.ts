// F01 add a medication (all schedule kinds), edit and delete it.
import { test, expect } from '@playwright/test';
import { addMed, axe, guard, setTime, signIn } from './helpers';

test.describe('F01 medications', () => {
  test('F01-H1 add a daily medication, it shows on Today and in أدويتي', async ({ page }) => {
    const g = guard(page);
    await signIn(page);
    await addMed(page, { name: 'ميتفورمين', times: ['23:55'] });
    await expect(page.getByRole('button', { name: /ميتفورمين/ })).toBeVisible();
    // saving returns to the existing tabs, it does not stack a second copy (bug B03)
    await expect(page.locator('[role="tablist"]')).toHaveCount(1); // hidden copies included
    await page.getByRole('tab', { name: 'أدويتي' }).click();
    await expect(page.getByText('يوميًا ١١:٥٥ م')).toBeVisible();
    await axe(page);
    g.check();
  });

  test('F01-E1 empty name shows an error; the time picker sets hour, minute and ص/م', async ({ page }) => {
    const g = guard(page);
    await signIn(page);
    await page.goto('/med/new');
    await page.getByRole('button', { name: 'حفظ الدواء' }).click();
    await expect(page.getByText('أدخل اسم الدواء')).toBeVisible();
    await setTime(page, 1, '19:35');
    await expect(page.getByRole('button', { name: 'الجرعة ١: ٧:٣٥ م' })).toBeVisible();
    await page.getByRole('button', { name: 'إضافة موعد' }).click();
    await expect(page.getByRole('button', { name: 'الجرعة ٢: ٧:٣٥ ص' })).toBeVisible(); // suggested 12 hours later
    await axe(page);
    await page.getByRole('button', { name: 'حذف الموعد' }).first().click();
    await expect(page.getByRole('button', { name: /^الجرعة ٢/ })).toHaveCount(0);
    g.check();
  });

  test('F01-E2 specific weekdays: needs a day, then saves with the day names', async ({ page }) => {
    const g = guard(page);
    await signIn(page);
    await page.goto('/med/new');
    await page.getByLabel('اسم الدواء').fill('فيتامين د');
    await page.getByRole('radio', { name: 'أيام محددة' }).click();
    await page.getByRole('button', { name: 'حفظ الدواء' }).click();
    await expect(page.getByText('اختر يومًا واحدًا على الأقل')).toBeVisible();
    await page.getByRole('radio', { name: 'الجمعة' }).click();
    await page.getByRole('button', { name: 'حفظ الدواء' }).click();
    await page.getByRole('tab', { name: 'أدويتي' }).click();
    await expect(page.getByText(/^الجمعة: /)).toBeVisible();
    g.check();
  });

  test('F01-E3 as needed: no times, logged from its page', async ({ page }) => {
    const g = guard(page);
    await signIn(page);
    await addMed(page, { name: 'باراسيتامول', kind: 'عند الحاجة', stock: '10' });
    await page.getByRole('tab', { name: 'أدويتي' }).click();
    await page.getByRole('button', { name: /^باراسيتامول/ }).click();
    await page.getByRole('button', { name: 'سجّل جرعة الآن' }).click();
    await expect(page.getByText('سُجّلت الجرعة')).toBeVisible();
    await page.reload();
    await expect(page.getByText(/^المخزون/).locator('..').getByText('٩')).toBeVisible();
    g.check();
  });

  test('F01-E4 very long name with emoji does not break the list', async ({ page }) => {
    const g = guard(page);
    await signIn(page);
    const long = 'دواء '.repeat(30) + '💊 é';
    await addMed(page, { name: long, times: ['23:50'] });
    await page.getByRole('tab', { name: 'أدويتي' }).click();
    const box = await page.getByText(long).first().boundingBox();
    expect(box!.width).toBeLessThanOrEqual(390);
    g.check();
  });

  test('F01-H2 edit keeps the medication, changes its schedule; delete needs two taps', async ({ page }) => {
    const g = guard(page);
    await signIn(page);
    await addMed(page, { name: 'أملوديبين', times: ['23:45'] });
    await page.getByRole('tab', { name: 'أدويتي' }).click();
    await page.getByRole('button', { name: /^أملوديبين/ }).click();
    // back arrow points right in Arabic and goes back (bug B08)
    const back = page.getByRole('button', { name: 'رجوع' }).filter({ visible: true });
    await expect(back).toBeVisible();
    const box = await back.boundingBox();
    expect(box!.x).toBeGreaterThan(390 / 2); // on the right edge
    await page.getByRole('button', { name: 'تعديل' }).click();
    await expect(page.getByLabel('اسم الدواء')).toHaveValue('أملوديبين');
    await page.getByRole('radio', { name: 'كل عدة أيام' }).click();
    await page.getByLabel('كل كم يوم؟').fill('٣');
    await page.getByRole('button', { name: 'حفظ التعديلات' }).click();
    await expect(page.getByText(/^كل ٣ أيام: /).filter({ visible: true })).toBeVisible();
    await axe(page);
    await page.getByRole('button', { name: 'حذف الدواء' }).click();
    await expect(page.getByText(/اضغط مرة أخرى للتأكيد/)).toBeVisible();
    await page.getByRole('button', { name: 'نعم، احذفه' }).click();
    await expect(page.getByText('لم تضف أدوية بعد')).toBeVisible();
    await expect(page.locator('[role="tablist"]')).toHaveCount(1); // B03: no second copy of the tabs
    g.check();
  });

  test('F01-N1 a deleted medication link shows not found', async ({ page }) => {
    const g = guard(page);
    await signIn(page);
    await page.goto('/med/00000000-0000-0000-0000-000000000000');
    await expect(page.getByText('لم نجد هذا الدواء. ربما حُذف.')).toBeVisible();
    g.check();
  });
});
