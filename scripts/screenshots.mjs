import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chromium' });
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    locale: 'en-US',
  });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:1420');
  await page.getByRole('button', { name: 'Try JSON', exact: true }).click();
  await page.getByRole('button', { name: 'Run action', exact: false }).click();
  await page.getByTestId('output').waitFor();
  await page.getByRole('status').getByRole('button', { name: 'Close', exact: true }).click();
  await mkdir('docs/screenshots', { recursive: true });
  await page.screenshot({
    path: 'docs/screenshots/workspace-dark.png',
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Action library', exact: true }).click();
  await page.screenshot({
    path: 'docs/screenshots/library-dark.png',
    fullPage: true,
    animations: 'disabled',
  });
  await page.keyboard.press('Control+k');
  await page.getByRole('dialog').getByRole('textbox').fill('json');
  await page.screenshot({
    path: 'docs/screenshots/command-palette.png',
    fullPage: true,
    animations: 'disabled',
  });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Clipboard', exact: true }).click();
  await page.screenshot({
    path: 'docs/screenshots/clipboard-dark.png',
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('combobox', { name: 'Theme', exact: true }).selectOption('light');
  await page.getByRole('button', { name: 'Workspace', exact: true }).click();
  await page.screenshot({
    path: 'docs/screenshots/workspace-light.png',
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Workflows', exact: true }).click();
  await page.screenshot({
    path: 'docs/screenshots/workflows.png',
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Workspace', exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: 'docs/screenshots/workspace-mobile.png',
    fullPage: true,
    animations: 'disabled',
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('combobox', { name: 'Theme', exact: true }).selectOption('dark');
  await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('tr');
  await page.getByRole('button', { name: 'Çalışma alanı', exact: true }).click();
  await page.screenshot({
    path: 'docs/screenshots/workspace-tr.png',
    fullPage: true,
    animations: 'disabled',
  });
  await mkdir('artifacts', { recursive: true });
  await writeFile(
    'artifacts/browser-metrics.json',
    JSON.stringify(
      await page.evaluate(() => ({
        navigation: performance.getEntriesByType('navigation').map((n) => n.toJSON()),
        scope:
          'Local browser navigation timing, not desktop startup or idle resource measurements.',
      })),
      null,
      2,
    ),
  );
  console.log('Saved eight application screenshots.');
} finally {
  await browser.close();
}
