import { test, expect } from '@playwright/test';

test('landing page is public', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('live event');
    await expect(page.getByRole('link', { name: 'Create a workspace' })).toBeVisible();
});

test('the app requires a session', async ({ page }) => {
    const res = await page.request.get('/workspaces', { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    expect(res.headers()['location']).toContain('sign-in');
});
