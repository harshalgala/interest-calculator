/* UI layer: wires forms to the Calc engine, renders results, charts and tables. */
(function () {
  'use strict';
  const { FREQ_LABEL, LOAN_FREQ, num } = window.Calc;
  const Native = window.Native || null; // set only inside the Android and iPhone apps
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  // Leaves the words alone if they are the same: replacing them in the middle of a press makes Safari drop the click.
  const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  const lastHtml = new WeakMap();
  const setHtml = (el, html) => { if (lastHtml.get(el) !== html) { lastHtml.set(el, html); el.innerHTML = html; } };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } },
  };

  /* ------------------------------ Formatting ------------------------------ */
  const CURRENCIES = [
    ['USD', 'USD $'], ['EUR', 'EUR €'], ['GBP', 'GBP £'], ['INR', 'INR ₹'], ['AUD', 'AUD A$'], ['CAD', 'CAD C$'],
    ['NZD', 'NZD NZ$'], ['JPY', 'JPY ¥'], ['CNY', 'CNY ¥'], ['SGD', 'SGD S$'], ['AED', 'AED'], ['ZAR', 'ZAR R'],
    ['CHF', 'CHF'], ['NONE', 'No symbol'],
  ];
  const LOCALE_CURRENCY = { 'en-IN': 'INR', 'hi-IN': 'INR', 'en-GB': 'GBP', 'en-AU': 'AUD', 'en-CA': 'CAD', 'en-NZ': 'NZD', 'ja-JP': 'JPY', 'zh-CN': 'CNY', 'en-SG': 'SGD', 'en-ZA': 'ZAR', 'de-CH': 'CHF' };
  const locale = navigator.language || 'en-US';
  let currency = store.get('cic.currency', LOCALE_CURRENCY[locale] || (/^(de|fr|es|it|nl|pt|fi|el)/.test(locale) ? 'EUR' : 'USD'));
  let moneyFmt, compactFmt;
  function buildFormatters() {
    const opts = currency === 'NONE'
      ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
      : { style: 'currency', currency, minimumFractionDigits: currency === 'JPY' ? 0 : 2, maximumFractionDigits: currency === 'JPY' ? 0 : 2 };
    const numLocale = currency === 'INR' ? 'en-IN' : locale; // ₹ reads best as 8,00,000
    moneyFmt = new Intl.NumberFormat(numLocale, opts);
    compactFmt = new Intl.NumberFormat(numLocale, { ...(currency === 'NONE' ? {} : { style: 'currency', currency }), notation: 'compact', maximumFractionDigits: 1 });
  }
  const money = (v) => (Number.isFinite(v) ? moneyFmt.format(Math.abs(v) < 0.005 ? 0 : v) : '—');
  const pct = (v, d = 2) => (v == null || !Number.isFinite(v) ? '—' : `${(v * 100).toLocaleString(locale, { maximumFractionDigits: d })}%`);
  function term(years) {
    const m = Math.round(years * 12);
    const y = Math.floor(m / 12), mm = m % 12;
    const parts = [];
    if (y) parts.push(`${y} yr${y === 1 ? '' : 's'}`);
    if (mm || !y) parts.push(`${mm} mth${mm === 1 ? '' : 's'}`);
    return parts.join(' ');
  }
  const freqWord = { weekly: 'week', fortnightly: 'fortnight', monthly: 'month' };

  /* ------------------------------ Theme ------------------------------ */
  // Follows the device until the button is used; then the chosen theme is kept.
  const themeBtn = $('#themeToggle');
  const ICONS = {
    light: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    dark: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" fill="currentColor"/></svg>',
  };
  const deviceDark = matchMedia('(prefers-color-scheme: dark)');
  const themeNow = () => document.documentElement.dataset.theme || (deviceDark.matches ? 'dark' : 'light');
  function showTheme() {
    const t = themeNow(), other = t === 'dark' ? 'light' : 'dark';
    themeBtn.innerHTML = ICONS[t];
    themeBtn.title = `Switch to ${other} theme`;
    themeBtn.setAttribute('aria-label', themeBtn.title);
    // The browser's own bar and controls match the page.
    $('meta[name="color-scheme"]').content = t === 'light' ? 'only light' : 'dark';
    for (const m of $$('meta[name="theme-color"]')) m.content = cssVar('--bg');
    Native?.theme(cssVar('--bg'));
  }
  // iPhones and iPads zoom in on a small form field and stay zoomed. This stops that; pinching still zooms there.
  if (/iPhone|iPod|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) $('meta[name="viewport"]').content += ', maximum-scale=1';
  themeBtn.addEventListener('click', () => {
    const t = themeNow() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem('cic.theme', t); } catch { /* blocked */ }
    showTheme();
    refreshAll();
  });
  deviceDark.addEventListener?.('change', () => { showTheme(); refreshAll(); });

  /* ------------------------------ Currency ------------------------------ */
  const curSel = $('#currency');
  curSel.innerHTML = CURRENCIES.map(([c, l]) => `<option value="${c}">${l}</option>`).join('');
  curSel.value = currency;
  curSel.addEventListener('change', () => { currency = curSel.value; store.set('cic.currency', currency); buildFormatters(); refreshAll(); refreshEchoes(); });
  buildFormatters();

  /* ------------------------------ Amount echo: shows 800000 as ₹8,00,000.00 ------------------------------ */
  function echoFor(input) {
    let el = input.parentElement.querySelector(':scope > .echo');
    if (!el) { el = document.createElement('small'); el.className = 'echo'; el.setAttribute('aria-live', 'polite'); input.after(el); }
    const v = parseFloat(input.value);
    el.textContent = Number.isFinite(v) && Math.abs(v) >= 1000 ? money(v) : '';
  }
  function refreshEchoes() { for (const i of $$('input[data-echo]')) echoFor(i); }
  document.addEventListener('input', (e) => { if (e.target.matches?.('input[data-echo]')) echoFor(e.target); });

  /* ------------------------------ Frequency selects ------------------------------ */
  for (const sel of $$('select[data-freq]')) {
    const keys = Object.keys(window.Calc.FREQ);
    if (sel.dataset.freq.includes('continuous')) keys.push('continuous');
    sel.innerHTML = keys.map((k) => `<option value="${k}">${FREQ_LABEL[k]}</option>`).join('');
    sel.value = 'monthly';
  }

  /* ------------------------------ Dynamic lists ------------------------------ */
  function listCols(list) {
    return list.dataset.cols.split(',').map((s) => { const [k, l] = s.split(':'); return { k, l }; });
  }
  function addListRow(list, values = {}) {
    const row = document.createElement('div');
    row.className = 'list-row';
    row.innerHTML = listCols(list).map(({ k, l }) =>
      `<label class="field"><span class="label">${l}</span><input type="number" step="any" inputmode="decimal" data-k="${k}" value="${escapeHtml(values[k] ?? '')}" /></label>`
    ).join('') + '<button type="button" class="icon-btn remove" aria-label="Remove">×</button>';
    row.querySelector('.remove').addEventListener('click', () => { row.remove(); list.closest('form').dispatchEvent(new Event('input')); });
    list.appendChild(row);
    return row;
  }
  for (const btn of $$('[data-add]')) {
    btn.addEventListener('click', () => {
      const list = $(`[data-list="${btn.dataset.add}"]`, btn.closest('form'));
      const row = addListRow(list);
      row.querySelector('input').focus();
    });
  }

  /* ------------------------------ Gather / set inputs ------------------------------ */
  function gather(form) {
    const out = {};
    for (const el of form.elements) {
      if (!el.name || el.closest('.list-row')) continue;
      if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; }
      else out[el.name] = el.value;
    }
    for (const list of $$('[data-list]', form)) {
      out[list.dataset.list] = $$('.list-row', list).map((row) => {
        const o = {}; for (const i of $$('input', row)) o[i.dataset.k] = i.value; return o;
      }).filter((o) => Object.values(o).some((v) => v !== ''));
    }
    return out;
  }
  function setInputs(form, data) {
    if (!data) return;
    for (const el of form.elements) {
      if (!el.name || el.closest('.list-row') || !(el.name in data)) continue;
      if (el.type === 'radio') el.checked = el.value === data[el.name];
      else el.value = data[el.name];
    }
    for (const list of $$('[data-list]', form)) {
      list.innerHTML = '';
      for (const row of data[list.dataset.list] || []) addListRow(list, row);
      if ((data[list.dataset.list] || []).length) list.closest('details')?.setAttribute('open', '');
    }
  }

  /* ------------------------------ Charts ------------------------------ */
  const charts = {};
  const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  function drawChart(id, labels, datasets, { stacked = false, type = 'line', xTitle = 'Year', tipTitle = null, maxTicks = 10, yMax } = {}) {
    if (!window.Chart) return;
    const canvas = document.getElementById(id);
    if (charts[id]) charts[id].destroy();
    const grid = cssVar('--border'), text = cssVar('--muted');
    charts[id] = new Chart(canvas, {
      type,
      data: { labels, datasets },
      options: {
        responsive: true, maintainAspectRatio: false, animation: { duration: 250 },
        interaction: { mode: 'index', intersect: false },
        elements: { point: { radius: 0, hoverRadius: 4, hitRadius: 8 }, line: { tension: 0.15, borderWidth: 2 } },
        scales: {
          x: { stacked: stacked && type === 'bar', grid: { display: false }, ticks: { color: text, maxTicksLimit: maxTicks, autoSkip: true, maxRotation: 0 }, title: { display: !!xTitle, text: xTitle, color: text } },
          y: { stacked, max: yMax, grid: { color: grid }, border: { display: false }, ticks: { color: text, callback: (v) => compactFmt.format(v) } },
        },
        plugins: {
          legend: { labels: { color: text, usePointStyle: true, pointStyle: 'rectRounded', boxWidth: 10 } },
          tooltip: {
            callbacks: {
              title: (it) => (tipTitle ? tipTitle(it[0].dataIndex) : `Year ${it[0].label}`),
              label: (c) => (c.parsed.y == null ? null : ` ${c.dataset.label}: ${money(c.parsed.y)}`),
              // A dataset with its own `stack` (a goal line) is not part of the total.
              footer: stacked ? (it) => { const parts = it.filter((c) => !c.dataset.stack); return parts.length > 1 ? `Total: ${money(parts.reduce((s, c) => s + (c.parsed.y || 0), 0))}` : ''; } : undefined,
            },
          },
        },
      },
    });
  }
  function destroyChart(id) { if (charts[id]) { charts[id].destroy(); delete charts[id]; } }
  function ds(label, data, color, fill) {
    return { label, data, borderColor: color, backgroundColor: color + (fill ? '55' : ''), fill: fill || false };
  }
  const yearLabel = (t) => (Math.abs(t - Math.round(t)) < 1e-6 ? String(Math.round(t)) : t.toFixed(2).replace(/0+$/, ''));

  /* ------------------------------ Tables ------------------------------ */
  function renderTable(panel, cols, rows, opening) {
    const table = $('[data-table]', panel);
    const vis = cols.filter((c) => !c.csvOnly);
    const head = `<thead><tr>${vis.map((c) => `<th${c.num ? ' class="num"' : ''}>${c.label}</th>`).join('')}</tr></thead>`;
    const body = [];
    if (opening) body.push(`<tr class="opening">${vis.map((c, i) => `<td${c.num ? ' class="num"' : ''}>${i === 0 ? 'Start' : (opening[c.key] != null ? fmtCell(c, opening[c.key]) : '')}</td>`).join('')}</tr>`);
    for (const r of rows) body.push(`<tr>${vis.map((c) => `<td${c.num ? ' class="num"' : ''}>${fmtCell(c, r[c.key], r)}</td>`).join('')}</tr>`);
    table.innerHTML = head + `<tbody>${body.join('')}</tbody>`;
    panel._table = { cols, rows, opening };
  }
  function fmtCell(c, v, row) {
    if (c.fmt) return c.fmt(v, row);
    if (c.money) return money(v);
    return v ?? '';
  }
  function csvFor(panel, name) {
    const t = panel._table; if (!t) return;
    const esc = (s) => (/[",\n]/.test(s) ? `"${String(s).replace(/"/g, '""')}"` : s);
    const lines = [t.cols.map((c) => esc(c.csvLabel ?? c.label)).join(',')];
    const raw = (c, r) => (c.csv ? c.csv(r[c.key], r) : c.money ? (Math.round((r[c.key] ?? 0) * 100) / 100).toFixed(2) : r[c.key] ?? '');
    if (t.opening) lines.push(t.cols.map((c, i) => (i === 0 ? 'Start' : t.opening[c.key] != null ? raw(c, t.opening) : '')).join(','));
    for (const r of t.rows) lines.push(t.cols.map((c) => esc(String(raw(c, r)))).join(','));
    saveFile(new Blob([lines.join('\n')], { type: 'text/csv' }), `${name}.csv`);
  }
  /** Download a file; the apps ask where to put it. False if that was cancelled. */
  async function saveFile(blob, name) {
    if (Native) return Native.save(new File([blob], name, { type: blob.type }));
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return true;
  }

  /* ------------------------------ Stats ------------------------------ */
  const canShare = (file) => !!Native || !!navigator.canShare?.({ files: [file] });
  // Installed on an iPhone or iPad, a web app can't download files, so they go to the share sheet.
  const mustShare = (file) => !!navigator.standalone && canShare(file);
  /** False if the person closed the share sheet, or it failed. */
  async function shareFile(file) {
    if (Native) return Native.share(file);
    try { await navigator.share({ files: [file] }); return true; }
    catch (e) { if (e.name !== 'AbortError') toast(navigator.standalone ? 'Couldn’t share the file. Open this page in Safari and try there.' : 'Couldn’t share the file.', 4500); return false; }
  }
  function renderStats(panel, items) {
    const box = $('[data-stats]', panel);
    box.style.setProperty('--n', longest(items.filter(Boolean).map(([, value]) => value)));
    box.innerHTML = items.filter(Boolean).map(([label, value, cls]) =>
      `<div class="stat ${cls || ''}"><span class="stat-label">${label}</span><span class="stat-value">${value}</span></div>`
    ).join('');
  }
  /** Longest run without a space, so CSS can size amounts to fit (--n). */
  const longest = (texts) => Math.max(1, ...texts.flatMap((t) => String(t).split(/\s+/)).map((w) => w.length));
  const out = (panel, key, val) => {
    const el = $(`[data-out="${key}"]`, panel);
    if (!el) return;
    el.textContent = val;
    if (el.classList.contains('hero-value')) el.style.setProperty('--n', longest([val]));
  };

  /* ------------------------------ Today's money ------------------------------ */
  // One switch and one inflation rate for every calculator, kept on this device like the currency:
  // it changes how amounts are shown, not the calculation, so it isn't in saves or shared links.
  // Payments someone will actually make (next payment, EMI, loan schedules, reminders) are never converted.
  const realSet = { on: store.get('cic.real', false) === true, rate: String(store.get('cic.inflation', '5') ?? '') };
  const inflation = () => (realSet.on ? Math.min(100, Math.max(0, num(realSet.rate))) : 0);
  const REAL_OFF = 'Prices rise, so the same money buys less later. Turn this on to see what future amounts are worth today.';
  for (const box of $$('[data-real]')) {
    box.innerHTML = `<label class="check"><input type="checkbox" data-real-on /> <span>Show in today’s money</span></label>
      ${box.hasAttribute('data-own') ? '' : '<label class="real-rate"><span>Inflation</span> <input type="number" min="0" max="100" step="any" inputmode="decimal" data-real-rate /> <span>% a year</span></label>'}
      <p class="card-note" data-real-note></p>`;
  }
  /** Bring a calculator's switch up to date. note: what the figures below it mean while it is on. */
  function realSync(panel, note, infl = inflation()) {
    const box = $('[data-real]', panel), rate = $('[data-real-rate]', box);
    $('[data-real-on]', box).checked = realSet.on;
    box.classList.toggle('on', infl > 0);
    panel.classList.toggle('is-real', infl > 0);
    if (rate) { rate.closest('label').hidden = !realSet.on; if (rate !== document.activeElement) rate.value = realSet.rate; }
    $('[data-real-note]', box).textContent = !realSet.on ? REAL_OFF : infl > 0 ? note : 'Enter how fast you expect prices to rise.';
  }
  let realTimer;
  function realChanged(wait) {
    store.set('cic.real', realSet.on); store.set('cic.inflation', realSet.rate);
    clearTimeout(realTimer); realTimer = setTimeout(refreshAll, wait);
  }
  document.addEventListener('input', (e) => {
    if (e.target.matches('[data-real-on]')) { realSet.on = e.target.checked; realChanged(0); }
    else if (e.target.matches('[data-real-rate]')) { realSet.rate = e.target.value; realChanged(200); }
  });
  const asToday = (rows) => rows.map((r) => ({ ...r, ...r.today }));
  /** Money columns that hold converted amounts say so in the CSV too. */
  const todayCols = (cols, on) => (on ? cols.map((c) => (c && c.money ? { ...c, csvLabel: `${c.label} (today's money)` } : c)) : cols);

  /* ------------------------------ Daily · multi-loan: form ------------------------------ */
  const C = window.Calc;
  const DAY = 86400000;
  const dateFmt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const monthFmt = new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' });
  const fmtDate = (n) => dateFmt.format(new Date(n * DAY));
  const fmtShort = (n) => monthFmt.format(new Date(n * DAY));
  const fmtMonth = (ym) => { const [y, m] = ym.split('-').map(Number); return monthFmt.format(new Date(Date.UTC(y, m - 1, 1))); };
  const todayNum = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };
  const monthOf = (n) => C.isoDay(n).slice(0, 7);

  const pfForm = $('#form-portfolio');
  const pfLoans = $('#pf-loans');
  $('#pf-basis').innerHTML = Object.entries(C.DAY_BASIS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
  // Example numbers are kept round on purpose (5s, 10s, 100s, 1000s), here and in stDefaults.
  function pfDefaults(inr = currency === 'INR') {
    const { y, m } = C.ymd(todayNum());
    const loan = { name: '', start: C.isoDay(Math.round(Date.UTC(y, m - 1, 1) / DAY)), mode: 'emi', prepayMode: 'tenure', lumps: [] };
    return {
      basis: 'act365',
      loans: [
        { ...loan, amount: inr ? '1000000' : '100000', rate: '10', months: '120' },
        { ...loan, amount: inr ? '500000' : '50000', rate: '5', months: '60' },
      ],
    };
  }
  function sipDefaults(inr = currency === 'INR') {
    return { monthly: inr ? '5000' : '500', initial: '0', years: '10', stepPct: '0', low: '5', mid: '10', high: '15' };
  }
  function retireDefaults(inr = currency === 'INR') {
    return { ask: 'last', corpus: inr ? '10000000' : '1000000', spend: inr ? '50000' : '5000', stopIn: '20', years: '30', saved: inr ? '1000000' : '100000', inflation: '5', low: '5', mid: '10', high: '15', shock: '0' };
  }
  function gpDefaults(inr = currency === 'INR') {
    return { target: inr ? '1000000' : '100000', date: C.isoDay(C.addMonths(todayNum(), 120)), initial: inr ? '100000' : '10000', rate: '10', inflation: '5', stepPct: '0' };
  }
  /** Series colour for a loan: 8 fixed slots in order; past 8 loans, the 8th slot onward folds into "Other". */
  const loanColorVar = (idx, count) => (count <= 8 ? `--v${idx + 1}` : idx < 7 ? `--v${idx + 1}` : '--v-other');

  /* ------------------------------ Daily · multi-loan: payment reminders ------------------------------ */
  const remindCard = $('#pf-remind');
  const remindEl = (k) => $(`#pf-remind-${k}`);
  let remindId = '';     // of the reminders being shown; saved with the calculation
  let remindPf = null;
  let remindItems = [];
  function remindSet(s) {
    const o = window.Reminders.clean(s);
    remindEl('on').checked = !!s;
    for (const k of ['when', 'day', 'time', 'span']) remindEl(k).value = o[k];
    remindEl('each').value = o.each ? '1' : '';
    remindId = o.id;
  }
  const remindGather = () => ({ when: remindEl('when').value, day: remindEl('day').value, time: remindEl('time').value, span: remindEl('span').value, each: remindEl('each').value === '1', id: remindId });
  const clockNow = () => { const d = new Date(); return { day: todayNum(), minute: d.getHours() * 60 + d.getMinutes() }; };
  const fmtClock = (min) => new Date(2000, 0, 1, Math.floor(min / 60), min % 60).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  const remindTitle = (it) => `${it.name || 'Loan payments'}: ${money(it.amount)} due ${fmtDate(it.due)}`;
  function remindDetails(it) {
    const line = (p) => `${p.name}: ${money(p.payment)} (${p.principal > 0.005 ? `interest ${money(p.interest)} + principal ${money(p.principal)}` : 'interest only'})`;
    return [...it.parts.map(line), `Estimate made on ${fmtDate(todayNum())}. Check the exact amount with your lender.`].join('\n');
  }
  const remindLog = () => store.get('cic.remind', {}); // what was exported on this device, by reminder id
  const addsEvents = Native?.platform === 'ios'; // the iPhone app puts them in the calendar itself; elsewhere a calendar app opens the file
  const remindMade = addsEvents ? 'added reminders' : 'made a calendar file';
  if (addsEvents) {
    $('[data-remind-tips]', remindCard).innerHTML = `
      <li>They go into your usual calendar. To use another, such as “Loans”, make it in the Calendar app, then choose it under Settings → Apps → Calendar → <b>Default Calendar</b> before you add them.</li>
      <li><b>If your loans, rates or reminder time change,</b> delete the old reminders and add them again. This app can only add to your calendar: it can’t see, change or delete what is in it.</li>`;
  }

  function remindRender(pf = remindPf) {
    remindPf = pf;
    remindCard.hidden = !pf;
    const on = remindEl('on').checked;
    $('[data-remind-body]', remindCard).hidden = !on;
    if (!pf || !on) return;
    const s = remindGather(), R = window.Reminders, now = clockNow();
    $('[data-remind-day]', remindCard).hidden = s.when !== 'day';
    $('[data-remind-each]', remindCard).hidden = pf.loans.filter((l) => !l.selected.error).length < 2;
    const r = R.plan(pf, s, now), out = $('[data-remind-out]', remindCard), btn = remindEl('add');
    remindItems = r.items || [];
    btn.hidden = !remindItems.length;
    $('[data-remind-day-note]', remindCard).textContent = r.error === 'day' ? '' : Number(s.day) === 1 ? 'The day each payment is due.' : `In the month before each payment${Number(s.day) > 28 ? '; short months use their last day' : ''}.`;
    if (r.error) { out.innerHTML = `<div class="notice error">${r.error === 'day' ? 'Enter a date from 1 to 31.' : 'Choose a time.'}</div>`; return; }
    const note = [];
    if (r.missed.length) note.push(['warn', `<b>${money(r.missed.reduce((t, m) => t + m.amount, 0))} is due ${r.missed.map((m) => fmtDate(m.due)).join(' and ')}</b>, but its reminder time has already passed, so it isn’t included.`]);
    if (!remindItems.length) {
      if (!r.missed.length) note.push(['', 'There are no payments left to remind you about.']);
    } else {
      const rec = remindLog()[s.id];
      if (rec && R.changed(remindItems, rec, now)) note.push(['warn', `<b>Your loans or reminder settings have changed</b> since you ${remindMade} on ${fmtDate(rec.on)}. Delete the old reminders from your calendar, then add them again.`]);
      else if (rec) note.push(['', `You ${remindMade} on ${fmtDate(rec.on)}, with payments up to ${fmtDate(rec.last)}.`]);
    }
    const few = remindItems.slice(0, 3), n = remindItems.length;
    out.innerHTML = note.map(([k, t]) => (k ? `<div class="notice ${k}">${t}</div>` : `<p class="fine">${t}</p>`)).join('') + (n ? `
      <ul class="remind-list">${few.map((it) => `<li><span class="remind-at">${fmtDate(it.day)}, ${fmtClock(it.minute)}</span><span>${escapeHtml(remindTitle(it))}</span></li>`).join('')}</ul>
      ${n > few.length ? `<p class="fine">and ${n - few.length} more, up to the payment due ${fmtDate(remindItems.at(-1).due)}.</p>` : ''}` : '');
    setText(btn, `Add ${n === 1 ? 'the reminder' : `${n} reminders`} to my calendar`);
  }
  remindEl('on').addEventListener('change', () => { remindRender(); pfChanged(); });
  for (const k of ['when', 'day', 'time', 'span', 'each']) remindEl(k).addEventListener('input', () => { remindRender(); pfChanged(); });
  remindEl('add').addEventListener('click', async () => {
    remindRender(); // the clock may have moved past a reminder since it was drawn
    if (!remindItems.length) return;
    if (addsEvents && remindLog()[remindId] && !confirm('You have already added these reminders. If you haven’t deleted the old ones, you’ll have both. Add them again?')) return;
    const text = window.Reminders.ics(remindItems, { title: remindTitle, details: remindDetails, url: window.pageUrl });
    const file = new File([text], 'loan-payment-reminders.ics', { type: 'text/calendar' });
    if (mustShare(file)) {
      if (!await shareFile(file)) return;
    } else if (Native) {
      if (!await Native.calendar(file)) return;
      if (addsEvents) toast(`Added ${remindItems.length === 1 ? 'the reminder' : `${remindItems.length} reminders`} to your calendar`, 3000);
    } else {
      saveFile(file, file.name);
      toast('Calendar file downloaded. Open it to add the reminders.', 4500);
    }
    store.set('cic.remind', { ...remindLog(), [remindId]: window.Reminders.record(remindItems, todayNum()) });
    remindRender();
  });

  let loanUid = 0;
  function addLump(list, v = {}) {
    const row = document.createElement('div');
    row.className = 'list-row lump-row';
    if (v.plan) row.dataset.plan = '1';
    row.innerHTML = `
      <label class="field"><span class="label">Date${v.plan ? ' <span class="pill" title="Added from Strategy">plan</span>' : ''}</span><input type="date" data-r="date" value="${escapeHtml(v.date ?? '')}" /></label>
      <label class="field"><span class="label">Amount</span><input type="number" min="0" step="any" inputmode="decimal" data-r="amount" value="${escapeHtml(v.amount ?? '')}" /></label>
      <button type="button" class="icon-btn remove" data-del-lump aria-label="Remove prepayment">×</button>`;
    list.appendChild(row);
    return row;
  }
  function addRateRow(list, v = {}) {
    const row = document.createElement('div');
    row.className = 'list-row rate-row';
    row.innerHTML = `
      <label class="field"><span class="label">From date</span><input type="date" data-r="date" value="${escapeHtml(v.date ?? '')}" /></label>
      <label class="field"><span class="label">New rate % p.a.</span><input type="number" min="0" step="any" inputmode="decimal" data-r="rate" value="${escapeHtml(v.rate ?? '')}" /></label>
      <button type="button" class="icon-btn remove" data-del-rate aria-label="Remove rate change">×</button>`;
    list.appendChild(row);
    return row;
  }
  function addLoan(v = {}) {
    const id = ++loanUid;
    const el = document.createElement('fieldset');
    el.className = 'loan';
    el.dataset.loan = '';
    el.innerHTML = `
      <legend><span class="loan-dot" aria-hidden="true"></span><span data-title>Loan</span></legend>
      <button type="button" class="icon-btn loan-remove" data-del-loan aria-label="Remove this loan" title="Remove loan">×</button>
      <div class="field">
        <label for="pf-name-${id}">Name <span class="unit">(optional)</span></label>
        <input id="pf-name-${id}" type="text" data-k="name" maxlength="40" placeholder="e.g. Home loan" />
      </div>
      <div class="row-2">
        <div class="field"><label for="pf-amt-${id}">Amount</label><input id="pf-amt-${id}" type="number" min="0" step="any" inputmode="decimal" data-k="amount" data-echo /></div>
        <div class="field"><label for="pf-rate-${id}">Rate <span class="unit">% p.a.</span></label><input id="pf-rate-${id}" type="number" min="0" step="any" inputmode="decimal" data-k="rate" /></div>
      </div>
      <div class="row-2">
        <div class="field"><label for="pf-m-${id}">Term <span class="unit">months</span></label><input id="pf-m-${id}" type="number" min="1" step="1" inputmode="numeric" data-k="months" /></div>
        <div class="field"><label for="pf-s-${id}">Start date</label><input id="pf-s-${id}" type="date" data-k="start" /></div>
      </div>
      <div class="field">
        <span class="label">Pay each month</span>
        <div class="segmented" role="radiogroup" aria-label="Repayment option">
          <label><input type="radio" name="pf-mode-${id}" value="io" data-k="mode" /><span>Interest only</span></label>
          <label><input type="radio" name="pf-mode-${id}" value="emi" data-k="mode" /><span>Principal + interest</span></label>
        </div>
      </div>
      <details class="more" data-more>
        <summary>Prepayments &amp; rate changes <span class="count" data-more-count></span></summary>
        <div class="field">
          <span class="label">Prepayments <span class="unit">(extra amount that cuts the principal)</span></span>
          <div class="list" data-lumps></div>
          <button type="button" class="btn ghost small" data-add-lump>+ Add prepayment</button>
        </div>
        <div class="field" data-emi-only data-lump-only>
          <label for="pf-pm-${id}">After a prepayment</label>
          <select id="pf-pm-${id}" data-k="prepayMode">
            <option value="tenure">Keep EMI, finish sooner</option>
            <option value="emi">Keep end date, lower EMI</option>
          </select>
        </div>
        <div class="field">
          <span class="label">Rate changes <span class="unit">(new rate from that date)</span></span>
          <div class="list" data-rates></div>
          <button type="button" class="btn ghost small" data-add-rate>+ Add rate change</button>
        </div>
        <div class="field" data-emi-only data-rate-only>
          <label for="pf-rm-${id}">When the rate changes</label>
          <select id="pf-rm-${id}" data-k="rateMode">
            <option value="emi">Change EMI, keep end date</option>
            <option value="tenure">Keep EMI, end date moves</option>
          </select>
        </div>
      </details>
      <details class="more" data-more-plan>
        <summary>Step-up EMI &amp; payment break <span class="count" data-plan-count></span></summary>
        <div class="plan-group" data-emi-only>
          <div class="field"><label for="pf-sp-${id}">EMI rises each year by <span class="unit">%</span></label><input id="pf-sp-${id}" type="number" min="0" step="any" inputmode="decimal" data-k="stepPct" placeholder="0" /></div>
          <div class="field" data-step-only><label for="pf-sm-${id}">With the rise</label>
            <select id="pf-sm-${id}" data-k="stepMode">
              <option value="term">Start lower, same end date</option>
              <option value="sooner">Usual start, finish sooner</option>
            </select></div>
        </div>
        <div class="plan-group">
          <div class="field"><label for="pf-hm-${id}">Payment break at the start <span class="unit">months</span></label><input id="pf-hm-${id}" type="number" min="0" step="1" inputmode="numeric" data-k="holdMonths" placeholder="0" /></div>
          <div class="field" data-hold-only><label for="pf-hd-${id}">During the break</label>
            <select id="pf-hd-${id}" data-k="holdMode">
              <option value="add">Pay nothing</option>
              <option value="interest">Pay interest only</option>
            </select></div>
        </div>
        <small class="form-note">A break (moratorium), as on many education loans, comes before the EMIs; the term above is the EMIs after it. Paying nothing adds each month’s interest to the loan.</small>
      </details>`;
    for (const k of ['name', 'amount', 'rate', 'months', 'start']) $(`[data-k="${k}"]`, el).value = v[k] ?? '';
    $(`[data-k="prepayMode"]`, el).value = v.prepayMode === 'emi' ? 'emi' : 'tenure';
    $(`[data-k="rateMode"]`, el).value = v.rateMode === 'tenure' ? 'tenure' : 'emi';
    $(`[data-k="stepPct"]`, el).value = v.stepPct ?? '';
    $(`[data-k="stepMode"]`, el).value = v.stepMode === 'sooner' ? 'sooner' : 'term';
    $(`[data-k="holdMonths"]`, el).value = v.holdMonths ?? '';
    $(`[data-k="holdMode"]`, el).value = v.holdMode === 'interest' ? 'interest' : 'add';
    if (num(v.stepPct) > 0 || num(v.holdMonths) > 0) $('[data-more-plan]', el).open = true;
    for (const r of v.rateChanges || []) addRateRow($('[data-rates]', el), r);
    if ((v.lumps || []).length || (v.rateChanges || []).length) $('[data-more]', el).open = true;
    for (const r of $$('input[data-k="mode"]', el)) r.checked = r.value === (v.mode === 'io' ? 'io' : 'emi');
    for (const l of v.lumps || []) addLump($('[data-lumps]', el), l);
    pfLoans.appendChild(el);
    return el;
  }
  function pfRelabel() {
    const els = $$('[data-loan]', pfLoans);
    els.forEach((el, idx) => {
      const name = $('[data-k="name"]', el).value.trim();
      $('[data-title]', el).textContent = name || `Loan ${idx + 1}`;
      $('.loan-dot', el).style.setProperty('--dot', `var(${loanColorVar(idx, els.length)})`);
      $('[data-del-loan]', el).hidden = els.length < 2;
      const io = $('input[data-k="mode"]:checked', el)?.value === 'io';
      const nRates = $$('.rate-row', el).length, nLumps = $$('.lump-row', el).length;
      for (const f of $$('[data-emi-only]', el)) {
        f.hidden = io || (f.hasAttribute('data-rate-only') && !nRates) || (f.hasAttribute('data-lump-only') && !nLumps);
      }
      const step = io ? 0 : num($('[data-k="stepPct"]', el).value), hold = Math.round(num($('[data-k="holdMonths"]', el).value));
      $('[data-step-only]', el).hidden = !(step > 0);
      $('[data-hold-only]', el).hidden = !(hold > 0);
      const planBits = [step > 0 && `${step}% a year step-up`, hold > 0 && `${hold}-month break`].filter(Boolean);
      $('[data-plan-count]', el).textContent = planBits.length ? `(${planBits.join(', ')})` : '';
      const bits = [nLumps && `${nLumps} prepayment${nLumps > 1 ? 's' : ''}`, nRates && `${nRates} rate change${nRates > 1 ? 's' : ''}`].filter(Boolean);
      $('[data-more-count]', el).textContent = bits.length ? `(${bits.join(', ')})` : '';
      echoFor($('[data-k="amount"]', el));
    });
  }
  function pfGather() {
    return {
      basis: $('#pf-basis').value,
      // Only when on, so calculations saved without reminders don't look changed.
      ...(remindEl('on').checked ? { remind: remindGather() } : {}),
      loans: $$('[data-loan]', pfLoans).map((el) => {
        const o = {};
        for (const k of ['name', 'amount', 'rate', 'months', 'start', 'prepayMode', 'rateMode', 'stepPct', 'stepMode', 'holdMonths', 'holdMode']) o[k] = $(`[data-k="${k}"]`, el).value;
        o.mode = $('input[data-k="mode"]:checked', el)?.value || 'emi';
        o.lumps = $$('.lump-row', el).map((r) => ({ date: $('[data-r="date"]', r).value, amount: $('[data-r="amount"]', r).value, ...(r.dataset.plan ? { plan: true } : {}) }))
          .filter((l) => l.date || l.amount);
        o.rateChanges = $$('.rate-row', el).map((r) => ({ date: $('[data-r="date"]', r).value, rate: $('[data-r="rate"]', r).value }))
          .filter((c) => c.date || c.rate);
        return o;
      }),
    };
  }
  function pfSet(data) {
    if (!data) return;
    if (data.basis && C.DAY_BASIS[data.basis]) $('#pf-basis').value = data.basis;
    pfLoans.innerHTML = '';
    const loans = Array.isArray(data.loans) && data.loans.length ? data.loans : pfDefaults().loans;
    for (const l of loans) addLoan(l);
    remindSet(data.remind);
    pfRelabel();
  }
  const pfChanged = () => pfForm.dispatchEvent(new Event('input'));
  $('#pf-add').addEventListener('click', () => {
    const el = addLoan({ start: C.isoDay(todayNum()), mode: 'emi', prepayMode: 'tenure' });
    pfRelabel();
    $('[data-k="amount"]', el).focus();
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  pfLoans.addEventListener('click', (e) => {
    const loan = e.target.closest('[data-loan]');
    if (!loan) return;
    if (e.target.closest('[data-del-loan]')) { loan.remove(); pfRelabel(); pfChanged(); }
    else if (e.target.closest('[data-add-lump]')) { addLump($('[data-lumps]', loan)).querySelector('input').focus(); pfRelabel(); }
    else if (e.target.closest('[data-del-lump]')) { e.target.closest('.lump-row').remove(); pfRelabel(); pfChanged(); }
    else if (e.target.closest('[data-add-rate]')) { addRateRow($('[data-rates]', loan)).querySelector('input').focus(); pfRelabel(); }
    else if (e.target.closest('[data-del-rate]')) { e.target.closest('.rate-row').remove(); pfRelabel(); pfChanged(); }
  });

  /* ------------------------------ Daily · multi-loan: results ------------------------------ */
  function pfRun(panel, inp) {
    pfRelabel();
    const pf = C.portfolio(inp);
    const S = pf.selected;
    const valid = pf.loans.filter((l) => !l.selected.error);
    const color = (l) => cssVar(loanColorVar(l.idx, pf.loans.length));

    const notice = $('[data-notice]', panel);
    const msgs = [...pf.errors];
    const ignored = valid.reduce((s, l) => s + l.selected.ignoredLumps, 0);
    if (ignored) msgs.push(`${ignored} prepayment${ignored > 1 ? 's fall' : ' falls'} outside the loan's dates and ${ignored > 1 ? 'were' : 'was'} ignored.`);
    const ignoredR = valid.reduce((s, l) => s + l.selected.ignoredRates, 0);
    if (ignoredR) msgs.push(`${ignoredR} rate change${ignoredR > 1 ? 's are' : ' is'} not after the loan's start or after it is repaid, so ${ignoredR > 1 ? 'they were' : 'it was'} ignored. Use the loan's own rate for its first day.`);
    for (const l of valid) for (const w of l.selected.warnings) msgs.push(`${l.name}: ${w}`);
    notice.hidden = !msgs.length;
    notice.className = pf.errors.length ? 'notice error' : 'notice';
    notice.textContent = msgs.join(' ');

    if (!S.rows.length) {
      out(panel, 'heroLabel', 'Next payment'); out(panel, 'hero', '—'); out(panel, 'heroSub', 'Enter at least one loan');
      $('[data-real]', panel).hidden = true; renderStats(panel, []); $('[data-compare]', panel).innerHTML = ''; renderTable(panel, [], []); out(panel, 'tableNote', '');
      for (const id of ['chart-pf-pay', 'chart-pf-bal', 'chart-pf-cmpint', 'chart-pf-cmpbal', 'chart-pf-shock']) destroyChart(id);
      shockInp = null; shockCurveKey = ''; clearTimeout(shockTimer); shockTimer = null; shockCard.hidden = true;
      refiInp = null; refiCard.hidden = true; destroyChart('chart-pf-refi');
      taxPf = null; taxCard.hidden = true; remindPf = null; remindCard.hidden = true;
      return { summary: 'No valid loans' };
    }

    // Hero: the next payment on or after today (or the first one, if all loans start later).
    const today = todayNum();
    const next = S.rows.find((r) => r.due >= today) || S.rows.at(-1);
    const active = next.per.filter(Boolean).length;
    out(panel, 'heroLabel', `Due ${fmtDate(next.due)}`);
    out(panel, 'hero', money(next.payment));
    out(panel, 'heroSub', next.added > 0.005
      ? `Interest ${money(next.interest - next.added)} + principal ${money(next.principal)} · ${money(next.added)} of interest added to the loan · for ${fmtMonth(next.month)}`
      : `Interest ${money(next.interest)} + principal ${money(next.principal)} · for ${fmtMonth(next.month)} · ${active} loan${active === 1 ? '' : 's'}`);

    // Stats
    const hasLumps = inp.loans.some((l) => l.lumps.length);
    // The overview can be in today's money; the hero above and the schedule below keep the real payments.
    const infl = inflation(), view$ = (side) => (infl ? C.sideToday(side, infl, today) : side), int$ = (l) => (infl ? C.interestToday(l, infl, today) : l.totalInterest);
    const V = view$(S), vIo = view$(pf.io), vEmi = view$(pf.emi), inToday = infl ? ' in today’s money' : '';
    const last = S.rows.at(-1), lastV = V.rows.at(-1);
    realSync(panel, `Totals and charts here are in today’s money. Your last payment, ${money(last.payment)} on ${fmtDate(last.due)}, will feel like ${money(lastV.payment)} does now. The amounts you pay don’t change: see the next payment above and the Schedule.`);
    const saved = hasLumps ? view$(C.portfolio({ ...inp, loans: inp.loans.map((l) => ({ ...l, lumps: [] })) }).selected).totalInterest - V.totalInterest : 0;
    const todayRow = C.portfolioDays(pf, monthOf(today)).find((d) => d.day === today);
    renderStats(panel, [
      ['Total borrowed', money(pf.totalBorrowed)],
      [`Total interest${inToday}`, money(V.totalInterest), 'neg'],
      [`Total paid${inToday}`, money(V.totalPaid + V.totalPrepaid)],
      S.totalPrepaid > 0 && [`Prepayments${inToday}`, money(V.totalPrepaid), 'pos'],
      S.totalAdded > 0.005 && [`Interest added to the loan${inToday}`, money(V.totalAdded), 'neg'],
      saved > 0.005 && [`Interest saved by prepaying${inToday}`, money(saved), 'pos'],
      todayRow && todayRow.interest > 0 && ['Interest per day today', money(todayRow.interest)],
      ['Debt-free on', fmtDate(S.endDue), 'accent'],
    ]);

    // Interest only or EMI? One card per loan, both options side by side.
    const cmp = $('[data-compare]', panel);
    const tot = { daily: 0, ioMonth: 0, io: 0, emiPay: 0, emi: 0 };
    const opt = (title, chosen, big, bigNote, total, extra) => `
      <div class="cmp-opt${chosen ? ' chosen' : ''}">
        <span class="cmp-opt-title"><span>${title}</span>${chosen ? '<span>✓ your choice</span>' : ''}</span>
        <span class="cmp-big">${big}</span><span class="cmp-small">${bigNote}</span>
        <span class="cmp-small">Total interest${inToday} <b>${total}</b></span>
        ${extra ? `<span class="cmp-small">${extra}</span>` : ''}
      </div>`;
    const cards = valid.map((l) => {
      const sel = l.selected, io = l.io, em = l.emi;
      const first = sel.periods[0];
      const ioMonth = sel.dailyInterest * 31;
      const balloon = io.periods.at(-1)?.principal ?? 0;
      const ioInt = int$(io), emInt = int$(em);
      tot.daily += sel.dailyInterest; tot.ioMonth += ioMonth; tot.io += ioInt; tot.emiPay += em.firstEmi; tot.emi += emInt;
      const chg = em.emiChanges[0];
      const stepPct = num(l.input.stepPct);
      const emiNote = stepPct > 0
        ? `a month at first, rising ${stepPct}% a year`
        : chg
          ? `a month, ${money(chg.emi)} from ${fmtDate(chg.due)}${em.emiChanges.length > 1 ? ` (+${em.emiChanges.length - 1} more changes)` : ''}`
          : `a month for ${em.months} months`;
      const rateTxt = [`${sel.rate}%`, ...sel.rateChanges.map((c) => `${c.rate}% from ${fmtDate(c.d)}`)].join(' → ');
      const saves = ioInt - emInt;
      return `
        <div class="cmp-card">
          <div class="cmp-head">
            <span class="cmp-name"><span class="swatch" style="background:${color(l)}"></span>${escapeHtml(l.name)}</span>
            <span class="cmp-meta">${money(sel.amount)} · ${rateTxt} · from ${fmtDate(sel.start)}</span>
          </div>
          <div class="cmp-opts">
            ${opt('Interest only', sel.mode === 'io', money(ioMonth), `a month (31 days at ${sel.rate}%)`, money(ioInt), `+ ${money(balloon)} principal at the end`)}
            ${opt('Principal + interest (EMI)', sel.mode === 'emi', money(em.firstEmi), emiNote, money(emInt), `Paid off ${fmtDate(em.endDue)}`)}
          </div>
          <div class="cmp-foot">
            <span>Interest per day <b>${money(sel.dailyInterest)}</b></span>
            <span>First payment <b>${money(first.payment)}</b> on ${fmtDate(first.due)} (${first.days} day${first.days === 1 ? '' : 's'})</span>
            ${saves > 0.005 ? `<span class="save">EMI saves <b>${money(saves)}</b> in interest</span>` : ''}
          </div>
        </div>`;
    });
    if (valid.length > 1) {
      cards.push(`
        <div class="cmp-card total">
          <div class="cmp-head"><span class="cmp-name">All ${valid.length} loans</span></div>
          <div class="cmp-opts">
            ${opt('All interest only', false, money(tot.ioMonth), 'a month (31-day month)', money(tot.io))}
            ${opt('All EMI', false, money(tot.emiPay), 'a month (first EMIs)', money(tot.emi))}
          </div>
          <div class="cmp-foot"><span>Interest per day <b>${money(tot.daily)}</b></span>${tot.io - tot.emi > 0.005 ? `<span class="save">EMI saves <b>${money(tot.io - tot.emi)}</b> in interest</span>` : ''}</div>
        </div>`);
    }
    cmp.innerHTML = cards.join('');
    remindRender(pf);

    // Chart 1: what is paid on each 1st (as chosen), stacked.
    const labels = S.rows.map((r) => fmtShort(r.due));
    const dueTitle = (rows) => (i) => (rows[i] ? `Due ${fmtDate(rows[i].due)} · for ${fmtMonth(rows[i].month)}` : '');
    const bar = (label, data, cssName) => ({ label, data, backgroundColor: cssVar(cssName), borderWidth: 0, categoryPercentage: 0.92, barPercentage: 1, stack: 'pay' });
    // Interest added to the loan (in a break) is charged but not paid on the 1st, so it is left out here.
    const paySets = [bar('Interest', V.rows.map((r) => r.interest - r.added), '--v-int'), bar('Principal', V.rows.map((r) => r.principal), '--v-prin')];
    if (S.totalPrepaid > 0) paySets.push(bar('Prepayment', V.rows.map((r) => r.prepaid), '--v-pre'));
    // A balloon (interest-only principal at the end) or a big prepayment would flatten every
    // ordinary month, so cap the scale near the regular payments and list what goes past it.
    const totals = V.rows.map((r) => r.payment + r.prepaid);
    const sorted = [...totals].sort((a, b) => a - b);
    const typical = sorted[Math.floor((sorted.length - 1) * 0.95)] || 0;
    const cap = typical > 0 && sorted.at(-1) > typical * 2.5 ? typical * 1.25 : undefined;
    const over = cap ? V.rows.filter((r, i) => totals[i] > cap) : [];
    out(panel, 'payNote', over.length
      ? `Off the scale: ${over.slice(0, 4).map((r) => `${fmtDate(r.due)} ${money(r.payment + r.prepaid)}${r.prepaid > 0 ? ' (incl. prepayment)' : r.principal > typical ? ' (principal repaid at the end)' : ''}`).join(' · ')}${over.length > 4 ? ` and ${over.length - 4} more` : ''}. Hover a bar for its full amount.`
      : S.totalAdded > 0.005
        ? `Interest and principal due on each 1st. In a payment break, ${money(V.totalAdded)} of interest in all is added to the loan instead of being paid.`
        : 'Interest and principal due on each 1st, for the loans as you set them up.');
    drawChart('chart-pf-pay', labels, paySets, { type: 'bar', stacked: true, xTitle: 'Payment date', tipTitle: dueTitle(S.rows), maxTicks: 12, yMax: cap });

    // Chart 2: principal still owed, one band per loan (as chosen).
    const surface = cssVar('--surface');
    const series = pf.loans.length <= 8
      ? valid.map((l) => ({ label: l.name, idxs: [l.idx], color: color(l) }))
      : [...valid.filter((l) => l.idx < 7).map((l) => ({ label: l.name, idxs: [l.idx], color: color(l) })),
        { label: 'Other loans', idxs: valid.filter((l) => l.idx >= 7).map((l) => l.idx), color: cssVar('--v-other') }];
    drawChart('chart-pf-bal', labels, series.map((sr, i) => ({
      label: sr.label, data: V.rows.map((r) => sr.idxs.reduce((s, x) => s + r.balances[x], 0)),
      borderColor: sr.color, backgroundColor: sr.color + 'aa', fill: i === 0 ? 'origin' : '-1', borderWidth: 1.5,
      pointHoverBorderColor: surface, pointHoverBorderWidth: 2, pointHoverBackgroundColor: sr.color,
    })), { stacked: true, xTitle: 'Payment date', tipTitle: dueTitle(S.rows), maxTicks: 12 });

    // Charts 3 + 4: all interest only vs all principal + interest.
    const dues = [...new Set([...pf.io.rows, ...pf.emi.rows].map((r) => r.due))].sort((a, b) => a - b);
    const carry = (rows, key, after) => {
      const m = new Map(rows.map((r) => [r.due, r[key]]));
      let last = 0, seen = false;
      return dues.map((d) => { if (m.has(d)) { last = m.get(d); seen = true; } else if (seen && d > rows.at(-1).due) last = after; return last; });
    };
    const cLabels = dues.map(fmtShort);
    const cTitle = (i) => `After the payment due ${fmtDate(dues[i])}`;
    const ioC = cssVar('--v7'), emiC = cssVar('--v3');
    const line = (label, data, c, dashed) => ({ label, data, borderColor: c, backgroundColor: c, borderDash: dashed ? [6, 4] : [], pointHoverBorderColor: surface, pointHoverBorderWidth: 2 });
    drawChart('chart-pf-cmpint', cLabels, [
      line('Interest only', carry(vIo.rows, 'cumInterest', vIo.totalInterest), ioC, true),
      line('Principal + interest', carry(vEmi.rows, 'cumInterest', vEmi.totalInterest), emiC, false),
    ], { xTitle: '', tipTitle: cTitle, maxTicks: 6 });
    drawChart('chart-pf-cmpbal', cLabels, [
      line('Interest only', carry(vIo.rows, 'balance', 0), ioC, true),
      line('Principal + interest', carry(vEmi.rows, 'balance', 0), emiC, false),
    ], { xTitle: '', tipTitle: cTitle, maxTicks: 6 });

    // Schedule
    const view = $('input[name="view-portfolio"]:checked').value;
    const monthSel = $('#pf-month');
    monthSel.hidden = view !== 'days';
    const loanCols = (fmtFn, csvParts) => valid.flatMap((l) => [
      { key: `p${l.idx}`, label: `<span class="swatch" style="background:${color(l)}"></span>${escapeHtml(l.name)}`, csvLabel: `${l.name} paid`, money: true, num: true, fmt: (v, row) => fmtFn(l, row) },
      ...csvParts.map(([k, lab]) => ({ key: `${k}${l.idx}`, csvLabel: `${l.name} ${lab}`, csvOnly: true, csv: (v) => (typeof v === 'number' && k !== 'd' && k !== 'q' ? v.toFixed(2) : v ?? '') })),
    ]);
    const anyPrepaid = S.totalPrepaid > 0;

    if (view === 'months') {
      const rows = S.rows.map((r) => {
        const o = { ...r };
        for (const l of valid) {
          const p = r.per[l.idx];
          o[`p${l.idx}`] = p ? p.payment : 0; o[`d${l.idx}`] = p ? p.days : ''; o[`i${l.idx}`] = p ? p.interest : 0;
          o[`r${l.idx}`] = p ? p.principal : 0; o[`x${l.idx}`] = p ? p.prepaid : 0; o[`a${l.idx}`] = p ? p.added : 0; o[`b${l.idx}`] = r.balances[l.idx];
          o[`q${l.idx}`] = p ? [...new Set(p.segs.map((sg) => sg.rate))].join(' / ') : '';
        }
        return o;
      });
      renderTable(panel, [
        { key: 'due', label: 'Due', fmt: (v) => fmtDate(v), csv: (v) => C.isoDay(v) },
        { key: 'month', label: 'For', fmt: (v) => fmtMonth(v), csv: (v) => v },
        ...loanCols((l, row) => {
          const p = row.per[l.idx];
          if (!p) return '<span class="muted">–</span>';
          const bits = [`${p.days} d`];
          const rs = [...new Set(p.segs.map((sg) => sg.rate))];
          if (rs.length > 1) bits.push(p.segs.map((sg) => `${sg.b - sg.a + 1} d @ ${sg.rate}%`).filter((x, j, a) => a.indexOf(x) === j).join(' + '));
          else if (l.selected.rateChanges.length) bits.push(`@ ${rs[0]}%`);
          bits.push(`int ${money(p.interest)}`);
          if (p.added > 0.005) bits.push(p.brk || p.preEmi || p.added >= p.interest - 0.005 ? 'added to the loan' : `${money(p.added)} added to the loan`);
          if (p.principal > 0.005) bits.push(`prin ${money(p.principal)}`);
          if (p.prepaid > 0) bits.push(`prepaid ${money(p.prepaid)}`);
          return `${money(p.payment)}<span class="sub">${bits.join(' · ')}</span>`;
        }, [['d', 'days'], ['q', 'rate %'], ['i', 'interest'], ['a', 'added to loan'], ['r', 'principal'], ['x', 'prepaid'], ['b', 'owed after']]),
        { key: 'interest', label: 'Interest', money: true, num: true },
        S.totalAdded > 0.005 && { key: 'added', label: 'Added to loan', money: true, num: true },
        { key: 'principal', label: 'Principal', money: true, num: true },
        anyPrepaid && { key: 'prepaid', label: 'Prepaid', money: true, num: true },
        { key: 'payment', label: 'Total due', money: true, num: true },
        { key: 'balance', label: 'Owed after', money: true, num: true },
      ].filter(Boolean), rows);
      out(panel, 'tableNote', `Each row is the payment due on that 1st, for the days of the month before. Under each loan: days charged (split by rate when the rate changed that month), interest and principal.${S.totalAdded > 0.005 ? ' “Added to loan” is interest charged but not paid, which is added to what you owe.' : ''}`);
    } else if (view === 'years') {
      const byYear = new Map();
      for (const r of S.rows) {
        const y = C.ymd(r.due).y;
        let o = byYear.get(y);
        if (!o) { o = { period: y, interest: 0, principal: 0, prepaid: 0, payment: 0, count: 0 }; for (const l of valid) o[`p${l.idx}`] = 0; byYear.set(y, o); }
        o.interest += r.interest; o.principal += r.principal; o.prepaid += r.prepaid; o.payment += r.payment; o.balance = r.balance; o.count++;
        for (const l of valid) o[`p${l.idx}`] += r.per[l.idx]?.payment ?? 0;
      }
      renderTable(panel, [
        { key: 'period', label: 'Year paid', fmt: (v, row) => `${v}<span class="sub">${row.count} payment${row.count === 1 ? '' : 's'}</span>`, csv: (v) => v },
        ...loanCols((l, row) => money(row[`p${l.idx}`]), []),
        { key: 'interest', label: 'Interest', money: true, num: true },
        { key: 'principal', label: 'Principal', money: true, num: true },
        anyPrepaid && { key: 'prepaid', label: 'Prepaid', money: true, num: true },
        { key: 'payment', label: 'Total paid', money: true, num: true },
        { key: 'balance', label: 'Owed at year end', money: true, num: true },
      ].filter(Boolean), [...byYear.values()]);
      out(panel, 'tableNote', 'Totals of the payments made in each calendar year.');
    } else {
      const months = [...new Set(S.rows.map((r) => r.month))];
      const prev = monthSel.value;
      monthSel.innerHTML = months.map((m) => `<option value="${m}">${fmtMonth(m)}</option>`).join('');
      monthSel.value = months.includes(prev) ? prev : months.includes(monthOf(today)) ? monthOf(today) : months[0];
      const month = monthSel.value;
      const days = C.portfolioDays(pf, month).filter((d) => d.per.some(Boolean));
      const rows = days.map((d) => {
        const o = { ...d };
        for (const l of valid) { o[`p${l.idx}`] = d.per[l.idx]?.interest ?? 0; o[`b${l.idx}`] = d.per[l.idx]?.balance ?? ''; o[`q${l.idx}`] = d.per[l.idx]?.rate ?? ''; }
        return o;
      });
      renderTable(panel, [
        { key: 'day', label: 'Date', fmt: (v) => fmtDate(v), csv: (v) => C.isoDay(v) },
        ...loanCols((l, row) => {
          const p = row.per[l.idx];
          return p ? `${money(p.interest)}<span class="sub">on ${money(p.balance)} @ ${p.rate}%</span>` : '<span class="muted">–</span>';
        }, [['b', 'balance'], ['q', 'rate %']]),
        { key: 'interest', label: 'Interest that day', money: true, num: true },
        { key: 'cumInterest', label: 'Month so far', money: true, num: true },
      ], rows);
      const due = S.rows.find((r) => r.month === month);
      out(panel, 'tableNote', due
        ? `Interest charged each day of ${fmtMonth(month)}. It adds up to ${money(due.interest)}, paid on ${fmtDate(due.due)}.`
        : '');
    }

    shockInp = inp;
    shockCurveKey = ''; // redraw: loans, theme or currency may have changed
    shockCard.hidden = false;
    shockLoansRender(pf);
    shockRender();
    refiSync(inp, pf);
    taxPf = pf; taxCard.hidden = false; pfTaxRender();

    return { summary: `${valid.length} loan${valid.length === 1 ? '' : 's'} · ${money(pf.totalBorrowed)} · interest ${money(S.totalInterest)}`, facts: pf };
  }

  /* ------------------------------ Daily · multi-loan: what if rates change ------------------------------ */
  // A what-if on top of My loans: the slider, date and fixed-rate ticks are not part of the saved inputs.
  const shockCard = $('#pf-shock');
  const shockDelta = $('#pf-shock-delta');
  const shockFrom = $('#pf-shock-from');
  shockFrom.value = C.isoDay(C.nextFirst(todayNum()));
  const pfFixed = new WeakSet(); // loan fieldsets marked fixed-rate in this card
  const SHOCK_STEPS = Array.from({ length: 33 }, (_, i) => -3 + i * 0.25); // the slider's range
  let shockInp = null, shockCurveKey = '', shockTimer = null;
  const signed = (v) => `${v > 0.005 ? '+\u2060' : v < -0.005 ? '−\u2060' : ''}${money(Math.abs(v))}`; // word joiner: never wrap after the sign
  const monthsTxt = (n) => `${Math.abs(n)} month${Math.abs(n) === 1 ? '' : 's'}`;
  const shockFloating = () => $$('[data-loan]', pfLoans).map((el) => !pfFixed.has(el));

  function shockLoansRender(pf) {
    const els = $$('[data-loan]', pfLoans);
    const valid = pf.loans.filter((l) => !l.selected.error);
    $('[data-shock-loans]', shockCard).innerHTML = valid.length > 0 ? `<span class="label">Floating rate</span>${valid.map((l) => `
      <label class="check"><input type="checkbox" data-shock-loan="${l.idx}"${pfFixed.has(els[l.idx]) ? '' : ' checked'} /><span class="swatch" style="background:${cssVar(loanColorVar(l.idx, pf.loans.length))}"></span>${escapeHtml(l.name)}</label>`).join('')}` : '';
  }

  function shockRender() {
    if (!shockInp) return;
    const delta = +shockDelta.value;
    $('#pf-shock-out').textContent = delta > 0 ? `up ${delta.toFixed(2)}%` : delta < 0 ? `down ${(-delta).toFixed(2)}%` : 'unchanged';
    const from = shockFrom.value;
    const floating = shockFloating();
    const ways = $('[data-shock-ways]', shockCard);
    const table = $('[data-shock-table]', shockCard);
    const legend = $('[data-shock-legend]', shockCard);
    const fromDay = C.dayNum(from);
    if (!Number.isFinite(fromDay)) {
      ways.innerHTML = '<div class="notice">Choose the date the new rate starts from.</div>';
      table.innerHTML = ''; legend.textContent = ''; $('[data-shock-chartnote]', shockCard).textContent = '';
      clearTimeout(shockTimer); shockTimer = null; destroyChart('chart-pf-shock'); shockCurveKey = '';
      return;
    }

    const r = C.rateShock(shockInp, delta, from, { floating });
    const valid = r.loans.filter((l) => !l.error);
    const moved = valid.filter((l) => l.affected);
    const rateMode = (l) => (shockInp.loans[l.idx].rateMode === 'tenure' ? 'tenure' : 'emi');

    // The two ways a bank can respond, for all loans together.
    if (!delta) {
      ways.innerHTML = '<div class="notice">Move the slider to try a rise or a cut.</div>';
    } else if (!moved.length) {
      ways.innerHTML = `<div class="notice">${floating.some(Boolean) ? `None of the floating-rate loans are still being repaid on ${fmtDate(fromDay)}.` : 'Every loan is marked fixed-rate, so nothing changes. Tick <b>Floating rate</b> for the loans whose rate can move.'}</div>`;
    } else {
      const emiMoved = moved.filter((l) => l.asIs.mode === 'emi');
      const set = new Set(emiMoved.map(rateMode));
      const yours = set.size === 1 ? [...set][0] : null;
      const cls = (v) => (v > 0.005 ? 'neg' : v < -0.005 ? 'pos' : '');
      const box = (title, chosen, big, lines) => `
        <div class="cmp-opt${chosen ? ' chosen' : ''}">
          <span class="cmp-opt-title"><span>${title}</span>${chosen ? '<span>✓ your setting</span>' : ''}</span>
          <span class="cmp-big">${big}</span>${lines.filter(Boolean).map((t) => `<span class="cmp-small">${t}</span>`).join('')}
        </div>`;
      const interestLine = (v) => `Interest <b class="${cls(v)}">${signed(v)}</b> in total${v < -0.005 ? ' (saved)' : ''}`;
      const E = r.emi, T = r.tenure;
      const months = C.monthsBetween(T.baseEndDue, T.endDue);
      const parts = [box(emiMoved.length ? 'If your EMI changes' : 'Interest only', emiMoved.length && yours === 'emi', `${signed(E.payChange)} a month`, [
        emiMoved.length ? `End date stays ${fmtDate(E.endDue)}` : 'The principal is still due at the end',
        interestLine(E.extraInterest),
      ])];
      if (emiMoved.length) {
        const tooLow = emiMoved.filter((l) => l.tenure.emiTooLow);
        const allTooLow = tooLow.length === emiMoved.length;
        parts.push(box('If your EMI stays the same', yours === 'tenure', allTooLow ? 'Not possible' : months > 0 ? `${monthsTxt(months)} longer` : months < 0 ? `${monthsTxt(months)} sooner` : 'Same end date', [
          allTooLow && 'The old EMI would not cover the interest',
          !allTooLow && (months ? `Debt-free ${fmtDate(T.endDue)} instead of ${fmtDate(T.baseEndDue)}` : `Debt-free ${fmtDate(T.endDue)}`),
          Math.abs(T.payChange) > 0.005 && `Payments ${signed(T.payChange)} a month${tooLow.length ? '' : ' (interest-only loans)'}`,
          interestLine(T.extraInterest),
        ]));
        if (tooLow.length) {
          parts.push(`<div class="notice warn shock-warn">At this rate the EMI on ${tooLow.map((l) => `<b>${escapeHtml(l.name)}</b>`).join(', ')} would no longer cover the interest, so it can’t simply be kept. The bank would have to raise it; that is what’s shown.</div>`);
        }
      }
      ways.innerHTML = `<div class="cmp-opts">${parts.join('')}</div>`;
    }

    // One row per loan: each way, with what it costs in interest.
    const td = (html, { hl = false, span = 0 } = {}) => `<td${span ? ` colspan="${span}"` : ''}${hl ? ' class="hl"' : ''}>${html}</td>`;
    const sub = (t) => `<span class="sub">${t}</span>`;
    const interestSub = (v) => sub(Math.abs(v) < 0.005 ? 'No change in interest' : `Interest ${signed(v)} in total`);
    const monthsSigned = (n) => (n ? `${n > 0 ? '+' : '−'}${monthsTxt(n)}` : 'no change');
    const rows = valid.map((l) => {
      const color = cssVar(loanColorVar(l.idx, r.loans.length));
      const name = (rate) => `<th scope="row"><span class="swatch" style="background:${color}"></span>${escapeHtml(l.name)}${sub(rate)}</th>`;
      if (!l.floating) return `<tr>${name(`${l.asIs.rate}%`)}${td('<span class="muted">Fixed rate, not affected</span>', { span: 2 })}</tr>`;
      if (!l.affected && delta) return `<tr>${name(`${l.asIs.rate}%`)}${td(`<span class="muted">Repaid before ${fmtDate(fromDay)}</span>`, { span: 2 })}</tr>`;
      const io = l.asIs.mode === 'io';
      const mine = io ? null : rateMode(l);
      const E = l.emi, T = l.tenure;
      const diff = E.pay ? E.pay.after - E.pay.before : 0;
      const emiCell = (E.pay
        ? `<b>${money(E.pay.after)}</b>${sub(`${io ? 'Interest a month' : 'EMI'}, ${Math.abs(diff) > 0.005 ? `${signed(diff)} from ${fmtDate(E.pay.due)}` : 'no change'}`)}`
        : '<span class="muted">No full month left at the new rate</span>') + interestSub(E.extraInterest);
      const stayCell = io
        ? '<span class="muted">Same: interest only</span>'
        : (T.emiTooLow
          ? `<b>EMI must rise to ${money(T.pay.after)}</b>${sub('The old EMI would not cover the interest')}`
          : `<b>Ends ${fmtDate(T.endDue)}</b>${sub(monthsSigned(T.monthsLonger))}`) + interestSub(T.extraInterest);
      const rate = l.affected ? `${l.rateFrom}% → ${l.rateTo}%` : `${l.asIs.rate}%`;
      return `<tr>${name(rate)}${td(emiCell, { hl: mine === 'emi' })}${td(stayCell, { hl: mine === 'tenure' })}</tr>`;
    });
    if (valid.length > 1 && moved.length) {
      const anyEmi = moved.some((l) => l.asIs.mode === 'emi');
      const months = C.monthsBetween(r.tenure.baseEndDue, r.tenure.endDue);
      rows.push('<tr class="total"><th scope="row">All loans</th>'
        + td(`<b>${signed(r.emi.payChange)} a month</b>${interestSub(r.emi.extraInterest)}`)
        + td(anyEmi ? `<b>Debt-free ${fmtDate(r.tenure.endDue)}</b>${sub(monthsSigned(months))}${interestSub(r.tenure.extraInterest)}` : '') + '</tr>');
    }
    table.innerHTML = `<thead><tr><th>Loan</th><th>If your EMI changes</th><th>If your EMI stays the same</th></tr></thead><tbody>${rows.join('')}</tbody>`;
    const anyHl = moved.some((l) => l.asIs.mode === 'emi');
    legend.innerHTML = `${anyHl ? 'Highlighted: what each loan does when its rate changes, as set under <b>Prepayments &amp; rate changes</b>. ' : ''}`
      + 'Rates you entered for later dates move by the same amount. Banks may limit how far a term can be extended. Estimates only.';

    // Extra interest across the slider's range, worked out after this paint so typing stays quick.
    // Moving the slider only moves the highlighted point.
    const key = JSON.stringify([from, floating]);
    if (key !== shockCurveKey || (!charts['chart-pf-shock'] && shockTimer == null)) {
      shockCurveKey = key;
      clearTimeout(shockTimer);
      shockTimer = setTimeout(() => shockChart(from, floating, fromDay), 0);
    } else if (shockTimer == null) {
      const ch = charts['chart-pf-shock'];
      for (const s of ch.data.datasets) s.pointRadius = shockPoints();
      ch.update('none');
    }
  }
  const shockPoints = () => { const d = +shockDelta.value; return SHOCK_STEPS.map((x) => (Math.abs(x - d) < 1e-9 ? 5 : 0)); };
  async function shockChart(from, floating, fromDay) {
    if (!shockInp) { shockTimer = null; return; }
    // In small chunks between paints, so typing never waits on it; a newer run replaces this one.
    const token = shockTimer, inp = shockInp, curve = [];
    for (let i = 0; i < SHOCK_STEPS.length; i += 4) {
      curve.push(...C.rateShockCurve(inp, SHOCK_STEPS.slice(i, i + 4), from, { floating }));
      await new Promise((res) => setTimeout(res, 0));
      if (shockTimer !== token) return;
    }
    shockTimer = null;
    const emiVals = curve.map((x) => x.emi.extraInterest);
    // Where the old EMI can't cover the interest it can't be kept, so that line stops.
    const stayVals = curve.map((x) => (x.tenure.emiTooLow ? null : x.tenure.extraInterest));
    const surface = cssVar('--surface');
    const line = (label, data, c, dashed) => ({
      label, data, borderColor: c, backgroundColor: c, borderDash: dashed ? [6, 4] : [],
      pointRadius: shockPoints(), pointBackgroundColor: c, pointBorderColor: surface, pointBorderWidth: 2,
      pointHoverBorderColor: surface, pointHoverBorderWidth: 2,
    });
    const sets = [line('If your EMI changes', emiVals, cssVar('--v3'), false)];
    const hasStay = curve.some((x) => Math.abs(x.tenure.extraInterest - x.emi.extraInterest) > 0.005);
    if (hasStay) sets.push(line('If your EMI stays the same', stayVals, cssVar('--v7'), true));
    // Keeping the EMI near the point where it stops covering the interest stretches the loan by
    // decades; cap the scale so the usual range stays readable, and say what is off it.
    const emiMax = Math.max(0, ...emiVals);
    const stayMax = Math.max(0, ...stayVals.filter((v) => v != null));
    const nice = (v) => { const m = 10 ** Math.floor(Math.log10(v)); return Math.ceil((v / m) * 2) / 2 * m; };
    const cap = hasStay && emiMax > 0 && stayMax > emiMax * 2.5 ? nice(emiMax * 2.5) : undefined;
    const pct = (d) => `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d)}%`;
    const notes = [];
    const over = cap ? SHOCK_STEPS.findIndex((d, i) => stayVals[i] != null && stayVals[i] > cap) : -1;
    if (over >= 0) {
      const c = curve[over];
      notes.push(`Keeping the EMI goes off the scale from ${pct(SHOCK_STEPS[over])}: interest ${signed(c.tenure.extraInterest)}, ${monthsTxt(C.monthsBetween(c.tenure.baseEndDue, c.tenure.endDue))} longer.`);
    }
    const stop = hasStay ? curve.findIndex((x) => x.tenure.emiTooLow) : -1;
    if (stop >= 0) notes.push(`From ${pct(SHOCK_STEPS[stop])} the old EMI would not cover the interest, so it can’t be kept and that line stops.`);
    $('[data-shock-chartnote]', shockCard).textContent = notes.join(' ');
    drawChart('chart-pf-shock', SHOCK_STEPS.map(pct), sets, {
      xTitle: 'Rate change', maxTicks: 9, yMax: cap,
      tipTitle: (i) => (SHOCK_STEPS[i] ? `Rates ${SHOCK_STEPS[i] > 0 ? 'up' : 'down'} ${Math.abs(SHOCK_STEPS[i])}% from ${fmtDate(fromDay)}` : 'Rates unchanged'),
    });
  }
  shockDelta.addEventListener('input', shockRender);
  shockFrom.addEventListener('change', shockRender);
  $('[data-shock-loans]', shockCard).addEventListener('change', (e) => {
    const cb = e.target.closest('[data-shock-loan]');
    const el = cb && $$('[data-loan]', pfLoans)[+cb.dataset.shockLoan];
    if (!el) return;
    if (cb.checked) pfFixed.delete(el); else pfFixed.add(el);
    shockRender();
  });

  /* ------------------------------ Daily · multi-loan: switch lender ------------------------------ */
  // Also a what-if on top of My loans: the offer details are not saved or put in links.
  const refiCard = $('#pf-refi');
  const refiEl = (k) => $(`#pf-refi-${k}`);
  refiEl('date').value = C.isoDay(C.nextFirst(todayNum()));
  let refiInp = null, refiPf = null;
  let refiLoanEl = null; // the chosen loan's fieldset, so the choice survives other loans being removed

  function refiSync(inp, pf) {
    refiInp = inp; refiPf = pf;
    refiCard.hidden = false;
    const els = $$('[data-loan]', pfLoans);
    const valid = pf.loans.filter((l) => !l.selected.error);
    let pick = valid.find((l) => els[l.idx] === refiLoanEl) || valid[0];
    refiLoanEl = els[pick.idx];
    const sel = refiEl('loan');
    sel.innerHTML = valid.map((l) => `<option value="${l.idx}">${escapeHtml(l.name.length > 12 ? `${l.name.slice(0, 11).trim()}…` : l.name)} · ${compactFmt.format(l.selected.amount)} at ${l.selected.rate}%</option>`).join('');
    sel.value = String(pick.idx);
    $('[data-refi-loan-field]', refiCard).hidden = valid.length < 2;
    refiRender();
  }

  function refiRender() {
    if (!refiInp) return;
    const box = $('[data-refi-out]', refiCard);
    const idx = +refiEl('loan').value;
    const loan = refiInp.loans[idx];
    const res = refiPf.loans[idx]?.selected;
    if (!loan || !res || res.error) { box.innerHTML = ''; destroyChart('chart-pf-refi'); return; }

    // Blank rate: one point below the rate the loan is at on the switch date.
    const pick = C.dayNum(refiEl('date').value);
    const d0 = Number.isFinite(pick) ? (C.ymd(pick).d === 1 ? pick : C.nextFirst(pick)) : NaN;
    const seg = res.periods.flatMap((p) => p.segs).find((sg) => d0 >= sg.a && d0 <= sg.b);
    const rateNow = seg ? seg.rate : res.rate;
    const suggested = Math.round(Math.max(0, rateNow - 1) * 100) / 100;
    const rateIn = refiEl('rate');
    rateIn.placeholder = String(suggested);
    $('[data-refi-rate-note]', refiCard).textContent = rateIn.value === '' ? `Blank: ${suggested}%, one point below today’s ${rateNow}%.` : `You pay ${rateNow}% now.`;

    const r = C.refinance(loan, {
      date: refiEl('date').value, rate: rateIn.value === '' ? suggested : rateIn.value, months: refiEl('months').value,
      feePct: refiEl('fee').value, foreclosePct: refiEl('fc').value, other: refiEl('other').value, basis: refiInp.basis,
    });
    const chartSub = $('[data-refi-chart-sub]', refiCard);
    if (r.error) {
      box.innerHTML = `<div class="notice">${escapeHtml(r.error)}</div>`;
      chartSub.hidden = true; destroyChart('chart-pf-refi');
      return;
    }
    $('[data-refi-term-note]', refiCard).textContent = refiEl('months').value === '' ? `Blank: same end date (${r.monthsLeft} months left).` : `${r.monthsLeft} months left on your loan now.`;

    const pct = (v) => `${(Math.round(v * 100) / 100).toLocaleString(locale)}%`;
    const pctDown = (v) => `${(Math.floor(v * 100 + 1e-9) / 100).toLocaleString(locale)}%`; // a 'below X' limit never rounds up
    const mo = (n) => `${n} month${n === 1 ? '' : 's'}`;
    const io = r.stay.res.mode === 'io';
    const payLbl = io ? 'interest a month' : 'a month';
    const win = r.saving > 0.5;

    // The answer first.
    let sub;
    if (win && r.breakEven) sub = `after ${money(r.costs.total)} in costs · pays them back by ${fmtDate(r.breakEven.due)}, ${mo(r.breakEven.months)} after switching`;
    else if (win) sub = 'and there are no costs to pay back';
    else if (r.months > r.monthsLeft && r.savingSameTerm > 0.5) sub = 'because the longer term means more interest overall';
    else sub = r.costs.total > 0.5 ? `The costs (${money(r.costs.total)}) are more than the interest it saves.` : 'The new rate isn’t low enough to save anything.';
    const ms = C.monthsBetween(r.stay.endDue, r.move.endDue);
    const diff = r.move.pay - r.stay.pay;
    const opt = (title, chosen, big, lines) => `
      <div class="cmp-opt${chosen ? ' chosen' : ''}">
        <span class="cmp-opt-title"><span>${title}</span>${chosen ? '<span>✓ better</span>' : ''}</span>
        <span class="cmp-big">${big}</span>${lines.filter(Boolean).map((t) => `<span class="cmp-small">${t}</span>`).join('')}
      </div>`;
    const tips = [];
    tips.push(['info', `Moves <b>${money(r.balance)}</b>: what you owe after the ${fmtDate(r.d0)} payment${r.snapped ? ' (the next payment date after the day you picked)' : ''}.`]);
    if (r.breakEvenRate != null) {
      const tight = r.breakEvenRate < r.rate + 0.001;
      tips.push([win ? 'ok' : 'save', `Worth switching only below <b>${pctDown(r.breakEvenRate)}</b>${r.months !== r.monthsLeft ? ` with a ${r.months}-month term` : ''}, after these costs.${tight ? '' : ` That leaves ${pctDown(r.breakEvenRate - r.rate)} of room on this offer.`}`]);
    } else {
      tips.push(['save', 'No new rate is low enough to pay back these costs before the loan ends.']);
    }
    if (r.months !== r.monthsLeft) {
      const st = r.savingSameTerm;
      tips.push(['info', `Keeping the same end date (${r.monthsLeft} months), it would ${st >= 0 ? 'save' : 'cost'} ${money(Math.abs(st))}. The rest of the difference comes from repaying ${r.months < r.monthsLeft ? 'sooner' : 'later'}.`]);
    }
    if (r.costs.total > 0.5) {
      const parts = [[r.costs.fee, 'processing fee'], [r.costs.foreclose, 'foreclosure charge'], [r.costs.other, 'other costs']].filter(([v]) => v > 0.005);
      tips.push(['info', `Costs: ${parts.map(([v, t]) => `${money(v)} ${t}`).join(' + ')}.`]);
    }
    if ((loan.rateChanges || []).some((c) => C.dayNum(c.date) > r.d0)) tips.push(['info', 'The rate changes you entered for this loan count if you stay, not for the new loan.']);

    box.innerHTML = `
      <div class="refi-verdict ${win ? 'pos' : 'neg'}">
        <span class="refi-big">${win ? `Saves ${money(r.saving)}` : r.saving < -0.5 ? `Costs ${money(-r.saving)} more` : 'About the same'}</span>
        <span class="refi-sub">${sub}</span>
      </div>
      <div class="cmp-opts">
        ${opt('Stay', !win && r.saving < -0.5, `${money(r.stay.pay)} ${payLbl}`, [`Interest ${money(r.stay.interest)} from ${fmtDate(r.d0)}`, `Ends ${fmtDate(r.stay.endDue)}`, `At ${pct(r.rateNow)}`])}
        ${opt('Switch', win, `${money(r.move.pay)} ${payLbl}`, [
          Math.abs(diff) > 0.005 && `${diff < 0 ? '−' : '+'}${money(Math.abs(diff))} ${payLbl}`,
          `Interest ${money(r.move.interest)}${r.costs.total > 0.5 ? ` + costs ${money(r.costs.total)}` : ''}`,
          `Ends ${fmtDate(r.move.endDue)}${ms ? ` (${ms > 0 ? '+' : '−'}${mo(Math.abs(ms))})` : ''}`,
          `At ${pct(r.rate)}`,
        ])}
      </div>
      <ul class="tips">${tips.map(([k, t]) => `<li class="tip ${k}">${t}</li>`).join('')}</ul>`;

    // Running saving after costs: below zero until the costs are paid back.
    chartSub.hidden = false;
    const pos = cssVar('--pos'), neg = cssVar('--neg');
    const T = r.timeline;
    drawChart('chart-pf-refi', T.map((t) => fmtShort(t.due)), [{
      label: 'Saving after costs', data: T.map((t) => t.saving), borderColor: pos, backgroundColor: pos,
      segment: { borderColor: (ctx) => (ctx.p1.parsed.y < 0 ? neg : pos) },
      fill: { target: 'origin', above: pos + '22', below: neg + '22' },
      pointHoverBorderColor: cssVar('--surface'), pointHoverBorderWidth: 2,
    }], { xTitle: 'Payment date', maxTicks: 8, tipTitle: (i) => (T[i] ? `After the payment due ${fmtDate(T[i].due)}` : '') });
  }
  refiEl('loan').addEventListener('change', () => { refiLoanEl = $$('[data-loan]', pfLoans)[+refiEl('loan').value] || null; refiRender(); });
  for (const k of ['rate', 'date', 'fee', 'fc', 'other', 'months']) refiEl(k).addEventListener('input', refiRender);
  refiEl('date').addEventListener('change', refiRender);

  /* ------------------------------ Daily · multi-loan: tax on your loans ------------------------------ */
  // Uses the tax details and loan kinds from the Strategy tab, so they're entered once.
  const taxCard = $('#pf-tax');
  const taxKindsEl = $('[data-tax-kinds]', taxCard);
  let taxPf = null;
  const STATUS_LABEL = { single: 'single', mfj: 'married filing jointly', hoh: 'head of household' };

  function pfTaxRender() {
    if (!taxPf || typeof stGather !== 'function') return;
    const pf = taxPf;
    const valid = pf.loans.filter((l) => !l.selected.error);
    const src = $('[data-tax-src]', taxCard), box = $('[data-tax-out]', taxCard);
    const sIn = stGather();
    const country = ['IN', 'US'].includes(sIn.taxCountry) ? sIn.taxCountry : 'none';
    if (country === 'none' || !valid.length) {
      src.textContent = 'How much tax your loans save each year, and what they cost after tax.';
      taxKindsEl.innerHTML = ''; taxKindsEl.dataset.html = '';
      box.innerHTML = `<div class="notice">Tax isn’t set up yet. Rules are available for India and the US: add your country and income in <b>Strategy</b>, step 4. <button type="button" class="btn ghost small" data-goto-tax>Set up tax</button></div>`;
      return;
    }
    const income = money(num(sIn.income));
    src.innerHTML = `Using your tax details from Strategy: ${country === 'IN'
      ? `India, ${sIn.regime === 'old' ? 'old' : 'new'} regime`
      : `United States, ${STATUS_LABEL[sIn.status] || 'single'}`}, income ${income} a year. <button type="button" class="link" data-goto-tax>Change</button>`;

    // Kind of each loan, shared with Strategy.
    const kindOf = (l) => stLoanKinds[l.idx] || guessKind(l.input.name || '');
    const html = valid.map((l) => `<label class="tax-kind"><span class="swatch" style="background:${cssVar(loanColorVar(l.idx, pf.loans.length))}"></span><span class="tax-kind-name">${escapeHtml(l.name)}</span>`
      + `<select class="small-select" data-tax-kind="${l.idx}" aria-label="Kind of loan: ${escapeHtml(l.name)}">${Object.entries(ST.LOAN_KINDS).map(([k, v]) => `<option value="${k}"${k === kindOf(l) ? ' selected' : ''}>${v}</option>`).join('')}</select></label>`).join('');
    if (taxKindsEl.dataset.html !== html) { taxKindsEl.innerHTML = html; taxKindsEl.dataset.html = html; }

    const profile = { ...sIn, country };
    const want = country === 'IN' ? 'INR' : 'USD';
    const mismatch = currency !== want
      ? `<div class="notice warn">${country === 'IN' ? 'India’s' : 'US'} tax rules work in ${country === 'IN' ? 'rupees' : 'dollars'}, but amounts are shown in ${currency}. <button type="button" class="link" data-currency="${want}">Switch to ${want === 'INR' ? '₹' : '$'}</button></div>`
      : '';
    const r = TX.loanTaxByYear(profile, investIncome(sIn.items), valid.map((l) => ({ name: l.name, kind: kindOf(l), periods: l.selected.periods })));
    if (!r || !r.rows.length) { box.innerHTML = ''; return; }

    const tipList = [];
    const kinds = valid.map(kindOf);
    const hasHome = kinds.includes('home');
    if (country === 'IN') {
      const other = r.alt.regime === 'old' ? 'old regime' : 'new regime';
      const diff = r.alt.taxWith - r.taxWith; // > 0: the other regime costs more in all
      const altSaves = r.alt.saved > 0.5 ? `would save about ${money(r.alt.saved)} in tax` : 'would save nothing in tax';
      const lead = r.regime === 'new' && hasHome && r.alt.saved > 0.5 ? 'Under the new regime a self-occupied home loan gives no deduction. Under the old regime these loans' : `Under the ${other} these loans`;
      // "but" when the loans and the total point different ways.
      const joint = (r.alt.saved > r.saved) === (diff < 0) ? 'and' : 'but';
      // Only about the loans when one of the regimes gives them a deduction.
      if (r.alt.saved > 0.5 || r.saved > 0.5) tipList.push([diff >= 0 ? 'ok' : 'save', `${lead} ${altSaves}, ${joint} your total tax over these years would be ${money(Math.abs(diff))} ${diff >= 0 ? 'more' : 'less'}.${diff < 0 ? ' Worth checking with a tax adviser: salaried people can choose each year.' : ''}`]);
      if (r.overCap > 0.5) tipList.push(['info', `In ${r.overCapYears} tax year${r.overCapYears === 1 ? '' : 's'} your home-loan interest is above the ${money(TX.IN_LIMITS.homeInterest)} limit. ${money(r.overCap)} of interest gets no deduction, so prepaying it saves the full rate.`]);
      if (r.principalUnused > 0.5) tipList.push(['info', `${money(r.principalUnused)} of home-loan principal finds no room in the ${money(TX.IN_LIMITS.sec80C)} 80C limit, because your other 80C investments count first.`]);
      if (r.eduLost > 0.5) tipList.push(['info', `Education-loan interest is deductible for 8 years only, so the ${money(r.eduLost)} paid after that saves no tax.`]);
    } else {
      if (r.noItemizeYears) tipList.push(['info', `In ${r.noItemizeYears} of ${r.rows.length} years the standard deduction beats itemising, so mortgage interest saves no tax in those years.`]);
      if (r.mortgageCapped) tipList.push(['info', 'Interest on mortgage debt above $750,000 isn’t deductible, so it is scaled down.']);
      if (r.carEnded) tipList.push(['info', 'The car-loan interest deduction only runs from 2025 to 2028.']);
    }
    if (!kinds.some((k) => ['home', 'education', 'car'].includes(k))) tipList.push(['info', 'Personal and other loans get no tax deduction. Set the kind of each loan above if one is a home, education or car loan.']);

    // Year by year.
    const thisY = (() => { const { y, m } = C.ymd(todayNum()); return country === 'IN' ? (m >= 4 ? y : y - 1) : y; })();
    const ded = (row) => {
      const c = row.claims, parts = [];
      if (country === 'IN') {
        if (c.homeInterest > 0.5) parts.push(`${money(c.homeInterest)} home interest`);
        if (c.homePrincipal > 0.5) parts.push(`${money(c.homePrincipal)} principal (80C)`);
        if (c.edu > 0.5) parts.push(`${money(c.edu)} education (80E)`);
      } else {
        if (c.mortgage > 0.5) parts.push(`${money(c.mortgage)} mortgage interest (itemised)`);
        if (c.student > 0.5) parts.push(`${money(c.student)} student loan`);
        if (c.car > 0.5) parts.push(`${money(c.car)} car loan`);
        if (!parts.length && row.homeInterest > 0.5) parts.push('<span class="muted">none: standard deduction is bigger</span>');
      }
      return parts.join('<span class="sub"></span>') || '<span class="muted">none</span>';
    };
    // Short labels (the header says what a tax year is); "projected" once, where it starts.
    const shortY = (y) => (country === 'IN' ? `${y}-${String((y + 1) % 100).padStart(2, '0')}` : String(y));
    const firstProjected = r.rows.find((x) => x.projected)?.y;
    const rows = r.rows.map((x) => `<tr${x.y === thisY ? ' class="now"' : ''}><td>${shortY(x.y)}${x.y === thisY ? ' <span class="pill">now</span>' : ''}${x.y === firstProjected ? ' <span class="pill alt">projected from here</span>' : ''}</td>`
      + `<td class="num">${money(x.interest)}</td><td class="num tax-princ">${money(x.principal)}</td><td class="tax-ded">${ded(x)}</td><td class="num"><b>${money(x.saved)}</b><span class="sub tax-ded-sub">${ded(x)}</span></td></tr>`);
    const tb = (label, value, note, cls = '') => `<div class="tax-box ${cls}"><span>${label}</span><b>${value}</b>${note ? `<small>${note}</small>` : ''}</div>`;
    box.innerHTML = `${mismatch}
      <div class="tax-grid">
        ${tb('Tax saved on your loans', money(r.saved), `over ${r.rows.length} tax year${r.rows.length === 1 ? '' : 's'}`, r.saved > 0.5 ? 'chosen' : '')}
        ${tb('Interest after tax', money(r.net), r.saved > 0.5 ? `instead of ${money(r.interest)}` : 'the same: no tax deduction')}
        ${tb('Interest that saves tax', `${r.interest > 0 ? Math.round((r.saved / r.interest) * 1000) / 10 : 0}%`, 'of the interest comes back as tax saved')}
      </div>
      <ul class="tips">${tipList.map(([k, t]) => `<li class="tip ${k}">${t}</li>`).join('')}</ul>
      <div class="table-wrap compact tax-years"><table>
        <thead><tr><th>${country === 'IN' ? 'Tax year (April–March)' : 'Tax year'}</th><th class="num">Interest paid</th><th class="num tax-princ">Principal</th><th class="tax-ded">Deductions used</th><th class="num">Tax saved</th></tr></thead>
        <tbody>${rows.join('')}</tbody></table></div>
      <p class="fine">Estimates for one person with the same income and other deductions every year, on each year’s rules (years marked projected repeat the latest). Home loans count as self-occupied, with no co-borrower claiming a share; interest added to a loan in a payment break isn’t counted as paid. Not a quote or tax advice.</p>`;
  }
  taxKindsEl.addEventListener('change', (e) => {
    const sel = e.target.closest('[data-tax-kind]');
    if (!sel) return;
    stLoanKinds[+sel.dataset.taxKind] = sel.value;
    pfTaxRender();
    run('strategy'); // Strategy uses the same kinds
  });
  taxCard.addEventListener('click', (e) => {
    const cur = e.target.closest('[data-currency]');
    if (cur) { curSel.value = cur.dataset.currency; curSel.dispatchEvent(new Event('change')); return; }
    if (!e.target.closest('[data-goto-tax]')) return;
    showTab('strategy');
    const field = $('#form-strategy [name="taxCountry"]').closest('.field');
    field.scrollIntoView({ behavior: 'smooth', block: 'center' });
    $('#form-strategy [name="taxCountry"]:checked, #form-strategy [name="taxCountry"]').focus({ preventScroll: true });
  });

  /* ------------------------------ Strategy: loans + investments ------------------------------ */
  const ST = window.Strategy, TX = window.Tax;
  const stForm = $('#form-strategy');
  const stItems = $('#st-items');
  const stLoansEl = $('#st-loans');
  let stLoanKinds = [];
  let stSnapshot = null;   // loans a saved strategy was made with, while they differ from My loans
  let stLast = null;       // last plan, for "Add these prepayments to My loans"
  const addM = (n, months) => { const { y, m, d } = C.ymd(n); return Math.round(Date.UTC(y, m - 1 + months, Math.min(d, 28)) / DAY); };
  function stDefaults(inr = currency === 'INR') {
    const t = todayNum();
    return {
      surplus: inr ? '10000' : '1000', reserveMonths: '5', every: '3', order: 'rate', altRate: '5', marketRate: '10',
      taxCountry: inr ? 'IN' : currency === 'USD' ? 'US' : 'none', taxYear: '', income: inr ? '2000000' : '100000',
      regime: 'new', age: 'below60', salaried: true, other80C: '', otherDed: '',
      status: 'single', stateRate: '5', salt: '', otherItemized: '', carQualifies: false,
      loanKinds: [],
      items: [
        { kind: 'savings', name: 'Savings account', amount: inr ? '200000' : '20000', rate: '5' },
        { kind: 'fd', name: inr ? 'Fixed deposit' : 'CD', amount: inr ? '100000' : '10000', rate: '5', start: C.isoDay(addM(t, -5)), maturity: C.isoDay(addM(t, 5)), penalty: '1' },
        { kind: 'market', name: inr ? 'Mutual funds' : 'Index fund', amount: inr ? '500000' : '50000', rate: '10', monthly: inr ? '5000' : '500' },
        { kind: 'income', name: 'Yearly bonus', amount: inr ? '100000' : '10000', date: C.isoDay(addM(t, 5)), repeat: 'yearly' },
      ],
    };
  }
  const guessKind = (name) => (/home|house|mortgage|flat|housing|ghar/i.test(name) ? 'home'
    : /car|auto|vehicle|bike/i.test(name) ? 'car'
    : /edu|student|study|college/i.test(name) ? 'education'
    : /personal|top.?up|credit/i.test(name) ? 'personal' : 'other');

  $('#st-add-kind').innerHTML = Object.entries(ST.KINDS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
  const ST_LAYOUT = {
    savings: [['amount', 'rate']], fd: [['amount', 'rate'], ['start', 'maturity'], ['penalty']],
    rd: [['amount', 'monthly'], ['rate', 'maturity']], market: [['amount', 'rate'], ['monthly']],
    locked: [['amount', 'rate'], ['maturity']], lent: [['amount', 'rate'], ['maturity']],
    income: [['amount', 'date'], ['repeat']], other: [['amount', 'rate']],
  };
  const AMOUNT_LABEL = { savings: 'Balance', fd: 'Amount deposited', rd: 'Saved so far', market: 'Value today', locked: 'Value today', lent: 'Amount lent', income: 'Amount <span class="unit">(after tax)</span>', other: 'Value today' };
  let itemUid = 0;
  function addItem(v = {}) {
    const k = ST.KINDS[v.kind] ? v.kind : 'savings';
    const K = ST.KINDS[k];
    const id = ++itemUid;
    const num = 'type="number" min="0" step="any" inputmode="decimal"';
    const field = (key) => {
      const fid = `st-${key}-${id}`;
      const lab = (t, unit) => `<label for="${fid}">${t}${unit ? ` <span class="unit">${unit}</span>` : ''}</label>`;
      switch (key) {
        case 'amount': return `<div class="field">${lab(AMOUNT_LABEL[k])}<input id="${fid}" data-i="amount" ${num} data-echo /></div>`;
        case 'rate': return `<div class="field">${lab(k === 'market' ? 'Expected return' : k === 'other' ? 'Expected growth' : 'Interest', '% p.a.')}<input id="${fid}" data-i="rate" type="number" step="any" inputmode="decimal" placeholder="${k === 'lent' ? '0' : ''}" /></div>`;
        case 'start': return `<div class="field">${lab('Started on')}<input id="${fid}" data-i="start" type="date" /></div>`;
        case 'maturity': return `<div class="field">${lab(k === 'lent' ? 'Expected back on' : k === 'locked' ? 'Matures / unlocks' : 'Matures on')}<input id="${fid}" data-i="maturity" type="date" /></div>`;
        case 'date': return `<div class="field">${lab('Expected on')}<input id="${fid}" data-i="date" type="date" /></div>`;
        case 'penalty': return `<div class="field">${lab('Early-closure penalty', '% less interest')}<input id="${fid}" data-i="penalty" type="number" min="0" step="any" inputmode="decimal" /></div>`;
        case 'monthly': return `<div class="field">${lab(k === 'market' ? 'Monthly SIP' : 'Monthly deposit')}<input id="${fid}" data-i="monthly" ${num} data-echo /></div>`;
        case 'repeat': return `<div class="field">${lab('How often')}<select id="${fid}" data-i="repeat"><option value="once">Once</option><option value="yearly">Every year</option></select></div>`;
        default: return '';
      }
    };
    const el = document.createElement('fieldset');
    el.className = 'loan item';
    el.dataset.item = k;
    el.innerHTML = `
      <legend><span class="pill">${K.short}</span></legend>
      <button type="button" class="icon-btn loan-remove" data-del-item aria-label="Remove" title="Remove">×</button>
      <div class="field"><label for="st-name-${id}">Name <span class="unit">(optional)</span></label><input id="st-name-${id}" data-i="name" type="text" maxlength="40" placeholder="${escapeHtml(K.label)}" /></div>
      ${ST_LAYOUT[k].map((row) => (row.length > 1 ? `<div class="row-2">${row.map(field).join('')}</div>` : field(row[0]))).join('')}
      <div class="item-opts">
        ${k === 'income' ? '' : `<label class="inline">Tax on returns <select data-i="tax" class="small-select">
          <option value="slab">Taxed as income</option><option value="gains">Capital gains</option><option value="free">Tax-free</option></select></label>`}
        ${k === 'other' ? '' : '<label class="check"><input type="checkbox" data-i="use" /> OK to use for the loans</label>'}
        ${k === 'lent' ? '<label class="check"><input type="checkbox" data-i="sure" /> Sure to get it back</label>' : ''}
      </div>`;
    for (const i of $$('[data-i]', el)) {
      const key = i.dataset.i;
      if (i.type === 'checkbox') i.checked = key === 'use' ? (v.use == null ? K.use : v.use !== false) : v.sure !== false;
      else if (key === 'tax') i.value = v.tax || K.tax;
      else if (key === 'repeat') i.value = v.repeat === 'yearly' ? 'yearly' : 'once';
      else if (key === 'penalty') i.value = v.penalty ?? '1';
      else i.value = v[key] ?? '';
    }
    stItems.appendChild(el);
    return el;
  }
  function stItemsGather() {
    return $$('.item', stItems).map((el) => {
      const o = { kind: el.dataset.item };
      for (const i of $$('[data-i]', el)) o[i.dataset.i] = i.type === 'checkbox' ? i.checked : i.value;
      return o;
    });
  }
  function stGather() {
    const o = {};
    for (const el of stForm.elements) {
      if (!el.name || el.closest('.item')) continue;
      if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
      else if (el.type === 'checkbox') o[el.name] = el.checked;
      else o[el.name] = el.value;
    }
    o.loanKinds = stLoanKinds.slice();
    o.items = stItemsGather();
    o.loans = pfGather().loans;
    return o;
  }
  function stSet(data) {
    if (!data) return;
    const d = { ...stDefaults(), ...data };
    for (const el of stForm.elements) {
      if (!el.name || el.closest('.item') || !(el.name in d)) continue;
      if (el.type === 'radio') el.checked = el.value === d[el.name];
      else if (el.type === 'checkbox') el.checked = !!d[el.name];
      else if (el.name === 'taxYear') el.dataset.want = d.taxYear || '';
      else el.value = d[el.name] ?? '';
    }
    stItems.innerHTML = '';
    for (const it of Array.isArray(data.items) ? data.items : stDefaults().items) addItem(it);
    stLoanKinds = Array.isArray(d.loanKinds) ? d.loanKinds.slice() : [];
    stSnapshot = Array.isArray(data.loans) && data.loans.length && JSON.stringify(data.loans) !== JSON.stringify(pfGather().loans) ? data.loans : null;
    refreshEchoes();
  }
  const stChanged = () => stForm.dispatchEvent(new Event('input'));
  $('#st-add').addEventListener('click', () => {
    const el = addItem({ kind: $('#st-add-kind').value });
    $('[data-i="amount"]', el).focus();
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  stItems.addEventListener('click', (e) => { if (e.target.closest('[data-del-item]')) { e.target.closest('.item').remove(); stChanged(); } });
  stLoansEl.addEventListener('change', (e) => {
    const s = e.target.closest('[data-lk]');
    if (s) { stLoanKinds[+s.dataset.lk] = s.value; stChanged(); }
  });
  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-goto]');
    if (g) { e.preventDefault(); showTab(g.dataset.goto); window.scrollTo({ top: 0 }); }
  });

  function stFillYears(country) {
    const sel = $('#st-year');
    const want = sel.dataset.want || sel.value;
    delete sel.dataset.want;
    const list = TX.years(country);
    const key = list.map((y) => y.id).join();
    if (sel.dataset.list !== key) {
      sel.innerHTML = list.map((y) => `<option value="${y.id}">${y.label}${y.status === 'projected' ? ' · projected' : ''}</option>`).join('');
      sel.dataset.list = key;
    }
    sel.value = list.some((y) => y.id === want) ? want : TX.yearFor(country, C.isoDay(todayNum()));
    return list.find((y) => y.id === sel.value);
  }

  /** A year's interest income from what's listed in Strategy step 2, for the tax estimates. */
  function investIncome(items) {
    const yearly = (kinds) => (items || []).filter((it) => kinds.includes(it.kind) && it.tax !== 'free' && !(it.kind === 'lent' && it.sure === false))
      .reduce((t, it) => t + Math.max(0, num(it.amount)) * Math.max(0, num(it.rate)) / 100, 0);
    return { interest: yearly(['savings', 'fd', 'rd', 'locked', 'lent']), savingsInterest: yearly(['savings']) };
  }

  function stRun(panel, inp) {
    const country = ['IN', 'US'].includes(inp.taxCountry) ? inp.taxCountry : 'none';
    for (const el of $$('[data-tax]', stForm)) el.hidden = el.dataset.tax !== country;
    $('[data-tax-any]', stForm).hidden = country === 'none';
    const yInfo = country === 'none' ? null : stFillYears(country);
    out(panel, 'yearNote', yInfo?.note || (yInfo ? 'Announced figures.' : ''));
    const taxYear = yInfo?.id;

    // Loans, live from My loans
    const pfIn = pfGather();
    // Prepayments added earlier from this tab are the plan's own output: plan without them.
    const loans = pfIn.loans.map((l, i) => ({ ...l, lumps: (l.lumps || []).filter((x) => !x.plan), kind: stLoanKinds[i] || guessKind(l.name || '') }));
    const applied = pfIn.loans.reduce((t, l) => t + (l.lumps || []).filter((x) => x.plan).length, 0);
    stLoanKinds = loans.map((l) => l.kind);
    const pf = C.portfolio({ basis: pfIn.basis, loans });
    const html = pf.loans.map((l) => {
      const err = l.selected.error;
      return `<div class="st-loan${err ? ' bad' : ''}">
        <span class="loan-dot" style="--dot:var(${loanColorVar(l.idx, pf.loans.length)})"></span>
        <span class="st-loan-name">${escapeHtml(l.name)}<small>${err ? escapeHtml(err) : `${money(l.selected.amount)} at ${l.selected.rate}%`}</small></span>
        <label class="sr-only" for="st-lk-${l.idx}">Kind of loan</label>
        <select id="st-lk-${l.idx}" class="small-select" data-lk="${l.idx}">${Object.entries(ST.LOAN_KINDS).map(([k, v]) => `<option value="${k}"${k === loans[l.idx].kind ? ' selected' : ''}>${v}</option>`).join('')}</select>
      </div>`;
    }).join('') || '<p class="empty">No loans yet.</p>';
    if (stLoansEl.dataset.html !== html) { stLoansEl.innerHTML = html; stLoansEl.dataset.html = html; }

    const notice = $('[data-notice]', panel);
    const msgs = [];
    if (stSnapshot) msgs.push(`<b>This plan was saved with different loans.</b> It now uses what’s in My loans. <button type="button" class="link" data-st-snap="use">Load the saved loans into My loans</button> · <button type="button" class="link" data-st-snap="keep">Keep my current loans</button>`);
    if (country === 'IN' && currency !== 'INR') msgs.push(`India’s tax rules work in rupees, but amounts are shown in ${currency}. <button type="button" class="link" data-currency="INR">Switch to ₹</button>`);
    if (country === 'US' && currency !== 'USD') msgs.push(`US tax rules work in dollars, but amounts are shown in ${currency}. <button type="button" class="link" data-currency="USD">Switch to $</button>`);

    // This year's figures for the tax estimate: investment interest, and the next 12 months of each loan.
    const items = inp.items;
    const base = investIncome(items);
    const today = todayNum();
    const m0 = C.ymd(today).d === 1 ? today : C.nextFirst(today);
    const yEnd = addM(m0, 12);
    const valid = pf.loans.filter((l) => !l.selected.error);
    const flows = valid.map((l) => {
      const ps = l.selected.periods.filter((p) => p.due >= m0 && p.due < yEnd);
      return { name: l.name, idx: l.idx, kind: loans[l.idx].kind, rate: num(l.selected.rateChanges.filter((c) => c.d <= today).at(-1)?.rate ?? l.selected.rate),
        interest: ps.reduce((t, p) => t + p.interest, 0), principal: ps.reduce((t, p) => t + p.principal + p.prepaid, 0), balance: C.balanceAt(l.selected, m0) };
    });
    const profile = country === 'none' ? null : { ...inp, country, year: taxYear };
    const A = profile && flows.length ? TX.analyse(profile, base, flows) : null;
    const loanEff = loans.map((l) => num(l.rate));
    flows.forEach((f, j) => { loanEff[f.idx] = A ? A.perLoan[j].effRate : f.rate; });

    const planIn = {
      loans, basis: pfIn.basis, items, surplus: inp.surplus, reserveMonths: inp.reserveMonths, every: inp.every, order: inp.order,
      altRate: inp.altRate, marketRate: inp.marketRate, today: C.isoDay(today),
      tax: { ordinary: A ? A.ordinary : 0, gains: A ? A.gains : 0 }, loanEff,
      taxYearStartMonth: country === 'IN' ? 4 : 1,
      benefit: profile ? (y, fl) => TX.loanBenefit({ ...profile, year: TX.yearFor(country, `${y}-${country === 'IN' ? '04' : '01'}-01`) }, base, fl) : null,
    };
    const r = ST.plan(planIn);
    stLast = r.error ? null : r;
    notice.hidden = !msgs.length && !r.error;
    notice.className = r.error ? 'notice error' : 'notice';
    notice.innerHTML = [r.error ? escapeHtml(r.error) : '', ...msgs].filter(Boolean).join('<br>');
    const clear = () => {
      out(panel, 'hero', '—'); out(panel, 'heroSub', r.error || ''); renderStats(panel, []);
      $('#st-actions').innerHTML = ''; $('#st-scen').innerHTML = ''; $('#st-taxcard').hidden = true; $('#st-order-card').hidden = true; renderTable(panel, [], []);
      for (const id of ['chart-st-ladder', 'chart-st-net', 'chart-st-debt']) destroyChart(id);
    };
    if (r.error) { clear(); return { summary: r.error }; }

    const { now, plan: P, invest: I } = r.scen;
    const monthsBetween = (a, b) => { const x = C.ymd(a), y = C.ymd(b); return (y.y - x.y) * 12 + (y.m - x.m); };
    const sooner = monthsBetween(P.debtFree, now.debtFree);
    const soonerTxt = (m) => (m >= 12 ? `${term(m / 12)}` : `${m} month${m === 1 ? '' : 's'}`);
    if (r.saved > 0.5) {
      out(panel, 'heroLabel', 'With the suggested plan');
      out(panel, 'hero', `Save ${money(r.saved)}`);
      out(panel, 'heroSub', `in interest · debt-free ${fmtDate(P.debtFree)}${sooner > 0 ? `, ${soonerTxt(sooner)} sooner` : ''}`);
    } else {
      out(panel, 'heroLabel', 'Suggested plan');
      out(panel, 'hero', 'Keep as is');
      out(panel, 'heroSub', 'Prepaying doesn’t beat what your spare money earns safely');
    }
    renderStats(panel, [
      ['Interest saved', money(r.saved), 'pos'],
      ['Debt-free on', fmtDate(P.debtFree), 'accent'],
      ['Instead of', fmtDate(now.debtFree)],
      ['Emergency fund kept', money(r.reserveTarget)],
      A && P.taxBenefit > 0.5 && ['Tax saved on loan interest', money(P.taxBenefit)],
    ]);

    // What to do
    const names = (arr) => arr.map((n) => `<b>${escapeHtml(n)}</b>`).join(arr.length > 2 ? ', then ' : ' then ');
    const alone = (a) => (a.saves > 0.5 ? `<span class="act-save">On its own: saves ${money(a.saves)}${a.sooner > 0 ? ` · ${soonerTxt(a.sooner)} sooner` : ''}</span>` : '');
    const when = (d) => (d <= r.m0 ? 'Now' : fmtDate(d));
    const everyTxt = { 1: 'Every month', 3: 'Every 3 months', 6: 'Every 6 months', 12: 'Once a year' }[r.every];
    const li = (cls, head, body, extra = '') => `<li class="act ${cls}"><span class="act-when">${head}</span><span class="act-body">${body}${extra}</span></li>`;
    const pctTxt = (v) => `${(Math.round(v * 100) / 100).toLocaleString(locale)}%`;
    const acts = r.actions.map((a) => {
      const nm = a.item ? `<b>${escapeHtml(a.item.name)}</b>` : '';
      switch (a.type) {
        case 'reserve': return a.target > 0 ? li('keep', 'Always', `Keep <b>${money(a.target)}</b> in savings as an emergency fund (${a.months} months of loan payments).${a.have + 0.5 < a.target ? ` You have ${money(a.have)}, so spare money tops it up first.` : ''}`) : '';
        case 'savings': return li('do', when(a.date), `Move <b>${money(a.amount)}</b> from ${nm} (what’s above your emergency fund) to prepay ${names(a.loans)}.`, alone(a));
        case 'break': return li('do', when(a.date), `Close ${nm} early and prepay ${names(a.loans)} with <b>${money(a.amount)}</b>. After the penalty (about ${money(a.item.penaltyCost)}), that still beats waiting for it to mature by about ${money(a.item.breakGain)}.`, alone(a));
        case 'item': return li('do', when(a.date), a.item.kind === 'lent'
          ? `When ${nm} is paid back, prepay ${names(a.loans)} with <b>${money(a.amount)}</b>.`
          : `When ${nm} matures, prepay ${names(a.loans)} with <b>${money(a.amount)}</b>.${a.item.kind === 'fd' ? ' Closing it early isn’t worth the penalty.' : ''}`, alone(a));
        case 'income': {
          const n = a.item.dates.filter((d) => d >= r.m0).length;
          return li('do', when(a.date), a.item.repeat === 'yearly' && n > 1
            ? `Put ${nm} toward ${names(a.loans)} each year: <b>${money(num(a.item.amount))}</b> a year, ${money(a.amount)} in all.`
            : `Put ${nm} (<b>${money(a.amount)}</b>) toward ${names(a.loans)}.`, alone(a));
        }
        case 'sell': return li('do', when(a.date), `Consider moving <b>${money(a.amount)}</b> out of ${nm}: you expect ${pctTxt(a.item.at * 100)} after tax, less than your costliest loan (${pctTxt(r.loans.reduce((m, l) => Math.max(m, l.eff), 0))}).`, alone(a));
        case 'surplus': return li('do', everyTxt, `Put your spare money toward ${names(a.loans)}: ${money(a.amount)} in all, over ${a.count} prepayment${a.count === 1 ? '' : 's'}.`, alone(a));
        case 'keepmkt': return li('keep', 'Keep', a.at >= a.top
          ? `Keep investing in ${nm}: you expect ${pctTxt(a.at * 100)} after tax, more than your loans cost (up to ${pctTxt(a.top * 100)}). That’s not guaranteed: values go up and down.`
          : `${nm} is expected to earn ${pctTxt(a.at * 100)} after tax, less than your costliest loan (${pctTxt(a.top * 100)}). Tick “OK to use for the loans” to include it in the plan.`);
        case 'keepfd': return a.item && !r.actions.some((x) => x.type === 'item' && x.item === a.item) ? li('keep', 'Keep', `Keep ${nm} until it matures: closing it early isn’t worth the penalty.`) : '';
        case 'unsure': return li('skip', 'Not counted', `${nm}: you’re not sure you’ll get it back, so the plan doesn’t rely on it.`);
        case 'notused': return li('skip', 'Not used', `${nm}: “OK to use for the loans” is off.`);
        case 'cheaploan': return li('skip', 'Not prepaid', `<b>${escapeHtml(a.loan)}</b> costs ${pctTxt(a.eff)} after tax, less than your spare cash earns safely (${pctTxt(a.alt * 100)}), so the plan doesn’t prepay it.`);
        default: return '';
      }
    }).filter(Boolean);
    $('#st-actions').innerHTML = acts.join('') || '<li class="act skip"><span class="act-body">Nothing to change.</span></li>';
    const nLumps = P.added.flat().length;
    const same = applied === nLumps && JSON.stringify(pfIn.loans.map((l) => (l.lumps || []).filter((x) => x.plan).map((x) => [x.date, (+x.amount).toFixed(2)])))
      === JSON.stringify(r.validIdx.reduce((acc, orig, j) => { acc[orig] = P.added[j].map((x) => [x.date, (Math.round(x.amount * 100) / 100).toFixed(2)]); return acc; }, pfIn.loans.map(() => [])));
    $('#st-apply').disabled = !nLumps || same;
    setText($('#st-apply'), same ? '✓ Added to My loans' : !nLumps ? 'No prepayments to add'
      : applied ? `Update My loans with these ${nLumps} prepayment${nLumps === 1 ? '' : 's'}` : `Add these ${nLumps} prepayment${nLumps === 1 ? '' : 's'} to My loans`);

    // Costliest first or smallest first?
    stOrderRender(ST.compareOrders(planIn, r));

    // Rate ladder
    const L = r.ladder;
    $('#st-ladder-wrap').style.height = `${Math.max(160, L.length * 34 + 50)}px`;
    destroyChart('chart-st-ladder');
    if (window.Chart) {
      const grid = cssVar('--border'), text = cssVar('--muted');
      const colOf = (x) => cssVar(x.type === 'loan' ? '--v-int' : x.type === 'ref' ? '--v-other' : '--v-prin');
      charts['chart-st-ladder'] = new Chart($('#chart-st-ladder'), {
        type: 'bar',
        data: { labels: L.map((x) => `${x.label} · ${pctTxt(x.rate)}`), datasets: [{ label: 'After tax', data: L.map((x) => Math.round(x.rate * 100) / 100), backgroundColor: L.map(colOf), borderRadius: 4, borderSkipped: false, barPercentage: 0.78, categoryPercentage: 0.9 }] },
        options: {
          indexAxis: 'y', responsive: true, maintainAspectRatio: false, animation: { duration: 250 },
          scales: { x: { beginAtZero: true, grid: { color: grid }, border: { display: false }, ticks: { color: text, callback: (v) => `${v}%` } }, y: { grid: { display: false }, ticks: { color: text } } },
          plugins: {
            legend: { display: true, labels: { color: text, usePointStyle: true, pointStyle: 'rectRounded', boxWidth: 10, generateLabels: () => [['Loan (what it costs)', '--v-int'], ['What you own (what it earns)', '--v-prin'], ['Spare cash', '--v-other']].map(([t, c]) => ({ text: t, fillStyle: cssVar(c), strokeStyle: cssVar(c), fontColor: text, pointStyle: 'rectRounded' })) }, onClick: () => {} },
            tooltip: { callbacks: { title: (it) => L[it[0].dataIndex].label, label: (c) => { const x = L[c.dataIndex]; return ` ${pctTxt(x.rate)} after tax${Math.abs(x.nominal - x.rate) > 0.005 ? ` (${pctTxt(x.nominal)} before tax)` : ''}`; } } },
          },
        },
      });
    }

    // Three ways compared
    const infl = inflation(), worth = (v, d) => v / C.priceLevelOn(infl, d, today);
    realSync(panel, 'This comparison is in today’s money. The steps and savings above stay in the amounts of their day.');
    // Tax saved is credited when each tax year ends, so it is converted then.
    const inNow = (s) => (!infl ? { ...s, net: s.rows.map((x) => x.net), debt: s.rows.map((x) => x.debt) } : {
      ...s, netEnd: worth(s.netEnd, r.H), interestFrom: s.res.reduce((t, l) => t + C.interestToday(l, infl, today, r.m0), 0),
      taxBenefit: s.benefitByRow.reduce((t, b, i) => t + worth(b - (i ? s.benefitByRow[i - 1] : 0), s.rows[i].d), 0),
      net: s.rows.map((x) => worth(x.net, x.d)), debt: s.rows.map((x) => worth(x.debt, x.d)),
    });
    const [vNow, vPlan, vInv] = [now, P, I].map(inNow);
    const scen = [['now', 'As now', vNow], ['plan', 'Suggested plan', vPlan], ['invest', 'Invest instead', vInv]];
    const row = (label, f) => `<tr><th scope="row">${label}</th>${scen.map(([k, , s]) => `<td class="num${k === 'plan' ? ' hl' : ''}">${f(s)}</td>`).join('')}</tr>`;
    $('#st-scen').innerHTML = `<thead><tr><th></th>${scen.map(([k, l]) => `<th class="num${k === 'plan' ? ' hl' : ''}">${l}</th>`).join('')}</tr></thead><tbody>
      ${row('Interest from today', (s) => money(s.interestFrom))}
      ${A && scen.some(([, , s]) => s.taxBenefit > 0.5) ? row('Tax saved on that interest', (s) => money(s.taxBenefit)) : ''}
      ${row('Debt-free on', (s) => fmtDate(s.debtFree))}
      ${row(`Worth on ${fmtDate(r.H)}`, (s) => money(s.netEnd))}
    </tbody>`;
    out(panel, 'scenNote', `As now: spare money stays in savings at ${pctTxt(num(inp.altRate))} (${pctTxt(r.altAT * 100)} after tax). Invest instead: it goes into the market at ${pctTxt(num(inp.marketRate))} (${pctTxt(r.mktAT * 100)} after tax), which is not guaranteed. The plan invests the same way once the loans are paid off.`);
    const labels = r.months.map(fmtShort);
    const surface = cssVar('--surface');
    const line = (label, data, c, dashed) => ({ label, data, borderColor: c, backgroundColor: c, borderDash: dashed ? [6, 4] : [], pointHoverBorderColor: surface, pointHoverBorderWidth: 2 });
    const tip = (i) => (r.months[i] ? fmtDate(r.months[i]) : '');
    const cNow = cssVar('--v7'), cPlan = cssVar('--v3'), cInv = cssVar('--v1');
    drawChart('chart-st-net', labels, [line('As now', vNow.net, cNow, true), line('Suggested plan', vPlan.net, cPlan), line('Invest instead', vInv.net, cInv)], { xTitle: '', tipTitle: tip, maxTicks: 6 });
    drawChart('chart-st-debt', labels, [line('As now', vNow.debt, cNow, true), line('Suggested plan', vPlan.debt, cPlan), line('Invest instead', vInv.debt, cInv)], { xTitle: '', tipTitle: tip, maxTicks: 6 });

    // Tax picture
    const tc = $('#st-taxcard');
    tc.hidden = !A;
    if (A) {
      const T = A.tax;
      out(panel, 'taxTitle', `Your tax picture · ${A.year.label}`);
      const box = (label, value, note, cls = '') => `<div class="tax-box ${cls}"><span>${label}</span><b>${value}</b>${note ? `<small>${note}</small>` : ''}</div>`;
      const boxes = country === 'IN'
        ? [box(`Income tax, ${T.regime} regime (yours)`, money(T.total), `Taxable income ${money(T.taxable)}`, 'chosen'),
          box(`${A.alt.label}`, money(A.alt.total), A.alt.total < T.total ? `Saves ${money(T.total - A.alt.total)}` : `Costs ${money(A.alt.total - T.total)} more`)]
        : [box('Federal income tax', money(T.total), `Taxable income ${money(T.taxable)}`, 'chosen'),
          box(T.itemizes ? 'Itemized deductions (used)' : 'Standard deduction (used)', money(Math.max(T.std, T.itemized)), T.itemizes ? `Standard would be ${money(T.std)}` : `Your itemized total: ${money(T.itemized)}`)];
      boxes.push(box('Tax on extra interest income', pct(A.ordinary, 1), country === 'US' ? 'Federal + the state rate you entered' : 'Your slab rate with cess'));
      boxes.push(box('Tax on long-term gains', pct(A.gains, 1), country === 'IN' ? 'Equity, above the yearly exemption' : 'Federal + state'));
      const loanRows = A.perLoan.map((l) => `<tr><td>${escapeHtml(l.name)} <span class="pill alt">${ST.LOAN_KINDS[l.kind]}</span></td><td class="num">${pctTxt(l.rate)}</td><td class="num">${money(l.saves)}</td><td class="num"><b>${pctTxt(l.effRate)}</b></td></tr>`).join('');
      const srcs = TX.SOURCES[country].map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${escapeHtml(t)}</a>`).join(' · ');
      $('#st-tax').innerHTML = `
        <div class="tax-grid">${boxes.join('')}</div>
        <div class="table-wrap compact"><table>
          <thead><tr><th>Loan</th><th class="num">Rate</th><th class="num">Tax it saves (12 months)</th><th class="num">Costs you after tax</th></tr></thead>
          <tbody>${loanRows}</tbody></table></div>
        <ul class="tips">${A.tips.map((t) => `<li class="tip ${t.kind}">${escapeHtml(t.text)}</li>`).join('')}</ul>
        <p class="fine">${A.year.status === 'projected' ? '<span class="pill warn">projected</span> ' : '<span class="pill">announced</span> '}${escapeHtml(A.year.note || `${A.year.label} figures as published.`)}
        Uses the income you entered, about ${money(base.interest)} a year of interest from step 2, and the next 12 months of loan payments.
        Simplified: one person, no surcharge relief${country === 'US' ? ', no AMT, flat state rate' : ''}. Not a quote or tax advice.</p>
        <p class="fine">Sources: ${srcs}</p>`;
    }

    // Timeline
    const loanName = (j) => r.loans[j]?.name ?? '';
    const srcName = (src) => {
      if (src === 'surplus') return 'spare money';
      const [k, i] = src.split(':');
      const it = r.items[+i];
      return it ? it.name : k;
    };
    const ev = P.events.filter((e) => e.to !== 'savings' || e.label).map((e) => ({
      d: e.d, what: e.to === 'loan' ? `Prepay ${loanName(e.loan)}` : e.label, amount: e.amount,
      note: e.to === 'loan' ? `From ${Object.keys(e.parts).map(srcName).join(', ')}` : e.to === 'pool' ? 'Used to prepay' : e.to === 'invest' ? 'Invested' : 'Kept in savings',
    }));
    renderTable(panel, [
      { key: 'd', label: 'Date', fmt: (v) => fmtDate(v), csv: (v) => C.isoDay(v) },
      { key: 'what', label: 'What happens', fmt: (v) => escapeHtml(v) },
      { key: 'amount', label: 'Amount', money: true, num: true },
      { key: 'note', label: 'Notes', fmt: (v) => escapeHtml(v) },
    ], ev);

    pfTaxRender();
    return { summary: r.saved > 0.5 ? `Saves ${money(r.saved)} · debt-free ${fmtDate(P.debtFree)}` : 'No change suggested', facts: { ...r, sooner } };
  }
  /* ------------------------------ Strategy: costliest first or smallest first ------------------------------ */
  const ORDER_LABEL = { rate: 'Costliest first', balance: 'Smallest first' };
  function stOrderRender(c) {
    const card = $('#st-order-card');
    // Only worth showing when the order can matter: two or more loans the plan would prepay.
    if (!c || c.error || c.eligible < 2 || (!c.rate.prepayments && !c.balance.prepayments)) { card.hidden = true; return; }
    card.hidden = false;
    const ways = $('[data-order-ways]', card), verdict = $('[data-order-verdict]', card), table = $('[data-order-table]', card), btn = $('#st-order-switch');
    const other = c.mine === 'rate' ? 'balance' : 'rate';
    const R = c.rate, B = c.balance;
    const taxed = R.taxBenefit > 0.5 || B.taxBenefit > 0.5;
    if (c.same) {
      ways.innerHTML = `<div class="notice">Both orders give the same plan for your loans${R.first ? `: <b>${escapeHtml(R.first.name)}</b> is paid off first either way` : ''}, so it doesn’t matter which you pick.</div>`;
      verdict.textContent = ''; table.innerHTML = ''; btn.hidden = true;
      return;
    }
    const monthsTxt = (m) => (m >= 12 ? term(m / 12) : `${m} month${m === 1 ? '' : 's'}`);
    const pctTxt = (v) => `${(Math.round(v * 100) / 100).toLocaleString(locale)}%`;

    // The two ways, side by side.
    const box = (k) => {
      const w = c[k];
      return `
        <div class="cmp-opt${k === c.mine ? ' chosen' : ''}">
          <span class="cmp-opt-title"><span>${ORDER_LABEL[k]}</span>${k === c.mine ? '<span>✓ your choice</span>' : ''}</span>
          <span class="cmp-big">${money(w.netInterest)}</span>
          <span class="cmp-small">interest from today${taxed ? ', after the tax it saves' : ''}</span>
          ${w.first ? `<span class="cmp-small">First loan closed: <b>${escapeHtml(w.first.name)}</b>, ${fmtDate(w.first.closes)}</span>` : ''}
          <span class="cmp-small">Debt-free ${fmtDate(w.debtFree)}</span>
        </div>`;
    };
    ways.innerHTML = `<div class="cmp-opts">${box('rate')}${box('balance')}</div>`;

    // What the difference is, in words.
    const bits = [];
    const diff = B.netInterest - R.netInterest;
    bits.push(Math.abs(diff) > 0.5
      ? `<b>${diff > 0 ? 'Costliest first' : 'Smallest first'}</b> saves <b>${money(Math.abs(diff))}</b> more in interest${taxed ? ' after tax' : ''}.`
      : 'Both cost about the same in interest.');
    if (R.first && B.first) {
      const m = C.monthsBetween(B.first.closes, R.first.closes);
      if (m > 0) bits.push(`<b>Smallest first</b> closes your first loan, ${escapeHtml(B.first.name)}, ${monthsTxt(m)} sooner (${fmtDate(B.first.closes)}).`);
      else if (m < 0) bits.push(`<b>Costliest first</b> also closes your first loan sooner: ${escapeHtml(R.first.name)} on ${fmtDate(R.first.closes)}.`);
    }
    const dm = C.monthsBetween(R.debtFree, B.debtFree);
    bits.push(dm === 0 ? `You’re debt-free on ${fmtDate(R.debtFree)} either way.` : `<b>${dm > 0 ? 'Costliest' : 'Smallest'} first</b> makes you debt-free ${monthsTxt(Math.abs(dm))} sooner.`);
    verdict.innerHTML = bits.join(' ');

    // When each loan is closed, costliest loan at the top.
    const rank = (w) => { const m = new Map(); w.loans.filter((l) => l.live).sort((x, y) => x.closes - y.closes).forEach((l, i) => m.set(l, i + 1)); return m; };
    const rR = rank(R), rB = rank(B);
    const nth = (n) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
    const cell = (l, n, k) => {
      const m = C.monthsBetween(l.closes, l.asNow);
      return `<td${k === c.mine ? ' class="hl"' : ''}>${fmtDate(l.closes)}<span class="sub">${nth(n)} paid off${m > 0 ? ` · ${monthsTxt(m)} sooner` : ''}</span></td>`;
    };
    const rows = R.loans.map((l, j) => ({ l, j })).filter(({ l }) => l.live).sort((x, y) => y.l.eff - x.l.eff || x.l.balance - y.l.balance)
      .map(({ l, j }) => `<tr><th scope="row">${escapeHtml(l.name)}<span class="sub">${pctTxt(l.eff)}${taxed ? ' after tax' : ''} · ${money(l.balance)} owed</span></th>`
        + `${cell(l, rR.get(l), 'rate')}${cell(B.loans[j], rB.get(B.loans[j]), 'balance')}<td class="order-now">${fmtDate(l.asNow)}</td></tr>`);
    table.innerHTML = `<thead><tr><th>Loan</th><th${c.mine === 'rate' ? ' class="hl"' : ''}>Costliest first</th><th${c.mine === 'balance' ? ' class="hl"' : ''}>Smallest first</th><th class="order-now">As now</th></tr></thead><tbody>${rows.join('')}</tbody>`;

    btn.hidden = false;
    btn.dataset.order = other;
    setText(btn, `Use ${ORDER_LABEL[other].toLowerCase()} instead`);
  }
  $('#st-order-switch').addEventListener('click', (e) => {
    const sel = $('#st-order');
    sel.value = e.currentTarget.dataset.order;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    toast(`Now paying the ${sel.value === 'rate' ? 'costliest' : 'smallest'} loan first`);
  });

  $('#panel-strategy').addEventListener('click', (e) => {
    const snap = e.target.closest('[data-st-snap]');
    if (snap) {
      if (snap.dataset.stSnap === 'use' && stSnapshot) { pfSet({ ...pfGather(), loans: stSnapshot }); run('portfolio'); }
      stSnapshot = null; run('strategy'); return;
    }
    const cur = e.target.closest('[data-currency]');
    if (cur) { curSel.value = cur.dataset.currency; curSel.dispatchEvent(new Event('change')); }
  });
  $('#st-apply').addEventListener('click', () => {
    const r = stLast;
    if (!r) return;
    const n = r.scen.plan.added.flat().length;
    if (!n) return;
    const data = pfGather();
    const old = data.loans.reduce((t, l) => t + l.lumps.filter((x) => x.plan).length, 0);
    if (!confirm(old
      ? `Replace the ${old} prepayment${old === 1 ? '' : 's'} added earlier from Strategy with these ${n}? Your own prepayments stay.`
      : `Add ${n} prepayment${n === 1 ? '' : 's'} to My loans? They’re marked “plan”. Your own prepayments stay, and you can remove any of them in My loans.`)) return;
    for (const l of data.loans) l.lumps = l.lumps.filter((x) => !x.plan);
    r.validIdx.forEach((orig, j) => {
      for (const lp of r.scen.plan.added[j]) data.loans[orig].lumps.push({ date: lp.date, amount: (Math.round(lp.amount * 100) / 100).toFixed(2), plan: true });
    });
    pfSet(data);
    run('portfolio');
    showView('overview');
    showTab('portfolio');
    window.scrollTo({ top: 0 });
    toast(`Added ${n} prepayment${n === 1 ? '' : 's'} to My loans`, 3000);
  });

  /* ------------------------------ Calculators ------------------------------ */
  const calcs = {
    compound: {
      title: 'Savings',
      run(panel, inp) {
        const infl = inflation();
        const r = window.Calc.compound({ ...inp, inflation: infl });
        const v = { ...r, ...r.today };
        const growth = infl ? 'Growth after inflation' : 'Interest';
        realSync(panel, `Everything below is in today’s money, with each deposit counted at what it’s worth when you make it. ${v.totalInterest < -0.005 ? 'Prices rise faster than this grows, so it buys less over time.' : 'Growth is what’s left after prices rise.'}`);
        out(panel, 'heroLabel', infl ? 'Future value in today’s money' : 'Future value');
        out(panel, 'futureValue', money(v.futureValue));
        out(panel, 'heroSub', r.termYears > 0 ? `after ${term(r.termYears)}${infl ? ` · the balance will say ${money(r.futureValue)}` : ''}` : 'Enter a term to see growth');
        renderStats(panel, [
          ['Initial amount', money(r.initial)],
          ['Deposits added', money(v.totalDeposits - Math.max(r.initial, 0)), 'pos'],
          r.totalWithdrawals > 0 && ['Total withdrawals', money(v.totalWithdrawals), 'neg'],
          [infl ? growth : 'Total interest', money(v.totalInterest), v.totalInterest >= 0 ? 'accent' : 'neg'],
          r.effectiveAnnualRate != null && ['Effective annual rate', pct(r.effectiveAnnualRate, 3)],
          infl > 0 && r.effectiveAnnualRate != null && ['Rate after inflation', pct((1 + r.effectiveAnnualRate) / (1 + infl / 100) - 1, 3)],
          ['Net invested', money(v.futureValue - v.totalInterest)],
        ]);

        const useMonths = r.termYears <= 2;
        const pts = asToday(useMonths ? r.months : r.years);
        const labels = ['0', ...pts.map((p) => yearLabel(p.t))];
        drawChart('chart-compound', labels, [
          ds('Contributions', [r.initial, ...pts.map((p) => p.cumNet)], cssVar('--c2'), 'origin'),
          ds(growth, [0, ...pts.map((p) => p.cumInterest)], cssVar('--c1'), '-1'),
        ], { stacked: true });

        const view = $(`input[name="view-compound"]:checked`).value;
        const rows = asToday(view === 'months' ? r.months : r.years);
        const cols = [
          { key: 'period', label: view === 'months' ? 'Month' : 'Year', fmt: (v, row) => (row.partial ? `${v}*` : v) },
          { key: 'deposits', label: 'Deposits', money: true, num: true },
          r.totalWithdrawals > 0 && { key: 'withdrawals', label: 'Withdrawals', money: true, num: true },
          { key: 'interest', label: growth, money: true, num: true },
          { key: 'balance', label: 'Balance', money: true, num: true },
        ].filter(Boolean);
        renderTable(panel, todayCols(cols, infl), rows, { balance: r.initial });
        return { summary: `${money(r.futureValue)} after ${term(r.termYears)}`, facts: r };
      },
    },

    loan: {
      title: 'EMI calculator',
      run(panel, inp) {
        const notice = $('[data-notice]', panel);
        // Mark which field is being solved
        for (const blk of $$('[data-solve]', panel)) {
          const solved = blk.dataset.solve === inp.solveFor;
          blk.classList.toggle('solved', solved);
          for (const i of $$('input', blk)) i.readOnly = solved;
        }
        const s = window.Calc.solveLoan(inp);
        if (s.error) {
          notice.hidden = false; notice.className = 'notice error'; notice.textContent = s.error;
          out(panel, 'hero', '—'); out(panel, 'heroSub', '');
          $('[data-real]', panel).hidden = true; renderStats(panel, []); renderTable(panel, [], []);
          if (charts['chart-loan']) { charts['chart-loan'].destroy(); delete charts['chart-loan']; }
          return { summary: 'Invalid inputs' };
        }
        const form = panel.querySelector('form');
        const setVal = (name, v) => { const el = form.elements[name]; if (el && document.activeElement !== el) el.value = v; };

        const sc = window.Calc.loanSchedule(s);
        const plain = window.Calc.loanSchedule(s, { plain: true });
        const hasExtras = num(s.extra) > 0 || num(s.offset) > 0;
        const fw = freqWord[s.freq] || 'month';

        if (s.solved === 'repayment') setVal('repayment', (Math.round(sc.repayment * 100) / 100).toFixed(2));
        if (s.solved === 'amount') setVal('amount', s.amount.toFixed(2));
        if (s.solved === 'rate') setVal('rate', s.rate);
        if (s.solved === 'term') { setVal('years', s.years); setVal('months', s.months); }

        const heroMap = {
          repayment: ['Repayment', money(sc.repayment), `per ${fw} · principal & interest${sc.ioPayment != null ? ` after ${term(num(s.ioYears))} interest-only` : ''}`],
          amount: ['You can borrow', money(num(s.amount)), `with repayments of ${money(num(s.repayment))} per ${fw}`],
          rate: ['Interest rate', `${num(s.rate).toLocaleString(locale, { maximumFractionDigits: 3 })}% p.a.`, `${money(num(s.repayment))} per ${fw} over ${term(num(s.years) + num(s.months) / 12)}`],
          term: ['Loan term', term(num(s.years) + num(s.months) / 12), `repaying ${money(num(s.repayment))} per ${fw}`],
        };
        const [hl, hv, hs] = heroMap[s.solved];
        out(panel, 'heroLabel', hl); out(panel, 'hero', hv); out(panel, 'heroSub', hs);

        const msgs = [];
        if (!sc.paidOff) msgs.push('The loan is not repaid within 100 extra years with these settings. Increase the repayment.');
        if (sc.warning) msgs.push(sc.warning);
        notice.hidden = !msgs.length; notice.className = 'notice'; notice.textContent = msgs.join(' ');

        const infl = inflation(), inToday = infl ? ' in today’s money' : '';
        const v = infl ? { ...sc, ...C.scheduleToday(sc, s, infl) } : sc, vPlain = infl ? { ...plain, ...C.scheduleToday(plain, s, infl) } : plain;
        const last = sc.rows.at(-1);
        realSync(panel, `Totals and the chart are in today’s money${last ? `, for a loan that starts now. Your last repayment, ${money(last.payment)} after ${term(last.t)}, will feel like ${money(last.payment / C.priceLevel(infl, last.t))} does now` : ''}. The repayment and the schedule show what you’ll actually pay.`);
        const savedInt = vPlain.totalInterest - v.totalInterest;
        const savedTime = (plain.periods - sc.periods) / sc.perYear;
        renderStats(panel, [
          s.solved !== 'repayment' && ['Repayment', `${money(sc.repayment)} / ${fw}`],
          sc.ioPayment != null && ['Interest-only repayment', `${money(sc.ioPayment)} / ${fw}`],
          num(s.extra) > 0 && ['Repayment incl. extra', `${money(sc.repayment + num(s.extra))} / ${fw}`],
          [`Total interest${inToday}`, money(v.totalInterest), 'neg'],
          [`Total repayments${inToday}`, money(v.totalPaid)],
          ['Paid off in', term(sc.lifeYears)],
          hasExtras && [`Interest saved${inToday}`, money(savedInt), 'pos'],
          hasExtras && ['Time saved', term(Math.max(0, savedTime)), 'pos'],
          sc.fees > 0 && [`Fees & costs${inToday}`, money(v.fees)],
          sc.fees > 0 && [`Total cost of loan${inToday}`, money(v.totalCost), 'accent'],
        ]);

        const span = Math.max(sc.years.length, hasExtras ? plain.years.length : 0);
        const src = sc.years.length >= span ? sc.years : plain.years;
        const labels = ['0', ...src.map((y) => yearLabel(y.t))];
        const pad = (arr) => arr.concat(Array(Math.max(0, labels.length - arr.length)).fill(null));
        const sets = [
          ds('Balance', pad([num(s.amount), ...v.years.map((y) => y.balance)]), cssVar('--c2'), 'origin'),
          ds('Interest paid', pad([0, ...v.years.map((y) => y.cumInterest)]), cssVar('--c3')),
        ];
        if (hasExtras) {
          sets.push({ ...ds('Without extras', pad([num(s.amount), ...vPlain.years.map((y) => y.balance)]), cssVar('--muted')), borderDash: [5, 4], borderWidth: 1.5 });
        }
        drawChart('chart-loan', labels, sets);

        const view = $('input[name="view-loan"]:checked').value;
        const hasRateChanges = (s.rateChanges || []).length > 0;
        const cols = [
          view === 'rows'
            ? { key: 'period', label: '#' }
            : { key: 'period', label: 'Year', fmt: (v, row) => (row.partial ? `${v}*` : v) },
          view === 'rows' && { key: 't', label: 'Year', fmt: (v) => (Math.ceil(v - 1e-9)), csv: (v) => v.toFixed(3) },
          hasRateChanges && { key: 'rate', label: 'Rate %', num: true },
          { key: 'payment', label: 'Paid', money: true, num: true },
          { key: 'principal', label: 'Principal', money: true, num: true },
          { key: 'interest', label: 'Interest', money: true, num: true },
          { key: 'balance', label: 'Balance', money: true, num: true },
        ].filter(Boolean);
        renderTable(panel, cols, view === 'rows' ? sc.rows : sc.years, { balance: num(s.amount) });
        return { summary: `${hl}: ${hv} — ${money(num(s.amount))} over ${term(sc.lifeYears)}` };
      },
    },

    sip: {
      title: 'SIP returns',
      reset: () => setInputs($('#form-sip'), sipDefaults()),
      run(panel, inp) {
        const infl = inflation();
        const r = C.sip({ ...inp, inflation: infl });
        const notice = $('[data-notice]', panel);
        for (const el of $$('.sip-range, .stats, .chart-card, .table-card, [data-real]', panel)) el.hidden = !!r.error;
        const say = (kind, text) => { notice.className = `notice ${kind}`; notice.textContent = text; notice.hidden = !text; };
        if (r.error) {
          out(panel, 'heroLabel', 'Expected value'); out(panel, 'hero', '—'); out(panel, 'heroSub', '');
          say('error', {
            amount: 'Enter an amount to invest each month, or once today.',
            years: 'Enter how long you will invest, from a month up to 100 years.',
            rate: 'These rates are too high to work with. Try lower ones.',
          }[r.error]);
          destroyChart('chart-sip');
          panel._table = null;
          return { summary: '' };
        }
        say('', r.reordered ? 'Your three returns weren’t in order, so the lowest is shown as pessimistic and the highest as optimistic.' : '');
        realSync(panel, 'Everything below is in today’s money, with each investment counted at what it’s worth when you make it. Growth is what’s left after prices rise.');
        const seen = (c) => ({ rate: c.rate, value: c.value, gain: c.gain, ...c.today });
        const [low, mid, high] = [r.low, r.mid, r.high].map(seen), invested = infl ? r.investedToday : r.invested;
        out(panel, 'heroLabel', infl ? 'Expected value in today’s money' : 'Expected value');
        out(panel, 'hero', money(mid.value));
        out(panel, 'heroSub', `after ${term(r.years)} · from ${money(low.value)} to ${money(high.value)}`);
        const times = (v) => `${(v / invested).toLocaleString(locale, { maximumFractionDigits: 2 })} times what you invest`;
        const box = (title, c, cls = '') => `
          <div class="cmp-opt ${cls}">
            <span class="cmp-opt-title"><span>${title}</span><span>${pct(c.rate / 100, 2)} a year</span></span>
            <span class="cmp-big">${money(c.value)}</span>
            <span class="cmp-small">${infl ? 'Growth after inflation' : 'Growth'} <b class="${c.gain < 0 ? 'neg' : 'pos'}">${money(c.gain)}</b></span>
            <span class="cmp-small">${times(c.value)}</span>
          </div>`;
        $('[data-sip-range]', panel).style.setProperty('--n', longest([low, mid, high].map((c) => money(c.value))));
        $('[data-sip-range]', panel).innerHTML = box('Pessimistic', low) + box('Expected', mid, 'chosen') + box('Optimistic', high);
        renderStats(panel, [
          ['You invest in total', money(invested)],
          num(inp.stepPct) > 0 && r.monthly > 0 && r.years > 1 && ['Monthly in the last year', money(r.monthlyLast)],
          [infl ? 'Expected growth after inflation' : 'Expected growth', money(mid.gain), mid.gain >= 0 ? 'pos' : 'neg'],
          ['Pessimistic to optimistic gap', money(high.value - low.value), 'accent'],
        ]);

        const pts = asToday(r.years <= 2 ? r.rows.months : r.rows.years);
        const line = (label, key, c) => ds(label, [r.initial, ...pts.map((p) => p[key])], cssVar(c));
        drawChart('chart-sip', ['0', ...pts.map((p) => yearLabel(p.t))], [
          line('Pessimistic', 'low', '--c3'),
          line('Expected', 'mid', '--c1'),
          { ...line('Optimistic', 'high', '--c2'), fill: 0, backgroundColor: `${cssVar('--c2')}22` }, // shades down to the pessimistic line
          { ...line('You invest', 'invested', '--muted'), borderDash: [6, 4] },
        ]);

        const view = $('input[name="view-sip"]:checked').value;
        renderTable(panel, todayCols([
          { key: 'period', label: view === 'months' ? 'Month' : 'Year', fmt: (v, row) => (row.partial ? `${v}*` : v) },
          { key: 'invested', label: 'Invested so far', money: true, num: true },
          { key: 'low', label: 'Pessimistic', money: true, num: true },
          { key: 'mid', label: 'Expected', money: true, num: true },
          { key: 'high', label: 'Optimistic', money: true, num: true },
        ], infl), asToday(r.rows[view]), { invested: r.initial, low: r.initial, mid: r.initial, high: r.initial });
        return { summary: `${money(r.low.value)} to ${money(r.high.value)} after ${term(r.years)}, ${money(r.mid.value)} expected`, facts: { low, mid, high, years: r.years, real: infl > 0 } };
      },
    },

    goal: {
      title: 'Goal planner',
      reset: () => setInputs($('#form-goal'), gpDefaults()),
      run(panel, inp) {
        const r = C.goal({ ...inp, from: todayNum() });
        const notice = $('[data-notice]', panel);
        const say = (kind, text) => { notice.className = `notice ${kind}`; notice.textContent = text; notice.hidden = !text; };
        for (const el of $$('.stats, .chart-card, .table-card', panel)) el.hidden = !!r.error;
        const infl = realSet.on && !r.error ? r.inflation : 0; // the goal has its own inflation rate
        realSync(panel, `Savings, growth and balances below are in today’s money, at the ${pct(infl / 100, 2)} inflation you entered. The monthly saving is the amount to put aside.`, infl);
        $('[data-real]', panel).hidden = !!r.error || !(r.inflation > 0);
        if (r.error) {
          out(panel, 'heroLabel', 'Save each month');
          out(panel, 'hero', '—');
          out(panel, 'heroSub', '');
          say('error', {
            target: 'Enter the amount you want to reach.',
            date: 'Pick a date at least a month from today.',
            far: 'Pick a date within 100 years.',
            rate: 'These rates are too high to work with. Try lower ones.',
          }[r.error]);
          destroyChart('chart-goal');
          panel._table = null;
          return { summary: '' };
        }
        const by = fmtDate(C.dayNum(inp.date)), step = r.stepPct > 0 && !r.reached;
        out(panel, 'heroLabel', step ? 'Save each month in the first year' : 'Save each month');
        out(panel, 'hero', money(r.monthly));
        out(panel, 'heroSub', `for ${term(r.months / 12)}, to have ${money(r.goalAmount)} by ${by}`);
        say('', r.reached ? `You’re already there: what you’ve saved should grow to ${money(r.alone)} by then.` : '');
        renderStats(panel, [
          ['Goal in today’s money', money(r.target)],
          r.inflation > 0 && [infl ? 'Goal in the money of that day' : 'Goal after inflation', money(r.goalAmount), 'accent'],
          step && ['Monthly in the last year', money(r.monthlyLast)],
          ['Monthly savings in total', money(infl ? r.plan.today.totalDeposits - r.initial : r.saved)],
          [infl ? 'Growth after inflation' : 'Growth earned', money(infl ? r.plan.today.totalInterest : r.interest), (infl ? r.plan.today.totalInterest : r.interest) >= 0 ? 'pos' : 'neg'],
          r.inflation > 0 && !r.reached && ['Monthly if prices didn’t rise', money(r.monthlyNoInflation), 'muted'],
        ]);

        const seen = (rows) => (infl ? asToday(rows) : rows);
        const pts = seen(r.months <= 24 ? r.plan.months : r.plan.years);
        const labels = ['0', ...pts.map((p) => yearLabel(p.t))];
        drawChart('chart-goal', labels, [
          ds('Your savings', [r.initial, ...pts.map((p) => p.cumNet)], cssVar('--c2'), 'origin'),
          ds(infl ? 'Growth after inflation' : 'Growth', [0, ...pts.map((p) => p.cumInterest)], cssVar('--c1'), '-1'),
          { ...ds(r.inflation > 0 && !infl ? 'Goal, as prices rise' : 'Goal', [r.target, ...pts.map((p) => (infl ? r.target : p.goal))], cssVar('--c3')), borderDash: [6, 4], stack: 'goal' },
        ], { stacked: true });

        const rows = seen($('input[name="view-goal"]:checked').value === 'months' ? r.plan.months : r.plan.years);
        renderTable(panel, todayCols([
          { key: 'date', label: 'By', fmt: (v) => fmtDate(v), csv: (v) => C.isoDay(v) },
          { key: 'deposits', label: 'You save', money: true, num: true },
          { key: 'interest', label: infl ? 'Growth after inflation' : 'Growth', money: true, num: true },
          { key: 'balance', label: 'Balance', money: true, num: true },
          r.inflation > 0 && !infl && { key: 'real', label: 'In today’s money', money: true, num: true },
        ].filter(Boolean), infl), rows, { balance: r.initial });
        return { summary: `${money(r.monthly)} a month for ${money(r.goalAmount)} by ${by}`, facts: { ...r, by } };
      },
    },

    retire: {
      title: 'Retirement',
      reset: () => setInputs($('#form-retire'), retireDefaults()),
      run(panel, inp) {
        for (const el of $$('[data-ask]', panel)) el.hidden = !el.dataset.ask.split(' ').includes(inp.ask);
        const need = inp.ask === 'need', income = inp.ask === 'income';
        out(panel, 'spendLabel', need ? 'Spend each month after that' : 'Take out each month');
        const r = C.retire(inp);
        const notice = $('[data-notice]', panel);
        for (const el of $$('.sip-range, .stats, .retire-rule, .chart-card, .table-card, [data-real]', panel)) el.hidden = !!r.error;
        const say = (kind, text) => { notice.className = `notice ${kind}`; notice.textContent = text; notice.hidden = !text; };
        if (r.error) {
          out(panel, 'heroLabel', need ? 'You need' : income ? 'Take out each month' : 'Expected to last'); out(panel, 'hero', '—'); out(panel, 'heroSub', '');
          say('error', {
            corpus: 'Enter how much you have now.',
            spend: 'Enter how much you’ll spend each month.',
            years: 'Enter how long it should last, from a month up to 100 years.',
            stop: 'Enter when you’ll stop working, within 100 years. Use 0 for now.',
            rate: 'These rates can’t be worked with. Try ones closer to zero.',
          }[r.error]);
          destroyChart('chart-retire');
          panel._table = null;
          return { summary: '' };
        }
        say('', r.reordered ? 'Your three returns weren’t in order, so the lowest is shown as pessimistic and the highest as optimistic.' : '');
        const infl = realSet.on ? r.inflation : 0; // this calculator has its own inflation rate
        realSync(panel, `Totals, the chart and the table are in today’s money, at the ${pct(infl / 100, 2)} you entered.${need ? '' : ' The first withdrawal is today, so it’s the same either way.'}`, infl);
        $('[data-real]', panel).hidden = !(r.inflation > 0);

        const { low, mid, high } = r, today = todayNum();
        const long = (m) => (m === null ? 'Over 100 yrs' : m < 1 ? 'Under a month' : term(m / 12));
        const until = (m) => (m === null ? 'Not used up after 100 years' : m < 1 ? 'Not enough for one month' : `Runs out ${fmtDate(C.addMonths(today, m))}`);
        const target = (c) => (infl ? c.valueToday : c.value);
        const takenOut = (c) => c.rows.reduce((t, x) => t + (infl ? x.today : x).withdrawn, 0);
        const stopDay = fmtDate(C.addMonths(today, r.stop)), inToday = infl ? ' in today’s money' : '';
        const rises = r.inflation > 0 ? `, rising ${pct(r.inflation / 100, 2)} a year` : '';

        // The headline, and the same thing for each of the three returns.
        const big = need ? (c) => money(target(c)) : income ? (c) => money(c.value) : (c) => long(c.value);
        const share = (c) => (12 * c.withdraw) / (need ? c.value : r.corpus);
        const small = need
          ? (c) => [r.stop ? (c.reached ? 'What you’ve saved should be enough' : `Invest <b>${money(c.invest)}</b> a month until then`) : c.gap > 0 ? `<b>${money(c.gap)}</b> more than you have` : 'You have enough now', `${(1 / share(c)).toLocaleString(locale, { maximumFractionDigits: 1 })} times a year’s spending`]
          : income ? (c) => [`${pct(share(c), 1)} of what you have, in the first year`, `<b>${money(takenOut(c))}</b> in all${inToday}`]
            : (c) => [until(c.value), c.value === null ? '' : `<b>${money(takenOut(c))}</b> taken out${inToday}`];
        if (need) {
          out(panel, 'heroLabel', `${r.stop ? `You’ll need by ${stopDay}` : 'You need now'}${infl && r.stop ? ', in today’s money' : ''}`);
          out(panel, 'heroSub', `to spend ${money(r.spend)} a month${r.inflation > 0 ? ' in today’s money' : ''} for ${term(r.months / 12)}${r.stop && !mid.reached ? ` · invest ${money(mid.invest)} a month until then` : ''}`);
        } else if (income) {
          out(panel, 'heroLabel', 'Take out each month');
          out(panel, 'heroSub', `at first${rises}, for ${term(r.months / 12)} · from ${money(low.value)} to ${money(high.value)}`);
        } else {
          out(panel, 'heroLabel', 'Expected to last');
          out(panel, 'heroSub', `taking out ${money(r.spend)} a month${rises} · from ${long(low.value).toLowerCase()} to ${long(high.value).toLowerCase()}`);
        }
        out(panel, 'hero', big(mid));
        out(panel, 'rangeTitle', need ? `What you could need${inToday}` : income ? 'What you could take out each month' : 'How long it could last');
        const range = $('[data-range]', panel);
        range.style.setProperty('--n', longest([low, mid, high].map(big)));
        const box = (title, c, cls = '') => `
          <div class="cmp-opt ${cls}">
            <span class="cmp-opt-title"><span>${title}</span><span>${pct(c.rate / 100, 2)} a year</span></span>
            <span class="cmp-big">${big(c)}</span>
            ${small(c).filter(Boolean).map((t) => `<span class="cmp-small">${t}</span>`).join('')}
          </div>`;
        range.innerHTML = box('Pessimistic', low) + box('Expected', mid, 'chosen') + box('Optimistic', high);

        // The same plan with the other kind of first year.
        const other = r.solve(mid.rate, r.shock ? 0 : 20);
        renderStats(panel, [
          need && r.stop > 0 && r.inflation > 0 && ['Monthly spending when you stop', money(r.first)],
          income && r.inflation > 0 && r.months > 12 && ['Monthly in the last year', money(mid.value * C.priceLevel(r.inflation, Math.ceil(r.months / 12) - 1))],
          ['First year’s withdrawals', money(12 * (need && infl ? r.spend : mid.withdraw))],
          ['As a share of the money', pct(share(mid), 1)],
          Number.isFinite(other.value ?? 0) && [r.shock ? 'With a usual first year' : 'If markets fall 20% in the first year', big(other), r.shock ? 'pos' : 'neg'],
        ]);
        out(panel, 'rule', 'A well-known US rule of thumb is to take out 4% in the first year and raise it with prices, to last 30 years. It comes from US history, so use it to compare, not as a promise.');

        // How far to follow it: the whole plan, or a little past the point where the expected case runs out.
        const ends = [low, mid, high].map((c) => c.value).filter((v) => v !== null);
        const span = need || income ? mid.rows.length : Math.min(1200, Math.max(12, ...(ends.length === 3 ? [Math.max(...ends)] : [360, ...ends.map((v) => v + 60)])));
        const whole = Math.min(mid.rows.length, Math.ceil(span / 12) * 12);
        const seen = (c, monthly) => { const rows = monthly ? c.rows.slice(0, whole) : C.drawdownYears(c.rows, whole); return infl ? asToday(rows) : rows; };
        const start = need ? (r.stop ? r.saved : null) : r.corpus;
        const line = (label, c, colour) => ds(label, [start ?? Math.max(r.saved, c.value), ...seen(c, whole <= 24).map((x) => x.balance)], cssVar(colour));
        // Only "how long" is one plan at three returns, so only there is the space between the lines a range.
        const best = line('Optimistic', high, '--c2');
        const sets = [line('Pessimistic', low, '--c3'), line('Expected', mid, '--c1'), need || income ? best : { ...best, fill: 0, backgroundColor: `${cssVar('--c2')}22` }];
        const round = (v) => { const unit = 10 ** Math.floor(Math.log10(v)); return Math.ceil(v / unit) * unit; };
        // Money that is never used up would flatten the other two lines.
        const top = Math.max(...sets[1].data), cap = Math.max(...sets[2].data) > top * 3 ? round(top * 2) : undefined;
        out(panel, 'chartNote', cap ? 'The optimistic line goes off the top of the chart. Point at it to see the amount.' : need && r.stop ? `Each line is the plan for that return. It grows until you stop working on ${stopDay}, then pays for your spending. Lower returns need more saved, so that line is higher.` : need ? 'Each line is the plan for that return. Lower returns need more to start with.' : income ? 'Each line takes out the monthly amount for that return, so all three are used up at the end.' : 'The same withdrawals at three returns. The shaded part is the range between them.');
        drawChart('chart-retire', ['0', ...seen(mid, whole <= 24).map((x) => yearLabel(x.t))], sets, { yMax: cap });

        const monthly = $('input[name="view-retire"]:checked').value === 'months';
        const [lo, hi] = [seen(low, monthly), seen(high, monthly)];
        renderTable(panel, todayCols([
          { key: 'period', label: monthly ? 'Month' : 'Year', fmt: (v, row) => (row.partial ? `${v}*` : v) },
          need && r.stop > 0 && { key: 'invested', label: 'You invest', money: true, num: true },
          { key: 'withdrawn', label: 'Taken out', money: true, num: true },
          { key: 'interest', label: infl ? 'Growth after inflation' : 'Growth', money: true, num: true },
          { key: 'balance', label: 'Left', money: true, num: true },
          { key: 'low', label: 'Left, pessimistic', money: true, num: true },
          { key: 'high', label: 'Left, optimistic', money: true, num: true },
        ].filter(Boolean), infl), seen(mid, monthly).map((x, k) => ({ ...x, low: lo[k].balance, high: hi[k].balance })), start === null ? { balance: Math.max(r.saved, mid.value), low: Math.max(r.saved, low.value), high: Math.max(r.saved, high.value) } : { balance: start, low: start, high: start });

        const summary = need ? `Need ${money(mid.value)}${r.stop ? ` by ${stopDay}` : ''}` : income ? `${money(mid.value)} a month for ${term(r.months / 12)}` : `${money(r.corpus)} lasts ${long(mid.value).toLowerCase()} at ${money(r.spend)} a month`;
        const dash = need ? `needed${r.stop ? ` by ${stopDay}` : ' now'}, to spend ${money(r.spend)} a month${infl ? ', in today’s money' : ''}` : income ? `a month for ${term(r.months / 12)}${rises}` : `expected, taking out ${money(r.spend)} a month from ${money(r.corpus)}`;
        return { summary, facts: { big: big(mid), dash } };
      },
    },

    simple: {
      title: 'Simple interest',
      run(panel, inp) {
        const infl = inflation();
        const r = window.Calc.simple({ ...inp, inflation: infl });
        const v = { ...r, ...r.today };
        realSync(panel, `The amounts below are in today’s money. ${v.interest < -0.005 ? 'Prices rise faster than this grows, so it buys less over time.' : 'Growth is what’s left after prices rise.'}`);
        out(panel, 'heroLabel', infl ? 'Maturity amount in today’s money' : 'Maturity amount');
        out(panel, 'hero', money(v.maturity));
        out(panel, 'heroSub', `after ${term(r.termYears)}${num(inp.days) ? ` ${num(inp.days)} days` : ''}`.replace(/ 0 mths (\d+ days)/, ' $1') + (infl ? ` · the balance will say ${money(r.maturity)}` : ''));
        renderStats(panel, [
          [infl ? 'Growth after inflation' : 'Interest earned', money(v.interest), v.interest >= 0 ? 'accent' : 'neg'],
          ['Principal', money(r.principal)],
          !infl && ['Interest per year', money(r.perYear)],
          !infl && ['Interest per month', money(r.perMonth)],
          !infl && ['Interest per day', money(r.perDay)],
          ['If compounded monthly', money(v.compoundMonthly), 'muted'],
        ]);
        renderTable(panel, todayCols([
          { key: 'period', label: 'Year', fmt: (v, row) => (row.partial ? `${v}*` : v) },
          { key: 'interest', label: infl ? 'Growth after inflation' : 'Interest', money: true, num: true },
          { key: 'cumInterest', label: infl ? 'Total growth' : 'Total interest', money: true, num: true },
          { key: 'balance', label: 'Balance', money: true, num: true },
        ], infl), asToday(r.years), { balance: r.principal });
        return { summary: `${money(r.maturity)} (interest ${money(r.interest)})` };
      },
    },

    strategy: {
      title: 'Strategy',
      gather: stGather,
      set: stSet,
      reset: () => { stSnapshot = null; stSet(stDefaults()); },
      run: stRun,
    },

    portfolio: {
      title: 'My loans',
      gather: pfGather,
      set: pfSet,
      reset: () => pfSet(pfDefaults()),
      run: pfRun,
    },
  };
  const getInputs = (type) => (calcs[type].gather ? calcs[type].gather() : gather($(`#form-${type}`)));
  const applyInputs = (type, data) => (calcs[type].set ? calcs[type].set(data) : setInputs($(`#form-${type}`), data));

  /* ------------------------------ Wiring ------------------------------ */
  const lastSummary = {};
  const lastInputs = {}; // what each was last worked out from
  const lastFacts = {}; // each calculator's last result, for the dashboard
  function run(type) {
    const panel = document.getElementById(`panel-${type}`);
    const inp = getInputs(type);
    const real = $('[data-real]', panel);
    if (real) { real.hidden = false; realSync(panel, ''); } // the calculator adds its own note, or hides it on an error
    try {
      const res = calcs[type].run(panel, inp);
      lastSummary[type] = res.summary;
      lastFacts[type] = res.facts;
      if (type === 'portfolio') $('.views', pfPanel).hidden = !res.facts; // nothing to show in them without a loan
    } catch (e) {
      console.error(e);
    }
    lastInputs[type] = JSON.stringify(inp);
    store.set(`cic.last.${type}`, inp);
    if (typeof updateDocbar === 'function') updateDocbar(type);
    updateMiniBar();
    dashSoon();
  }

  function clearForm(type) {
    const form = $(`#form-${type}`);
    form.reset();
    for (const l of $$('[data-list]', form)) l.innerHTML = '';
    for (const s of $$('select[data-freq]', form)) s.value = 'monthly';
  }

  /* ------------------------------ Mobile result bar ------------------------------ */
  const mini = $('#miniBar');
  let heroVisible = {};
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    for (const e of entries) heroVisible[e.target.closest('.panel').id] = e.isIntersecting && e.intersectionRatio >= 0.5;
    updateMiniBar();
  }, { rootMargin: '-56px 0px -90px 0px', threshold: [0, 0.5, 1] }) : null;
  $$('.panel[data-calc] .hero').forEach((h) => io?.observe(h));
  function updateMiniBar() {
    const panel = $$('.panel[data-calc]').find((p) => !p.hidden);
    if (!panel) { mini.hidden = true; return; }
    const hero = $('.hero', panel);
    $('.mini-label', mini).textContent = $('.hero-label', hero).textContent;
    $('.mini-value', mini).textContent = $('.hero-value', hero).textContent;
    mini.hidden = !!heroVisible[panel.id] || !io;
  }
  mini.addEventListener('click', () => {
    const panel = $$('.panel[data-calc]').find((p) => !p.hidden);
    $('.results', panel)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  function refreshAll() { for (const t of Object.keys(calcs)) if (document.getElementById(`panel-${t}`)) run(t); }

  // New results can move the page. While a button is being pressed that would slide it from under the finger, and the press
  // would be lost, so they wait until it is let go (or for a second, if that is never heard of).
  let pressed = -1000;
  document.addEventListener('pointerdown', (e) => { if (e.target.closest?.('button')) pressed = performance.now(); }, true);
  for (const up of ['pointerup', 'pointercancel']) document.addEventListener(up, () => setTimeout(() => { pressed = -1000; }), true); // after the click

  for (const type of Object.keys(calcs)) {
    const panel = document.getElementById(`panel-${type}`);
    const form = $('form', panel);
    let timer = 0;
    const now = () => {
      clearTimeout(timer);
      if (performance.now() - pressed < 1000) { timer = setTimeout(now, 50); return; }
      timer = 0; run(type);
    };
    form.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(now, 150); });
    // Leaving a field says "change" too, just as a button is being pressed. Only work things out if there is something new.
    form.addEventListener('change', () => { if (timer || inputsJson(type) !== lastInputs[type]) now(); });
    form.addEventListener('submit', (e) => { e.preventDefault(); run(type); });
    for (const r of $$(`input[name^="view-"]`, panel)) r.addEventListener('change', () => run(type));

    // Action buttons
    $('[data-actions]', panel).insertAdjacentHTML('beforebegin', '<div class="docbar" data-docbar hidden></div>');
    $('[data-docbar]', panel).addEventListener('click', (e) => {
      const act = e.target.closest('[data-doc]')?.dataset.doc;
      const doc = editing[type];
      if (!act || !doc) return;
      if (act === 'close') { setEditing(type, null); toast('Closed. Your inputs are unchanged.'); }
      if (act === 'rename') renameSaved(doc.where, doc.id, doc.name);
      if (act === 'newer') openSaved(account.find(doc.id), 'cloud');
      if (act === 'keep') openAuth('signup', `Create a free account to keep “${doc.name}”. It moves into your account as soon as you’re signed in.`, 'ok');
    });
    $('[data-actions]', panel).innerHTML = `
      <button type="button" class="btn" data-act="save">Save</button>
      <button type="button" class="btn ghost" data-act="saveas" hidden>Save as new</button>
      <button type="button" class="btn ghost" data-act="link">Copy link</button>
      ${$('[data-table]', panel) ? '<button type="button" class="btn ghost" data-act="csv">Export CSV</button>' : ''}
      <button type="button" class="btn ghost" data-act="print">Print / PDF</button>
      ${type === 'portfolio' || type === 'strategy' ? '<button type="button" class="btn ghost" data-act="report">Summary PDF</button>' : ''}
      <button type="button" class="btn ghost" data-act="reset">Reset</button>`;
    $('[data-actions]', panel).addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      if (timer) { clearTimeout(timer); timer = 0; run(type); } // save or print what was just typed
      if (act === 'save') saveCalc(type);
      if (act === 'saveas') saveCalc(type, { asNew: true });
      if (act === 'link') copyLink(type);
      if (act === 'csv') csvFor(panel, `${type}-schedule`);
      if (act === 'print') { if (Native) Native.print(calcs[type].title); else window.print(); }
      if (act === 'report') reportOpen();
      if (act === 'reset' && calcs[type].reset) { form.reset(); calcs[type].reset(); run(type); toast('Reset to defaults'); return; }
      if (act === 'reset') { clearForm(type); run(type); toast('Reset to defaults'); }
    });
  }

  /* ------------------------------ Menu ------------------------------ */
  // On a wide screen it stands beside the page and ☰ hides it, which is remembered. Elsewhere it slides over the page.
  const menu = $('#menu'), menuBtn = $('#menuBtn'), root = document.documentElement;
  const menuBeside = matchMedia('(min-width: 80em)'); // as in styles.css
  let menuWatch = null, menuTimer;
  const menuShown = () => (menuBeside.matches ? !root.classList.contains('menu-off') : root.classList.contains('menu-on'));
  /** keep: remember the choice (the tour only shows the menu for a moment). */
  function setMenu(on, keep = true) {
    if (menuBeside.matches) {
      root.classList.toggle('menu-off', !on);
      if (keep) store.set('cic.menu', on ? 'shown' : 'hidden');
    } else {
      root.classList.toggle('menu-on', on);
      root.classList.toggle('menu-closing', !on);
      clearTimeout(menuTimer);
      menuTimer = setTimeout(() => root.classList.remove('menu-closing'), 300);
      if (on) (menu.querySelector('[aria-current]') || menu.querySelector('button')).focus({ preventScroll: true });
      else if (menu.contains(document.activeElement) || document.activeElement === document.body) menuBtn.focus({ preventScroll: true });
    }
    menuChanged();
  }
  function menuChanged() {
    const over = !menuBeside.matches && menuShown();
    menuBtn.setAttribute('aria-expanded', String(menuShown()));
    for (const el of [$('#page'), $('#miniBar')]) el.inert = over;
    // Esc closes it, and on Android so does the phone's back button.
    menuWatch?.destroy();
    menuWatch = over && window.CloseWatcher && !window.Tour?.open ? new CloseWatcher() : null;
    if (menuWatch) menuWatch.onclose = () => { menuWatch = null; closeMenu(); };
  }
  /** Close it if it is over the page. True if it was. */
  function closeMenu() {
    const over = !menuBeside.matches && menuShown();
    if (over) setMenu(false);
    return over;
  }
  menuBtn.addEventListener('click', () => setMenu(!menuShown()));
  $('[data-menu-close]').addEventListener('click', closeMenu);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  menuBeside.addEventListener?.('change', () => { if (menuBeside.matches) root.classList.remove('menu-on'); menuChanged(); });
  menuChanged();

  /* ------------------------------ Pages ------------------------------ */
  let openTab = 'portfolio';
  /** keep: stay here after a refresh (the tour only visits pages). */
  function showTab(name, keep = true) {
    openTab = name;
    for (const b of $$('[data-tab]', menu)) {
      if (b.dataset.tab === name) { b.setAttribute('aria-current', 'page'); $('#pageName').textContent = b.textContent; } else b.removeAttribute('aria-current');
    }
    for (const p of $$('main > .panel')) p.hidden = p.id !== `panel-${name}`;
    // Per browser tab, so one open elsewhere doesn't change it; the shared copy is for the next visit.
    // Get the app is not a page to start on next time, least of all from the icon it has just helped to make.
    if (keep) { tabStore.set('cic.tab', name); if (name !== 'apps') store.set('cic.tab', name); }
    if (name === 'saved') renderSaved();
    if (name === 'ask') askTries();
    if (name === 'strategy' || name === 'dashboard') run('strategy'); // it uses the loans, which may have changed
    if (name === 'dashboard') dashSoon();
    if (name === 'dashboard' || name === 'saved') askAccount();
    for (const c of Object.values(charts)) if (c.canvas.closest(`#panel-${name}`)) c.resize();
    if (typeof updateMiniBar === 'function') updateMiniBar();
  }
  // My loans is split into sections; its loans and next payment stay in view beside them.
  const pfPanel = $('#panel-portfolio');
  let openView = 'overview';
  function showView(name, keep = true) {
    const names = $$('[data-view]', pfPanel).map((b) => b.dataset.view);
    openView = names.includes(name) ? name : 'overview';
    for (const b of $$('[data-view]', pfPanel)) { if (b.dataset.view === openView) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }
    for (const el of $$('[data-in]', pfPanel)) el.classList.toggle('off', el.dataset.in !== openView);
    if (keep) tabStore.set('cic.view', openView);
    for (const c of Object.values(charts)) if (c.canvas.closest('#panel-portfolio')) c.resize();
  }
  /** 'loan', or 'portfolio:tax' for a section of My loans. */
  function openPage(to) {
    const [tab, view] = to.split(':');
    if (tab === 'portfolio') showView(view);
    showTab(tab);
    // A section sits below the loans on a phone, so go to it.
    if (view) $('.views', pfPanel).scrollIntoView({ block: 'start', behavior: 'instant' }); else window.scrollTo({ top: 0 });
  }
  $('.views', pfPanel).addEventListener('click', (e) => { const b = e.target.closest('[data-view]'); if (b) showView(b.dataset.view); });
  for (const b of $$('[data-tab]', menu)) b.addEventListener('click', () => { showTab(b.dataset.tab); closeMenu(); window.scrollTo({ top: 0, behavior: 'instant' }); });

  /* ------------------------------ Save / share ------------------------------ */
  /* ------------------------------ Saving: account, this tab, this device ------------------------------ */
  const Cloud = window.Cloud || { enabled: false, user: null, ready: true, fromLink: {}, onChange() {} };
  const signedIn = () => Cloud.enabled && !!Cloud.user;
  const isGuest = () => Cloud.enabled && !Cloud.user;
  // Where a saved calculation lives:
  //   'cloud'  : the signed-in user's account, with a copy on this device (sync.js)
  //   'tab'    : a guest save, in sessionStorage, gone when the tab closes (accounts available).
  //              Phones close apps by themselves, so in the apps, and when opened from the Home Screen,
  //              it is kept on the phone, with its own wording.
  //   'device' : localStorage (sites without accounts, and saves made before accounts existed)
  const appStore = { get: (k, d) => store.get(`app.${k}`, d), set: (k, v) => store.set(`app.${k}`, v) };
  const tabStore = Native ? appStore : {
    get(k, d) { try { const v = sessionStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } },
  };
  const isApp = !!Native || !!navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const buckets = { tab: isApp ? appStore : tabStore, device: store };
  const listOf = (where) => buckets[where].get('cic.saved', []);
  const setList = (where, list) => buckets[where].set('cic.saved', list);
  const ua = navigator.userAgent;
  const device = Native?.device || (/iPhone|iPod|Android.*Mobile/.test(ua) ? 'phone' : /iPad/.test(ua) ? 'iPad' : 'device');
  const here = `on this ${device}`;
  const GUEST = isApp ? {
    where: `${here} only`, save: `Save ${here}`, kept: `${here} only`, keep: 'Create an account to open it anywhere.', none: `Nothing saved ${here} yet.`,
  } : {
    where: 'temporary: this tab only', save: 'Save (temporary)', kept: 'for this tab only', keep: 'Create an account to keep it.', none: 'Nothing saved in this tab yet.',
  };
  if (isApp) {
    $('[data-guest-text]').innerHTML = `<b>Guest mode.</b> Anything you save stays ${here} only.`;
    $('[data-guest-title]').textContent = `On this ${device} only`;
    $('#tabCard .pill').remove();
    $('[data-guest-intro]').textContent = 'Saved as a guest. These are lost if the app is removed. Sign in or create a free account and they move into your account automatically.';
    $('[data-guest-warn]').innerHTML = `<b>You’re not signed in.</b> A guest save is kept <b>${here} only</b>, and is lost if the app is removed. Create a free account to keep your calculations and open them on any device.`;
  }
  const localBucket = () => (Cloud.enabled ? 'tab' : 'device');

  // What each calculator has open: { where, id, name, uid?, saved: inputs JSON when last saved }
  const editing = store.get('cic.editing', {});
  for (const [type, doc] of Object.entries(editing)) {
    if (doc.where === 'local') doc.where = 'device';
    // A guest save from a closed tab is gone: stop editing it.
    if ((doc.where === 'tab' || doc.where === 'device') && !listOf(doc.where).some((x) => x.id === doc.id)) delete editing[type];
  }
  store.set('cic.editing', editing);

  /** A random id in the form the database wants. crypto.randomUUID isn't there in the iPhone app. */
  function newId() {
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    return [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + x.toString(16).padStart(2, '0')).join('');
  }
  // The account's calculations. They are kept on this device too, so everything works without a connection.
  const account = window.Sync.create({
    storage: { getItem: (k) => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v), removeItem: (k) => localStorage.removeItem(k), keys: () => Object.keys(localStorage) },
    cloud: Cloud, newId, onChange: accountChanged, locks: navigator.locks, awake: () => !document.hidden,
  });
  account.use(Cloud.user?.id ?? null);
  const inputsJson = (type) => JSON.stringify(getInputs(type));
  const fmtWhen = (t) => new Date(t).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  const savedTabOpen = () => !$('#panel-saved').hidden;
  const WAITS = 'Waiting to sync', SYNCING = 'Syncing…';
  const pendingText = (s) => (s.error ? 'Not in your account' : account.busy && !account.offline ? SYNCING : WAITS);
  const WHERE_LABEL = { cloud: 'in your account', tab: GUEST.where, device: 'on this device' };

  function setEditing(type, doc) {
    if (doc) editing[type] = doc; else delete editing[type];
    store.set('cic.editing', editing);
    updateDocbar(type);
  }
  function updateDocbar(type) {
    const panel = document.getElementById(`panel-${type}`);
    const bar = $('[data-docbar]', panel);
    if (!bar) return;
    const doc = editing[type];
    const saveBtn = $('[data-act="save"]', panel), asNew = $('[data-act="saveas"]', panel);
    if (!doc) {
      bar.hidden = true;
      setText(saveBtn, signedIn() ? 'Save to account' : isGuest() ? GUEST.save : 'Save');
      asNew.hidden = true;
      return;
    }
    const dirty = inputsJson(type) !== doc.saved;
    bar.hidden = false;
    bar.classList.toggle('temp', doc.where === 'tab');
    const it = doc.where === 'cloud' ? account.find(doc.id) : null;
    const newer = !!it && !it.pending && !!doc.base && doc.base !== it.updated_at; // saving makes a copy
    const html = `
      <div><span class="doc-state">Editing</span> <span class="doc-name">${escapeHtml(doc.name)}</span>
        <span class="doc-state">· ${it?.pending && pendingText(it) !== SYNCING ? here : WHERE_LABEL[doc.where] || ''} ·</span>
        <span class="doc-state" data-doc-dirty></span></div>
      <div class="doc-actions">
        ${doc.where === 'tab' && isGuest() ? '<button type="button" class="btn small" data-doc="keep">Keep it: create account</button>' : ''}
        ${newer && !dirty ? '<button type="button" class="btn small" data-doc="newer">Show the new version</button>' : ''}
        <button type="button" class="btn ghost small" data-doc="rename">Rename</button>
        <button type="button" class="btn ghost small" data-doc="close" title="Stop editing; your inputs stay as they are">Close</button>
      </div>`;
    setHtml(bar, html);
    const state = $('[data-doc-dirty]', bar);
    state.classList.toggle('dirty', dirty);
    setText(state, dirty ? 'Unsaved changes' : newer ? 'Changed on another device' : it?.pending ? pendingText(it) : 'All changes saved');
    setText(saveBtn, 'Save changes');
    asNew.hidden = false;
  }
  const updateAllDocbars = () => { for (const t of Object.keys(calcs)) updateDocbar(t); };
  /** Every calculator that has this calculation open: fn returns what it has open from now on. */
  function eachOpen(where, id, fn) {
    for (const [type, doc] of Object.entries(editing)) if (doc.where === where && doc.id === id) setEditing(type, fn(doc));
  }

  /** The account's calculations changed here, on another device, or in another tab. */
  function accountChanged(events = []) {
    const say = [];
    for (const e of events) {
      if (e.what === 'saved') eachOpen('cloud', e.id, (doc) => (doc.base === e.was ? { ...doc, base: e.base } : doc));
      else if (e.what === 'copied') {
        eachOpen('cloud', e.id, (doc) => (doc.base === e.was ? { ...doc, id: e.to, name: e.copy, base: undefined } : doc));
        say.push(`“${e.name}” was changed on another device too. Both are kept: yours is “${e.copy}”.`);
      } else if (e.what === 'gone') {
        eachOpen('cloud', e.id, (doc) => { say.push(`“${doc.name}” was deleted on another device. Your numbers are still here.`); return null; });
      } else if (e.what === 'restored') say.push(`“${e.name}” was changed on another device, so it wasn’t deleted.`);
      else if (e.what === 'refused') say.push(`“${e.name}” couldn’t be saved to your account. ${e.why}`);
    }
    if (say.length) toast(say.join(' '), 6000);
    for (const [type, doc] of Object.entries(editing)) if (doc.where === 'cloud') updateDocbar(type);
    if (savedTabOpen()) renderSaved();
    dashSoon();
  }
  let asked = 0;
  /** Sends what is waiting. Also asks for changes from other devices, at most once a minute unless `now`. */
  function askAccount(now = false) {
    if (!signedIn()) return;
    const list = now || Date.now() - asked >= 60000;
    if (list) asked = Date.now();
    account.sync({ list, fresh: now });
  }
  /** After a change to the account's calculations: says so once it arrived, or that it waits. Doesn't keep anyone waiting. */
  async function tellSent(id, kept, sent, waits) {
    await Promise.race([account.sync(), new Promise((done) => { setTimeout(done, 2500); })]);
    const it = account.find(id);
    if (!it || it.error) return; // accountChanged said why
    if (!it.pending) toast(sent);
    else if (kept) toast(waits, 4000);
    else toast(`There is no room left ${here}. Keep this open until you’re back online, or this change is lost.`, 6000);
  }
  async function guarded(btns, fn) {
    btns.forEach((b) => { b.disabled = true; });
    try { await fn(); return true; } catch (e) { console.error(e); toast(e.message || 'Something went wrong', 4000); return false; } finally { btns.forEach((b) => { b.disabled = false; }); }
  }

  /** Save button: update what is open, or ask for a name and save a new one. */
  async function saveCalc(type, { asNew = false } = {}) {
    const doc = editing[type];
    if (!doc || asNew) { openSaveDialog(type, asNew && doc ? `${doc.name} (copy)` : null); return; }
    const inputs = getInputs(type);
    const summary = lastSummary[type] || '';
    if (doc.where === 'cloud') {
      if (!signedIn()) { openAuth('signin', `Sign in to save your changes to “${doc.name}”.`, 'ok'); return; }
      const { id, base, name } = doc;
      const r = account.save({ id, base, name, type, inputs, summary });
      setEditing(type, { ...doc, id: r.id, name: r.name, base: r.id === id ? account.find(id).base : undefined, saved: JSON.stringify(inputs) });
      if (r.copy) { account.sync(); toast(`“${name}” was changed on another device after you opened it. Both are kept: yours is “${r.name}”.`, 6000); }
      else tellSent(r.id, r.kept, `Saved changes to “${r.name}”`, `Saved changes to “${r.name}” ${here}. ${WAITS}.`);
      return;
    } else {
      const list = listOf(doc.where);
      const item = list.find((x) => x.id === doc.id);
      if (!item) { setEditing(type, null); openSaveDialog(type, doc.name); return; } // gone (tab closed / deleted): save again
      Object.assign(item, { inputs, summary, updated: Date.now() });
      setList(doc.where, list);
    }
    setEditing(type, { ...doc, saved: JSON.stringify(inputs) });
    toast(`Saved changes to “${doc.name}”${doc.where === 'tab' && !isApp ? ' (temporary)' : ''}`); // the apps keep guest saves
    if (savedTabOpen()) renderSaved();
  }

  /** Save the current inputs as a new calculation: to the account when signed in, else locally. */
  function saveNew(type, name) {
    const inputs = getInputs(type);
    const summary = lastSummary[type] || '';
    if (signedIn()) {
      const r = account.save({ name, type, inputs, summary });
      setEditing(type, { where: 'cloud', id: r.id, name, uid: Cloud.user.id, saved: JSON.stringify(inputs) });
      tellSent(r.id, r.kept, `Saved “${name}” to your account`, `Saved “${name}” ${here}. It goes to your account when you’re back online.`);
    } else {
      const where = localBucket();
      const list = listOf(where);
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      list.unshift({ id, name, type, inputs, summary, created: Date.now(), updated: Date.now() });
      setList(where, list);
      setEditing(type, { where, id, name, saved: JSON.stringify(inputs) });
      toast(where === 'tab' ? `Saved “${name}” ${GUEST.kept}. ${GUEST.keep}` : `Saved “${name}”`, where === 'tab' ? 4000 : 1800);
    }
    if (savedTabOpen()) renderSaved();
  }

  // Save dialog: asks for a name; guests are warned and offered an account first.
  const saveDlg = $('#saveDialog');
  let saveType = null;
  function openSaveDialog(type, suggestion) {
    saveType = type;
    const guest = isGuest();
    for (const el of $$('[data-guest-only]', saveDlg)) el.hidden = !guest;
    $('[data-save-where]', saveDlg).textContent = signedIn()
      ? (account.offline || navigator.onLine === false
        ? `You’re offline. It is kept ${here} and goes to your account (${Cloud.user.email}) when you’re back online.`
        : `Saved to your account (${Cloud.user.email}). Open it later from Saved, on any device.`)
      : guest ? '' : 'Saved in this browser. Open it later from Saved.';
    const submit = $('[data-save-submit]', saveDlg);
    submit.textContent = guest ? (isApp ? GUEST.save : 'Save for this tab only') : signedIn() ? 'Save to account' : 'Save';
    submit.className = guest ? 'btn ghost' : 'btn';
    $('#save-name').value = (suggestion || `${calcs[type].title} – ${new Date().toLocaleDateString(locale)}`).slice(0, 120);
    saveDlg.showModal();
    $('#save-name').select();
  }
  const saveName = () => $('#save-name').value.trim().slice(0, 120) || calcs[saveType].title;
  $('[data-save-close]', saveDlg).addEventListener('click', () => saveDlg.close());
  $('#saveForm').addEventListener('submit', (e) => {
    e.preventDefault();
    saveNew(saveType, saveName());
    saveDlg.close();
  });
  for (const b of $$('[data-save-account]', saveDlg)) {
    b.addEventListener('click', () => {
      // Keep it in the tab now so nothing is lost; signing in moves it into the account.
      const name = saveName();
      saveNew(saveType, name);
      saveDlg.close();
      const intro = b.dataset.saveAccount === 'signup'
        ? `Create a free account to keep “${name}”. It moves into your account as soon as you’re signed in.`
        : `Sign in to keep “${name}”. It moves into your account as soon as you’re signed in.`;
      openAuth(b.dataset.saveAccount, intro, 'ok');
    });
  }

  /** Moves a save from this tab or device into the account. False if there is no room for it. */
  function moveToAccount(s, where) {
    const { name, type, inputs, summary } = s;
    const r = account.save({ name, type, inputs, summary });
    if (!r.kept) { account.remove(r.id); toast(`Couldn’t move “${name}” to your account: there is no room left ${here}.`, 4000); return false; }
    setList(where, listOf(where).filter((x) => x.id !== s.id));
    eachOpen(where, s.id, (doc) => ({ ...doc, where: 'cloud', id: r.id, uid: Cloud.user.id }));
    return true;
  }
  /** After signing in, move this tab's guest saves into the account so nothing is lost. */
  function moveTabSavesToAccount() {
    const list = listOf('tab');
    const stuck = list.findIndex((s) => !moveToAccount(s, 'tab')), moved = stuck < 0 ? list.length : stuck;
    if (!moved) return;
    account.sync();
    toast(`Moved ${moved} ${isApp ? '' : 'temporary '}save${moved > 1 ? 's' : ''} into your account`, 3500);
  }

  function renameSaved(where, id, oldName) {
    const raw = prompt('New name:', oldName);
    if (raw == null) return;
    const name = raw.trim().slice(0, 120);
    if (!name || name === oldName) return;
    if (where === 'cloud') {
      if (!signedIn()) { openAuth('signin', 'Sign in to rename calculations in your account.', 'ok'); return; }
      account.rename(id, name);
      account.sync();
    } else {
      const list = listOf(where);
      const item = list.find((x) => x.id === id);
      if (!item) return;
      item.name = name; item.updated = Date.now();
      setList(where, list);
    }
    eachOpen(where, id, (doc) => ({ ...doc, name }));
    toast(`Renamed to “${name}”`);
    if (savedTabOpen()) renderSaved();
  }

  function openSaved(s, where) {
    applyInputs(s.type, s.inputs);
    run(s.type);
    setEditing(s.type, { where, id: s.id, name: s.name, ...(where === 'cloud' && { uid: Cloud.user.id, base: s.base || s.updated_at }), saved: inputsJson(s.type) });
    showTab(s.type);
    window.scrollTo({ top: 0 });
    toast(`Opened “${s.name}”`);
  }

  /* ------------------------------ Dashboard ------------------------------ */
  // Everything on it comes from the calculators' last results, so it holds no numbers of its own.
  const dashBox = $('[data-dash]');
  let dashTimer = null;
  function dashSoon() { if (openTab === 'dashboard' && !dashTimer) dashTimer = setTimeout(() => { dashTimer = null; if (openTab === 'dashboard') dashRender(); }, 0); }

  // The example numbers a new user starts with, whatever today's date is.
  const exampleKey = (type) => {
    const { remind, loanKinds, taxYear, ...o } = getInputs(type);
    if (type === 'strategy') delete o.loans; // judged on their own
    return JSON.stringify(o).replace(/"\d{4}-\d\d-\d\d"/g, '""');
  };
  const examples = {};
  const rememberExamples = () => { for (const t of ['portfolio', 'strategy', 'goal', 'compound', 'sip', 'retire']) (examples[t] ||= new Set()).add(exampleKey(t)); };
  const isExample = (type) => examples[type].has(exampleKey(type));

  function dashRender() {
    const pill = (type) => (isExample(type) ? ' <span class="pill alt">example numbers</span>' : '');
    const go = (to, label, cls = 'btn ghost small', what = '') => `<button type="button" class="${cls}" data-go="${to}"${what ? ` aria-label="${label} ${what}"` : ''}>${label}</button>`;
    const pf = lastFacts.portfolio, today = todayNum(), n1 = (t) => Math.max(1, ...String(t).split(/\s+/).map((w) => w.length));

    let loans;
    if (!pf) {
      loans = `<div class="card dash-loans"><h3>My loans</h3><p class="muted">Add a loan to see what you pay next, what you owe and when you’ll be done.</p><p>${go('portfolio', 'Add my loans', 'btn')}</p></div>`;
    } else {
      const S = pf.selected, coming = S.rows.filter((r) => r.due >= today && r.payment > 0.005), next = coming[0];
      const now = C.portfolioDays(pf, monthOf(today)).find((d) => d.day === today);
      const owed = now ? now.per.reduce((t, p) => t + (p?.balance ?? 0), 0) : 0;
      const started = pf.loans.filter((l) => !l.selected.error && l.selected.start <= today).reduce((t, l) => t + l.selected.amount, 0);
      const paid = started > 0 ? Math.min(100, Math.max(0, Math.floor((1 - owed / started) * 100))) : 0;
      const stat = (label, value, cls = '') => `<div class="stat ${cls}"><span class="stat-label">${label}</span><span class="stat-value">${value}</span></div>`;
      const stats = [['Owed today', money(owed)], ['Interest today', money(now?.interest ?? 0)], ['Debt-free on', fmtDate(S.endDue), 'accent'], ['Interest still to pay', money(S.rows.filter((r) => r.due >= today).reduce((t, r) => t + r.interest - r.added, 0)), 'neg']];
      const remind = getInputs('portfolio').remind;
      loans = `
        <div class="card dash-loans">
          <div class="card-head"><h3>My loans${pill('portfolio')}</h3>${go('portfolio', 'Open', undefined, 'My loans')}</div>
          <div class="dash-next">
            <div class="hero">
              <p class="hero-label">${next ? `Next payment · ${fmtDate(next.due)}` : 'Next payment'}</p>
              <p class="hero-value" style="--n:${n1(next ? money(next.payment) : '')}">${next ? money(next.payment) : 'All paid'}</p>
              <p class="hero-sub">${next ? (next.due === today ? 'due today' : `in ${next.due - today} day${next.due - today === 1 ? '' : 's'}`) : 'No payments left'}</p>
            </div>
            ${next ? `<ul class="dash-list" aria-label="Next payment for each loan">${pf.loans.filter((l) => next.per[l.idx]).map((l) => `<li><span><span class="swatch" style="background:var(${loanColorVar(l.idx, pf.loans.length)})"></span> ${escapeHtml(l.name)}</span><b>${money(next.per[l.idx].payment)}</b></li>`).join('')}
              ${coming.slice(1, 3).map((r) => `<li class="muted"><span>Then ${fmtDate(r.due)}</span><b>${money(r.payment)}</b></li>`).join('')}</ul>` : ''}
          </div>
          <div class="stats" style="--n:${Math.max(...stats.map(([, v]) => n1(v)))}">${stats.map((s) => stat(...s)).join('')}</div>
          ${started > 0 ? `<div class="dash-paid"><div class="dash-bar" role="img" aria-label="${paid}% of the amount borrowed is paid off"><span style="width:${paid}%"></span></div><small>${paid}% of ${money(started)} paid off</small></div>` : ''}
          <div class="dash-links">
            ${[['schedule', 'Schedule', 'every payment'], ['tax', 'Tax', 'what your loans save'], ['rates', 'Rate changes', 'if rates move'], ['switch', 'Switch lender', 'is it worth it?'], ['remind', 'Reminders', remind ? `on, at ${fmtClock(remind.time ? remind.time.split(':').reduce((h, m) => h * 60 + +m, 0) : 540)}` : 'off']]
    .map(([v, t, d]) => `<button type="button" data-go="portfolio:${v}"><b>${t}</b><span>${d}</span></button>`).join('')}
          </div>
        </div>`;
    }

    const card = (type, title, what, big, sub) => `
      <div class="card dash-card">
        <h3>${title}${examples[type] ? pill(type) : ''}</h3>
        <p class="dash-what">${what}</p>
        ${big ? `<p class="dash-big" style="--n:${n1(big)}">${big}</p><p class="dash-sub">${sub}</p>` : ''}
        ${go(type, 'Open', undefined, title)}
      </div>`;
    const st = pf && lastFacts.strategy, gp = lastFacts.goal, ci = lastFacts.compound, sip = lastFacts.sip, rt = lastFacts.retire;
    const plans = [
      card('strategy', 'Strategy', 'Use your savings and spare money to clear your loans sooner.',
        st && (st.saved > 0.5 ? `Save ${money(st.saved)}` : 'Keep as is'), st && (st.saved > 0.5 ? `in interest${st.sooner > 0 ? `, and finish ${st.sooner >= 12 ? term(st.sooner / 12) : `${st.sooner} month${st.sooner === 1 ? '' : 's'}`} sooner` : ''}` : 'Prepaying doesn’t beat what your money earns')),
      card('goal', 'Goal planner', 'What to save each month to reach an amount by a date.',
        gp && (gp.reached ? 'On track' : money(gp.monthly)), gp && `${gp.reached ? '' : 'a month, '}for ${money(gp.goalAmount)} by ${gp.by}${gp.goalAmount - num(getInputs('goal').target) > 0.5 ? ', with inflation' : ''}`),
      card('sip', 'SIP returns', 'What a monthly investment could grow to, as a range.',
        sip && money(sip.mid.value), sip && `expected after ${term(sip.years)}, from ${money(sip.low.value)} to ${money(sip.high.value)}${sip.real ? ', in today’s money' : ''}`),
      card('retire', 'Retirement', 'How long your money lasts, or how much you need to stop working.', rt && rt.big, rt && rt.dash),
      card('compound', 'Savings', 'How your money grows with interest and regular deposits.',
        ci && ci.termYears > 0 && money((ci.today || ci).futureValue), ci && `after ${term(ci.termYears)}${ci.today ? ', in today’s money' : ''}`),
    ];
    const tools = [
      card('loan', 'EMI calculator', 'A quick sum for a loan you’re thinking about: the EMI, amount, rate or term.'),
      card('simple', 'Simple interest', 'Principal × rate × time, for a quick check.'),
    ];

    const where = signedIn() ? 'cloud' : localBucket();
    const saved = signedIn() ? account.list : listOf(where);
    const items = (saved || []).filter((s) => calcs[s.type]).slice(0, 3);
    $('#dashReport').hidden = !pf;
    setHtml(dashBox, `
      ${pf && isExample('portfolio') ? `<div class="notice dash-start"><span><b>These are example numbers.</b> Add your own loans and this page becomes yours.</span><span class="dash-start-go">${go('portfolio', 'Add my loans', 'btn small')}<button type="button" class="btn ghost small" data-letter-open>Read my loan letter</button></span></div>` : ''}
      ${askUrl ? `<button type="button" class="ask-bar" data-go="ask"><b>Ask AI</b><span>${escapeHtml(A.T.en.tries(money(askExtra()).replace(/\.00$/, ''))[0])}</span></button>` : ''}
      ${loans}
      <h3 class="dash-title">Plan ahead</h3><div class="dash-grid">${plans.join('')}</div>
      <h3 class="dash-title">Quick calculators</h3><div class="dash-grid two">${tools.join('')}</div>
      <div class="card">
        <div class="card-head"><h3>Saved calculations</h3>${go('saved', 'See all')}</div>
        ${items.length ? `<ul class="dash-list">${items.map((s) => `<li><span>${escapeHtml(s.name)} <span class="pill">${escapeHtml(calcs[s.type].title)}</span></span><button type="button" class="btn ghost small" data-dash-open="${escapeHtml(s.id)}" data-where="${where}">Open</button></li>`).join('')}</ul>`
    : `<p class="muted dash-none">${signedIn() && !saved ? escapeHtml(account.problem || 'Loading…') : 'Nothing saved yet. Use <b>Save</b> at the bottom of any calculator.'}</p>`}
      </div>`);
  }
  dashBox.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]'), o = e.target.closest('[data-dash-open]');
    if (g) openPage(g.dataset.go);
    else if (o) {
      const s = savedOne(o.dataset.where, o.dataset.dashOpen);
      if (s) openSaved(s, o.dataset.where);
    }
  });

  /* ------------------------------ Summary PDF ------------------------------ */
  // One page made from the last results of My loans and Strategy. report.js draws it; this gives it the words.
  const reportDlg = $('#reportDialog'), reportCanvas = $('#reportPage');
  let reportFile = null; // a promise of the PDF for what the preview shows
  function reportData() {
    const pf = lastFacts.portfolio, st = $('#report-plan').checked ? lastFacts.strategy : null, today = todayNum();
    const valid = pf.loans.filter((l) => !l.selected.error), coming = pf.selected.rows.filter((r) => r.due >= today);
    const next = coming.find((r) => r.payment > 0.005);
    const now = C.portfolioDays(pf, monthOf(today)).find((d) => d.day === today);
    const owes = (l) => now?.per[l.idx]?.balance ?? 0;
    const owed = valid.reduce((t, l) => t + owes(l), 0), amounts = (list) => list.reduce((t, l) => t + l.selected.amount, 0), borrowed = amounts(valid);
    const inputs = getInputs('portfolio').loans;
    const loans = valid.map((l) => {
      const S = l.selected, later = S.start > today, ended = S.endDue < today;
      const rate = S.rateChanges.filter((c) => c.d <= today).at(-1)?.rate ?? S.rate, change = S.rateChanges.find((c) => c.d > today);
      const mine = next?.per[l.idx], first = coming.find((r) => r.per[l.idx]?.payment > 0.005);
      return {
        name: l.name, color: window.Report.SERIES[loanColorVar(l.idx, pf.loans.length)],
        how: `${S.mode === 'io' ? 'Interest only' : 'Principal + interest'}${change && !ended ? ` · ${change.rate}% from ${fmtDate(change.d)}` : ''}`,
        cells: [money(S.amount), `${rate}%`, later ? `from ${fmtDate(S.start)}` : ended ? 'Paid off' : money(owes(l)),
          mine?.payment > 0.005 ? money(mine.payment) : first ? `from ${fmtDate(first.due)}` : '—', fmtDate(S.endDue)],
      };
    });
    const end = pf.selected.endDue, left = Math.max(0, Math.round((end - today) / 30.4375));
    const data = {
      title: st ? 'Loans and payoff plan' : 'Loan summary', app: 'Interest & Loan Calculator', url: window.pageUrl,
      name: $('#report-name').value.trim(), date: fmtDate(today), example: isExample('portfolio'),
      facts: [
        { label: 'Owed today', value: money(owed), sub: `of ${money(amounts(valid.filter((l) => l.selected.start <= today)))} borrowed` },
        { label: 'Next payment', value: next ? money(next.payment) : 'All paid', sub: next ? `on ${fmtDate(next.due)}` : 'No payments left' },
        { label: 'Debt-free on', value: fmtDate(end), sub: left ? `in ${term(left / 12)}` : '' },
        { label: 'Interest from today', value: money(coming.reduce((t, r) => t + r.interest, 0)), sub: 'until the last payment' },
      ],
      loans, total: valid.length > 1 ? [money(borrowed), '', money(owed), next ? money(next.payment) : '—', fmtDate(end)] : null,
      loansNote: inputs.some((l) => (l.lumps || []).some((x) => x.plan)) ? 'These figures already include the plan’s prepayments, added to My loans.' : '',
      disclaimer: 'Estimates for guidance only, not financial or tax advice. Your lender’s figures may differ.',
    };
    const money0 = (v) => compactFmt.format(v), debt = (rows) => rows.map((r) => r.debt);
    if (st) {
      const { now: N, plan: P } = st.scen, helps = st.saved > 0.5;
      // The same steps as on the screen, in the same words. What the plan leaves alone is only worth saying if that's all there is.
      const steps = $$('#st-actions .act').map((el) => {
        const body = $('.act-body', el).cloneNode(true), save = $('.act-save', body);
        save?.remove();
        return {
          keep: !el.classList.contains('do'), skip: el.classList.contains('skip'), when: $('.act-when', el)?.textContent || '', save: save?.textContent || '',
          runs: [...body.childNodes].map((n) => [n.textContent.replace(/ Tick “.*$/, ''), n.nodeName === 'B']).filter(([t]) => t),
        };
      });
      data.plan = {
        example: isExample('strategy'),
        headline: helps ? `Save ${money(st.saved)}` : 'Keep as is',
        sub: helps ? `in interest${st.sooner > 0 ? `, and finish ${term(st.sooner / 12)} sooner` : ''}` : 'Prepaying doesn’t beat what your spare money earns safely',
        compare: [
          ['Interest from today', money(N.interestFrom), money(P.interestFrom)],
          Math.max(N.taxBenefit, P.taxBenefit) > 0.5 && ['Tax saved on it', money(N.taxBenefit), money(P.taxBenefit)],
          ['Debt-free on', fmtDate(N.debtFree), fmtDate(P.debtFree)],
        ].filter(Boolean),
        steps: steps.some((s) => !s.skip) ? steps.filter((s) => !s.skip) : steps,
      };
      data.chart = { days: st.months, series: [{ name: 'Without the plan', color: '--v7', dash: true, values: debt(N.rows) }, { name: 'With the plan', color: '--v3', values: debt(P.rows) }] };
    } else if (coming.length) {
      data.chart = { days: [today, ...coming.map((r) => r.due)], series: [{ name: 'Owed', color: '--v3', values: [owed, ...coming.map((r) => r.balance)] }] };
    }
    if (data.chart) Object.assign(data.chart, { money: money0, month: fmtShort });
    return data;
  }
  function reportRender() {
    const R = window.Report, d = reportData();
    const size = R.PAPER[/-(US|CA)$/i.test(locale) ? 'letter' : 'a4'], scale = 10 / 3; // 240 dots an inch
    const px = size.map((v) => Math.round(v * scale));
    [reportCanvas.width, reportCanvas.height] = px;
    const ctx = reportCanvas.getContext('2d');
    ctx.scale(px[0] / size[0], px[1] / size[1]);
    const page = R.draw(ctx, d, size);
    reportCanvas.setAttribute('aria-label', `Preview of the page. ${d.facts.map((f) => `${f.label}: ${f.value}`).join('. ')}.${d.plan ? ` The plan: ${d.plan.headline} ${d.plan.sub}.` : ''}`);
    const example = d.example ? 'These are example numbers. Add your own loans in My loans first.'
      : d.plan?.example ? 'The plan still uses example savings. Enter yours in Strategy, or leave the plan out.' : '';
    const bad = lastFacts.portfolio.loans.filter((l) => l.selected.error).length;
    const notes = [example, bad && `${bad} loan${bad === 1 ? ' with missing details is' : 's with missing details are'} left out.`, realSet.on && 'The page shows the actual amounts, not today’s money.'].filter(Boolean);
    $('[data-report-note]', reportDlg).hidden = !notes.length;
    $('[data-report-note]', reportDlg).textContent = notes.join(' ');
    // Made now, not on the click: sharing has to follow the click straight away.
    reportFile = new Promise((resolve, reject) => { reportCanvas.toBlob((b) => (b ? resolve(b.arrayBuffer()) : reject(new Error('No picture'))), 'image/jpeg', 0.92); })
      .then((jpeg) => new File([R.pdf({ jpeg: new Uint8Array(jpeg), px, size, text: page.text, link: page.link, title: d.title })], `loan-summary-${C.isoDay(todayNum())}.pdf`, { type: 'application/pdf' }));
    reportFile.catch(() => {}); // reported on the click
  }
  function reportOpen() {
    run('portfolio'); run('strategy'); // whatever was typed last
    if (!lastFacts.portfolio) { toast('Add a loan first'); return; }
    const st = lastFacts.strategy;
    $('[data-report-plan]', reportDlg).hidden = !st;
    // Not someone's own loans next to a plan made of example savings, unless they ask for it.
    $('#report-plan').checked = !!st && (isExample('portfolio') || !isExample('strategy'));
    $('#report-name').value = store.get('cic.reportName', '');
    const probe = new File(['%PDF'], 'a.pdf', { type: 'application/pdf' });
    $('[data-report-save]', reportDlg).hidden = mustShare(probe);
    $('[data-report-share]', reportDlg).hidden = !canShare(probe);
    reportRender();
    reportDlg.showModal();
  }
  const reportGet = async () => { try { return await reportFile; } catch (e) { console.error(e); toast('Couldn’t make the PDF. Try again.', 4500); return null; } };
  let reportTimer;
  $('#report-name').addEventListener('input', (e) => {
    store.set('cic.reportName', e.target.value.trim());
    clearTimeout(reportTimer); reportTimer = setTimeout(reportRender, 200);
  });
  const reportNow = () => { if (reportTimer) { clearTimeout(reportTimer); reportTimer = null; reportRender(); } }; // a name typed just now
  $('#report-plan').addEventListener('change', reportRender);
  $('#dashReport').addEventListener('click', reportOpen);
  $('[data-report-close]', reportDlg).addEventListener('click', () => reportDlg.close());
  $('#reportForm').addEventListener('submit', async (e) => {
    e.preventDefault(); reportNow();
    const file = await reportGet();
    if (!file) return;
    if (mustShare(file)) { shareFile(file); return; }
    if (await saveFile(file, file.name)) toast(Native ? 'PDF saved' : 'PDF downloaded');
  });
  $('[data-report-share]', reportDlg).addEventListener('click', async () => { reportNow(); const file = await reportGet(); if (file) shareFile(file); });

  /* ------------------------------ Read a loan letter ------------------------------ */
  // letter-read.js reads the file on this device and letter.js finds the loan in it. Nothing is added until the person has seen it.
  const letterDlg = $('#letterDialog'), letterFile = $('#letterFile');
  const letterIn = (k) => $(`[data-letter-in="${k}"]`, letterDlg);
  let letterStop = null; // stops the reading that is going on
  let letterGot = {}, letterAnswer = null;
  let letterWas = null; // the currency before, when the letter is in rupees and the app isn't
  const setCurrency = (c) => { curSel.value = c; curSel.dispatchEvent(new Event('change')); };
  // Letters in India may be in Hindi or Gujarati too. Elsewhere, don't download what isn't needed.
  const letterLangs = () => (Native || currency === 'INR' || /Calcutta|Kolkata/.test(Intl.DateTimeFormat().resolvedOptions().timeZone) ? ['eng', 'hin', 'guj'] : ['eng']);
  function letterStep(name) { for (const s of $$('[data-letter-step]', letterDlg)) s.hidden = s.dataset.letterStep !== name; }
  function letterNote(text = '', kind = '') {
    const n = $('[data-letter-note]', letterDlg);
    n.hidden = !text; n.className = `notice ${kind}`; setText(n, text);
  }
  function letterOpen() {
    letterStep('pick'); letterNote();
    letterDlg.showModal();
  }
  const LETTER_PROBLEMS = {
    type: 'That isn’t a PDF or a picture. Choose the letter as a PDF, JPG or PNG.',
    picture: 'That picture can’t be opened here. Save it as JPG or PNG and try again.',
    pdf: 'That PDF can’t be opened. It may be damaged. Try downloading it again.',
    loading: Native ? 'The reader didn’t start. Close other apps and try again.' : 'The reader couldn’t be downloaded. Connect to the internet and try again. After the first time it also works offline.',
  };
  const letterMoney = () => { if (letterWas) setCurrency(letterWas); letterWas = null; }; // back to the currency before
  async function letterRead(blob) {
    letterStop?.abort(); letterMoney();
    const stop = letterStop = new AbortController(), bar = $('[data-letter-bar]', letterDlg), busy = $('[data-letter-busy]', letterDlg);
    letterNote(); letterStep('busy');
    const onProgress = ({ step, page, pages, part }) => {
      setText(busy, step === 'opening' ? 'Opening the file…'
        : step === 'loading' ? (Native ? 'Getting the reader ready…' : 'Getting the reader ready. The first time, it downloads up to 10 MB…')
          : pages > 1 ? `Reading page ${page} of ${pages}…` : 'Reading…');
      if (step === 'reading') bar.value = (page - 1 + part) / pages; else bar.removeAttribute('value');
    };
    const askPassword = (wrong) => new Promise((resolve) => {
      letterAnswer = (text) => { letterAnswer = null; letterNote(); letterStep('busy'); resolve(text); };
      letterStep('password');
      letterNote(wrong ? 'That password didn’t open it. Try again.' : 'This PDF is locked with a password.', wrong ? 'error' : '');
      $('#letter-pw').value = ''; $('#letter-pw').focus();
    });
    try {
      const got = await window.LetterRead.read(blob, {
        langs: letterLangs(), us: currency === 'USD', signal: stop.signal, onProgress, askPassword,
      });
      if (letterStop !== stop) return;
      if (got.amount || got.rate || got.months) letterShow(got);
      else { letterStep('pick'); letterNote('Couldn’t find a loan’s details in that file. Try the sanction letter or key facts statement, as a PDF if you have it.', 'error'); }
    } catch (e) {
      if (letterStop !== stop || e.kind === 'stopped') return;
      console.warn('Loan letter:', e.kind, e.cause || e);
      letterStep('pick'); letterNote(LETTER_PROBLEMS[e.kind] || LETTER_PROBLEMS.pdf, 'error');
    } finally { if (letterStop === stop) letterStop = null; }
  }
  const letterCancel = () => { letterStop?.abort(); letterStop = null; letterAnswer = null; };
  const isoFmt = (iso) => fmtDate(C.dayNum(iso));
  function letterShow(got) {
    letterGot = got;
    if (got.rupees && currency !== 'INR' && isExample('portfolio')) { letterWas = currency; setCurrency('INR'); }
    for (const k of ['amount', 'rate', 'months', 'start', 'name']) letterIn(k).value = got[k]?.value ?? '';
    for (const k of ['amount', 'rate', 'months', 'start']) {
      const f = got[k], el = $(`[data-letter-seen="${k}"]`, letterDlg);
      el.classList.toggle('missing', !f);
      el.textContent = !f ? (k === 'start' ? 'Not found. Enter the day the money was paid out.' : 'Not found in the letter. Please type it in.')
        : f.worked ? 'Worked out from the EMI in the letter.'
          : f.how === 'first' ? `A month before your first EMI, ${isoFmt(f.first)}.`
            : f.how === 'written' ? 'The date on the letter. Change it to the day the money was paid out.' : `In the letter: “${f.seen}”`;
    }
    echoFor(letterIn('amount'));
    letterCheck();
    letterStep('check');
    letterDlg.scrollTop = 0;
  }
  const letterBad = () => ['amount', 'rate', 'months', 'start'].find((k) => { const v = letterIn(k).value; return !v || (k === 'start' ? !Number.isFinite(C.dayNum(v)) : !(num(v) >= (k === 'rate' ? 0 : 1))); });
  /** Does the EMI these make match the one in the letter? The best sign that everything was read right. */
  function letterCheck() {
    if (letterBad()) { letterNote('Some details are missing. Fill them in from your letter.'); return; }
    const emi = window.Letter.emiFor(num(letterIn('amount').value), num(letterIn('rate').value), Math.round(num(letterIn('months').value))), said = letterGot.emi?.value;
    if (!said) letterNote(`These make an EMI of about ${money(emi)}. Compare it with your letter.`);
    else if (window.Letter.same(emi, said) && ['amount', 'rate', 'months'].some((k) => letterGot[k]?.worked)) letterNote(`These fit the EMI in your letter, ${money(said)}, but one of them was worked out from it. Please check it.`);
    else if (window.Letter.same(emi, said)) letterNote(`✓ These make the EMI in your letter, ${money(said)}. Check the start date too.`, 'ok');
    else letterNote(`These make an EMI of about ${money(emi)}, but the letter says ${money(said)}. Check the amount, rate and term.`, 'error');
  }
  $('#letterForm').addEventListener('input', letterCheck);
  $('#letterForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const bad = letterBad();
    if (bad) { letterCheck(); letterIn(bad).focus(); return; }
    const loan = { mode: 'emi', prepayMode: 'tenure', months: String(Math.round(num(letterIn('months').value))) };
    for (const k of ['name', 'amount', 'rate', 'start']) loan[k] = letterIn(k).value.trim();
    // It takes the place of the example loans, and of a loan that is still empty.
    const now = getInputs('portfolio'), loans = isExample('portfolio') ? [] : now.loans.filter((l) => l.amount || l.rate || l.months || l.name);
    pfSet({ ...now, loans: [...loans, loan] });
    const changed = letterWas;
    letterWas = null; // keep the new one
    letterDlg.close();
    showTab('portfolio');
    run('portfolio');
    toast(changed ? 'Added to My loans. The currency is now ₹, as in your letter.' : 'Added to My loans', changed ? 4000 : 1800);
    $$('[data-loan]', pfLoans).at(-1).scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  document.addEventListener('click', (e) => { if (e.target.closest('[data-letter-open]')) letterOpen(); });
  $('[data-letter-pick]', letterDlg).addEventListener('click', () => letterFile.click());
  letterFile.addEventListener('change', () => {
    const [f] = letterFile.files;
    if (f) letterRead(f);
    letterFile.value = ''; // so the same file can be chosen again
  });
  $('[data-letter-again]', letterDlg).addEventListener('click', () => { letterStep('pick'); letterNote(); });
  $('[data-letter-stop]', letterDlg).addEventListener('click', () => { letterCancel(); letterStep('pick'); });
  $('#letterPassword').addEventListener('submit', (e) => { e.preventDefault(); const text = $('#letter-pw').value; if (text) letterAnswer?.(text); });
  $('[data-letter-close]', letterDlg).addEventListener('click', () => letterDlg.close());
  letterDlg.addEventListener('close', () => {
    letterCancel(); letterMoney(); $('#letter-pw').value = '';
  });

  /* ------------------------------ Ask AI ------------------------------ */
  // The questions service (ask/) says what kind of question it is; ask.js works out the answer here. Only the question is sent.
  const A = window.Ask, askUrl = window.APP_CONFIG?.askUrl || '', askForm = $('#askForm'), askQ = $('#ask-q'), askLog = $('[data-ask-log]');
  const askList = []; // the answers on the page, for as long as it is open
  $('[data-tab="ask"]', menu).hidden = !askUrl;
  const askExtra = () => (currency === 'INR' ? 5000 : 100);
  function askTries() {
    const lang = store.get('cic.guideLang', 'en'), extra = askExtra();
    setHtml($('[data-ask-try]'), (A.T[lang] || A.T.en).tries(money(extra).replace(/\.00$/, '')).map((q, i) => `<button type="button" class="btn ghost small" data-ask-try-one="${i}" lang="${lang}">${escapeHtml(q)}</button>`).join(''));
  }
  /** What ask.js needs to know from the pages. */
  const askOn = (lang, pick) => {
    const day = new Intl.DateTimeFormat(lang === 'en' ? locale : `${lang}-IN`, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
    return {
      lang, pick, today: todayNum(), money, date: (n) => day.format(new Date(n * DAY)), pct: (v) => pct(v / 100),
      portfolio: getInputs('portfolio'), floating: shockFloating(), example: isExample('portfolio'),
      sip: getInputs('sip'), goal: getInputs('goal'), retire: getInputs('retire'), guide: window.Guide.GUIDE[lang].sections.map((x) => x.title),
    };
  };
  function askShow(it, more) {
    Object.assign(it, more);
    const x = it.answer, word = (t) => Math.max(1, ...String(t).split(/\s+/).map((w) => w.length));
    it.el.innerHTML = `<p class="ask-said">${escapeHtml(it.q)}</p>${it.busy ? `<p class="muted ask-busy">${escapeHtml(it.busy)}</p>` : x.say ? `<p>${escapeHtml(x.say)}</p>` : `
      ${x.heard ? `<p class="muted">${escapeHtml(x.heard)}</p>` : ''}
      <div><p class="stat-label">${escapeHtml(x.label)}</p><p class="dash-big" style="--n:${word(x.big)}">${escapeHtml(x.big)}</p>${x.sub ? `<p>${escapeHtml(x.sub)}</p>` : ''}</div>
      ${x.facts.length ? `<ul class="dash-list">${x.facts.map(([k, v]) => `<li><span>${escapeHtml(k)}</span><b>${escapeHtml(v)}</b></li>`).join('')}</ul>` : ''}
      ${x.notes.map((n) => `<p class="muted">${escapeHtml(n)}</p>`).join('')}`}
      ${x?.loans || x?.actions?.length ? `<div class="ask-do">${(x.loans || []).map((l) => `<button type="button" class="btn ghost small" data-ask-pick="${l.idx}">${escapeHtml(l.name)}</button>`).join('')}${(x.actions || []).map((a, i) => `<button type="button" class="btn ghost small" data-ask-do="${i}">${escapeHtml(a.label)}</button>`).join('')}</div>` : ''}`;
  }
  /** Works out an answer from what the question was found to mean. pick: the loan chosen when it wasn't clear which. */
  function askAnswer(it, pick = null) {
    it.loans = JSON.stringify(getInputs('portfolio').loans);
    askShow(it, { busy: '', answer: A.reply(it.ask, askOn(it.lang, pick)) });
  }
  function askAdd(q, lang) {
    const it = { q, lang, el: document.createElement('article') };
    it.el.className = 'card ask-answer'; it.el.lang = lang;
    askList.unshift(it); askLog.prepend(it.el);
    for (const old of askList.splice(20)) old.el.remove();
    return it;
  }
  const askProblem = (t, why) => (why === 'slow' ? t.slow : why === 'used-up' ? t.usedUp(new Date(new Date().setUTCHours(24, 0, 0, 0)).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })) : why === 'offline' ? t.offline : t.busy);
  let asking = false;
  async function askSend() {
    const q = askQ.value.trim();
    if (!q || asking) { askQ.focus(); return; }
    const lang = A.langOf(q), t = A.T[lang], it = askAdd(q, lang);
    asking = true; askShow(it, { busy: t.thinking });
    if (!menuBeside.matches) askQ.blur(); // a phone's keyboard would cover the answer
    let why = 'offline'; // until there is a reply: inside the Android app, navigator.onLine is always true
    try {
      const res = await fetch(askUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question: q }), signal: AbortSignal.timeout?.(20000) });
      why = 'busy';
      const got = await res.json();
      why = got.error;
      if (got.ask) { it.ask = A.fill(got.ask, q); askAnswer(it); askQ.value = ''; return; }
    } catch (e) {
      console.warn('Ask AI:', e);
      if (e.name === 'TimeoutError') why = 'busy';
    } finally { asking = false; }
    askShow(it, { busy: '', answer: { say: askProblem(t, why) } });
  }
  askForm.addEventListener('submit', (e) => { e.preventDefault(); askSend(); });
  $('[data-ask-try]').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ask-try-one]');
    if (!b) return;
    const it = askAdd(b.textContent, b.lang);
    it.ask = A.TRIES(askExtra())[b.dataset.askTryOne];
    askAnswer(it);
    it.el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  askLog.addEventListener('click', (e) => {
    const it = askList.find((x) => x.el.contains(e.target)), pick = e.target.closest('[data-ask-pick]'), b = e.target.closest('[data-ask-do]');
    if (pick) { askAnswer(it, +pick.dataset.askPick); return; }
    if (!b) return;
    const { go, type, inputs, lump, guide } = it.answer.actions[b.dataset.askDo];
    if (lump) {
      if (it.loans !== JSON.stringify(getInputs('portfolio').loans)) { toast('Your loans have changed since then. Ask again.', 4000); return; }
      const el = $$('[data-loan]', pfLoans)[lump.loan];
      addLump($('[data-lumps]', el), lump); $('[data-more]', el).open = true;
      pfRelabel(); run('portfolio'); showTab('portfolio');
      el.scrollIntoView({ block: 'start', behavior: 'instant' });
      toast('Added to My loans');
    } else if (type) {
      clearForm(type); setEditing(type, null); applyInputs(type, inputs); run(type); showTab(type);
      window.scrollTo({ top: 0 });
    } else if (guide != null) {
      showTab('guide');
      $$('.guide-sec', $('#guide'))[guide].scrollIntoView({ block: 'start', behavior: 'instant' });
    } else openPage(go);
  });

  const savedOne = (where, id) => (where === 'cloud' ? account.find(id) : listOf(where).find((x) => x.id === id));
  function renderSaved() { renderCloud(); renderLocal(); }
  function savedItemHtml(s, where) {
    const open = Object.values(editing).some((d) => d.where === where && d.id === s.id);
    const updated = s.at || s.updated_at || s.updated || s.created_at || s.created;
    return `
      <div class="saved-item" data-where="${where}" data-id="${escapeHtml(s.id)}">
        <div>
          <p class="saved-name">${escapeHtml(s.name)}${open ? ' <span class="pill alt">open</span>' : ''}${s.pending ? ` <span class="pill warn">${pendingText(s)}</span>` : ''}</p>
          <p class="saved-meta"><span class="pill">${escapeHtml(calcs[s.type]?.title || s.type)}</span> ${escapeHtml(s.summary || '')}${updated ? ` · ${fmtWhen(updated)}` : ''}</p>
          ${s.error ? `<p class="saved-meta saved-error">${escapeHtml(s.error)}</p>` : ''}
        </div>
        <div class="saved-actions">
          <button class="btn small" data-open>Open</button>
          <button class="btn ghost small" data-rename>Rename</button>
          ${where !== 'cloud' && signedIn() ? '<button class="btn ghost small" data-move>Move to account</button>' : ''}
          <button class="btn ghost small" data-del>Delete</button>
        </div>
      </div>`;
  }
  function renderLocal() {
    const tab = listOf('tab'), dev = listOf('device');
    $('#tabCard').hidden = !Cloud.enabled || (!tab.length && !isGuest());
    setHtml($('#tabList'), tab.length
      ? tab.map((s) => savedItemHtml(s, 'tab')).join('')
      : `<p class="empty">${GUEST.none}</p>`);
    $('#deviceCard').hidden = Cloud.enabled && !dev.length;
    $('[data-local-intro]').textContent = Cloud.enabled
      ? (signedIn() ? 'Saved in this browser before accounts were available. Move them to your account to keep them safe.' : 'Saved in this browser before accounts were available. Sign in to move them to your account.')
      : 'Saved in this browser only. Use “Copy link” on any calculator to share or move a calculation to another device.';
    setHtml($('#savedList'), dev.length
      ? dev.map((s) => savedItemHtml(s, 'device')).join('')
      : '<p class="empty">No saved calculations yet. Use the <b>Save</b> button on any calculator.</p>');
  }
  function renderCloud() {
    const card = $('#cloudCard');
    card.hidden = !Cloud.enabled;
    if (!Cloud.enabled) return;
    const intro = $('[data-cloud-intro]', card), el = $('#cloudList'), note = $('#cloudNote');
    $('#cloudRefresh').hidden = !signedIn();
    if (!signedIn()) {
      const left = account.left();
      note.hidden = !left;
      setText(note, left ? `${changes(left)} waiting ${here} for your account. Sign in again to send ${left > 1 ? 'them' : 'it'}.` : '');
      setText(intro, Cloud.ready ? 'Keep your calculations safe in a free account, then open and change them on any device.' : '');
      setHtml(el, Cloud.ready ? '<p class="auth-row"><button type="button" class="btn" data-signin="signup">Create free account</button><button type="button" class="btn ghost" data-signin="signin">Sign in</button></p>' : '<p class="empty">Loading…</p>');
      return;
    }
    const { list, waiting, problem } = account;
    setText(intro, `Signed in as ${Cloud.user.email}.`);
    note.hidden = !problem;
    setText(note, !problem ? '' : `${problem} ${waiting ? `${changes(waiting)} waiting ${here} and will sync by ${waiting > 1 ? 'themselves' : 'itself'}.` : list ? `These are the copies kept ${here}.` : 'Your calculations appear here once you’re online.'}`);
    if (!list) setHtml(el, problem ? '' : '<p class="empty">Loading your calculations…</p>');
    else setHtml(el, list.map((s) => savedItemHtml(s, 'cloud')).join('') || '<p class="empty">Nothing in your account yet. Use the <b>Save</b> button on any calculator.</p>');
  }
  const changes = (n) => (n === 1 ? '1 change is' : `${n} changes are`);
  $('#cloudRefresh').addEventListener('click', (e) => guarded([e.currentTarget], () => account.retry()));

  $('#panel-saved').addEventListener('click', (e) => {
    const si = e.target.closest('[data-signin]');
    if (si) { openAuth(si.dataset.signin); return; }
    const itemEl = e.target.closest('.saved-item');
    if (!itemEl) return;
    const { where, id } = itemEl.dataset;
    const s = savedOne(where, id);
    if (!s || !calcs[s.type]) return;

    if (e.target.closest('[data-open]')) {
      openSaved(s, where);
    } else if (e.target.closest('[data-rename]')) {
      renameSaved(where, id, s.name);
    } else if (e.target.closest('[data-move]')) {
      if (!moveToAccount(s, where)) return;
      account.sync();
      toast(`Moved “${s.name}” to your account`);
      renderSaved();
    } else if (e.target.closest('[data-del]')) {
      if (!confirm(`Delete “${s.name}”${where === 'cloud' ? ' from your account' : ''}? This can’t be undone.`)) return;
      if (where === 'cloud') { account.remove(id); account.sync(); }
      else setList(where, listOf(where).filter((x) => x.id !== id));
      eachOpen(where, id, () => null);
      toast('Deleted');
      renderSaved();
    }
  });

  // Guests with temporary saves get the browser's "Leave site?" check before closing the tab.
  window.addEventListener('beforeunload', (e) => {
    if (!isApp && isGuest() && listOf('tab').length) { e.preventDefault(); e.returnValue = ''; }
  });

  /* ------------------------------ Account: sign in / sign up ------------------------------ */
  const dlg = $('#authDialog');
  const authForm = $('#authForm');
  const accountBtn = $('#accountBtn');
  let authMode = 'signin';
  let pendingEmail = '';
  const AUTH_MODES = {
    signin: { title: 'Sign in', intro: 'Keep calculations in your account and open them on any device.', fields: ['email', 'password'], submit: 'Sign in', links: ['signup', 'forgot'] },
    signup: { title: 'Create an account', intro: 'Use your email and choose a password. We’ll email you a link to confirm your address.', fields: ['email', 'password', 'pwhint', 'confirm'], submit: 'Create account', links: ['signin'] },
    forgot: { title: 'Reset your password', intro: 'Enter your email and we’ll send you a link to choose a new password.', fields: ['email'], submit: 'Send reset link', links: ['signin'] },
    reset: { title: 'Choose a new password', intro: 'Enter a new password for your account.', fields: ['password', 'pwhint', 'confirm'], submit: 'Save new password', links: [] },
    change: { title: 'Change password', intro: 'Enter a new password for your account.', fields: ['password', 'pwhint', 'confirm'], submit: 'Save new password', links: [] },
    account: { title: 'Your account', intro: 'Your saved calculations are under Saved, in the menu.', fields: ['account'], submit: null, links: [] },
  };
  /** Message at the top of the sign-in dialog, with optional buttons: actions = [{ label, run, primary }]. */
  function authMsg(text, kind, actions = []) {
    const el = $('[data-auth-msg]', dlg);
    el.hidden = !text;
    el.className = `notice${kind ? ` ${kind}` : ''}`;
    el.textContent = text || '';
    if (actions.length) {
      const row = document.createElement('div');
      row.className = 'auth-msg-actions';
      for (const a of actions) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = a.primary ? 'btn small' : 'btn ghost small';
        b.textContent = a.label;
        b.addEventListener('click', () => a.run(b));
        row.appendChild(b);
      }
      el.appendChild(row);
    }
  }
  /** Sign-up with an email that already has an account: say so, and offer sign-in or a reset link. */
  function accountExists(email) {
    setAuthMode('signin');
    $('#auth-email').value = email;
    authMsg(`An account with ${email} already exists. Sign in with your password, or if you’ve forgotten it, we can email you a link to reset it.`, 'warn', [
      { label: 'Email me a reset link', primary: true, run: async (b) => {
        const ok = await guarded([b], () => Cloud.sendPasswordReset(email));
        if (ok) authMsg(`We sent a password reset link to ${email}. Open it to choose a new password, then you’re signed in.`, 'ok');
      } },
      { label: 'I remember it', run: () => $('#auth-pw').focus() },
    ]);
    $('#auth-pw').focus();
  }
  function setAuthMode(mode, msg, kind) {
    authMode = mode;
    const m = AUTH_MODES[mode];
    $('#authTitle').textContent = m.title;
    $('[data-auth-intro]', dlg).textContent = m.intro;
    for (const f of $$('[data-f]', dlg)) f.hidden = !m.fields.includes(f.dataset.f);
    authForm.hidden = !m.submit;
    $('[data-auth-submit]', dlg).textContent = m.submit || '';
    for (const b of $$('.auth-links [data-mode]', dlg)) b.hidden = !m.links.includes(b.dataset.mode);
    $('[data-auth-resend]', dlg).hidden = true;
    $('#auth-pw').setAttribute('autocomplete', mode === 'signin' ? 'current-password' : 'new-password');
    $('#auth-pw').value = ''; $('#auth-pw2').value = '';
    hidePasswords();
    $('[data-auth-email]', dlg).textContent = Cloud.user?.email || '';
    authMsg(msg, kind);
  }
  function openAuth(mode, msg, kind) {
    if (!Cloud.enabled) return;
    setAuthMode(mode, msg, kind);
    if (!dlg.open) dlg.showModal();
    const first = $$('input', dlg).find((i) => !i.closest('[hidden]') && !i.value) || $$('input', dlg).find((i) => !i.closest('[hidden]'));
    (first || $('[data-auth-close]', dlg)).focus();
  }
  $('[data-auth-close]', dlg).addEventListener('click', () => dlg.close());
  for (const b of $$('[data-mode]', dlg)) b.addEventListener('click', () => openAuth(b.dataset.mode));
  $('[data-auth-resend]', dlg).addEventListener('click', async (e) => {
    const email = pendingEmail || $('#auth-email').value.trim();
    if (!email) return;
    const ok = await guarded([e.currentTarget], () => Cloud.resendConfirmation(email));
    if (ok) authMsg(`We sent a new confirmation link to ${email}.`, 'ok');
  });
  $('[data-auth-signout]', dlg).addEventListener('click', async (e) => {
    const n = account.waiting + account.refused.length;
    if (n && !confirm(`${changes(n)} not in your account yet. Signing out now deletes ${n > 1 ? 'them' : 'it'}. Sign out anyway?`)) return;
    account.forget();
    const ok = await guarded([e.currentTarget], () => Cloud.signOut());
    if (ok) { dlg.close(); toast('Signed out'); }
  });
  authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#auth-email').value.trim();
    const pw = $('#auth-pw').value, pw2 = $('#auth-pw2').value;
    const mode = authMode;
    if (['signin', 'signup', 'forgot'].includes(mode) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return authMsg('Enter a valid email address.', 'error');
    if (mode !== 'forgot') {
      if (!pw) return authMsg('Enter your password.', 'error');
      if (mode !== 'signin' && pw.length < 8) return authMsg('Use at least 8 characters for your password.', 'error');
      if (mode !== 'signin' && pw !== pw2) return authMsg('The two passwords don’t match.', 'error');
    }
    const btn = $('[data-auth-submit]', dlg);
    btn.disabled = true;
    try {
      if (mode === 'signin') {
        await Cloud.signIn(email, pw);
        dlg.close(); toast('Signed in');
      } else if (mode === 'signup') {
        const r = await Cloud.signUp(email, pw);
        if (r.exists) accountExists(email);
        else if (r.signedIn) { dlg.close(); toast('Account created. You’re signed in.'); }
        else {
          pendingEmail = email;
          setAuthMode('signin', `Almost done: we sent a confirmation link to ${email}. Open it to activate your account, then sign in here.`, 'ok');
          $('#auth-email').value = email;
          $('[data-auth-resend]', dlg).hidden = false;
        }
      } else if (mode === 'forgot') {
        await Cloud.sendPasswordReset(email);
        setAuthMode('signin', `If there’s an account for ${email}, a password reset link is on its way.`, 'ok');
        $('#auth-email').value = email;
      } else {
        await Cloud.setPassword(pw);
        dlg.close(); toast('Password updated');
      }
    } catch (err) {
      authMsg(err.message, 'error');
      if (/confirm your email/i.test(err.message)) { pendingEmail = email; $('[data-auth-resend]', dlg).hidden = false; }
    } finally {
      btn.disabled = false;
    }
  });

  for (const eye of $$('[data-eye]', dlg)) {
    eye.addEventListener('click', () => {
      const input = eye.parentElement.querySelector('input');
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      eye.setAttribute('aria-pressed', String(show));
      eye.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      eye.querySelector('.eye-slash').toggleAttribute('hidden', !show);
      input.focus();
    });
  }
  function hidePasswords() {
    for (const eye of $$('[data-eye]', dlg)) {
      eye.parentElement.querySelector('input').type = 'password';
      eye.setAttribute('aria-pressed', 'false');
      eye.setAttribute('aria-label', 'Show password');
      eye.querySelector('.eye-slash').setAttribute('hidden', '');
    }
  }
  dlg.addEventListener('close', hidePasswords);

  function updateAccountBtn() {
    accountBtn.hidden = !Cloud.enabled;
    const u = Cloud.user;
    accountBtn.classList.toggle('signed-in', !!u);
    if (u) accountBtn.innerHTML = `<span class="avatar" aria-hidden="true">${escapeHtml((u.email || '?')[0].toUpperCase())}</span><span class="account-email">${escapeHtml(u.email)}</span>`;
    else accountBtn.textContent = 'Sign in';
    accountBtn.title = u ? `Signed in as ${u.email}` : 'Sign in or create an account';
    if (u) accountBtn.setAttribute('aria-label', accountBtn.title); else accountBtn.removeAttribute('aria-label');
    // Guests see a clear banner; signed-in users don't.
    $('#guestBar').hidden = !(Cloud.enabled && Cloud.ready && !u);
    updateAllDocbars();
  }
  for (const b of $$('[data-guest]')) b.addEventListener('click', () => openAuth(b.dataset.guest));
  accountBtn.addEventListener('click', () => { closeMenu(); openAuth(signedIn() ? 'account' : 'signin'); });

  let lastUserId = null;
  let welcomed = false;
  Cloud.onChange((event, user) => {
    const uid = user?.id ?? null, changed = uid !== lastUserId;
    if (changed) {
      if (lastUserId) {
        const left = account.release(); // nothing to do if they signed out themselves
        if (left) toast(`You’ve been signed out. ${changes(left)} waiting ${here}. Sign in again to send ${left > 1 ? 'them' : 'it'}.`, 6000);
      }
      account.use(uid);
      // Calculations opened from another account (or after signing out) can't be saved back.
      for (const [type, doc] of Object.entries(editing)) if (doc.where === 'cloud' && (!uid || (doc.uid && doc.uid !== uid))) setEditing(type, null);
      lastUserId = uid;
    }
    updateAccountBtn();
    if (user) { moveTabSavesToAccount(); askAccount(changed); }
    tourSync();
    if (event === 'PASSWORD_RECOVERY') openAuth('reset');
    else if (event === 'SIGNED_IN' && user && Cloud.fromLink.type === 'signup' && !welcomed) { welcomed = true; toast('Email confirmed. You’re signed in.', 3500); }
    if (savedTabOpen()) renderSaved();
    dashSoon();
  });
  window.addEventListener('online', () => askAccount(true));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) askAccount(); });
  window.addEventListener('storage', (e) => { if (account.owns(e.key)) accountChanged(); }); // another tab
  updateAccountBtn();
  if (Cloud.fromLink.error) openAuth('signin', `That link didn’t work (${Cloud.fromLink.error}). Links expire after a while; request a new one below.`, 'error');
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  async function copyLink(type) {
    const data = getInputs(type);
    return copyUrl(`${window.pageUrl}#c=${type}&d=${encodeURIComponent(JSON.stringify(data))}`);
  }
  async function copyUrl(url) {
    try { if (!await Native?.copy(url)) await navigator.clipboard.writeText(url); toast('Link copied'); }
    catch { prompt('Copy this link:', url); }
  }

  let toastTimer;
  function toast(msg, ms = 1800) {
    const t = $('#toast');
    // An open window covers everything opened before it, so open this again each time to be on top.
    t.togglePopover?.(false); t.togglePopover?.(true);
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }

  /* ------------------------------ Guide (English / ગુજરાતી / हिन्दी) ------------------------------ */
  function renderGuideLang(lang) {
    if (!window.Guide) return;
    const g = window.Guide.renderGuide(lang, { ask: !!askUrl });
    const art = $('#guide');
    art.lang = lang;
    $('[data-g="title"]', art).textContent = g.title;
    $('#guideBody').innerHTML = g.html;
    for (const r of $$('input[name="guide-lang"]')) r.checked = r.value === lang;
    store.set('cic.guideLang', lang);
  }
  for (const r of $$('input[name="guide-lang"]')) r.addEventListener('change', () => renderGuideLang(r.value));
  const navLang = (navigator.language || 'en').slice(0, 2);
  renderGuideLang(store.get('cic.guideLang', ['gu', 'hi'].includes(navLang) ? navLang : 'en'));

  /* ------------------------------ Get the app ------------------------------ */
  const appsPanel = $('#panel-apps');
  if (Native) $('[data-tab="apps"]', menu).hidden = $('#appsLink').hidden = true; // it is here already
  const mine = /Android/.test(ua) ? 'android'
    : /iPhone|iPod|iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'iphone' : null; // an iPad says it is a Mac
  if (mine) {
    $('.apps-phones', appsPanel).prepend($(`[data-phone="${mine}"]`, appsPanel));
    $('[data-apps-send] p', appsPanel).firstChild.textContent = 'Send this page to someone:';
  }
  const appsUrl = `${window.pageUrl}#apps`;
  $('[data-apps-url]', appsPanel).textContent = appsUrl.replace(/^https?:\/\//, '');
  $('[data-apps-copy]', appsPanel).addEventListener('click', () => copyUrl(appsUrl));
  /** Whether the address asks for this page (…/#apps). Used once, so a refresh keeps the page that is open. */
  function appsAsked() {
    if (Native || location.hash !== '#apps') return false;
    history.replaceState(null, '', location.pathname + location.search);
    return true;
  }
  window.addEventListener('hashchange', () => { if (appsAsked()) { showTab('apps'); window.scrollTo({ top: 0, behavior: 'instant' }); } });

  /* ------------------------------ Tour ------------------------------ */
  // 'cic.tour': 'new' until the tour is finished or skipped, then 'done'. Signed in, 'done' is also
  // kept on the account, so it isn't offered again on another device. The ? button always starts it.
  if (store.get('cic.tour', null) == null) store.set('cic.tour', store.get('cic.last.portfolio', null) ? 'done' : 'new');
  let tourHold = !!(Cloud.fromLink.type || Cloud.fromLink.error || tabStore.get('cic.linked', false));
  let tourOffered = false; // once per visit, or again after signing in
  let tourPushed = null; // user id 'done' was sent for, so a failed save isn't retried in a loop
  function tourStart(welcome) {
    if (!window.Tour || window.Tour.open) return;
    closeMenu();
    const back = openTab, backView = openView, y = window.scrollY;
    const wasHidden = root.classList.contains('menu-off');
    window.Tour.start({
      welcome,
      lang: store.get('cic.guideLang', 'en'),
      showTab: (name, view) => { if (view) showView(view, false); showTab(name, false); },
      showMenu(on) {
        root.classList.toggle('menu-still', on); // no sliding, so the highlight lands on it
        const show = on || (menuBeside.matches && !wasHidden);
        if (show !== menuShown()) setMenu(show, false);
      },
      onLang: renderGuideLang,
      onSignIn: welcome && isGuest() ? () => openAuth('signin') : null,
      onEnd(how) {
        showView(backView);
        showTab(back);
        window.scrollTo({ top: y, behavior: 'instant' });
        if (how === 'later') return;
        store.set('cic.tour', 'done');
        tourSync();
        if (how === 'skipped') toast('Tour skipped. Take it any time from the ☰ menu.', 4000);
      },
    });
  }
  /** Offer the tour to someone new, unless they came for something else or a dialog is open. */
  function tourOffer() {
    if (tourHold || tourOffered || store.get('cic.tour', 'new') === 'done' || document.querySelector('dialog[open]')) return;
    tourOffered = true;
    tourStart(true);
  }
  function tourSync() {
    if (signedIn()) {
      const seen = Cloud.user.user_metadata?.tour === 'done';
      if (seen && store.get('cic.tour', null) !== 'done') {
        store.set('cic.tour', 'done');
        window.Tour?.close('later'); // offered before the account was known
      } else if (!seen && store.get('cic.tour', null) === 'done' && tourPushed !== Cloud.user.id) {
        tourPushed = Cloud.user.id;
        Cloud.setTourDone().catch((e) => console.warn('Tour state not saved to the account:', e.message));
      }
    }
    if (Cloud.ready) tourOffer();
  }
  dlg.addEventListener('close', () => { if (signedIn()) { tourOffered = false; tourSync(); } });
  for (const id of ['#tourBtn', '#guideTour']) $(id).addEventListener('click', () => tourStart(false));

  /* ------------------------------ Init ------------------------------ */
  const setExamples = (inr) => { pfSet(pfDefaults(inr)); stSet(stDefaults(inr)); setInputs($('#form-goal'), gpDefaults(inr)); setInputs($('#form-sip'), sipDefaults(inr)); setInputs($('#form-retire'), retireDefaults(inr)); };
  for (const inr of [currency !== 'INR', currency === 'INR']) { setExamples(inr); rememberExamples(); } // ends on the right one
  for (const type of Object.keys(calcs)) applyInputs(type, store.get(`cic.last.${type}`, null));
  $('#pf-month').addEventListener('change', () => run('portfolio'));
  let startTab = tabStore.get('cic.tab', store.get('cic.tab', 'dashboard'));
  try {
    const h = new URLSearchParams(location.hash.slice(1));
    const c = h.get('c');
    if (c && calcs[c] && h.get('d')) {
      // Use a shared link once, then drop it from the address: a refresh must keep the page and any changes.
      history.replaceState(null, '', location.pathname + location.search);
      applyInputs(c, JSON.parse(h.get('d')));
      startTab = c; tourHold = true; tabStore.set('cic.linked', true);
    }
  } catch { /* ignore malformed link */ }
  if (appsAsked()) { startTab = 'apps'; tourHold = true; tabStore.set('cic.linked', true); }
  showTheme();
  showView(tabStore.get('cic.view', 'overview'));
  showTab(startTab === 'ask' && !askUrl ? 'dashboard' : startTab);
  refreshAll();
  refreshEchoes();
  // Android's back button: close what is open (the menu too), then go to the Dashboard, then leave the app.
  if (Native) {
    Native.back = () => {
      const open = $$('dialog[open]').at(-1);
      if (open) {
        if (open.matches('.tour')) $('[data-tour="skip"], .btn[data-tour="next"]', open)?.click(); else open.close();
      } else if (closeMenu()) return true;
      else if (openTab !== 'dashboard') { showTab('dashboard'); window.scrollTo({ top: 0 }); } else return false;
      return true;
    };
  }
  if (Cloud.ready) tourOffer(); else setTimeout(tourOffer, 2000); // tourSync offers it sooner, once the account is known

  // The apps have the files inside them, so they need no offline copy.
  if (!Native && 'serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
