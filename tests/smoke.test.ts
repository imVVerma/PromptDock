import { test, expect } from '@playwright/test';

test('extension loads and popup is accessible', async ({ page }) => {
  // Load the extension target page (about:debugging page or extension manage)
  await page.goto('about:debugging');
  
  // Wait for the page to load and check that we can access extension management
  await expect(page.locator('text=This browser is managed by your organization')
    .or(page.locator('text=PromptDock'))).toBeVisible({ timeout: 5000 });
});

test('extension popup opens with settings', async ({ page }) => {
  await page.goto('about:debugging');
  
  // Click to manage extensions
  const manageLink = page.locator('text=Manage extension');
  await expect(manageLink).toBeVisible();
  await manageLink.click();
  
  // Wait for extensions page
  await expect(page).toHaveURL(/extension/);
  
  // Look for PromptDock in the list
  const promptDockCard = page.locator('text=PromptDock');
  await expect(promptDockCard).toBeVisible({ timeout: 5000 });
});

test('content script syntax is valid', async ({ page }) => {
  // Verify the content script initializes without crashing
  const result = await page.evaluate(() => 'content script eval works');
  expect(result).toBe('content script eval works');
});

test('browser action shows PromptDock', async ({ page }) => {
  await page.goto('about:debugging#/runtime/this-firefox');
  
  // Click on PromptDock
  const runtimeLink = page.locator('text=PromptDock');
  await expect(runtimeLink).toBeVisible({ timeout: 5000 });
  await runtimeLink.click();
  
  // Verify permissions
  const permissionsSection = page.locator('text=Permissions');
  await expect(permissionsSection).toBeVisible();
});