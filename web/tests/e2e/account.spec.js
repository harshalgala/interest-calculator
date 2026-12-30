/* Accounts, against the stand-in server in app.js. */
'use strict';
const { test, expect, USER } = require('./app.js');

test('sign in, and guest saves move into the account', async ({ app, page, accounts }) => {
  await app.open();
  await expect(page.locator('#guestBar')).toBeVisible();
  await app.go('loan');
  await app.saveAsGuest('Scooter');

  await app.signIn({ password: 'not this one' });
  await expect(page.locator('#authDialog [data-auth-msg]')).toHaveText('Wrong email or password.');
  await app.signIn();
  await expect(page.locator('#authDialog')).toBeHidden();
  await expect(page.locator('#guestBar')).toBeHidden();
  await expect(app.docbar).toContainText('in your account');
  expect(accounts.rows.map((r) => [r.name, r.type])).toEqual([['Scooter', 'loan']]);

  await app.go('saved');
  await expect(page.locator('#cloudList .saved-item')).toContainText('Scooter');
  await expect(page.locator('#tabCard')).toBeHidden(); // nothing left behind in the tab
});

test('save, change, rename and delete in the account', async ({ app, page, accounts }) => {
  await app.open({ signedIn: true });
  await app.go('sip');
  await app.act('save').click();
  await expect(page.locator('#saveDialog')).toContainText(`Saved to your account (${USER.email})`);
  await page.locator('#save-name').fill('Child’s college');
  await page.locator('#saveDialog [data-save-submit]').click();
  await expect(app.toast).toContainText('to your account');

  await app.panel.locator('#sip-monthly').fill('10000');
  await app.act('save').click();
  await expect(app.docbar).toContainText('All changes saved');
  expect(accounts.rows[0].inputs.monthly).toBe('10000');
  expect(accounts.rows[0].summary).toContain('₹20,14,575.99');

  await app.answer(app.docbar.getByRole('button', { name: 'Rename' }), 'College');
  await expect(app.docbar).toContainText('College');
  await page.reload(); // from the server this time
  await app.go('saved');
  const item = page.locator('#cloudList .saved-item');
  await expect(item).toContainText('College');
  expect(await app.answer(item.getByRole('button', { name: 'Delete' }))).toContain('from your account');
  await expect(page.locator('#cloudList')).toContainText('Nothing in your account yet.');
  expect(accounts.rows).toEqual([]);
});

test('signing out closes what was open from the account', async ({ app, page }) => {
  await app.open({ signedIn: true });
  await app.go('simple');
  await app.act('save').click();
  await page.locator('#saveDialog [data-save-submit]').click();
  await expect(app.docbar).toBeVisible();
  await page.locator('#accountBtn').click();
  await expect(page.locator('#authDialog')).toContainText(`Signed in as ${USER.email}`);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.locator('#accountBtn')).toHaveText('Sign in');
  await expect(page.locator('#guestBar')).toBeVisible();
  await expect(app.docbar).toBeHidden();
  await app.go('saved');
  await expect(page.locator('#cloudList .saved-item')).toHaveCount(0);
});

test('creating an account checks the password and explains the next step', async ({ app, page, accounts }) => {
  await app.open();
  await page.locator('#guestBar').getByRole('button', { name: /create/i }).click();
  const box = page.locator('#authDialog'), msg = box.locator('[data-auth-msg]');
  const send = async (password, again = password) => {
    await box.getByLabel('Email').fill(USER.email);
    await box.locator('#auth-pw').fill(password);
    await box.locator('#auth-pw2').fill(again);
    await box.locator('[data-auth-submit]').click();
  };
  await send('short');
  await expect(msg).toHaveText('Use at least 8 characters for your password.');
  await send('long enough', 'but different');
  await expect(msg).toHaveText('The two passwords don’t match.');
  expect(accounts.calls).toEqual([]); // nothing was sent yet

  await send('long enough');
  await expect(msg).toContainText('already exists');
  await box.getByRole('button', { name: 'Email me a reset link' }).click();
  await expect(msg).toContainText('We sent a password reset link');

  accounts.registered = false;
  await box.getByRole('button', { name: /Create an account/ }).click();
  await send('long enough');
  await expect(msg).toContainText('we sent a confirmation link');
  await box.getByRole('button', { name: 'Resend confirmation email' }).click();
  await expect(msg).toContainText('We sent a new confirmation link');
});

test('a password reset link asks for a new password', async ({ app, page, accounts }) => {
  const s = accounts.session();
  await app.open({ hash: `#access_token=${s.access_token}&refresh_token=${s.refresh_token}&expires_in=${s.expires_in}&expires_at=${s.expires_at}&token_type=bearer&type=recovery` });
  const box = page.locator('#authDialog');
  await expect(box).toContainText('Choose a new password');
  await box.locator('#auth-pw').fill('brand new one');
  await box.locator('#auth-pw2').fill('brand new one');
  await box.locator('[data-auth-submit]').click();
  await expect(app.toast).toHaveText('Password updated');
  expect(accounts.calls).toContain('PUT /auth/v1/user');
});

test('an expired link says so', async ({ app, page }) => {
  await app.open({ hash: '#error=access_denied&error_description=Email+link+is+invalid+or+has+expired' });
  await expect(page.locator('#authDialog [data-auth-msg]')).toContainText('That link didn’t work (Email link is invalid or has expired)');
});

test('when the account server can’t be reached, the calculators still work', async ({ app, page, accounts }) => {
  await app.open({ signedIn: true });
  accounts.down = true;
  await app.go('loan');
  await app.act('save').click();
  await page.locator('#saveDialog [data-save-submit]').click();
  await expect(app.toast).toContainText('Can’t reach the server');
  await expect(page.locator('#saveDialog')).toBeVisible(); // what was typed isn't lost
  await page.locator('#saveDialog [data-save-close]').click();
  await app.panel.locator('#ln-rate').fill('12');
  await expect(app.headline).toHaveText('₹1,434.71');

  accounts.down = false;
  await app.act('save').click();
  await page.locator('#saveDialog [data-save-submit]').click();
  await expect(app.toast).toContainText('to your account');
});
