import { expect, test } from '@playwright/test';

test.describe('CareerPilot End-to-End Flows', () => {
  test('login page loads and navigates cleanly to register page', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();

    await page.getByRole('link', { name: 'Create an account' }).click();
    await expect(page).toHaveURL(/\/register/);
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  });

  test('admin can sign in with admin@gmail.com and access Admin Panel', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email address').fill('admin@gmail.com');
    await page.getByLabel('Password').fill('admin1234');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page).toHaveURL(/\/admin/);
    await expect(page.getByRole('heading', { name: 'Platform Admin Panel' })).toBeVisible();
  });

  test('new user can register and see the quick profile setup card with skip option', async ({
    page,
  }) => {
    const testEmail = `testuser_${Date.now()}@example.com`;
    await page.goto('/register');
    await page.getByLabel('Full name').fill('Test Seeker');
    await page.getByLabel('Email address').fill(testEmail);
    await page.getByLabel('Password', { exact: true }).fill('Password@123');
    await page.getByLabel('Confirm password').fill('Password@123');
    await page.getByRole('button', { name: 'Create account' }).click();

    // Lands on /setup-profile card
    await expect(page).toHaveURL(/\/setup-profile/);
    await expect(page.getByText('Complete your quick profile')).toBeVisible();

    // User can click "Skip for now" to reach Dashboard
    await page.getByRole('button', { name: 'Skip for now' }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText('Career Overview')).toBeVisible();
  });
});
