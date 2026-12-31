/* Signed in without a connection: everything still works, and reaches the account later. */
'use strict';
const { test, expect, USER } = require('./app.js');

const loan = (more) => ({ name: 'Scooter', type: 'loan', inputs: { amount: '5000', rate: '9' }, summary: 'EMI', ...more });
const UNSENT = /Waiting to sync|Syncing…/;
const saved = (page) => page.locator('#cloudList .saved-item');

test('without a connection, a save is kept on the device and sent when it is back', async ({ app, page, accounts }) => {
  await app.open({ signedIn: true });
  await app.go('loan');
  app.offline();
  await app.saveToAccount('Scooter');
  await expect(app.toast).toContainText('It goes to your account when you’re back online');
  await expect(app.docbar).toContainText(/Scooter\s+· on this (phone|device) ·\s+Waiting to sync/);
  await app.act('saveas').click();
  await expect(page.locator('#saveDialog')).toContainText('You’re offline. It is kept on this');
  await page.locator('#saveDialog [data-save-close]').click();
  await app.panel.locator('#ln-rate').fill('12');
  await expect(app.docbar).toContainText('Unsaved changes');
  await app.act('save').click();
  await expect(app.docbar).toContainText('Waiting to sync');
  expect(accounts.rows).toEqual([]);

  await page.reload(); // closed and opened again, still without a connection
  await expect(page.locator('#accountBtn')).toHaveAccessibleName(`Signed in as ${USER.email}`);
  await expect(app.docbar).toContainText('Scooter');
  await app.go('saved');
  await expect(saved(page)).toContainText('Waiting to sync');
  await expect(page.locator('#cloudNote')).toContainText(/^Can’t reach your account right now. 1 change is waiting on this (phone|device) and will sync by itself.$/);

  await app.online();
  await expect(saved(page)).not.toContainText(UNSENT);
  await expect(page.locator('#cloudNote')).toBeHidden();
  expect(accounts.rows.map((r) => [r.name, r.inputs.rate])).toEqual([['Scooter', '12']]);
  await app.go('loan');
  await expect(app.docbar).toContainText('All changes saved');
});

test('the connection comes back while a try is still failing: the save goes at once', async ({ app, page, accounts }) => {
  await app.open({ signedIn: true });
  await app.go('loan');
  app.offline();
  await app.saveToAccount('Scooter');
  await expect(app.docbar).toContainText('Waiting to sync');

  let fail;
  const handle = accounts.handle.bind(accounts);
  accounts.handle = (route) => (route.request().method() === 'OPTIONS' ? handle(route) : new Promise((done) => { fail = () => done(route.abort()); }));
  await app.go('saved'); // asks the account again
  await expect.poll(() => !!fail).toBe(true);
  accounts.handle = handle;
  await app.online();
  fail();
  await expect(saved(page)).not.toContainText(UNSENT);
  expect(accounts.rows.map((r) => r.name)).toEqual(['Scooter']);
});

test('calculations in the account open, change, get a new name and go without a connection', async ({ app, page, accounts }) => {
  accounts.add(loan({ name: 'Bike' }));
  accounts.add(loan());
  accounts.add(loan({ name: 'Old one' }));
  await app.open({ signedIn: true });
  await app.go('saved');
  await expect(saved(page)).toHaveCount(3);
  app.offline();
  await page.reload();
  const item = (name) => saved(page).filter({ hasText: name });
  await app.answer(item('Old one').getByRole('button', { name: 'Delete' }));
  await expect(saved(page)).toHaveCount(2);
  await app.answer(item('Bike').getByRole('button', { name: 'Rename' }), 'Cycle');
  await expect(item('Cycle')).toContainText('Waiting to sync');
  await item('Scooter').getByRole('button', { name: 'Open' }).click();
  await expect(app.panel.locator('#ln-amount')).toHaveValue('5000');
  await app.panel.locator('#ln-amount').fill('6000');
  await app.act('save').click();
  await expect(app.toast).toContainText('Waiting to sync');
  expect(accounts.rows.map((r) => r.name)).toEqual(['Old one', 'Scooter', 'Bike']);

  await app.online();
  await expect(app.docbar).toContainText('All changes saved');
  expect(accounts.rows.map((r) => [r.name, r.inputs.amount])).toEqual([['Scooter', '6000'], ['Cycle', '5000']]);
});

test('a login that ran out without a connection stays signed in, and syncs afterwards', async ({ app, page, accounts }) => {
  app.offline();
  // The last file arrives late, so cloud.js knows who is signed in before app.js listens.
  await page.route('**/js/app.js', async (route) => { await new Promise((done) => { setTimeout(done, 700); }); await route.continue(); });
  await app.open({ signedIn: true, expired: true });
  await expect(page.locator('#guestBar')).toBeHidden();
  await app.go('loan');
  await app.saveToAccount('Scooter');
  await expect(app.toast).toContainText('when you’re back online');
  await app.go('saved');
  await expect(saved(page)).toContainText('Scooter');
  await app.online();
  await expect(saved(page)).not.toContainText(UNSENT, { timeout: 30_000 });
  expect(accounts.rows.map((r) => r.name)).toEqual(['Scooter']);
});

test('changed on two devices: both versions are kept', async ({ app, page, accounts }) => {
  const row = accounts.add(loan());
  await app.open({ signedIn: true });
  await app.go('saved');
  await saved(page).getByRole('button', { name: 'Open' }).click();
  app.offline();
  await app.panel.locator('#ln-amount').fill('6000');
  await app.act('save').click();
  await expect(app.docbar).toContainText('Waiting to sync');
  accounts.change(row, { inputs: { ...row.inputs, amount: '7000' } }); // on the other device
  await app.online();
  await expect(app.toast).toContainText('“Scooter” was changed on another device too. Both are kept: yours is “Scooter (copy)”.');
  await expect(app.docbar).toContainText('Scooter (copy)');
  await expect(app.docbar).toContainText('All changes saved');
  await expect(app.panel.locator('#ln-amount')).toHaveValue('6000');
  expect(accounts.rows.map((r) => [r.name, r.inputs.amount])).toEqual([['Scooter (copy)', '6000'], ['Scooter', '7000']]);
});

test('a newer version from another device is offered, not forced', async ({ app, page, accounts }) => {
  const row = accounts.add(loan()), gone = accounts.add(loan({ name: 'Sum', type: 'simple', inputs: { principal: '9000' } }));
  await app.open({ signedIn: true });
  for (const name of ['Sum', 'Scooter']) {
    await app.go('saved');
    await saved(page).filter({ hasText: name }).getByRole('button', { name: 'Open' }).click();
  }
  accounts.change(row, { inputs: { ...row.inputs, amount: '7000' } });
  accounts.rows = accounts.rows.filter((r) => r !== gone);
  await app.online();
  await expect(app.toast).toContainText('“Sum” was deleted on another device. Your numbers are still here.');
  await expect(app.docbar).toContainText('Changed on another device');
  await expect(app.panel.locator('#ln-amount')).toHaveValue('5000');
  await app.docbar.getByRole('button', { name: 'Show the new version' }).click();
  await expect(app.panel.locator('#ln-amount')).toHaveValue('7000');
  await expect(app.docbar).toContainText('All changes saved');
  await app.go('simple');
  await expect(app.docbar).toBeHidden();
  await expect(app.panel.getByLabel('Principal')).toHaveValue('9000');
});

test('signing out without a connection asks first, and leaves nothing on the device', async ({ app, page, accounts }) => {
  accounts.add(loan({ name: 'Bike' }));
  await app.open({ signedIn: true });
  await app.go('saved');
  await expect(saved(page)).toHaveCount(1);
  app.offline();
  await app.go('loan');
  await app.saveToAccount('Scooter');
  await page.locator('#accountBtn').click();
  const out = page.getByRole('button', { name: 'Sign out' });
  expect(await app.answer(out, false)).toBe('1 change is not in your account yet. Signing out now deletes it. Sign out anyway?');
  await expect(page.locator('#accountBtn')).toHaveAccessibleName(`Signed in as ${USER.email}`);
  await app.answer(out);
  await expect(page.locator('#accountBtn')).toHaveText('Sign in');
  const left = () => page.evaluate(() => Object.keys(localStorage).filter((k) => /^cic\.(auth|account)/.test(k)));
  expect(await left()).toEqual([]);
  await page.reload();
  await expect(page.locator('#guestBar')).toBeVisible();
  await app.online();
  expect([await left(), accounts.rows.map((r) => r.name)]).toEqual([[], ['Bike']]);
});

test('signed out by the server, changes wait for the next sign-in', async ({ app, page, accounts }) => {
  accounts.add(loan({ name: 'Bike' }));
  app.offline();
  await app.open({ signedIn: true, expired: true });
  await app.go('loan');
  await app.saveToAccount('Scooter');
  accounts.revoked = true;
  await app.online();
  await expect(app.toast).toContainText('You’ve been signed out. 1 change is waiting', { timeout: 30_000 });
  await app.go('saved');
  await expect(saved(page)).toHaveCount(0);
  await expect(page.locator('#cloudNote')).toContainText('1 change is waiting on this');
  await app.signIn();
  await expect(saved(page)).toHaveCount(2);
  await expect(page.locator('#cloudNote')).toBeHidden();
  await expect.poll(() => accounts.rows.map((r) => r.name)).toEqual(['Scooter', 'Bike']);
});

test('two tabs show the same, and signing out in one signs out the other', async ({ app, page, context, accounts }) => {
  await app.open({ signedIn: true });
  const other = await context.newPage();
  await other.goto(app.url);
  await other.locator('#panel-dashboard [data-go="saved"]').click();
  await expect(other.locator('#cloudList')).toContainText('Nothing in your account yet');
  app.offline();
  await app.go('loan');
  await app.saveToAccount('Scooter');
  await expect(saved(other)).toContainText('Scooter');
  await app.online();
  await expect(saved(other)).not.toContainText(UNSENT);
  await expect.poll(() => accounts.rows.length).toBe(1);
  app.offline();
  await page.locator('#accountBtn').click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(other.locator('#accountBtn')).toHaveText('Sign in');
  await expect(saved(other)).toHaveCount(0);
});

test('from the Home Screen, guest saves stay on the phone', async ({ app, page, context }) => {
  await context.addInitScript(() => { Object.defineProperty(navigator, 'standalone', { value: true }); });
  await app.open();
  await expect(page.locator('#guestBar')).toContainText('Anything you save stays on this');
  await app.go('loan');
  await app.act('save').click();
  await expect(page.locator('#saveDialog')).toContainText('is lost if the app is removed');
  await page.locator('#save-name').fill('Scooter');
  await page.locator('#saveDialog [data-save-submit]').click();
  await expect(app.toast).toContainText(/Saved “Scooter” on this (phone|device) only/);
  await page.close(); // no question about leaving
  const again = await context.newPage();
  await again.goto(app.url);
  await expect(again.locator('#panel-loan [data-docbar]')).toContainText(/Scooter\s+· on this (phone|device) only/);
});
