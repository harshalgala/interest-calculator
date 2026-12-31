/*
 * What every browser test uses: the page served from web/public, a fixed date,
 * and stand-ins for the account server and the questions service, so nothing reaches Supabase or Cloudflare.
 *
 *   test('…', async ({ app, page }) => { await app.open(); await app.go('loan'); … });
 */
'use strict';
const fs = require('node:fs');
const { test: base, expect } = require('@playwright/test');
const { serve } = require('../../serve.js');

const NOW = new Date('2026-12-28T10:00:00+05:30');
const USER = { email: 'asha@example.com', password: 'correct horse' };

/** The account server: one user, and a table of saved calculations. */
class Accounts {
  constructor() {
    this.rows = [];
    this.calls = [];
    this.down = false;    // no connection to it
    this.revoked = false; // logins can't be renewed any more
    this.changes = 0;
    this.meta = { tour: 'done' };
    this.registered = true;
  }
  user() {
    return {
      id: '11111111-1111-1111-1111-111111111111', aud: 'authenticated', role: 'authenticated', email: USER.email,
      app_metadata: {}, user_metadata: this.meta, identities: [{ id: '1', provider: 'email' }], created_at: '2026-01-01T00:00:00Z',
    };
  }
  session({ expired = false } = {}) {
    const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const exp = Math.floor(NOW / 1000) + (expired ? -60 : 36000);
    const token = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: this.user().id, exp, role: 'authenticated' })}.${part('test')}`;
    return { access_token: token, token_type: 'bearer', expires_in: 36000, expires_at: exp, refresh_token: 'test', user: this.user() };
  }
  add(row) {
    const at = this.time();
    const saved = { id: `row-${this.calls.length}-${this.rows.length}`, summary: '', created_at: at, updated_at: at, ...row };
    this.rows.unshift(saved);
    return saved;
  }
  /** A new time for every change, in the database's own way of writing it. */
  time() { return new Date(NOW.getTime() + ++this.changes * 1000).toISOString().replace('Z', '123+00:00'); }
  change(row, patch) { return Object.assign(row, patch, { updated_at: this.time() }); }
  /** Returns [status, body]. */
  answer(method, url, body) {
    const what = `${method} ${url.pathname.replace(/^\/(auth|rest)\/v1/, '')}`;
    const asked = (name) => url.searchParams.get(name)?.replace(/^eq\./, '');
    const found = this.rows.filter((r) => r.id === asked('id') && (!asked('updated_at') || r.updated_at === asked('updated_at')));
    switch (what) {
      case 'POST /token': if (url.searchParams.get('grant_type') === 'refresh_token') {
        return this.revoked ? [400, { code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token: Refresh Token Not Found' }] : [200, this.session()];
      }
        return body.email === USER.email && body.password === USER.password
        ? [200, this.session()] : [400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }];
      case 'POST /signup': return [200, { ...this.user(), email: body.email, identities: this.registered ? [] : this.user().identities }];
      case 'GET /user': return [200, this.user()];
      case 'PUT /user': Object.assign(this.meta, body.data); return [200, this.user()];
      case 'POST /logout': return [204, ''];
      case 'POST /recover': case 'POST /resend': return [200, {}];
      case 'GET /calculations': return [200, this.rows];
      case 'POST /calculations': {
        const [row] = [body].flat();
        return this.rows.some((r) => r.id === row.id) ? [409, { code: '23505', message: 'duplicate key value violates unique constraint "calculations_pkey"' }] : [201, this.add(row)];
      }
      case 'PATCH /calculations': return [200, found.map((r) => this.change(r, body))];
      case 'DELETE /calculations': this.rows = this.rows.filter((r) => !found.includes(r)); return [200, found.map(({ id }) => ({ id }))];
      default: return [404, { message: `The stand-in doesn't know ${what}` }];
    }
  }
  async handle(route) {
    const req = route.request();
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (this.down) return route.abort();
    this.calls.push(`${req.method()} ${new URL(req.url()).pathname}`);
    const [status, body] = this.answer(req.method(), new URL(req.url()), req.postData() ? req.postDataJSON() : null);
    return route.fulfill({ status, headers, contentType: 'application/json', body: status === 204 ? '' : JSON.stringify(body) });
  }
}

/** The questions service: `means` is what it finds a question to mean, or { error }. */
class Questions {
  constructor() { this.asked = []; this.means = {}; this.down = false; }
  async handle(route) {
    const req = route.request(), headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (this.down) return route.abort();
    this.asked.push(req.postDataJSON());
    const { question } = req.postDataJSON(), found = this.means[question] ?? { kind: 'none' };
    return route.fulfill({ status: found.error ? 429 : 200, headers, contentType: 'application/json', body: JSON.stringify(found.error ? found : { ask: found }) });
  }
}

/** The app, used the way a person would. */
class App {
  constructor(page, url, accounts) { this.page = page; this.accounts = accounts; this.use(url); }
  use(url) { this.url = url; this.origin = new URL(url).origin; }

  /** Opens the app. `stored` is what an earlier visit left behind; the tour counts as seen unless told otherwise. */
  async open({ stored = {}, signedIn = false, expired = false, tour = 'done', hash = '' } = {}) {
    const items = { ...(tour && { 'cic.tour': tour }), ...stored, ...(signedIn && { 'cic.auth': this.accounts.session({ expired }) }) };
    // Once per tab, so a refresh keeps what the app itself stored.
    await this.page.addInitScript((s) => {
      if (sessionStorage.getItem('test.ready')) return;
      sessionStorage.setItem('test.ready', '1');
      for (const k in s) localStorage.setItem(k, JSON.stringify(s[k]));
    }, items);
    await this.page.goto(this.url + hash);
    if (signedIn) await expect(this.page.locator('#accountBtn')).toHaveAccessibleName(`Signed in as ${USER.email}`);
  }
  get menu() { return this.page.locator('#menu'); }
  get panel() { return this.page.locator('.panel:not([hidden])'); }
  get headline() { return this.panel.locator('.hero-value'); }
  get toast() { return this.page.locator('#toast.show'); }
  /** A figure in the results, by its label: stat('Total interest'). */
  stat(label) { return this.panel.locator('.stat', { has: this.page.getByText(label, { exact: true }) }).locator('.stat-value'); }
  /** A button at the bottom of a calculator: save, saveas, link, csv, print, report or reset. */
  act(name) { return this.panel.locator(`[data-act="${name}"]`); }
  /** The bar that names the saved calculation being edited. */
  get docbar() { return this.panel.locator('[data-docbar]'); }

  /** Shows the menu if it isn't in view: on phones it opens over the page. */
  async openMenu() {
    const btn = this.page.locator('#menuBtn');
    if (await btn.getAttribute('aria-expanded') === 'false') await btn.click();
  }
  /** Opens a page from the menu. */
  async go(tab) {
    await this.openMenu();
    await this.menu.locator(`[data-tab="${tab}"]`).click();
    await expect(this.page.locator(`#panel-${tab}`)).toBeVisible();
  }
  /** Opens a section of My loans: overview, schedule, tax, rates, switch or remind. */
  async section(name) { await this.panel.locator(`.views [data-view="${name}"]`).click(); }
  /** Chooses one of a row of buttons, by its field name and value. */
  async choose(name, value, within = this.panel) {
    await within.locator('label', { has: this.page.locator(`input[name^="${name}"][value="${value}"]`) }).click();
  }
  async unfold(title, within = this.panel) { await within.locator('summary', { hasText: title }).click(); }
  /** Clicks something that opens the browser's own box, answers it, and returns what it asked. */
  async answer(button, reply = true) {
    const asked = new Promise((resolve) => {
      this.page.once('dialog', async (d) => {
        await (reply === false ? d.dismiss() : d.accept(reply === true ? undefined : reply));
        resolve(d.message());
      });
    });
    await button.click();
    return asked;
  }
  async download(button) {
    const [file] = await Promise.all([this.page.waitForEvent('download'), button.click()]);
    return { name: file.suggestedFilename(), bytes: fs.readFileSync(await file.path()) };
  }
  /** The connection to the account server goes away, or comes back. The pages themselves still load. */
  offline() { this.accounts.down = true; }
  async online() {
    this.accounts.down = false;
    await this.page.evaluate(() => { window.dispatchEvent(new Event('online')); });
  }
  /** Saves the open calculator to the account, under a name. */
  async saveToAccount(name) {
    await this.act('save').click();
    await this.page.locator('#save-name').fill(name);
    await this.page.locator('#saveDialog [data-save-submit]').click();
    await expect(this.page.locator('#saveDialog')).toBeHidden();
  }
  /** Saves the open calculator as a guest: gone when the tab closes. */
  async saveAsGuest(name) {
    await this.act('save').click();
    const box = this.page.locator('#saveDialog');
    await box.getByLabel('Name').fill(name);
    await box.locator('[data-save-submit]').click();
    await expect(box).toBeHidden();
  }
  async signIn({ email = USER.email, password = USER.password } = {}) {
    const box = this.page.locator('#authDialog');
    if (!await box.isVisible()) await this.page.locator('#accountBtn').click();
    await box.getByLabel('Email').fill(email);
    await box.locator('#auth-pw').fill(password);
    await box.locator('[data-auth-submit]').click();
  }
}

const test = base.extend({
  server: [async ({}, use) => { const s = await serve(); await use(s); s.close(); }, { scope: 'worker' }],
  accounts: async ({}, use) => { await use(new Accounts()); },
  questions: async ({}, use) => { await use(new Questions()); },
  askUrl: ['https://loan-questions.test.workers.dev/', { option: true }], // '' is a site without Ask AI
  app: async ({ page, context, server, accounts, questions, askUrl }, use) => {
    // Whatever js/config.js says, the tests use the stand-in.
    await context.addInitScript((to) => {
      let config;
      Object.defineProperty(window, 'APP_CONFIG', { get: () => config, set: (c) => { config = { ...c, askUrl: to }; } });
    }, askUrl);
    const app = new App(page, server.url, accounts), wrong = [];
    context.on('weberror', (e) => wrong.push(e.error().message));
    context.on('response', (r) => { if (r.status() >= 400 && new URL(r.url()).origin === app.origin) wrong.push(`${r.status()} for ${r.url()}`); });
    await context.route((url) => /^http/.test(url.protocol) && url.origin !== app.origin, (route) => {
      const { hostname } = new URL(route.request().url());
      if (hostname.endsWith('.supabase.co')) return accounts.handle(route);
      if (hostname.endsWith('.workers.dev')) return questions.handle(route);
      wrong.push(`Asked another website for ${route.request().url()}`);
      return route.abort();
    });
    await context.clock.setFixedTime(NOW);
    await use(app);
    expect(wrong, 'errors on the page, missing files, or calls to other websites').toEqual([]);
  },
});

module.exports = { test, expect, USER, NOW };
