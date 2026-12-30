'use strict';
const { test, expect } = require('./app.js');
const { serve } = require('../../serve.js');

test('after one visit, every page works without a connection', async ({ app, page }) => {
  const site = await serve(); // its own server, to switch off
  app.use(site.url);
  await app.open();
  // The app does this itself on https; here it is on localhost.
  await page.evaluate(async () => { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; });
  await page.reload();
  site.close();
  await expect.poll(() => fetch(site.url).then(() => 'on', () => 'off')).toBe('off');
  await page.reload();
  await expect(app.panel.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  for (const [tab, answer] of [['portfolio', '₹22,650.69'], ['strategy', 'Save ₹4,90,573.47'], ['loan', '₹1,321.51'], ['compound', '₹31,998.32'], ['sip', '₹10,07,288.00'], ['goal', '₹6,630.33'], ['retire', '33 yrs 7 mths'], ['simple', '₹12,500.00']]) {
    await app.go(tab);
    await expect(app.headline).toHaveText(answer);
  }
  await app.go('guide');
  await expect(app.panel.locator('h2').first()).toHaveText('How to use');
});
