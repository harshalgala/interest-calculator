/*
 * Leaving a field makes the app work things out, between the press and the release of the button that was clicked.
 * If that redraws the button, the browser drops the click and nothing happens.
 */
'use strict';
const { test, expect } = require('./app.js');

for (const pause of [0, 400]) {
  const when = pause ? 'a moment after typing' : 'straight after typing';

  test(`Save changes works ${when}`, async ({ app, page }) => {
    await app.open();
    await app.go('loan');
    await app.saveAsGuest('Scooter');
    await app.panel.locator('#ln-rate').fill('12');
    await page.waitForTimeout(pause);
    await app.act('save').click();
    await expect(app.docbar).toContainText('All changes saved');
    expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('cic.saved'))[0].inputs.rate)).toBe('12');
  });

  test(`Rename and Close work ${when}`, async ({ app, page }) => {
    await app.open();
    await app.go('loan');
    await app.saveAsGuest('Scooter');
    await app.panel.locator('#ln-rate').fill('12');
    await page.waitForTimeout(pause);
    await app.answer(app.docbar.getByRole('button', { name: 'Rename' }), 'Bike');
    await expect(app.docbar).toContainText('Bike');
    await app.panel.locator('#ln-rate').fill('13');
    await page.waitForTimeout(pause);
    await app.docbar.getByRole('button', { name: 'Close' }).click();
    await expect(app.docbar).toBeHidden();
  });

  test(`Strategy’s button works ${when}`, async ({ app, page }) => {
    await app.open();
    await app.go('strategy');
    await app.panel.locator('#st-surplus').fill('10001'); // the button keeps its words
    await page.waitForTimeout(pause);
    await app.answer(app.panel.locator('#st-apply'));
    await expect(app.toast).toContainText('to My loans');
    await expect(page.locator('#panel-portfolio')).toBeVisible();
  });
}
