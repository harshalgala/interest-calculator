/*
 * Checks the pages as the iPhone app shows them:  npm run test:iphone
 * It uses Safari's engine and a stand-in for the app (app.js). Exits with 1 if anything is wrong.
 * The real app is checked on GitHub's Mac: ios/LoanCalculatorUITests.
 */
'use strict';
const { open } = require('./app.js');
const SITE = 'https://harshalgala.github.io/interest-calculator/';

let ok = 0, bad = 0;
function check(name, passed, got = '') {
  if (passed) { ok++; return; }
  bad++;
  console.log(`  ✗ ${name}`, got);
}

/** Opens the app with the tour already seen. Keeps what the page asked for, and says yes unless told otherwise. */
async function start({ options, data = { 'cic.tour': 'done' } } = {}) {
  const asked = [], errors = [], says = {};
  const app = await open({ options, onRequest(request) { asked.push(request); return says[request.action] ?? true; } });
  const { page } = app;
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('https://*.supabase.co/**', (route) => route.abort());
  await page.addInitScript((d) => { for (const k in d) if (localStorage[k] == null) localStorage[k] = JSON.stringify(d[k]); }, data);
  await page.goto(app.url);
  await page.waitForFunction(() => document.querySelector('#panel-portfolio .hero-value')?.textContent !== '—');
  /** What the page asked for last, once it has asked. */
  async function last(action, count = 1) {
    for (let i = 0; i < 100; i++) {
      const found = asked.filter((r) => r.action === action);
      if (found.length >= count) return found.at(-1);
      await page.waitForTimeout(50);
    }
    return null;
  }
  const click = (sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
  const toast = async (text) => page.waitForFunction((t) => document.querySelector('#toast').textContent.includes(t), text, { timeout: 5000 }).then(() => true, () => false);
  /** Whether the message can really be seen: the screen has to look different without it. */
  async function toastSeen() {
    const style = (css) => page.evaluate((c) => { document.querySelector('#toast').style.cssText = c; }, css);
    const picture = async () => page.screenshot({ clip: await page.locator('#toast').boundingBox() });
    const stay = 'transition: none; opacity: 1; transform: translate(-50%, 0);'; // however slow this computer is
    await style(stay);
    const shown = await picture();
    await style(`${stay} visibility: hidden;`);
    const without = await picture();
    await style('');
    return !shown.equals(without);
  }
  return { ...app, asked, errors, says, last, click, toast, toastSeen };
}

const CHECKS = {
  async starts() {
    const a = await start({ data: {} });
    check('the tour is offered', await a.page.waitForSelector('dialog.tour', { timeout: 5000 }).then(() => true, () => false));
    check('it knows it is an iPhone', await a.page.evaluate(() => `${Native.platform} ${Native.device}`) === 'ios phone');
    check('no service worker', !await a.page.evaluate(async () => (await navigator.serviceWorker?.getRegistrations())?.length));
    check('fields don’t zoom in', /maximum-scale=1/.test(await a.page.getAttribute('meta[name="viewport"]', 'content')));
    check('guest wording', /stays on this phone only/.test(await a.page.textContent('#guestBar')), await a.page.textContent('#guestBar'));
    return a;
  },
  async 'every tab fits'() {
    const a = await start();
    for (const tab of await a.page.$$eval('[data-tab]', (e) => [...new Set(e.map((x) => x.dataset.tab))])) {
      await a.click(`[data-tab="${tab}"]`);
      await a.page.waitForTimeout(150);
      const wide = await a.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      check(`${tab} has no sideways scroll`, wide <= 0, wide);
      check(`${tab} has its numbers`, await a.page.$$eval(`#panel-${tab} .hero-value`, (e) => e.every((x) => /\d/.test(x.textContent))));
    }
    return a;
  },
  async files() {
    const a = await start();
    await a.click('[data-tab=portfolio]');
    await a.click('#panel-portfolio [data-act=csv]');
    const csv = await a.last('save');
    check('CSV', csv?.name === 'portfolio-schedule.csv' && /Due|Payment/i.test(csv.bytes.toString()), csv?.name);
    await a.click('[data-tab=dashboard]');
    await a.click('#dashReport');
    await a.page.waitForSelector('#reportDialog[open]');
    a.says.save = false;
    await a.click('[data-report-save]');
    const pdf = await a.last('save', 2);
    check('PDF', pdf?.type === 'application/pdf' && pdf.bytes.subarray(0, 5).toString() === '%PDF-', pdf?.name);
    check('the PDF links to the website', pdf?.bytes.toString('latin1').toLowerCase().includes(Buffer.from(SITE).toString('hex')));
    await a.page.waitForTimeout(300);
    check('cancelling says nothing', !/saved/.test(await a.page.textContent('#toast')));
    a.says.save = true;
    await a.click('[data-report-save]');
    check('saving says so', await a.toast('PDF saved'));
    check('and it isn’t hidden behind the open window', await a.toastSeen());
    await a.click('[data-report-share]');
    check('share', (await a.last('share'))?.type === 'application/pdf');
    return a;
  },
  async calendar() {
    const a = await start();
    await a.click('[data-tab=portfolio]');
    await a.click('[data-view=remind]');
    await a.click('#pf-remind-on');
    check('advice is for an iPhone', /Default Calendar/.test(await a.page.textContent('[data-remind-tips]')) && !/Android/.test(await a.page.textContent('[data-remind-tips]')));
    a.says.calendar = false;
    await a.click('#pf-remind-add');
    const ics = (await a.last('calendar'))?.bytes.toString() || '';
    const count = ics.split('BEGIN:VEVENT').length - 1;
    check('calendar file', count === 12 && ics.includes(`URL:${SITE}`), count);
    await a.page.waitForTimeout(300);
    check('a refusal isn’t remembered as added', !/added reminders/.test(await a.page.textContent('[data-remind-out]')));
    a.says.calendar = true;
    await a.click('#pf-remind-add');
    check('adding says so', await a.toast('Added 12 reminders to your calendar'), await a.page.textContent('#toast'));
    const boxes = [];
    let answer = false;
    a.page.on('dialog', (d) => { boxes.push(d.message()); return answer ? d.accept() : d.dismiss(); });
    await a.click('#pf-remind-add');
    check('asks before adding twice', /already added/.test(boxes[0]) && a.asked.filter((r) => r.action === 'calendar').length === 2, boxes);
    answer = true;
    await a.click('#pf-remind-add');
    check('adds again when told to', !!await a.last('calendar', 3));
    return a;
  },
  async 'links and printing'() {
    const a = await start();
    await a.click('[data-tab=compound]');
    await a.click('#panel-compound [data-act=link]');
    const link = await a.last('copy');
    check('a copied link opens the website', link?.text.startsWith(`${SITE}#c=compound&d=`), link?.text);
    check('copying says so', await a.toast('Link copied'));
    await a.click('#panel-compound [data-act=print]');
    check('print', !!(await a.last('print'))?.name);
    check('account emails open the website', await a.page.evaluate(() => window.pageUrl) === SITE);
    return a;
  },
  async colours() {
    const a = await start({ options: { colorScheme: 'light' } });
    const now = async (n) => (await a.last('theme', n))?.background;
    check('light', await now(1) === '#f5f3ee', await now(1));
    await a.page.emulateMedia({ colorScheme: 'dark' });
    check('follows the phone', await now(2) === '#0e1412', await now(2));
    await a.click('#themeToggle');
    check('the button wins', await now(3) === '#f5f3ee', await now(3));
    await a.page.reload();
    check('and is remembered', await now(4) === '#f5f3ee', await now(4));
    return a;
  },
  async 'guest saves'() {
    const a = await start();
    await a.click('[data-tab=portfolio]');
    await a.click('#panel-portfolio [data-act=save]');
    check('the dialog says where', /on this phone only/.test(await a.page.textContent('#saveDialog')));
    await a.page.fill('#save-name', 'Home');
    await a.click('[data-save-submit]');
    check('saving says where', await a.toast('Saved “Home” on this phone only'), await a.page.textContent('#toast'));
    await a.page.locator('#panel-portfolio input[type=number]').first().fill('90000');
    await a.click('#panel-portfolio [data-act=save]');
    check('changes aren’t called temporary', await a.toast('Saved changes to “Home”') && !/temporary/.test(await a.page.textContent('#toast')), await a.page.textContent('#toast'));
    await a.page.close();
    const again = await a.context.newPage(); // the app closed and opened again
    await again.route('https://*.supabase.co/**', (route) => route.abort());
    await again.goto(a.url);
    await again.evaluate(() => document.querySelector('[data-tab=saved]').click());
    check('kept after closing', /Home/.test(await again.textContent('#tabList')), await again.textContent('#tabList'));
    return a;
  },
  async iPad() {
    const a = await start({ options: { viewport: { width: 820, height: 1130 }, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)' } });
    check('it knows it is an iPad', await a.page.evaluate(() => Native.device) === 'iPad');
    check('wording', /stays on this iPad only/.test(await a.page.textContent('#guestBar')));
    return a;
  },
};

async function main() {
  const queue = Object.entries(CHECKS);
  async function worker() {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [name, run] = next;
      let app;
      try { app = await run(); check(`${name}: no page errors`, !app.errors.length, app.errors); } catch (e) { check(name, false, e.message.split('\n')[0]); }
      await app?.close();
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  console.log(bad ? `${bad} problems, ${ok} checks passed.` : `All ${ok} checks passed.`);
  return bad ? 1 : 0;
}
main().then((code) => process.exit(code), (e) => { console.error(e.message); process.exit(1); });
