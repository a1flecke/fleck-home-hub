// e2e-isolation: fresh-households
import { expect, test } from '@playwright/test';
import { hydrated, settle } from './support/navigation';
import { freshHousehold, signInAs } from './support/households';

const familyHousehold = () =>
  freshHousehold({
    name: 'Recipe Box Family',
    members: [
      { name: 'Jamie Parent', role: 'parent' },
      { name: 'Taylor Kid', role: 'kid' }
    ]
  });

test('parent saves recipes with tags and meal types, filters them, schedules onto a day, and saves a meal to Recipe Box', async ({ page }) => {
  const household = await familyHousehold();
  await signInAs(page, household.members['Jamie Parent']);

  await page.goto('/meals?date=2099-06-10');
  await page.getByRole('link', { name: 'Recipe Box' }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Recipe Box', exact: true })).toBeVisible();

  // Add a Breakfast recipe with tags and private notes
  const addDisclosure = page.locator('details').filter({ has: page.getByText('Add a recipe', { exact: true }) });
  await addDisclosure.getByText('Add a recipe', { exact: true }).click();
  await addDisclosure.getByLabel('Recipe title').fill('Blueberry Pancakes');
  await addDisclosure.getByLabel('Meal type').selectOption('breakfast');
  await addDisclosure.getByLabel('Tags (optional, comma-separated)').fill('weekend, kid-friendly');
  await addDisclosure.getByLabel('Ingredients (one per line)').fill('2 cups flour\n1 cup blueberries');
  await addDisclosure.getByLabel('Private notes (optional)').fill('Parent-only secret note');
  await addDisclosure.getByRole('button', { name: 'Save recipe' }).click();
  await settle(page);

  await expect(page.getByRole('status')).toContainText('Recipe saved to your Recipe Box.');
  const pancakeCard = page.locator('section[aria-label="Saved recipes"] section').filter({ hasText: 'Blueberry Pancakes' });
  await expect(pancakeCard).toContainText('Breakfast');
  await expect(pancakeCard).toContainText('#weekend');

  // Filter by tag and verify it matches
  await page.getByRole('navigation', { name: 'Filter recipes by tag' }).getByRole('link', { name: '#weekend' }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Blueberry Pancakes', exact: true })).toBeVisible();

  // Schedule the recipe onto 2099-06-10
  await pancakeCard.getByText('Schedule this meal', { exact: true }).click();
  await pancakeCard.getByLabel('Date').fill('2099-06-10');
  await pancakeCard.getByRole('button', { name: 'Schedule meal' }).click();
  await settle(page);

  await expect(page).toHaveURL(/\/meals\?date=2099-06-10/);
  const daySection = page.locator('section[aria-label="Meals for 2099-06-10"]');
  await expect(daySection.getByRole('heading', { name: 'Blueberry Pancakes', exact: true })).toBeVisible();
  await expect(daySection).toContainText('Breakfast');

  // Plan a Lunch directly on /meals and save it to Recipe Box
  await hydrated(page);
  const addMeal = page.locator('#add-meal details');
  await addMeal.getByText('Add a meal', { exact: true }).click();
  await addMeal.getByLabel('Meal name').fill('Pesto Chicken Wrap');
  await addMeal.getByLabel('Date').fill('2099-06-10');
  await addMeal.getByLabel('Meal type').selectOption('lunch');
  await addMeal.getByRole('button', { name: 'Save meal' }).click();
  await settle(page);

  const wrapArticle = daySection.getByRole('article').filter({ hasText: 'Pesto Chicken Wrap' });
  await expect(wrapArticle).toContainText('Lunch');
  await wrapArticle.getByRole('button', { name: 'Save to Recipe Box' }).click();
  await settle(page);
  await expect(page.getByRole('status')).toContainText('Saved to Recipe Box.');

  await page.getByRole('link', { name: 'Recipe Box' }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Pesto Chicken Wrap', exact: true })).toBeVisible();
});

test('child can browse Recipe Box read-only without seeing private notes', async ({ page, browser }) => {
  const household = await familyHousehold();
  await signInAs(page, household.members['Jamie Parent']);

  await page.goto('/meals/recipes');
  const addDisclosure = page.locator('details').filter({ has: page.getByText('Add a recipe', { exact: true }) });
  await addDisclosure.getByText('Add a recipe', { exact: true }).click();
  await addDisclosure.getByLabel('Recipe title').fill('Taco Night');
  await addDisclosure.getByLabel('Private notes (optional)').fill('Hidden parent tip');
  await addDisclosure.getByRole('button', { name: 'Save recipe' }).click();
  await settle(page);

  const kidContext = await browser.newContext();
  const kidPage = await kidContext.newPage();
  try {
    await signInAs(kidPage, household.members['Taylor Kid']);
    await kidPage.goto('/meals/recipes');
    await expect(kidPage.getByRole('heading', { name: 'Taco Night', exact: true })).toBeVisible();
    await expect(kidPage.locator('main')).not.toContainText('Hidden parent tip');
    await expect(kidPage.getByText('Add a recipe', { exact: true })).toHaveCount(0);
  } finally {
    await kidContext.close();
  }
});
