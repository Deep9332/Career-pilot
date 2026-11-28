import { expect, test } from '@playwright/test';

test.describe('CareerPilot End-to-End Flows', () => {
  test('demo user can sign in, view dashboard, update profile, browse jobs, and track application', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Demo User' }).click();
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText('Monthly Activity')).toBeVisible();

    await page.getByRole('link', { name: 'My Profile' }).click();
    await expect(page).toHaveURL(/\/profile/);
    await page.getByRole('button', { name: 'Save profile' }).click();
    await expect(page.getByText('Profile changes saved.')).toBeVisible();

    await page.getByRole('link', { name: 'Find Jobs' }).click();
    await expect(page).toHaveURL(/\/jobs/);

    await page.getByRole('link', { name: 'My Applications' }).click();
    await expect(page).toHaveURL(/\/applications/);
  });

  test('demo admin can sign in and access Admin Panel', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Demo Admin' }).click();
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page).toHaveURL(/\/admin/);
    await expect(page.getByText('Platform Admin Panel')).toBeVisible();
  });
});
