/* A loan filled in from a bank's letter. What letter.js makes of the words is in ../letter.test.js. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('./app.js');
const { serve } = require('../../serve.js');
const { letter, picture, scan, HOME } = require('./letters.js');

const PDF = 'application/pdf';
const box = (app) => app.page.locator('#letterDialog');
/** Chooses a file the way a person does, through the button. */
async function choose(app, buffer, { name = 'letter.pdf', mimeType = PDF } = {}) {
  const [chooser] = await Promise.all([app.page.waitForEvent('filechooser'), box(app).getByRole('button', { name: 'Choose a PDF or picture' }).click()]);
  await chooser.setFiles({ name, mimeType, buffer });
}
async function open(app) {
  await app.go('portfolio');
  await app.panel.getByRole('button', { name: 'Fill in from a loan letter' }).click();
}
const values = (app) => Promise.all(['Amount', 'Rate', 'Term', 'Start date', 'Name'].map((l) => box(app).getByLabel(l).inputValue()));
const HOME_LOAN = ['3500000', '8.65', '240', '2025-05-01', 'Home loan'];

test('Loan letter: a PDF becomes the first loan, after the person has checked it', async ({ app, page }) => {
  await app.open();
  await page.getByRole('button', { name: 'Read my loan letter' }).click(); // offered on the Dashboard while the numbers are examples
  await choose(app, letter());
  await expect(box(app).getByRole('status').first()).toHaveText('✓ These make the EMI in your letter, ₹30,707.00. Check the start date too.');
  expect(await values(app)).toEqual(HOME_LOAN);
  await expect(box(app)).toContainText('In the letter: “Loan Amount Rs. 35,00,000”');
  await expect(box(app)).toContainText('A month before your first EMI, 5 Jun 2025.');

  await box(app).getByLabel('Rate').fill('9.65'); // changed by hand: the EMI no longer fits
  await expect(box(app).locator('[data-letter-note]')).toContainText('but the letter says ₹30,707.00');
  await box(app).getByLabel('Rate').fill('8.65');
  await box(app).getByRole('button', { name: 'Add to My loans' }).click();
  await expect(box(app)).toBeHidden();
  await expect(app.toast).toHaveText('Added to My loans');
  const loans = app.panel.locator('[data-loan]');
  await expect(loans).toHaveCount(1); // the examples made way
  await expect(loans.locator('[data-title]')).toHaveText('Home loan');
  await expect(loans.getByLabel('Amount')).toHaveValue('3500000');
  await expect(app.stat('Total borrowed')).toHaveText('₹35,00,000.00');
});

test('Loan letter: a scan is read too, and joins the loans already there', async ({ app, page }) => {
  test.slow(); // reading a picture takes a busy computer half a minute
  await app.open();
  await app.go('portfolio');
  await app.panel.locator('[data-loan]').first().getByLabel('Name').fill('Mine');
  await open(app);
  await choose(app, await scan(page));
  await expect(box(app).getByRole('button', { name: 'Add to My loans' })).toBeVisible({ timeout: 90_000 });
  expect(await values(app)).toEqual(HOME_LOAN);
  await box(app).getByRole('button', { name: 'Add to My loans' }).click();
  await expect(app.panel.locator('[data-loan] [data-title]')).toHaveText(['Mine', 'Loan 2', 'Home loan']);
});

test('Loan letter: a photo that is not quite straight, and what is missing', async ({ app, page }) => {
  test.slow();
  await app.open();
  await open(app);
  const rows = HOME.filter(([name]) => !/Tenure|EMI|Date/.test(name));
  await choose(app, await picture(page, { rows, turn: -3 }), { name: 'letter.png', mimeType: 'image/png' });
  const add = box(app).getByRole('button', { name: 'Add to My loans' });
  await expect(add).toBeVisible({ timeout: 90_000 });
  expect(await values(app)).toEqual(['3500000', '8.65', '', '', 'Home loan']);
  await expect(box(app).locator('[data-letter-note]')).toHaveText('Some details are missing. Fill them in from your letter.');
  await expect(box(app).locator('small.missing')).toHaveText(['Not found in the letter. Please type it in.', 'Not found. Enter the day the money was paid out.']);
  await add.click();
  await expect(box(app).getByLabel('Term')).toBeFocused(); // nothing is added yet
  await box(app).getByLabel('Term').fill('240');
  await box(app).getByLabel('Start date').fill('2026-12-01');
  await expect(box(app).locator('[data-letter-note]')).toContainText('These make an EMI of about ₹30,7');
  await add.click();
  await expect(app.stat('Total borrowed')).toHaveText('₹35,00,000.00');
});

test('Loan letter: in rupees, on a phone set to dollars', async ({ app, page }) => {
  await app.open({ stored: { 'cic.currency': 'USD' } });
  await open(app);
  await choose(app, letter());
  await expect(box(app).locator('[data-letter-note]')).toContainText('₹30,707.00');
  await expect(box(app).getByLabel('Start date')).toHaveValue('2025-05-01'); // 05/06/2025 is the 5th of June
  await box(app).getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('#currency')).toHaveValue('USD'); // nothing was added
  await open(app);
  await choose(app, letter());
  // The wrong file: the next one is a US loan, so it is in dollars and its dates are month first again.
  await expect(box(app).locator('[data-letter-note]')).toContainText('₹30,707.00');
  await box(app).getByRole('button', { name: 'Choose another file' }).click();
  await choose(app, letter([['Loan Amount', '$25,000'], ['Interest Rate', '6.5%'], ['Loan Term', '48 months'], ['Monthly Payment', '$592.87'], ['First Payment Date', '04/05/2025']]));
  await expect(box(app).locator('[data-letter-note]')).toContainText('$592.87');
  await expect(box(app).getByLabel('Start date')).toHaveValue('2025-03-01');
  await box(app).getByRole('button', { name: 'Choose another file' }).click();
  await choose(app, letter());
  await expect(box(app).locator('[data-letter-note]')).toContainText('₹30,707.00');
  await box(app).getByRole('button', { name: 'Add to My loans' }).click();
  await expect(app.toast).toContainText('The currency is now ₹');
  await expect(app.stat('Total borrowed')).toHaveText('₹35,00,000.00');
});

test('Loan letter: a missing term follows from the EMI, and says so', async ({ app }) => {
  await app.open();
  await open(app);
  await choose(app, letter(HOME.filter(([name]) => name !== 'Tenure')));
  await expect(box(app).getByLabel('Term')).toHaveValue('240');
  await expect(box(app)).toContainText('Worked out from the EMI in the letter.');
  await expect(box(app).locator('[data-letter-note]')).toContainText('one of them was worked out from it');
});

test('Loan letter: a PDF locked with a password', async ({ app }) => {
  await app.open();
  await open(app);
  await choose(app, fs.readFileSync(path.join(__dirname, 'files/locked.pdf')));
  const password = box(app).getByLabel('Password of the PDF');
  await password.fill('wrong');
  await box(app).getByRole('button', { name: 'Open it' }).click();
  await expect(box(app).locator('[data-letter-note]')).toHaveText('That password didn’t open it. Try again.');
  await expect(password).toHaveValue('');
  await password.fill('asha1990');
  await password.press('Enter');
  await expect(box(app).getByRole('button', { name: 'Add to My loans' })).toBeVisible();
  expect(await values(app)).toEqual(HOME_LOAN);
});

test('Loan letter: says what is wrong with a file, and closing stops the reading', async ({ app, page }) => {
  test.slow();
  await app.open();
  await open(app);
  const note = box(app).locator('[data-letter-note]');
  await choose(app, Buffer.from('hello'), { name: 'notes.txt', mimeType: 'text/plain' });
  await expect(note).toContainText('That isn’t a PDF or a picture.');
  await choose(app, Buffer.from('not a picture'), { name: 'a.png', mimeType: 'image/png' });
  await expect(note).toContainText('That picture can’t be opened here.');
  await choose(app, Buffer.from('%PDF-1.4 and then nothing'));
  await expect(note).toContainText('That PDF can’t be opened.');
  await choose(app, letter([['Dear customer,', 'thank you for writing to us about the weather this week.']]));
  await expect(note).toContainText('Couldn’t find a loan’s details', { timeout: 90_000 });

  await choose(app, await scan(page));
  await expect(box(app).getByRole('button', { name: 'Cancel' })).toBeVisible();
  await box(app).getByRole('button', { name: 'Close' }).click();
  await app.panel.getByRole('button', { name: 'Fill in from a loan letter' }).click();
  await expect(note).toBeHidden(); // it starts afresh
  await expect(box(app).getByRole('button', { name: 'Choose a PDF or picture' })).toBeVisible();
});

test('Loan letter: works without a connection once it has been used', async ({ app, page }) => {
  test.slow();
  const site = await serve(); // its own server, to switch off
  app.use(site.url);
  await app.open();
  await page.evaluate(async () => { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; });
  await page.reload();
  await open(app);
  await choose(app, letter());
  await expect(box(app).getByRole('button', { name: 'Add to My loans' })).toBeVisible();
  site.close();
  await expect.poll(() => fetch(site.url).then(() => 'on', () => 'off')).toBe('off');
  await page.reload();
  await open(app);
  await choose(app, letter());
  await expect(box(app).getByRole('button', { name: 'Add to My loans' })).toBeVisible();
  expect(await values(app)).toEqual(HOME_LOAN);
  await box(app).getByRole('button', { name: 'Choose another file' }).click();
  await choose(app, await scan(page)); // pictures need the other reader, which was never downloaded
  await expect(box(app).locator('[data-letter-note]')).toContainText('The reader couldn’t be downloaded. Connect to the internet');
});
