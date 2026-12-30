/* Saving without an account, links, files and printing. */
'use strict';
const { test, expect } = require('./app.js');

test('a guest can save, change, rename, open and delete a calculation', async ({ app, page }) => {
  await app.open();
  await app.go('loan');
  await app.saveAsGuest('Scooter');
  await expect(app.toast).toContainText('Saved “Scooter” for this tab only');
  await expect(app.docbar).toContainText('Scooter');
  await expect(app.docbar).toContainText('All changes saved');

  await app.panel.locator('#ln-rate').fill('12');
  await expect(app.docbar).toContainText('Unsaved changes');
  await app.act('save').click();
  await expect(app.docbar).toContainText('All changes saved');

  expect(await app.answer(app.docbar.getByRole('button', { name: 'Rename' }), 'Bike')).toBe('New name:');
  await expect(app.docbar).toContainText('Bike');

  await app.docbar.getByRole('button', { name: 'Close' }).click();
  await app.act('reset').click();
  await expect(app.headline).toHaveText('₹1,321.51');

  await page.reload(); // still there after a refresh
  await app.go('saved');
  const item = page.locator('#tabList .saved-item');
  await expect(item).toContainText('Bike');
  await item.getByRole('button', { name: 'Open' }).click();
  await expect(app.headline).toHaveText('₹1,434.71');

  await app.go('saved');
  expect(await app.answer(item.getByRole('button', { name: 'Delete' }), false)).toContain('Delete “Bike”?');
  await expect(item).toHaveCount(1);
  await app.answer(item.getByRole('button', { name: 'Delete' }));
  await expect(page.locator('#tabList')).toContainText('Nothing saved in this tab yet.');
});

test('“Save as new” keeps both', async ({ app, page }) => {
  await app.open();
  await app.go('simple');
  await app.saveAsGuest('First');
  await app.panel.getByLabel('Principal').fill('20000');
  await app.act('saveas').click();
  await expect(page.locator('#save-name')).toHaveValue('First (copy)');
  await page.locator('#saveDialog [data-save-submit]').click();
  await app.go('saved');
  await expect(page.locator('#tabList .saved-name')).toHaveText([/First \(copy\)/, /First/]);
  await page.locator('#tabList .saved-item').last().getByRole('button', { name: 'Open' }).click();
  await expect(app.headline).toHaveText('₹12,500.00');
});

test('closing the tab warns a guest who saved something', async ({ app, page }) => {
  await app.open();
  await app.go('loan');
  await app.saveAsGuest('Scooter');
  const asked = page.waitForEvent('dialog');
  await page.close({ runBeforeUnload: true });
  const box = await asked;
  expect(box.type()).toBe('beforeunload');
  await box.accept();
});

test('a copied link opens the same numbers for someone else', async ({ app, page, browser }) => {
  await app.open();
  await app.go('portfolio');
  await app.panel.locator('[data-loan]').first().getByLabel('Name').fill('Home “2” & more');
  await app.panel.locator('[data-loan]').first().getByLabel('Amount').fill('2000000');
  const total = await expect(app.headline).not.toHaveText('₹22,650.69').then(() => app.headline.innerText());
  await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.copied = t; } } }); });
  await app.act('link').click();
  await expect(app.toast).toHaveText('Link copied');
  const link = await page.evaluate(() => window.copied);
  expect(link.startsWith(`${app.url}#c=portfolio&d=`)).toBe(true);

  const theirs = await browser.newContext({ locale: 'en-IN', timezoneId: 'Asia/Kolkata' });
  await theirs.route('https://*.supabase.co/**', (r) => app.accounts.handle(r));
  await theirs.clock.setFixedTime(await page.evaluate(() => Date.now()));
  const other = await theirs.newPage();
  await other.goto(link);
  await expect(other.locator('#panel-portfolio .hero-value')).toHaveText(total);
  await expect(other.locator('[data-loan]').first().getByLabel('Name')).toHaveValue('Home “2” & more');
  await expect(other.locator('dialog.tour')).toBeHidden(); // they came for the numbers, not a tour
  expect(new URL(other.url()).hash).toBe('');
  await theirs.close();
});

test('a broken link still opens the app', async ({ app }) => {
  await app.open({ hash: '#c=loan&d=%7Bbroken' });
  await expect(app.panel.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
});

test('the schedule downloads as a spreadsheet file', async ({ app }) => {
  await app.open();
  await app.go('compound');
  const csv = await app.download(app.act('csv'));
  expect(csv.name).toBe('compound-schedule.csv');
  const lines = csv.bytes.toString().split('\n');
  expect(lines[0]).toBe('Year,Deposits,Interest,Balance');
  expect(lines.at(-1)).toBe('10,1200.00,1525.54,31998.32');
  expect(lines).toHaveLength(12);
});

test('the summary downloads as a PDF', async ({ app, page }) => {
  await app.open();
  await page.locator('#dashReport').click();
  const box = page.locator('#reportDialog');
  await expect(box).toContainText('These are example numbers');
  await expect(box.locator('#reportPage')).toHaveAttribute('aria-label', /₹22,650\.69.*The plan: .*₹4,90,573/);
  await box.getByLabel('Name on the page').fill('Asha');
  const pdf = await app.download(box.getByRole('button', { name: 'Download PDF' }));
  expect(pdf.name).toBe('loan-summary-2026-12-28.pdf');
  expect(pdf.bytes.subarray(0, 5).toString()).toBe('%PDF-');
  expect(pdf.bytes.length).toBeGreaterThan(50_000);
});

test('printing leaves out the menu and buttons', async ({ app, page }) => {
  await app.open();
  await app.go('loan');
  await page.evaluate(() => { window.print = () => { window.printed = true; }; });
  await app.act('print').click();
  expect(await page.evaluate(() => window.printed)).toBe(true);
  await page.emulateMedia({ media: 'print' });
  for (const part of ['.brand h1', '#panel-loan .hero-value', '#panel-loan [data-table]']) await expect(page.locator(part), part).toBeVisible();
  for (const part of ['#menuBtn', '#accountBtn', '#menu', '#panel-loan .actions', '#guestBar']) await expect(page.locator(part), part).toBeHidden();
});
