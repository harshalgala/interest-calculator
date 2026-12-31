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

test('a button pressed right after typing still works, though the results change the page', async ({ app, page, accounts }) => {
  await app.open({ signedIn: true });
  await app.go('sip');
  await app.act('save').click();
  await page.locator('#saveDialog [data-save-submit]').click();
  await expect(app.docbar).toContainText('All changes saved');
  await app.act('save').scrollIntoViewIfNeeded();
  // Typed just as the button goes down, so the results come while it is pressed, however slow the computer is.
  const at = await app.act('save').evaluate((save) => {
    const field = document.querySelector('#sip-monthly');
    field.focus({ preventScroll: true });
    window.addEventListener('pointerdown', () => {
      field.value = '10000';
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }, { capture: true, once: true });
    const box = save.getBoundingClientRect();
    return [box.x + box.width / 2, box.y + box.height / 2];
  });
  await page.mouse.click(...at, { delay: 300 }); // longer than the results wait for after typing
  await expect(app.docbar).toContainText('All changes saved');
  expect(accounts.rows[0].inputs.monthly).toBe('10000');
  expect(accounts.rows[0].summary).toContain('₹20,14,575.99'); // worked out before it was saved
  await app.panel.locator('#sip-monthly').fill('20000'); // and the results still follow
  await expect(app.docbar).toContainText('Unsaved changes');
});
