import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'veloraq.state.v1',
      JSON.stringify({
        version: 1,
        settings: {
          theme: 'dark',
          language: 'en',
          clipboard: false,
          retention: 7,
          shortcut: 'CommandOrControl+Shift+Space',
          compact: false,
          actionKeys: {},
        },
        favorites: [],
        history: [],
        workflows: [],
        plugins: [],
        snippets: [],
        clips: [],
      }),
    );
  });
  await page.goto('/');
});
test('formats JSON, records metadata only, and does not make external requests', async ({
  page,
}) => {
  const external: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith('http://127.0.0.1:1420') && !r.url().startsWith('data:'))
      external.push(r.url());
  });
  await page.getByTestId('input').fill('{"secret-note":"local-only","x":1}');
  await page.getByRole('button', { name: 'Run action', exact: false }).click();
  await expect(page.getByTestId('output')).toHaveValue(
    '{\n  "secret-note": "local-only",\n  "x": 1\n}',
  );
  await page.getByRole('button', { name: 'Activity', exact: true }).click();
  await expect(page.locator('.history-list')).toContainText('Format JSON');
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('veloraq.state.v1')))
    .not.toContain('local-only');
  expect(external).toEqual([]);
});
test('fuzzy command palette works with keyboard', async ({ page }) => {
  await page.keyboard.press('Control+k');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('dialog').getByRole('textbox').fill('jsnf');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(page.getByLabel('Choose an action', { exact: true })).toHaveValue('json.format');
});
test('invalid input is reported without replacing output', async ({ page }) => {
  await page.getByTestId('input').fill('{bad');
  await page.getByRole('button', { name: 'Run action', exact: false }).click();
  await expect(page.locator('.toast[data-tone="error"]')).toBeVisible();
  await expect(page.getByTestId('output')).toHaveCount(0);
});
test('favorites and language/theme settings persist', async ({ page }) => {
  await page.getByRole('button', { name: 'Action library', exact: true }).click();
  await page.getByRole('button', { name: 'Toggle favorite: Format JSON', exact: true }).click();
  await page.getByRole('button', { name: 'Favorites', exact: false }).first().click();
  await expect(page.locator('.action-grid .action-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByLabel('Language', { exact: true }).selectOption('tr');
  await expect(page.getByRole('heading', { name: 'Ayarlar', exact: true, level: 1 })).toBeVisible();
  await page.getByRole('combobox', { name: 'Tema', exact: true }).selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem('veloraq.state.v1')!).settings.language),
    )
    .toBe('tr');
});
test('workflow preview uses the real engine', async ({ page }) => {
  await page.getByTestId('input').fill('{"name":"Ada"}');
  await page.getByRole('button', { name: 'Workflows', exact: true }).click();
  await page.getByRole('button', { name: 'Save workflow', exact: true }).click();
  await expect(page.locator('.saved-workflows')).toContainText('My workflow');
  await page.getByRole('button', { name: 'Preview workflow', exact: true }).click();
  await expect(page.getByTestId('output')).toHaveValue(/export type Root/);
});
test('local plugin requires approval and runs only declared transforms', async ({ page }) => {
  await page.getByTestId('input').fill(' hi\n hi ');
  await page.getByRole('button', { name: 'Extensions', exact: true }).click();
  page.on('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Install local manifest' }).click();
  await page.locator('input[type=file][accept]').setInputFiles('plugins/clean-lines/manifest.json');
  await expect(page.locator('.plugin-grid')).toContainText('Clean lines');
  await page.getByRole('button', { name: 'Clean & deduplicate' }).click();
  await expect(page.getByTestId('output')).toHaveValue('hi');
});
test('clipboard starts disabled and raw HTML is inert', async ({ page }) => {
  await page.getByRole('button', { name: 'Clipboard', exact: true }).click();
  await expect(page.getByLabel('Enable history')).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'Capture clipboard' })).toBeDisabled();
  await page.getByRole('button', { name: 'Workspace', exact: true }).click();
  await page.getByTestId('input').fill('<script>window.__bad=1</script>');
  await page.getByLabel('Choose an action', { exact: true }).selectOption('markdown.html');
  await page.getByRole('button', { name: 'Run action', exact: false }).click();
  await expect(page.getByTestId('output')).toHaveValue(/<script>/);
  expect(await page.evaluate(() => '__bad' in window)).toBe(false);
});
test('mobile navigation and editor fit without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId('input')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(
    await page
      .locator('.editor-panel .panel-header')
      .first()
      .evaluate((e) => e.clientHeight),
  ).toBeLessThanOrEqual(64);
  await page.getByRole('button', { name: 'Action library', exact: true }).click();
  await expect(page.locator('.action-grid')).toBeVisible();
});
test('regex worker is terminated on pathological input', async ({ page }) => {
  test.setTimeout(20_000);
  await page.getByTestId('input').fill('a'.repeat(5000) + '!');
  await page.getByRole('button', { name: 'Action library', exact: true }).click();
  await page.getByLabel('Pattern', { exact: true }).fill('(a+)+$');
  await page.getByRole('button', { name: 'Test expression' }).click();
  await expect(page.locator('.loading-skeleton')).toBeVisible();
  await expect(page.getByRole('status')).toContainText('timed out', { timeout: 12_000 });
  await expect(page.getByRole('button', { name: 'Run action', exact: false })).toBeEnabled();
});
test('core screens have no serious automated accessibility violations', async ({ page }) => {
  test.setTimeout(60_000);
  const screens = [
    'Workspace',
    'Action library',
    'Settings',
    'Workflows',
    'Extensions',
    'Clipboard',
  ];
  for (const theme of ['dark', 'light']) {
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.getByRole('combobox', { name: 'Theme', exact: true }).selectOption(theme);
    for (const screen of screens) {
      await page.getByRole('button', { name: screen, exact: true }).click();
      await page.locator('main').evaluate(async (element) => {
        await Promise.all(
          element
            .getAnimations({ subtree: true })
            .filter((animation) => animation.effect?.getTiming().iterations !== Infinity)
            .map((animation) => animation.finished.catch(() => {})),
        );
      });
      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze();
      expect(
        result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
        `${theme}: ${screen}`,
      ).toEqual([]);
    }
  }
});

test('copy feedback, tooltips and reduced motion work with the keyboard', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByTestId('input').fill('{"copy":"test"}');
  await page.getByRole('button', { name: 'Run action', exact: false }).click();
  await expect(page.getByTestId('output')).toHaveValue(/"copy": "test"/);
  await page.getByRole('button', { name: 'Copy', exact: true }).click();
  await expect(page.locator('.mini-button[data-copied="true"]')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('"copy": "test"');
  await page.keyboard.press('Tab');
  await page.getByRole('button', { name: 'Command menu', exact: true }).focus();
  await expect(page.getByRole('tooltip')).toHaveText('Command menu');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.keyboard.press('Control+k');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('textbox')).toBeFocused();
  expect(
    await page.getByRole('dialog').evaluate((e) => getComputedStyle(e).transitionDuration),
  ).toBe('0s');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
});
test('imports local text and exports a newly named result', async ({ page }) => {
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({
      name: 'sample.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"from":"file"}'),
    });
  await expect(page.getByTestId('input')).toHaveValue('{"from":"file"}');
  await page.getByRole('button', { name: 'Run action', exact: false }).click();
  await expect(page.getByTestId('output')).toHaveValue(/"from": "file"/);
  const download = page.waitForEvent('download');
  await page.getByLabel('Save result', { exact: true }).click();
  expect((await download).suggestedFilename()).toBe('veloraq-result.txt');
});
test('clearing local data requires confirmation', async ({ page }) => {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  let prompted = false;
  page.on('dialog', (d) => {
    prompted = true;
    return d.dismiss();
  });
  await page.getByRole('button', { name: 'Delete all local data', exact: true }).click();
  expect(prompted).toBe(true);
  await expect(page.getByLabel('Language', { exact: true })).toHaveValue('en');
});
test('QR generation downloads without making a data-URL network request', async ({ page }) => {
  await page.getByTestId('input').fill('https://example.org/local');
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await page.evaluate(() => {
    const meta = document.createElement('meta');
    meta.httpEquiv = 'Content-Security-Policy';
    meta.content = "connect-src 'self'";
    document.head.append(meta);
  });
  await page.getByRole('button', { name: 'Create QR code', exact: true }).click();
  await expect(page.getByAltText('QR', { exact: true })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save result', exact: true }).click();
  expect((await download).suggestedFilename()).toBe('veloraq-qr.png');
});
test('QR image decoding returns local source content', async ({ page }) => {
  const QR = (await import('qrcode')).default;
  const data = await QR.toBuffer('local QR payload');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'qr.png', mimeType: 'image/png', buffer: data });
  await expect(page.getByRole('button', { name: 'Read QR image', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Read QR image', exact: true }).click();
  await expect(page.getByTestId('output')).toHaveValue('local QR payload');
});
test('image resize exports new bytes only after metadata consent', async ({ page }) => {
  await page.locator('input[type=file]').first().setInputFiles('src-tauri/icons/32x32.png');
  await expect(page.getByRole('button', { name: 'Export image', exact: true })).toBeEnabled();
  await page.getByLabel('Width', { exact: true }).fill('16');
  await page.getByLabel('Height', { exact: true }).fill('16');
  await page.getByRole('combobox').selectOption('image/png');
  let confirmed = false;
  page.once('dialog', async (d) => {
    confirmed = d.message().includes('without original metadata');
    await d.accept();
  });
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export image', exact: true }).click();
  const file = await downloaded;
  expect(confirmed).toBe(true);
  expect(file.suggestedFilename()).toBe('veloraq-image.png');
  const { readFile } = await import('node:fs/promises');
  const bytes = await readFile((await file.path())!);
  expect(bytes.readUInt32BE(16)).toBe(16);
  expect(bytes.readUInt32BE(20)).toBe(16);
});
