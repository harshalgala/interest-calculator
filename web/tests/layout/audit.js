/*
 * Layout audit: opens the app in Chrome in many states and widths, and reports sideways scroll,
 * broken numbers and words, cut-off text, fields, dates and dropdowns, and overlapping text.
 *
 *   npm install                   # once; uses the Chrome you have installed
 *   npm run layout                # everything, about 3 minutes
 *   npm run layout -- tabs        # only parts whose name contains "tabs"
 *   npm run layout -- --safari    # in Safari's engine, as on an iPhone (see docs/APPS.md)
 *   npm run layout -- --url=https://… # a deployed copy instead of these files
 *
 * Exits with 1 if anything is found. Accounts are simulated: nothing reaches Supabase.
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { serve } = require('../../serve.js');
const { letter } = require('../e2e/letters.js');

const args = process.argv.slice(2);
const only = args.filter((a) => !a.startsWith('--'));
let url = args.find((a) => a.startsWith('--url='))?.slice(6);
const safari = args.includes('--safari');
const AT_ONCE = 4; // more overloads a 4-core computer and is no faster
const CHECK = fs.readFileSync(path.join(__dirname, 'check.js'), 'utf8');

// From 1280 the menu stands beside the page. Two columns of results start at about 1700 with it, and tables beside charts at 1900.
const WIDTHS = [280, 300, 320, 340, 360, 375, 390, 412, 430, 480, 540, 600, 720, 860, 880, 1000, 1200, 1280, 1440, 1700, 1920];
const NARROW = WIDTHS.filter((w) => w <= 880);
const TOUR_WIDTHS = [280, 320, 360, 390, 480, 720, 1280];

/* ------------------------------ Test data ------------------------------ */
const LONG = 'Homeloanwithaverylongnamewithoutspaces12';
const BIG = '500000000';
const bigLoans = {
  loans: [LONG, 'Second home loan from the other bank'].map((name) => ({
    name, amount: BIG, rate: '10.25', months: '240', start: '2026-12-10', mode: 'emi', stepPct: '5', holdMonths: '10',
    lumps: [{ date: '2027-06-10', amount: '50000000' }], rateChanges: [{ date: '2027-12-21', rate: '11.75' }],
  })),
  remind: { when: 'day', day: '28', time: '23:59', span: 'all', each: true, id: 'abcd1234' },
};
const everyKind = (amount, monthly) => ['savings', 'fd', 'rd', 'market', 'locked', 'lent', 'income', 'other'].map((kind) => ({
  kind, name: '', amount, monthly, rate: '10', start: '2026-07-01', maturity: '2027-07-01', date: '2027-06-01', repeat: 'yearly',
}));
const BIG_INPUTS = {
  'cic.last.portfolio': bigLoans,
  'cic.last.loan': { solveFor: 'repayment', amount: BIG, rate: '10.25', years: '25', months: '6', freq: 'fortnightly', extra: '10000', offset: '1000000', ioYears: '2', feeUpfront: '100000', feeMonthly: '1000', feeAnnual: '10000', rateChanges: [{ year: '2.5', rate: '11.75' }], rateChangeMode: 'keepTerm' },
  'cic.last.compound': { initial: BIG, rate: '10.25', years: '25', months: '6', contribution: '1000000', compoundFreq: 'monthly', contribFreq: 'monthly', contribTiming: 'end', contribChangeType: 'amount', contribChangeValue: '100000', lumps: [{ year: '2.5', amount: '50000000' }] },
  'cic.last.sip': { monthly: '10000000', initial: BIG, years: '30', stepPct: '7.5', low: '-5.25', mid: '10.25', high: '15.75' },
  'cic.last.retire': { ask: 'need', corpus: BIG, spend: '1000000', stopIn: '25', years: '40', saved: '10000000', inflation: '6.75', low: '5.25', mid: '10.25', high: '15.75', shock: '20' },
  'cic.last.goal': { target: BIG, date: '2065-12-31', initial: BIG, rate: '10.25', inflation: '6.75', stepPct: '7.5' },
  'cic.last.simple': { principal: BIG, rate: '10.25', years: '25', months: '6', days: '15' },
  'cic.last.strategy': { items: everyKind(BIG, '10000000'), surplus: '10000000', reserveMonths: '5', every: '3', order: 'rate', altRate: '5', marketRate: '10', taxCountry: 'IN', income: BIG, regime: 'old', age: 'superSenior', salaried: true, other80C: '150000', otherDed: '50000', loanKinds: ['home', 'education'] },
};
const US_INPUTS = {
  'cic.last.strategy': { items: everyKind('10000', '500'), surplus: '1000', reserveMonths: '5', every: '3', order: 'balance', altRate: '5', marketRate: '10', taxCountry: 'US', income: '100000', status: 'mfj', stateRate: '5', salt: '10000', otherItemized: '5000', carQualifies: true, loanKinds: ['home', 'car'] },
};
const USER = {
  id: '11111111-1111-1111-1111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'a.very.long.address.for.testing@some-long-domain.example.com',
  app_metadata: {}, user_metadata: { tour: 'done' }, identities: [], created_at: '2026-01-01T00:00:00Z',
};
const now = new Date().toISOString();
const SAVED = [
  { id: 'a', name: LONG + LONG, type: 'portfolio', inputs: {}, summary: '2 loans · ₹1,00,00,00,000.00 · interest ₹1,31,94,46,900.19', created_at: now, updated_at: now },
  { id: 'b', name: 'Car', type: 'loan', inputs: {}, summary: 'Repayment: ₹1,321.51 — ₹1,00,000.00 over 10 yrs', created_at: now, updated_at: now },
];
function session() {
  const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 36000;
  const token = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: USER.id, exp, role: 'authenticated' })}.${part('test')}`;
  return { access_token: token, token_type: 'bearer', expires_in: 36000, expires_at: exp, refresh_token: 'test', user: USER };
}

/* ------------------------------ Driving the app ------------------------------ */
let browser;
async function openApp(part, { data = {}, signedIn = false, offline = false, usd = false, style = '' } = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: usd ? 'en-US' : 'en-IN', serviceWorkers: 'block' });
  part.contexts.push(context);
  const page = await context.newPage();
  page.on('pageerror', (e) => part.problems.set(`PAGE-ERROR :: ${e.message} ::`, new Set(['-'])));
  await page.route('https://*.supabase.co/**', (r) => (offline ? r.abort() : r.fulfill({
    status: 200, contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' },
    body: JSON.stringify(r.request().url().includes('/auth/') ? USER : SAVED),
  })));
  await page.addInitScript(() => { // Ask AI is on, whatever js/config.js says
    let config;
    Object.defineProperty(window, 'APP_CONFIG', { get: () => config, set: (c) => { config = { ...c, askUrl: 'https://loan-questions.test.workers.dev/' }; } });
  });
  await page.route('https://*.workers.dev/**', (r) => r.abort());
  const stored = { 'cic.tour': 'done', ...data, ...(signedIn ? { 'cic.auth': session() } : {}) };
  await page.addInitScript((s) => { for (const k in s) localStorage.setItem(k, JSON.stringify(s[k])); }, stored);
  await page.goto(url);
  await page.addScriptTag({ content: CHECK });
  if (style) await page.addStyleTag({ content: style });
  await page.waitForTimeout(900);
  return page;
}
const click = (page, sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
async function showTab(page, tab) {
  await click(page, `[data-tab="${tab}"]`);
  // Open everything, and show all sections of My loans at once, so one pass sees it all.
  await page.evaluate(() => {
    document.querySelectorAll('.panel:not([hidden]) details').forEach((d) => { d.open = true; });
    document.querySelectorAll('.off').forEach((e) => e.classList.remove('off'));
  });
  await page.waitForTimeout(350);
}
/** Check what is on screen at each width, giving charts a moment to resize. */
async function sweep(part, page, where, widths = WIDTHS) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });
    await page.waitForTimeout(70);
    const problems = await page.evaluate(async () => {
      for (let k = 0; k < 12 && document.documentElement.scrollWidth > innerWidth; k++) await new Promise((r) => setTimeout(r, 60));
      return window.layoutProblems();
    });
    part.checks++;
    for (const p of problems) {
      const key = `${where} ${p}`;
      if (!part.problems.has(key)) part.problems.set(key, new Set());
      part.problems.get(key).add(width);
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}

/* ------------------------------ What is checked ------------------------------ */
const PARTS = {};
const TABS = { a: ['dashboard', 'portfolio', 'loan', 'compound', 'guide'], b: ['ask', 'strategy', 'sip', 'goal', 'retire', 'simple', 'saved', 'apps'] };
const LOOKS = {
  examples: {},
  big: { data: BIG_INPUTS },
  usd: { data: US_INPUTS, usd: true, signedIn: true },
  'large-text': { style: 'html { font-size: 20px } body { font-size: 19px }' },
};
for (const [look, opts] of Object.entries(LOOKS)) {
  for (const [half, tabs] of Object.entries(TABS)) {
    PARTS[`tabs-${look}-${half}`] = async (part) => {
      const page = await openApp(part, opts);
      for (const tab of tabs) {
        await showTab(page, tab);
        if (look !== 'big') { // empty rows, as when someone has just added one
          if (tab === 'portfolio') { await click(page, '#pf-remind-on'); await click(page, '[data-add-lump]'); await click(page, '[data-add-rate]'); }
          if (tab === 'loan' || tab === 'compound') await click(page, `#panel-${tab} [data-add]`);
        }
        await sweep(part, page, tab);
      }
    };
  }
}
PARTS['views-schedules'] = async (part) => {
  const page = await openApp(part, { data: BIG_INPUTS });
  await showTab(page, 'portfolio');
  for (const v of ['years', 'days']) {
    await click(page, `[name="view-portfolio"][value="${v}"]`);
    await page.waitForTimeout(400);
    await sweep(part, page, `portfolio (${v})`, NARROW);
  }
  await showTab(page, 'compound');
  await click(page, '[name="view-compound"][value="months"]');
  await sweep(part, page, 'compound (months)', NARROW);
  await showTab(page, 'sip');
  await click(page, '[name="view-sip"][value="months"]');
  await sweep(part, page, 'sip (months)', NARROW);
  await showTab(page, 'goal');
  await click(page, '[name="view-goal"][value="months"]');
  await sweep(part, page, 'goal (months)', NARROW);
};
PARTS['views-menu'] = async (part) => {
  for (const [name, opts] of [['examples', {}], ['large-text', LOOKS['large-text']], ['signed in', { signedIn: true }]]) {
    const page = await openApp(part, opts);
    const problem = (text) => part.problems.set(`menu (${name}): ${text}`, new Set(['-']));
    /** Whether the menu becomes shown or hidden, giving it time to slide. */
    const becomes = (shown) => page.waitForFunction((want) => {
      const menu = document.querySelector('#menu');
      return menu.checkVisibility({ visibilityProperty: true }) === want && (!want || menu.getBoundingClientRect().left === 0);
    }, shown, { timeout: 3000 }).then(() => true, () => false);
    if (!await becomes(true)) problem('it is not beside the page on a wide screen');
    await click(page, '#menuBtn');
    if (!await becomes(false)) problem('the button does not hide it');
    await showTab(page, 'loan');
    await sweep(part, page, `loan (menu hidden, ${name})`, [1280, 1440, 1700, 1920]);
    await page.reload();
    await page.waitForTimeout(500);
    if (!await becomes(false)) problem('hiding it is not remembered');
    await page.addScriptTag({ content: CHECK });
    if (opts.style) await page.addStyleTag({ content: opts.style });
    for (const width of WIDTHS.filter((w) => w < 1280)) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); })); // drawn at its new size
      if (!await becomes(false)) problem(`it covers the page before it is opened, at ${width}`);
      await click(page, '#menuBtn');
      if (!await becomes(true)) problem(`it does not open at ${width}`);
      for (const p of await page.evaluate(() => window.layoutProblems())) part.problems.set(`menu (${name}) ${p}`, new Set([width]));
      part.checks++;
      await click(page, '[data-tab="goal"]');
      if (!await becomes(false)) problem(`it stays open after choosing a page, at ${width}`);
    }
  }
};
PARTS['views-today'] = async (part) => {
  const page = await openApp(part, { data: BIG_INPUTS });
  const labels = () => page.evaluate(() => [...document.querySelectorAll('.real-tag')].filter((e) => getComputedStyle(e).display !== 'none').length);
  if (await labels()) part.problems.set("today's money labels show while the switch is off", new Set(['-']));
  await showTab(page, 'compound');
  await click(page, '#panel-compound [data-real-on]');
  await page.waitForTimeout(500);
  if (!await labels()) part.problems.set("today's money labels are missing while the switch is on", new Set(['-']));
  for (const tab of ['compound', 'portfolio', 'strategy', 'loan', 'sip', 'goal', 'retire', 'simple', 'dashboard']) {
    await showTab(page, tab);
    await sweep(part, page, `${tab} (today's money)`, NARROW);
  }
};
PARTS['views-choices'] = async (part) => {
  const page = await openApp(part, { data: BIG_INPUTS });
  await showTab(page, 'portfolio');
  await page.evaluate(() => document.querySelectorAll('#pf-loans input[value="io"]').forEach((e) => e.click()));
  await page.waitForTimeout(500);
  await sweep(part, page, 'portfolio (interest only)', NARROW);
  await showTab(page, 'retire');
  await click(page, '[name="view-retire"][value="months"]');
  for (const ask of ['last', 'income']) {
    await page.selectOption('#rt-ask', ask);
    await page.waitForTimeout(400);
    await sweep(part, page, `retire (${ask})`, NARROW);
  }
  await showTab(page, 'loan');
  await click(page, '[name="view-loan"][value="rows"]');
  for (const solve of ['amount', 'rate', 'term']) {
    await page.selectOption('#ln-solve', solve);
    await page.waitForTimeout(250);
    await sweep(part, page, `loan (${solve})`, NARROW);
  }
};
PARTS['views-report'] = async (part) => {
  for (const [name, opts] of [['big', { data: { ...BIG_INPUTS, 'cic.real': true, 'cic.reportName': LONG + LONG } }], ['large-text', LOOKS['large-text']]]) {
    const page = await openApp(part, opts);
    await showTab(page, 'dashboard');
    await click(page, '#dashReport');
    await page.waitForSelector('#reportDialog[open]');
    await page.evaluate(() => { document.querySelector('[data-report-share]').hidden = false; }); // phones have it
    await sweep(part, page, `summary (${name})`);
  }
};
PARTS['views-ask'] = async (part) => {
  for (const [name, opts] of [['examples', {}], ['big', { data: BIG_INPUTS }], ['Hindi', { data: { ...BIG_INPUTS, 'cic.guideLang': 'hi' } }], ['Gujarati, large text', { data: { 'cic.guideLang': 'gu' }, style: LOOKS['large-text'].style }]]) {
    const page = await openApp(part, opts);
    await showTab(page, 'ask');
    for (let i = 0; i < 5; i++) await click(page, `[data-ask-try-one="${i}"]`);
    await page.fill('#ask-q', name === 'examples' ? 'What if I pay a little more every month on both of my loans until the end of next year? '.repeat(4).slice(0, 300) : 'What if I pay 5,000 extra a month on my home loan until the end of next year?');
    await click(page, '#askForm [type="submit"]');
    await page.waitForTimeout(200);
    await sweep(part, page, `ask: answers (${name})`);
    await page.close();
  }
};
PARTS['views-letter'] = async (part) => {
  for (const [name, opts] of [['examples', {}], ['large-text', LOOKS['large-text']]]) {
    const page = await openApp(part, opts);
    await showTab(page, 'portfolio');
    await click(page, '#pf-letter');
    await page.evaluate(() => { const n = document.querySelector('[data-letter-note]'); n.hidden = false; n.textContent = 'The reader couldn’t be downloaded. Connect to the internet and try again. After the first time it also works offline.'; });
    for (const step of ['pick', 'busy', 'password']) {
      await page.evaluate((s) => {
        document.querySelectorAll('[data-letter-step]').forEach((e) => { e.hidden = e.dataset.letterStep !== s; });
        document.querySelector('[data-letter-busy]').textContent = 'Getting the reader ready. The first time, it downloads up to 10 MB…';
      }, step);
      await sweep(part, page, `loan letter: ${step} (${name})`, NARROW);
    }
    await page.setInputFiles('#letterFile', { name: 'letter.pdf', mimeType: 'application/pdf', buffer: letter([['Loan Amount', 'Rs. 50,00,00,000'], ['Rate of Interest', '10.25% p.a. (floating)'], ['Monthly EMI', 'Rs. 90,00,000']]) });
    await page.waitForSelector('#letterForm:not([hidden])');
    await sweep(part, page, `loan letter: check (${name})`);
  }
};
PARTS['invalid-inputs'] = async (part) => {
  const blank = { name: '', amount: '', rate: '10', months: '120', start: '2026-12-01', mode: 'emi' };
  const page = await openApp(part, { data: { 'cic.last.portfolio': { loans: [blank, { ...blank, amount: '100000', start: '' }] } } });
  for (const tab of ['dashboard', 'portfolio', 'strategy']) { await showTab(page, tab); await sweep(part, page, `${tab} (invalid)`); }
  await showTab(page, 'goal');
  await page.fill('#gp-date', '2020-01-01');
  await page.waitForTimeout(400);
  await sweep(part, page, 'goal (invalid)');
  await showTab(page, 'sip');
  await page.fill('#sip-low', '20');
  await page.waitForTimeout(400);
  await sweep(part, page, 'sip (returns out of order)');
  await showTab(page, 'retire');
  await page.fill('#rt-corpus', '');
  await page.waitForTimeout(400);
  await sweep(part, page, 'retire (invalid)');
  await showTab(page, 'loan');
  await page.selectOption('#ln-solve', 'term');
  await page.fill('#ln-repay', '1');
  await page.waitForTimeout(400);
  await sweep(part, page, 'loan (invalid)');
};
PARTS['account-signed-in'] = async (part) => {
  const page = await openApp(part, { signedIn: true, data: { 'cic.editing': { portfolio: { where: 'cloud', id: 'a', name: LONG + LONG, uid: USER.id, saved: 'x' } } } });
  await showTab(page, 'dashboard');
  await sweep(part, page, 'dashboard (signed in)');
  await showTab(page, 'portfolio');
  await sweep(part, page, 'portfolio (editing a save)');
  await click(page, '#accountBtn');
  await sweep(part, page, 'account dialog');
};
PARTS['account-offline'] = async (part) => {
  const [a, b] = SAVED;
  const items = [{ ...a, pending: 'edit', base: a.updated_at, at: now, rev: 1 }, { ...b, pending: 'new', error: 'Saving this kind of calculation to accounts isn’t switched on for this site yet. Use “Copy link” to keep it for now.' }, { ...b, id: 'c', name: `${LONG} (copy)` }];
  const open = (id, name, base) => ({ where: 'cloud', id, name, uid: USER.id, base, saved: 'x' });
  const page = await openApp(part, { signedIn: true, offline: true, data: {
    [`cic.account.${USER.id}`]: { listed: true, items },
    'cic.editing': { portfolio: open('a', a.name, a.updated_at), loan: open('b', b.name), simple: open('c', LONG, 'an older version') },
  } });
  // As if they were just saved, so the bar says what the account's side is.
  await page.evaluate(() => { for (const b of document.querySelectorAll('#panel-portfolio [data-act="save"]')) b.click(); });
  await page.waitForTimeout(400);
  for (const tab of ['saved', 'portfolio', 'simple', 'dashboard']) { await showTab(page, tab); await sweep(part, page, `${tab} (no connection)`); }
};
PARTS['account-guest'] = async (part) => {
  const page = await openApp(part);
  await click(page, '#panel-portfolio [data-act="save"]');
  await page.fill('#save-name', LONG + LONG);
  await sweep(part, page, 'save dialog');
  await click(page, '[data-save-submit]');
  await page.waitForTimeout(400);
  for (const tab of ['saved', 'portfolio']) { await showTab(page, tab); await sweep(part, page, `${tab} (guest save)`); }
  await click(page, '#accountBtn');
  for (const mode of ['signup', 'signin', 'forgot']) { await click(page, `#authDialog [data-mode="${mode}"]`); await sweep(part, page, `${mode} dialog`); }
};
for (const lang of ['en', 'gu', 'hi']) {
  PARTS[`tour-${lang}`] = async (part) => {
    const page = await openApp(part, { data: { 'cic.guideLang': lang, 'cic.tour': 'new' } });
    await page.waitForSelector('dialog.tour');
    await sweep(part, page, 'tour welcome', TOUR_WIDTHS);
    let step = 0;
    for (;;) {
      await click(page, '.tour .btn[data-tour="next"]');
      await page.waitForTimeout(80);
      if (!await page.locator('dialog.tour').count()) break;
      await sweep(part, page, `tour step ${++step}`, TOUR_WIDTHS);
    }
    if (step < 2) throw new Error('The tour did not run.');
    await showTab(page, 'guide');
    await sweep(part, page, 'guide');
  };
}

/* ------------------------------ Run ------------------------------ */
async function main() {
  let playwright;
  try { playwright = require('playwright'); } catch {
    console.error('Playwright is needed: npm install');
    return 2;
  }
  const names = Object.keys(PARTS).filter((n) => !only.length || only.some((o) => n.includes(o)));
  if (!names.length) { console.error(`No such part. Parts: ${Object.keys(PARTS).join(', ')}`); return 2; }
  const server = url ? null : await serve();
  url ||= server.url;
  browser = safari ? await playwright.webkit.launch() : await playwright.chromium.launch({ channel: 'chrome' });
  // The longest first, so none is left running alone at the end.
  const queue = names.sort((a, b) => b.startsWith('tour') - a.startsWith('tour'));
  let total = 0, checks = 0;
  async function worker() {
    for (let name = queue.shift(); name; name = queue.shift()) {
      const part = { problems: new Map(), contexts: [], checks: 0 };
      const t = Date.now();
      try { await PARTS[name](part); } catch (e) { part.problems.set(`COULD-NOT-FINISH :: ${e.message.split('\n')[0]} ::`, new Set(['-'])); }
      for (const c of part.contexts) await c.close();
      total += part.problems.size; checks += part.checks;
      console.log(`${part.problems.size ? '✗' : '✓'} ${name}: ${part.problems.size} problems in ${part.checks} checks (${Math.round((Date.now() - t) / 1000)}s)`);
      for (const [p, widths] of part.problems) console.log(`    ${p}  @ ${[...widths].join(', ')}`);
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  await browser.close();
  server?.close();
  console.log(`\n${total ? `${total} problems` : 'No problems'} in ${checks} checks.`);
  return total ? 1 : 0;
}
if (require.main === module) main().then((code) => { process.exitCode = code; }, (e) => { console.error(e); process.exitCode = 2; });
else module.exports = { PARTS: Object.keys(PARTS) };
