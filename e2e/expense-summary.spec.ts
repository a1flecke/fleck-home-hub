// e2e-isolation: fresh-households
import { expect, test } from '@playwright/test';
import { settle } from './support/navigation';
import { freshHousehold, signInAs } from './support/households';

const familyHousehold = () =>
  freshHousehold({
    name: 'Expense Summary Family',
    members: [
      { name: 'Dana Parent', role: 'parent' }
    ]
  });

test('expenses page displays category breakdown and monthly cash-flow summary across 90 days', async ({ page }) => {
  const household = await familyHousehold();
  await signInAs(page, household.members['Dana Parent']);

  const origin = 'http://127.0.0.1:4173';
  const createBill = async (fields: Record<string, string>) => {
    const res = await page.request.post('/expenses?/save', { form: fields, headers: { origin } });
    expect(await res.json()).toMatchObject({ type: 'redirect', status: 303 });
  };

  await createBill({ title: 'Electric', amount: '120.00', dueDate: '2099-04-05', cadence: 'monthly', payee: 'Power Co', category: 'Utilities', notes: '' });
  await createBill({ title: 'Mortgage', amount: '1500.00', dueDate: '2099-04-01', cadence: 'once', payee: 'Bank', category: 'Housing', notes: '' });
  await createBill({ title: 'Lawn mowing', amount: '60.00', dueDate: '2099-05-10', cadence: 'once', payee: '', category: '', notes: '' });

  await page.goto('/expenses?date=2099-04-01&days=90');

  const categorySection = page.locator('section[aria-labelledby="category-breakdown"]');
  await expect(categorySection).toBeVisible();
  await expect(categorySection).toContainText('Housing (1)');
  await expect(categorySection).toContainText('$0.00 / $1,500.00');
  await expect(categorySection).toContainText('Utilities (3)');
  await expect(categorySection).toContainText('$0.00 / $360.00');
  await expect(categorySection).toContainText('Uncategorized (1)');
  await expect(categorySection).toContainText('$0.00 / $60.00');

  const monthlySection = page.locator('section[aria-labelledby="monthly-summary"]');
  await expect(monthlySection).toBeVisible();
  await expect(monthlySection).toContainText('April 2099 (2 bills)');
  await expect(monthlySection).toContainText('$1,620.00 planned');
  await expect(monthlySection).toContainText('May 2099 (2 bills)');
  await expect(monthlySection).toContainText('$180.00 planned');
  await expect(monthlySection).toContainText('June 2099 (1 bill)');
  await expect(monthlySection).toContainText('$120.00 planned');

  // Switch back to 30 days via GET form and verify summary narrows to April only
  await page.getByRole('form', { name: 'Expense date range' }).locator('select[name="days"]').selectOption('30');
  await page.getByRole('button', { name: 'Show expenses' }).click();
  await settle(page);
  await expect(monthlySection).toContainText('April 2099 (2 bills)');
  await expect(monthlySection).not.toContainText('May 2099');
});
