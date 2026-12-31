'use strict';
const { test, expect } = require('./app.js');

const PAGES = {
  dashboard: 'Dashboard', ask: 'Ask AI', portfolio: 'My loans', strategy: 'Strategy', loan: 'EMI calculator', compound: 'Savings', sip: 'SIP returns',
  goal: 'Goal planner', retire: 'Retirement', simple: 'Simple interest', saved: 'Saved', guide: 'Guide', apps: 'Get the app',
};

test('a new visitor is offered the tour once', async ({ app, page }) => {
  await app.open({ tour: null });
  const tour = page.locator('dialog.tour');
  await expect(tour).toContainText('Welcome! Shall we show you around?');
  await tour.getByRole('button', { name: 'Skip' }).click();
  await expect(tour).toBeHidden();
  await expect(app.toast).toContainText('Take it any time from the ☰ menu');
  await expect(app.panel.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await page.reload();
  await expect(app.panel.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expect(tour).toBeHidden();
});

test('the tour goes through every step and back to where it started', async ({ app, page }) => {
  await app.open();
  await app.go('goal');
  await app.openMenu();
  await page.locator('#tourBtn').click();
  const tour = page.locator('dialog.tour'), next = tour.locator('[data-tour="next"]');
  const total = Number(/of (\d+)/.exec(await tour.innerText())[1]);
  expect(total).toBeGreaterThan(25);
  for (let step = 1; step <= total; step++) {
    await expect(tour).toContainText(`Step ${step} of ${total}`);
    await expect(tour.locator('.tour-spot'), `step ${step} highlights something`).not.toHaveClass(/none/);
    await next.click();
  }
  await expect(tour).toBeHidden();
  await expect(page.locator('#panel-goal')).toBeVisible();
});

test('every page opens from the menu, and a refresh keeps it', async ({ app, page }) => {
  await app.open();
  for (const [tab, name] of Object.entries(PAGES)) {
    await app.go(tab);
    await expect(page.locator('main > .panel:not([hidden])')).toHaveCount(1);
    await expect(page.locator('#pageName')).toHaveText(name);
    await expect(app.menu.locator('[aria-current="page"]')).toHaveText(name);
  }
  await app.go('sip');
  await page.reload();
  await expect(page.locator('#panel-sip')).toBeVisible();
  await expect(app.headline).toHaveText('₹10,07,288.00');
});

test('the menu can be shown and hidden', async ({ app, page, isMobile }) => {
  await app.open();
  const button = page.locator('#menuBtn');
  if (isMobile) {
    await expect(app.menu).toBeHidden();
    await button.click();
    await expect(app.menu).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(app.menu).toBeHidden();
    await button.click();
    await page.locator('.scrim').click({ position: { x: page.viewportSize().width - 10, y: 300 } });
    await expect(app.menu).toBeHidden();
    await app.go('loan'); // choosing a page closes it too
    await expect(app.menu).toBeHidden();
  } else {
    await expect(app.menu).toBeInViewport();
    const narrow = (await page.locator('main').boundingBox()).width;
    await button.click();
    await expect(app.menu).toBeHidden();
    expect((await page.locator('main').boundingBox()).width).toBeGreaterThan(narrow);
    await page.reload();
    await expect(app.menu).toBeHidden(); // remembered
    await button.click();
    await expect(app.menu).toBeInViewport();
  }
});

test('currency and theme are kept for the next visit', async ({ app, page }) => {
  await app.open();
  await app.go('loan');
  await expect(app.headline).toHaveText('₹1,321.51');
  await app.openMenu();
  await page.locator('#currency').selectOption('USD');
  await page.locator('#themeToggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(app.headline).toHaveText('$1,321.51');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await app.openMenu();
  await page.locator('#themeToggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('the guide reads in three languages', async ({ app, page }) => {
  await app.open();
  await app.go('guide');
  await expect(app.panel.locator('h2').first()).toHaveText('How to use');
  for (const [lang, letters] of [['gu', /[\u0A80-\u0AFF]/], ['hi', /[\u0900-\u097F]/]]) {
    await app.choose('guide-lang', lang);
    await expect(app.panel.locator('#guide')).toHaveAttribute('lang', lang);
    await expect(app.panel.locator('h2').first()).toHaveText(letters);
  }
  await page.reload();
  await expect(app.panel.locator('#guide')).toHaveAttribute('lang', 'hi');
});

test('Get the app has the steps for each phone, starting with your own', async ({ app, page }, { project }) => {
  await app.open();
  await app.go('apps');
  const phones = app.panel.locator('[data-phone]');
  await expect(phones.first()).toHaveAttribute('data-phone', project.name === 'iphone' ? 'iphone' : 'android');
  await expect(phones).toHaveCount(2);
  const files = 'https://github.com/harshalgala/interest-calculator/releases/latest/download/';
  await expect(app.panel.getByRole('link', { name: 'Download for Android' })).toHaveAttribute('href', `${files}loan-calculator.apk`);
  await expect(app.panel.locator('[data-phone="iphone"]')).toContainText('Add to Home Screen');
  await app.unfold('The app file, for technical users');
  await expect(app.panel.getByRole('link', { name: 'Download the unsigned file' })).toHaveAttribute('href', `${files}loan-calculator-unsigned.ipa`);

  // It isn't where the next visit starts, but a refresh stays on it.
  await page.reload();
  await expect(page.locator('#panel-apps')).toBeVisible();
  await page.evaluate(() => sessionStorage.removeItem('cic.tab'));
  await page.reload();
  await expect(page.locator('#panel-dashboard')).toBeVisible();
});

test('Get the app has its own link, to send to someone', async ({ app, page }) => {
  await app.open({ tour: null, hash: '#apps' }); // a new visitor
  await expect(page.locator('#panel-apps')).toBeVisible();
  expect(new URL(page.url()).hash).toBe('');
  await page.waitForTimeout(2500); // the tour would be offered within two seconds
  await expect(page.locator('dialog.tour')).toHaveCount(0);

  await page.evaluate(() => { navigator.clipboard.writeText = async (text) => { window.copied = text; }; });
  await app.panel.getByRole('button', { name: 'Copy link' }).click();
  await expect(app.toast).toContainText('Link copied');
  expect(await page.evaluate(() => window.copied)).toBe(`${app.url}#apps`);
  await expect(app.panel.locator('[data-apps-url]')).toHaveText(`${app.url}#apps`.replace('http://', ''));

  await expect(page.locator('#appsLink')).toBeHidden(); // it is this page
  await app.go('loan');
  await page.locator('#appsLink a').click(); // at the bottom of every other page
  await expect(page.locator('#panel-apps')).toBeVisible();
  await expect(app.panel.getByRole('heading', { name: 'Get the app on your phone' })).toBeInViewport();
});

test('the dashboard sums up the calculators and opens them', async ({ app, page }) => {
  await app.open();
  await expect(app.panel).toContainText('These are example numbers');
  for (const figure of ['₹22,650.69', '1 Dec 2036', '₹6,630.33', '₹10,07,288.00', '33 yrs 7 mths', '₹31,998.32']) await expect(app.panel).toContainText(figure);
  await app.go('compound');
  await app.panel.getByLabel('Initial amount').fill('20000');
  await expect(app.headline).not.toHaveText('₹31,998.32');
  const changed = await app.headline.innerText();
  await app.go('dashboard');
  await expect(app.panel).toContainText(changed);
  await app.panel.getByRole('button', { name: 'Schedule' }).click();
  await expect(page.locator('#panel-portfolio')).toBeVisible();
  await expect(app.panel.locator('.views [aria-current]')).toHaveText('Schedule');
});
