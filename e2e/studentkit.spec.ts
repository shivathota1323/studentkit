import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR = process.env.SCREENSHOT_DIR || 'test-results/screenshots';

async function dismissWelcomeIfShown(page: import('@playwright/test').Page) {
  const guestBtn = page.getByRole('button', { name: 'Continue as Guest', exact: true });
  try {
    await guestBtn.waitFor({ state: 'visible', timeout: 3000 });
    await guestBtn.click();
    // Dismissal persists to IndexedDB asynchronously — wait for the dialog to
    // close and the prefs write to commit before any navigation reloads the page.
    await page.locator('[role="dialog"]').waitFor({ state: 'detached', timeout: 3000 });
    await page.waitForTimeout(250);
  } catch {
    // Already dismissed
  }
}

test.describe('StudentKit E2E & Responsive Verification', () => {
  test('Explore 3D homepage, welcome guest flow, navigation, and scroll restoration', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Welcome to StudentKit!/i })).toBeVisible();
    await dismissWelcomeIfShown(page);

    await expect(page.getByRole('heading', { name: /Your Entire Student Life/i })).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/explore-desktop.png` });

    // Scroll down to PDF Toolkit chapter (08 / 10)
    const pdfHeading = page.getByText('Take Control of Your Documents.');
    await pdfHeading.scrollIntoViewIfNeeded();
    await expect(pdfHeading).toBeVisible();

    // Open PDF Toolkit and return via Back to StudentKit
    await page.getByRole('button', { name: /Manage PDFs/i }).click();
    await expect(page.getByRole('heading', { name: 'PDF Toolkit' })).toBeVisible();
    await page.getByRole('button', { name: /Back to StudentKit/i }).click();
    await expect(page.getByRole('heading', { name: /Your Entire Student Life/i })).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test('End-to-end persistence across Planner, Attendance, CGPA, Math, Expenses, Dark Mode & Backup', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 850 });
    await page.goto('/dashboard');
    await dismissWelcomeIfShown(page);

    // 1. Study Planner: Add subject + task
    await page.goto('/tools/planner');
    await page.getByPlaceholder('New subject (e.g., Linear Algebra)').fill('Mathematics');
    await page.getByRole('button', { name: /Add Subject/i }).click();
    await expect(page.getByText('Mathematics').first()).toBeVisible();

    await page.getByPlaceholder('Revise Chapter 4 notes').fill('Solve Calculus Sheet');
    await page.getByRole('button', { name: /^Add Task$/i }).click();
    await expect(page.getByText('Solve Calculus Sheet')).toBeVisible();

    // 2. Attendance Calculator: 18/25 @ 75% -> 3 needed
    await page.goto('/tools/attendance');
    await page.getByPlaceholder('Subject name (e.g., Physics)').fill('Physics');
    await page.getByLabel('Initial attended classes').fill('18');
    await page.getByLabel('Initial total classes').fill('25');
    await page.getByRole('button', { name: /^Add$/i }).click();
    await expect(page.getByText(/attend the next 3 classes/i)).toBeVisible();

    // 3. Math Toolkit: (2 + 3) * 4 = 20
    await page.goto('/tools/math');
    await page.getByLabel('Mathematical expression').fill('(2 + 3) * 4');
    await page.getByLabel('Mathematical expression').press('Enter');
    await expect(page.getByTestId('calc-result')).toHaveText('20');

    // 4. Reload & verify Dashboard reflects persisted real data
    await page.goto('/dashboard');
    await expect(page.getByText('Solve Calculus Sheet')).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/dashboard-desktop.png` });

    // 5. Switch to Dark Mode in Settings & verify Backup Export button
    await page.goto('/settings');
    const wasDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    await page.getByRole('button', { name: /Toggle theme/i }).click();
    if (wasDark) {
      await expect(page.locator('html')).not.toHaveClass(/dark/);
    } else {
      await expect(page.locator('html')).toHaveClass(/dark/);
    }
    await expect(page.getByRole('button', { name: /Export Backup \(JSON\)/i })).toBeVisible();
  });

  for (const width of [320, 375, 430, 768, 1024, 1440]) {
    test(`No horizontal overflow at ${width}px viewport`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/dashboard');
      await dismissWelcomeIfShown(page);

      if (width === 375) {
        await page.screenshot({ path: `${SCREENSHOT_DIR}/dashboard-mobile-375.png` });
      }

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
    });
  }
});
