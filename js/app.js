/* UI layer: wires forms to the Calc engine, renders results, charts and tables. */
(function () {
  'use strict';
  const { FREQ_LABEL, LOAN_FREQ, num } = window.Calc;
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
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
  const themeBtn = $('#themeToggle');
  const THEMES = ['auto', 'light', 'dark'];
  const ICONS = {
    auto: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg>',
    light: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    dark: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" fill="currentColor"/></svg>',
  };
  function setThemeIcon(t) {
    themeBtn.innerHTML = ICONS[t] || ICONS.auto;
    themeBtn.title = `Theme: ${t} (click to change)`;
    themeBtn.setAttribute('aria-label', `Theme: ${t}. Click to change`);
  }
  function applyTheme(t) {
    if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
    setThemeIcon(t);
    try { localStorage.setItem('cic.theme', t); } catch { /* blocked */ }
    refreshAll();
  }
  themeBtn.addEventListener('click', () => {
    let cur = 'auto'; try { cur = localStorage.getItem('cic.theme') || 'auto'; } catch { /* blocked */ }
    applyTheme(THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length]);
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => refreshAll());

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
              footer: stacked ? (it) => (it.length > 1 ? `Total: ${money(it.reduce((s, c) => s + (c.parsed.y || 0), 0))}` : '') : undefined,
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
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${name}.csv` });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ------------------------------ Stats ------------------------------ */
  function renderStats(panel, items) {
    $('[data-stats]', panel).innerHTML = items.filter(Boolean).map(([label, value, cls]) =>
      `<div class="stat ${cls || ''}"><span class="stat-label">${label}</span><span class="stat-value">${value}</span></div>`
    ).join('');
  }
  const out = (panel, key, val) => { const el = $(`[data-out="${key}"]`, panel); if (el) el.textContent = val; };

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
  const PF_DEFAULTS = {
    basis: 'act365',
    loans: [
      { name: '', amount: '800000', rate: '8.45', months: '149', start: '2026-11-14', mode: 'emi', prepayMode: 'tenure', lumps: [] },
      { name: '', amount: '1400000', rate: '8.55', months: '149', start: '2026-12-11', mode: 'emi', prepayMode: 'tenure', lumps: [] },
    ],
  };
  /** Series colour for a loan: 8 fixed slots in order; past 8 loans, the 8th slot onward folds into "Other". */
  const loanColorVar = (idx, count) => (count <= 8 ? `--v${idx + 1}` : idx < 7 ? `--v${idx + 1}` : '--v-other');

  let loanUid = 0;
  function addLump(list, v = {}) {
    const row = document.createElement('div');
    row.className = 'list-row lump-row';
    row.innerHTML = `
      <label class="field"><span class="label">Date</span><input type="date" data-r="date" value="${escapeHtml(v.date ?? '')}" /></label>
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
      </details>`;
    for (const k of ['name', 'amount', 'rate', 'months', 'start']) $(`[data-k="${k}"]`, el).value = v[k] ?? '';
    $(`[data-k="prepayMode"]`, el).value = v.prepayMode === 'emi' ? 'emi' : 'tenure';
    $(`[data-k="rateMode"]`, el).value = v.rateMode === 'tenure' ? 'tenure' : 'emi';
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
      const bits = [nLumps && `${nLumps} prepayment${nLumps > 1 ? 's' : ''}`, nRates && `${nRates} rate change${nRates > 1 ? 's' : ''}`].filter(Boolean);
      $('[data-more-count]', el).textContent = bits.length ? `(${bits.join(', ')})` : '';
      echoFor($('[data-k="amount"]', el));
    });
  }
  function pfGather() {
    return {
      basis: $('#pf-basis').value,
      loans: $$('[data-loan]', pfLoans).map((el) => {
        const o = {};
        for (const k of ['name', 'amount', 'rate', 'months', 'start', 'prepayMode', 'rateMode']) o[k] = $(`[data-k="${k}"]`, el).value;
        o.mode = $('input[data-k="mode"]:checked', el)?.value || 'emi';
        o.lumps = $$('.lump-row', el).map((r) => ({ date: $('[data-r="date"]', r).value, amount: $('[data-r="amount"]', r).value }))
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
    const loans = Array.isArray(data.loans) && data.loans.length ? data.loans : PF_DEFAULTS.loans;
    for (const l of loans) addLoan(l);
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
      renderStats(panel, []); $('[data-compare]', panel).innerHTML = ''; renderTable(panel, [], []); out(panel, 'tableNote', '');
      for (const id of ['chart-pf-pay', 'chart-pf-bal', 'chart-pf-cmpint', 'chart-pf-cmpbal']) destroyChart(id);
      return { summary: 'No valid loans' };
    }

    // Hero: the next payment on or after today (or the first one, if all loans start later).
    const today = todayNum();
    const next = S.rows.find((r) => r.due >= today) || S.rows.at(-1);
    const active = next.per.filter(Boolean).length;
    out(panel, 'heroLabel', `Due ${fmtDate(next.due)}`);
    out(panel, 'hero', money(next.payment));
    out(panel, 'heroSub', `Interest ${money(next.interest)} + principal ${money(next.principal)} · for ${fmtMonth(next.month)} · ${active} loan${active === 1 ? '' : 's'}`);

    // Stats
    const hasLumps = inp.loans.some((l) => l.lumps.length);
    const saved = hasLumps ? C.portfolio({ ...inp, loans: inp.loans.map((l) => ({ ...l, lumps: [] })) }).selected.totalInterest - S.totalInterest : 0;
    const todayRow = C.portfolioDays(pf, monthOf(today)).find((d) => d.day === today);
    renderStats(panel, [
      ['Total borrowed', money(pf.totalBorrowed)],
      ['Total interest', money(S.totalInterest), 'neg'],
      ['Total paid', money(S.totalPaid + S.totalPrepaid)],
      S.totalPrepaid > 0 && ['Prepayments', money(S.totalPrepaid), 'pos'],
      saved > 0.005 && ['Interest saved by prepaying', money(saved), 'pos'],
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
        <span class="cmp-small">Total interest <b>${total}</b></span>
        ${extra ? `<span class="cmp-small">${extra}</span>` : ''}
      </div>`;
    const cards = valid.map((l) => {
      const sel = l.selected, io = l.io, em = l.emi;
      const first = sel.periods[0];
      const ioMonth = sel.dailyInterest * 31;
      const balloon = io.periods.at(-1)?.principal ?? 0;
      tot.daily += sel.dailyInterest; tot.ioMonth += ioMonth; tot.io += io.totalInterest; tot.emiPay += em.firstEmi; tot.emi += em.totalInterest;
      const chg = em.emiChanges[0];
      const emiNote = chg
        ? `a month, ${money(chg.emi)} from ${fmtDate(chg.due)}${em.emiChanges.length > 1 ? ` (+${em.emiChanges.length - 1} more changes)` : ''}`
        : `a month for ${em.months} months`;
      const rateTxt = [`${sel.rate}%`, ...sel.rateChanges.map((c) => `${c.rate}% from ${fmtDate(c.d)}`)].join(' → ');
      const saves = io.totalInterest - em.totalInterest;
      return `
        <div class="cmp-card">
          <div class="cmp-head">
            <span class="cmp-name"><span class="swatch" style="background:${color(l)}"></span>${escapeHtml(l.name)}</span>
            <span class="cmp-meta">${money(sel.amount)} · ${rateTxt} · from ${fmtDate(sel.start)}</span>
          </div>
          <div class="cmp-opts">
            ${opt('Interest only', sel.mode === 'io', money(ioMonth), `a month (31 days at ${sel.rate}%)`, money(io.totalInterest), `+ ${money(balloon)} principal at the end`)}
            ${opt('Principal + interest (EMI)', sel.mode === 'emi', money(em.firstEmi), emiNote, money(em.totalInterest), `Paid off ${fmtDate(em.endDue)}`)}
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

    // Chart 1: what is paid on each 1st (as chosen), stacked.
    const labels = S.rows.map((r) => fmtShort(r.due));
    const dueTitle = (rows) => (i) => (rows[i] ? `Due ${fmtDate(rows[i].due)} · for ${fmtMonth(rows[i].month)}` : '');
    const bar = (label, data, cssName) => ({ label, data, backgroundColor: cssVar(cssName), borderWidth: 0, categoryPercentage: 0.92, barPercentage: 1, stack: 'pay' });
    const paySets = [bar('Interest', S.rows.map((r) => r.interest), '--v-int'), bar('Principal', S.rows.map((r) => r.principal), '--v-prin')];
    if (S.totalPrepaid > 0) paySets.push(bar('Prepayment', S.rows.map((r) => r.prepaid), '--v-pre'));
    // A balloon (interest-only principal at the end) or a big prepayment would flatten every
    // ordinary month, so cap the scale near the regular payments and list what goes past it.
    const totals = S.rows.map((r) => r.payment + r.prepaid);
    const sorted = [...totals].sort((a, b) => a - b);
    const typical = sorted[Math.floor((sorted.length - 1) * 0.95)] || 0;
    const cap = typical > 0 && sorted.at(-1) > typical * 2.5 ? typical * 1.25 : undefined;
    const over = cap ? S.rows.filter((r, i) => totals[i] > cap) : [];
    out(panel, 'payNote', over.length
      ? `Off the scale: ${over.slice(0, 4).map((r) => `${fmtDate(r.due)} ${money(r.payment + r.prepaid)}${r.prepaid > 0 ? ' (incl. prepayment)' : r.principal > typical ? ' (principal repaid at the end)' : ''}`).join(' · ')}${over.length > 4 ? ` and ${over.length - 4} more` : ''}. Hover a bar for its full amount.`
      : 'Interest and principal due on each 1st, for the loans as you set them up.');
    drawChart('chart-pf-pay', labels, paySets, { type: 'bar', stacked: true, xTitle: 'Payment date', tipTitle: dueTitle(S.rows), maxTicks: 12, yMax: cap });

    // Chart 2: principal still owed, one band per loan (as chosen).
    const surface = cssVar('--surface');
    const series = pf.loans.length <= 8
      ? valid.map((l) => ({ label: l.name, idxs: [l.idx], color: color(l) }))
      : [...valid.filter((l) => l.idx < 7).map((l) => ({ label: l.name, idxs: [l.idx], color: color(l) })),
        { label: 'Other loans', idxs: valid.filter((l) => l.idx >= 7).map((l) => l.idx), color: cssVar('--v-other') }];
    drawChart('chart-pf-bal', labels, series.map((sr, i) => ({
      label: sr.label, data: S.rows.map((r) => sr.idxs.reduce((s, x) => s + r.balances[x], 0)),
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
      line('Interest only', carry(pf.io.rows, 'cumInterest', pf.io.totalInterest), ioC, true),
      line('Principal + interest', carry(pf.emi.rows, 'cumInterest', pf.emi.totalInterest), emiC, false),
    ], { xTitle: '', tipTitle: cTitle, maxTicks: 6 });
    drawChart('chart-pf-cmpbal', cLabels, [
      line('Interest only', carry(pf.io.rows, 'balance', 0), ioC, true),
      line('Principal + interest', carry(pf.emi.rows, 'balance', 0), emiC, false),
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
          o[`r${l.idx}`] = p ? p.principal : 0; o[`x${l.idx}`] = p ? p.prepaid : 0; o[`b${l.idx}`] = r.balances[l.idx];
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
          if (p.principal > 0.005) bits.push(`prin ${money(p.principal)}`);
          if (p.prepaid > 0) bits.push(`prepaid ${money(p.prepaid)}`);
          return `${money(p.payment)}<span class="sub">${bits.join(' · ')}</span>`;
        }, [['d', 'days'], ['q', 'rate %'], ['i', 'interest'], ['r', 'principal'], ['x', 'prepaid'], ['b', 'owed after']]),
        { key: 'interest', label: 'Interest', money: true, num: true },
        { key: 'principal', label: 'Principal', money: true, num: true },
        anyPrepaid && { key: 'prepaid', label: 'Prepaid', money: true, num: true },
        { key: 'payment', label: 'Total due', money: true, num: true },
        { key: 'balance', label: 'Owed after', money: true, num: true },
      ].filter(Boolean), rows);
      out(panel, 'tableNote', 'Each row is the payment due on that 1st, for the days of the month before. Under each loan: days charged (split by rate when the rate changed that month), interest and principal.');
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

    return { summary: `${valid.length} loan${valid.length === 1 ? '' : 's'} · ${money(pf.totalBorrowed)} · interest ${money(S.totalInterest)}` };
  }

  /* ------------------------------ Calculators ------------------------------ */
  const calcs = {
    compound: {
      title: 'Savings',
      run(panel, inp) {
        const r = window.Calc.compound(inp);
        out(panel, 'futureValue', money(r.futureValue));
        out(panel, 'heroSub', r.termYears > 0 ? `after ${term(r.termYears)}` : 'Enter a term to see growth');
        renderStats(panel, [
          ['Initial amount', money(r.initial)],
          ['Deposits added', money(r.totalDeposits - Math.max(r.initial, 0)), 'pos'],
          r.totalWithdrawals > 0 && ['Total withdrawals', money(r.totalWithdrawals), 'neg'],
          ['Total interest', money(r.totalInterest), r.totalInterest >= 0 ? 'accent' : 'neg'],
          r.effectiveAnnualRate != null && ['Effective annual rate', pct(r.effectiveAnnualRate, 3)],
          ['Net invested', money(r.futureValue - r.totalInterest)],
        ]);

        const useMonths = r.termYears <= 2;
        const pts = useMonths ? r.months : r.years;
        const labels = ['0', ...pts.map((p) => yearLabel(p.t))];
        drawChart('chart-compound', labels, [
          ds('Contributions', [r.initial, ...pts.map((p) => p.cumNet)], cssVar('--c2'), 'origin'),
          ds('Interest', [0, ...pts.map((p) => p.cumInterest)], cssVar('--c1'), '-1'),
        ], { stacked: true });

        const view = $(`input[name="view-compound"]:checked`).value;
        const rows = view === 'months' ? r.months : r.years;
        const cols = [
          { key: 'period', label: view === 'months' ? 'Month' : 'Year', fmt: (v, row) => (row.partial ? `${v}*` : v) },
          { key: 'deposits', label: 'Deposits', money: true, num: true },
          r.totalWithdrawals > 0 && { key: 'withdrawals', label: 'Withdrawals', money: true, num: true },
          { key: 'interest', label: 'Interest', money: true, num: true },
          { key: 'balance', label: 'Balance', money: true, num: true },
        ].filter(Boolean);
        renderTable(panel, cols, rows, { balance: r.initial });
        return { summary: `${money(r.futureValue)} after ${term(r.termYears)}` };
      },
    },

    loan: {
      title: 'Loan / EMI',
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
          renderStats(panel, []); renderTable(panel, [], []);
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

        const savedInt = plain.totalInterest - sc.totalInterest;
        const savedTime = (plain.periods - sc.periods) / sc.perYear;
        renderStats(panel, [
          s.solved !== 'repayment' && ['Repayment', `${money(sc.repayment)} / ${fw}`],
          sc.ioPayment != null && ['Interest-only repayment', `${money(sc.ioPayment)} / ${fw}`],
          num(s.extra) > 0 && ['Repayment incl. extra', `${money(sc.repayment + num(s.extra))} / ${fw}`],
          ['Total interest', money(sc.totalInterest), 'neg'],
          ['Total repayments', money(sc.totalPaid)],
          ['Paid off in', term(sc.lifeYears)],
          hasExtras && ['Interest saved', money(savedInt), 'pos'],
          hasExtras && ['Time saved', term(Math.max(0, savedTime)), 'pos'],
          sc.fees > 0 && ['Fees & costs', money(sc.fees)],
          sc.fees > 0 && ['Total cost of loan', money(sc.totalCost), 'accent'],
        ]);

        const span = Math.max(sc.years.length, hasExtras ? plain.years.length : 0);
        const src = sc.years.length >= span ? sc.years : plain.years;
        const labels = ['0', ...src.map((y) => yearLabel(y.t))];
        const pad = (arr) => arr.concat(Array(Math.max(0, labels.length - arr.length)).fill(null));
        const sets = [
          ds('Balance', pad([num(s.amount), ...sc.years.map((y) => y.balance)]), cssVar('--c2'), 'origin'),
          ds('Interest paid', pad([0, ...sc.years.map((y) => y.cumInterest)]), cssVar('--c3')),
        ];
        if (hasExtras) {
          sets.push({ ...ds('Without extras', pad([num(s.amount), ...plain.years.map((y) => y.balance)]), cssVar('--muted')), borderDash: [5, 4], borderWidth: 1.5 });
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

    simple: {
      title: 'Simple interest',
      run(panel, inp) {
        const r = window.Calc.simple(inp);
        out(panel, 'hero', money(r.maturity));
        out(panel, 'heroSub', `after ${term(r.termYears)}${num(inp.days) ? ` ${num(inp.days)} days` : ''}`.replace(/ 0 mths (\d+ days)/, ' $1'));
        renderStats(panel, [
          ['Interest earned', money(r.interest), 'accent'],
          ['Principal', money(r.principal)],
          ['Interest per year', money(r.perYear)],
          ['Interest per month', money(r.perMonth)],
          ['Interest per day', money(r.perDay)],
          ['If compounded monthly', money(r.compoundMonthly), 'muted'],
        ]);
        renderTable(panel, [
          { key: 'period', label: 'Year', fmt: (v, row) => (row.partial ? `${v}*` : v) },
          { key: 'interest', label: 'Interest', money: true, num: true },
          { key: 'cumInterest', label: 'Total interest', money: true, num: true },
          { key: 'balance', label: 'Balance', money: true, num: true },
        ], r.years, { balance: r.principal });
        return { summary: `${money(r.maturity)} (interest ${money(r.interest)})` };
      },
    },

    portfolio: {
      title: 'My loans',
      gather: pfGather,
      set: pfSet,
      reset: () => pfSet(PF_DEFAULTS),
      run: pfRun,
    },
  };
  const getInputs = (type) => (calcs[type].gather ? calcs[type].gather() : gather($(`#form-${type}`)));
  const applyInputs = (type, data) => (calcs[type].set ? calcs[type].set(data) : setInputs($(`#form-${type}`), data));

  /* ------------------------------ Wiring ------------------------------ */
  const lastSummary = {};
  function run(type) {
    const panel = document.getElementById(`panel-${type}`);
    const inp = getInputs(type);
    try {
      const res = calcs[type].run(panel, inp);
      lastSummary[type] = res.summary;
    } catch (e) {
      console.error(e);
    }
    store.set(`cic.last.${type}`, inp);
    if (typeof updateDocbar === 'function') updateDocbar(type);
    updateMiniBar();
  }

  /* ------------------------------ Mobile result bar ------------------------------ */
  const mini = $('#miniBar');
  let heroVisible = {};
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    for (const e of entries) heroVisible[e.target.closest('.panel').id] = e.isIntersecting && e.intersectionRatio >= 0.5;
    updateMiniBar();
  }, { rootMargin: '0px 0px -90px 0px', threshold: [0, 0.5, 1] }) : null;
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

  for (const type of Object.keys(calcs)) {
    const panel = document.getElementById(`panel-${type}`);
    const form = $('form', panel);
    let timer;
    form.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => run(type), 150); });
    form.addEventListener('change', () => run(type));
    form.addEventListener('submit', (e) => { e.preventDefault(); run(type); });
    for (const r of $$(`input[name^="view-"]`, panel)) r.addEventListener('change', () => run(type));

    // Action buttons
    $('[data-actions]', panel).insertAdjacentHTML('beforebegin', '<div class="docbar" data-docbar hidden></div>');
    $('[data-docbar]', panel).addEventListener('click', (e) => {
      const act = e.target.closest('[data-doc]')?.dataset.doc;
      const doc = editing[type];
      if (!act || !doc) return;
      if (act === 'close') { setEditing(type, null); toast('Closed. Your inputs are unchanged.'); }
      if (act === 'rename') renameSaved(doc.where, doc.id, doc.name, [e.target]);
      if (act === 'keep') openAuth('signup', `Create a free account to keep “${doc.name}”. It moves into your account as soon as you’re signed in.`, 'ok');
    });
    $('[data-actions]', panel).innerHTML = `
      <button type="button" class="btn" data-act="save">Save</button>
      <button type="button" class="btn ghost" data-act="saveas" hidden>Save as new</button>
      <button type="button" class="btn ghost" data-act="link">Copy link</button>
      ${$('[data-table]', panel) ? '<button type="button" class="btn ghost" data-act="csv">Export CSV</button>' : ''}
      <button type="button" class="btn ghost" data-act="print">Print / PDF</button>
      <button type="button" class="btn ghost" data-act="reset">Reset</button>`;
    $('[data-actions]', panel).addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      if (act === 'save') saveCalc(type);
      if (act === 'saveas') saveCalc(type, { asNew: true });
      if (act === 'link') copyLink(type);
      if (act === 'csv') csvFor(panel, `${type}-schedule`);
      if (act === 'print') window.print();
      if (act === 'reset' && calcs[type].reset) { form.reset(); calcs[type].reset(); run(type); toast('Reset to defaults'); return; }
      if (act === 'reset') { form.reset(); for (const l of $$('[data-list]', form)) l.innerHTML = ''; for (const s of $$('select[data-freq]', form)) s.value = 'monthly'; run(type); toast('Reset to defaults'); }
    });
  }

  /* ------------------------------ Tabs ------------------------------ */
  function showTab(name) {
    for (const b of $$('[role="tab"]')) b.setAttribute('aria-selected', String(b.dataset.tab === name));
    for (const p of $$('[role="tabpanel"]')) p.hidden = p.id !== `panel-${name}`;
    store.set('cic.tab', name);
    if (name === 'saved') renderSaved();
    for (const c of Object.values(charts)) if (c.canvas.closest(`#panel-${name}`)) c.resize();
    if (typeof updateMiniBar === 'function') updateMiniBar();
  }
  for (const b of $$('[role="tab"]')) b.addEventListener('click', () => { showTab(b.dataset.tab); window.scrollTo({ top: 0 }); });

  /* ------------------------------ Save / share ------------------------------ */
  /* ------------------------------ Saving: account, this tab, this device ------------------------------ */
  const Cloud = window.Cloud || { enabled: false, user: null, ready: true, fromLink: {}, onChange() {} };
  const signedIn = () => Cloud.enabled && !!Cloud.user;
  const isGuest = () => Cloud.enabled && !Cloud.user;
  // Where a saved calculation lives:
  //   'cloud'  : the signed-in user's account
  //   'tab'    : a guest save, in sessionStorage, gone when the tab closes (accounts available)
  //   'device' : localStorage (sites without accounts, and saves made before accounts existed)
  const tabStore = {
    get(k, d) { try { const v = sessionStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } },
  };
  const buckets = { tab: tabStore, device: store };
  const listOf = (where) => buckets[where].get('cic.saved', []);
  const setList = (where, list) => buckets[where].set('cic.saved', list);
  const localBucket = () => (Cloud.enabled ? 'tab' : 'device');

  // What each calculator has open: { where, id, name, uid?, saved: inputs JSON when last saved }
  const editing = store.get('cic.editing', {});
  for (const [type, doc] of Object.entries(editing)) {
    if (doc.where === 'local') doc.where = 'device';
    // A guest save from a closed tab is gone: stop editing it.
    if ((doc.where === 'tab' || doc.where === 'device') && !listOf(doc.where).some((x) => x.id === doc.id)) delete editing[type];
  }
  store.set('cic.editing', editing);

  let cloudItems = null; // null until loaded for the signed-in user
  let cloudError = '';
  let cloudLoading = false;
  const inputsJson = (type) => JSON.stringify(getInputs(type));
  const fmtWhen = (t) => new Date(t).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  const savedTabOpen = () => !$('#panel-saved').hidden;
  const WHERE_LABEL = { cloud: 'in your account', tab: 'temporary: this tab only', device: 'on this device' };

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
      saveBtn.textContent = signedIn() ? 'Save to account' : isGuest() ? 'Save (temporary)' : 'Save';
      asNew.hidden = true;
      return;
    }
    const dirty = inputsJson(type) !== doc.saved;
    bar.hidden = false;
    bar.classList.toggle('temp', doc.where === 'tab');
    bar.innerHTML = `
      <div><span class="doc-state">Editing</span> <span class="doc-name">${escapeHtml(doc.name)}</span>
        <span class="doc-state">· ${WHERE_LABEL[doc.where] || ''} ·</span>
        <span class="doc-state${dirty ? ' dirty' : ''}">${dirty ? 'Unsaved changes' : 'All changes saved'}</span></div>
      <div class="doc-actions">
        ${doc.where === 'tab' && isGuest() ? '<button type="button" class="btn small" data-doc="keep">Keep it: create account</button>' : ''}
        <button type="button" class="btn ghost small" data-doc="rename">Rename</button>
        <button type="button" class="btn ghost small" data-doc="close" title="Stop editing; your inputs stay as they are">Close</button>
      </div>`;
    saveBtn.textContent = 'Save changes';
    asNew.hidden = false;
  }
  const updateAllDocbars = () => { for (const t of Object.keys(calcs)) updateDocbar(t); };
  function upsertCloud(row) {
    if (!cloudItems) return;
    cloudItems = [row, ...cloudItems.filter((x) => x.id !== row.id)];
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
      const ok = await guarded($$(`#panel-${type} [data-act^="save"]`), async () => upsertCloud(await Cloud.update(doc.id, { inputs, summary })));
      if (!ok) return;
    } else {
      const list = listOf(doc.where);
      const item = list.find((x) => x.id === doc.id);
      if (!item) { setEditing(type, null); openSaveDialog(type, doc.name); return; } // gone (tab closed / deleted): save again
      Object.assign(item, { inputs, summary, updated: Date.now() });
      setList(doc.where, list);
    }
    setEditing(type, { ...doc, saved: JSON.stringify(inputs) });
    toast(doc.where === 'tab' ? `Saved changes to “${doc.name}” (temporary)` : `Saved changes to “${doc.name}”`);
    if (savedTabOpen()) renderSaved();
  }

  /** Save the current inputs as a new calculation: to the account when signed in, else locally. */
  async function saveNew(type, name) {
    const inputs = getInputs(type);
    const summary = lastSummary[type] || '';
    if (signedIn()) {
      let row;
      const ok = await guarded($$('#saveDialog button'), async () => { row = await Cloud.create({ name, type, inputs, summary }); upsertCloud(row); });
      if (!ok) return false;
      setEditing(type, { where: 'cloud', id: row.id, name, uid: Cloud.user?.id, saved: JSON.stringify(inputs) });
      toast(`Saved “${name}” to your account`);
    } else {
      const where = localBucket();
      const list = listOf(where);
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      list.unshift({ id, name, type, inputs, summary, created: Date.now(), updated: Date.now() });
      setList(where, list);
      setEditing(type, { where, id, name, saved: JSON.stringify(inputs) });
      toast(where === 'tab' ? `Saved “${name}” for this tab only. Create an account to keep it.` : `Saved “${name}”`, where === 'tab' ? 4000 : 1800);
    }
    if (savedTabOpen()) renderSaved();
    return true;
  }

  // Save dialog: asks for a name; guests are warned and offered an account first.
  const saveDlg = $('#saveDialog');
  let saveType = null;
  function openSaveDialog(type, suggestion) {
    saveType = type;
    const guest = isGuest();
    for (const el of $$('[data-guest-only]', saveDlg)) el.hidden = !guest;
    $('[data-save-where]', saveDlg).textContent = signedIn()
      ? `Saved to your account (${Cloud.user.email}). Open it later from Saved, on any device.`
      : guest ? '' : 'Saved in this browser. Open it later from Saved.';
    const submit = $('[data-save-submit]', saveDlg);
    submit.textContent = guest ? 'Save for this tab only' : signedIn() ? 'Save to account' : 'Save';
    submit.className = guest ? 'btn ghost' : 'btn';
    $('#save-name').value = (suggestion || `${calcs[type].title} – ${new Date().toLocaleDateString(locale)}`).slice(0, 120);
    saveDlg.showModal();
    $('#save-name').select();
  }
  const saveName = () => $('#save-name').value.trim().slice(0, 120) || calcs[saveType].title;
  $('[data-save-close]', saveDlg).addEventListener('click', () => saveDlg.close());
  $('#saveForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (await saveNew(saveType, saveName())) saveDlg.close();
  });
  for (const b of $$('[data-save-account]', saveDlg)) {
    b.addEventListener('click', async () => {
      // Keep it in the tab now so nothing is lost; signing in moves it into the account.
      const name = saveName();
      if (!(await saveNew(saveType, name))) return;
      saveDlg.close();
      const intro = b.dataset.saveAccount === 'signup'
        ? `Create a free account to keep “${name}”. It moves into your account as soon as you’re signed in.`
        : `Sign in to keep “${name}”. It moves into your account as soon as you’re signed in.`;
      openAuth(b.dataset.saveAccount, intro, 'ok');
    });
  }

  /** After signing in, move this tab's guest saves into the account so nothing is lost. */
  let moving = false;
  async function moveTabSavesToAccount() {
    if (moving || !signedIn()) return;
    const list = listOf('tab');
    if (!list.length) return;
    moving = true;
    let moved = 0;
    try {
      for (const s of list) {
        try {
          const row = await Cloud.create({ name: s.name, type: s.type, inputs: s.inputs, summary: s.summary });
          upsertCloud(row);
          setList('tab', listOf('tab').filter((x) => x.id !== s.id));
          for (const [type, doc] of Object.entries(editing)) if (doc.where === 'tab' && doc.id === s.id) setEditing(type, { ...doc, where: 'cloud', id: row.id, uid: Cloud.user?.id });
          moved++;
        } catch (e) { console.error(e); toast(`Couldn’t move “${s.name}” to your account: ${e.message}`, 4000); break; }
      }
    } finally { moving = false; }
    if (moved) toast(`Moved ${moved} temporary save${moved > 1 ? 's' : ''} into your account`, 3500);
    if (savedTabOpen()) renderSaved();
  }

  async function renameSaved(where, id, oldName, btns = []) {
    const raw = prompt('New name:', oldName);
    if (raw == null) return;
    const name = raw.trim().slice(0, 120);
    if (!name || name === oldName) return;
    if (where === 'cloud') {
      if (!signedIn()) { openAuth('signin', 'Sign in to rename calculations in your account.', 'ok'); return; }
      const ok = await guarded(btns, async () => upsertCloud(await Cloud.update(id, { name })));
      if (!ok) return;
    } else {
      const list = listOf(where);
      const item = list.find((x) => x.id === id);
      if (!item) return;
      item.name = name; item.updated = Date.now();
      setList(where, list);
    }
    for (const [type, doc] of Object.entries(editing)) if (doc.where === where && doc.id === id) setEditing(type, { ...doc, name });
    toast(`Renamed to “${name}”`);
    if (savedTabOpen()) renderSaved();
  }

  function renderSaved() { renderCloud(); renderLocal(); }
  function savedItemHtml(s, where) {
    const open = Object.values(editing).some((d) => d.where === where && d.id === s.id);
    const updated = s.updated_at || s.updated || s.created_at || s.created;
    return `
      <div class="saved-item" data-where="${where}" data-id="${escapeHtml(s.id)}">
        <div>
          <p class="saved-name">${escapeHtml(s.name)}${open ? ' <span class="pill alt">open</span>' : ''}</p>
          <p class="saved-meta"><span class="pill">${escapeHtml(calcs[s.type]?.title || s.type)}</span> ${escapeHtml(s.summary || '')}${updated ? ` · ${fmtWhen(updated)}` : ''}</p>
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
    $('#tabList').innerHTML = tab.length
      ? tab.map((s) => savedItemHtml(s, 'tab')).join('')
      : '<p class="empty">Nothing saved in this tab yet.</p>';
    $('#deviceCard').hidden = Cloud.enabled && !dev.length;
    $('[data-local-intro]').textContent = Cloud.enabled
      ? (signedIn() ? 'Saved in this browser before accounts were available. Move them to your account to keep them safe.' : 'Saved in this browser before accounts were available. Sign in to move them to your account.')
      : 'Saved in this browser only. Use “Copy link” on any calculator to share or move a calculation to another device.';
    $('#savedList').innerHTML = dev.length
      ? dev.map((s) => savedItemHtml(s, 'device')).join('')
      : '<p class="empty">No saved calculations yet. Use the <b>Save</b> button on any calculator.</p>';
  }
  function renderCloud() {
    const card = $('#cloudCard');
    card.hidden = !Cloud.enabled;
    if (!Cloud.enabled) return;
    const intro = $('[data-cloud-intro]', card), el = $('#cloudList');
    $('#cloudRefresh').hidden = !signedIn();
    if (!Cloud.ready) { intro.textContent = ''; el.innerHTML = '<p class="empty">Loading…</p>'; return; }
    if (!signedIn()) {
      intro.textContent = 'Keep your calculations safe in a free account, then open and change them on any device.';
      el.innerHTML = '<p class="auth-row"><button type="button" class="btn" data-signin="signup">Create free account</button><button type="button" class="btn ghost" data-signin="signin">Sign in</button></p>';
      return;
    }
    intro.textContent = `Signed in as ${Cloud.user.email}.`;
    if (cloudItems === null) { el.innerHTML = '<p class="empty">Loading your calculations…</p>'; loadCloud(); return; }
    if (cloudError) { el.innerHTML = `<div class="notice error">${escapeHtml(cloudError)} <button type="button" class="link" data-retry>Try again</button></div>`; return; }
    el.innerHTML = cloudItems.length
      ? cloudItems.map((s) => savedItemHtml(s, 'cloud')).join('')
      : '<p class="empty">Nothing in your account yet. Use the <b>Save</b> button on any calculator.</p>';
  }
  async function loadCloud() {
    if (cloudLoading || !signedIn()) return;
    cloudLoading = true;
    try { cloudItems = await Cloud.list(); cloudError = ''; }
    catch (e) { cloudItems = []; cloudError = e.message || 'Could not load your calculations.'; }
    finally { cloudLoading = false; if (savedTabOpen()) renderSaved(); }
  }
  $('#cloudRefresh').addEventListener('click', () => { cloudItems = null; renderCloud(); });

  $('#panel-saved').addEventListener('click', async (e) => {
    const si = e.target.closest('[data-signin]');
    if (si) { openAuth(si.dataset.signin); return; }
    if (e.target.closest('[data-retry]')) { cloudItems = null; cloudError = ''; renderCloud(); return; }
    const itemEl = e.target.closest('.saved-item');
    if (!itemEl) return;
    const { where, id } = itemEl.dataset;
    const s = where === 'cloud' ? (cloudItems || []).find((x) => x.id === id) : listOf(where).find((x) => x.id === id);
    if (!s || !calcs[s.type]) return;
    const btns = $$('button', itemEl);

    if (e.target.closest('[data-open]')) {
      applyInputs(s.type, s.inputs);
      run(s.type);
      setEditing(s.type, { where, id: s.id, name: s.name, uid: where === 'cloud' ? Cloud.user?.id : undefined, saved: inputsJson(s.type) });
      showTab(s.type);
      window.scrollTo({ top: 0 });
      toast(`Opened “${s.name}”`);
    } else if (e.target.closest('[data-rename]')) {
      renameSaved(where, id, s.name, btns);
    } else if (e.target.closest('[data-move]')) {
      let row;
      const ok = await guarded(btns, async () => { row = await Cloud.create({ name: s.name, type: s.type, inputs: s.inputs, summary: s.summary }); upsertCloud(row); });
      if (!ok) return;
      setList(where, listOf(where).filter((x) => x.id !== id));
      for (const [type, doc] of Object.entries(editing)) if (doc.where === where && doc.id === id) setEditing(type, { ...doc, where: 'cloud', id: row.id, uid: Cloud.user?.id });
      toast(`Moved “${s.name}” to your account`);
      renderSaved();
    } else if (e.target.closest('[data-del]')) {
      if (!confirm(`Delete “${s.name}”${where === 'cloud' ? ' from your account' : ''}? This can’t be undone.`)) return;
      if (where === 'cloud') {
        const ok = await guarded(btns, () => Cloud.remove(id));
        if (!ok) return;
        cloudItems = (cloudItems || []).filter((x) => x.id !== id);
      } else {
        setList(where, listOf(where).filter((x) => x.id !== id));
      }
      for (const [type, doc] of Object.entries(editing)) if (doc.where === where && doc.id === id) setEditing(type, null);
      toast('Deleted');
      renderSaved();
    }
  });

  // Guests with temporary saves get the browser's "Leave site?" check before closing the tab.
  window.addEventListener('beforeunload', (e) => {
    if (isGuest() && listOf('tab').length) { e.preventDefault(); e.returnValue = ''; }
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
    account: { title: 'Your account', intro: 'Your saved calculations are in the Saved tab.', fields: ['account'], submit: null, links: [] },
  };
  function authMsg(text, kind) {
    const el = $('[data-auth-msg]', dlg);
    el.hidden = !text;
    el.className = `notice${kind ? ` ${kind}` : ''}`;
    el.textContent = text || '';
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
        if (r.signedIn) { dlg.close(); toast('Account created. You’re signed in.'); }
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
    if (u) accountBtn.innerHTML = `<span class="avatar" aria-hidden="true">${escapeHtml((u.email || '?')[0].toUpperCase())}</span>${escapeHtml(u.email)}`;
    else accountBtn.textContent = 'Sign in';
    accountBtn.title = u ? `Signed in as ${u.email}` : 'Sign in or create an account';
    // Guests see a clear banner; signed-in users don't.
    $('#guestBar').hidden = !(Cloud.enabled && Cloud.ready && !u);
    updateAllDocbars();
  }
  for (const b of $$('[data-guest]')) b.addEventListener('click', () => openAuth(b.dataset.guest));
  accountBtn.addEventListener('click', () => openAuth(signedIn() ? 'account' : 'signin'));

  let lastUserId = null;
  let welcomed = false;
  Cloud.onChange((event, user) => {
    const uid = user?.id ?? null;
    if (uid !== lastUserId) {
      cloudItems = null; cloudError = '';
      // Calculations opened from another account (or after signing out) can't be saved back.
      for (const [type, doc] of Object.entries(editing)) if (doc.where === 'cloud' && (!uid || (doc.uid && doc.uid !== uid))) setEditing(type, null);
      lastUserId = uid;
    }
    updateAccountBtn();
    if (user) moveTabSavesToAccount();
    if (event === 'PASSWORD_RECOVERY') openAuth('reset');
    else if (event === 'SIGNED_IN' && user && Cloud.fromLink.type === 'signup' && !welcomed) { welcomed = true; toast('Email confirmed. You’re signed in.', 3500); }
    if (savedTabOpen()) renderSaved();
  });
  updateAccountBtn();
  if (Cloud.fromLink.error) openAuth('signin', `That link didn’t work (${Cloud.fromLink.error}). Links expire after a while; request a new one below.`, 'error');
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  async function copyLink(type) {
    const data = getInputs(type);
    const url = `${location.origin}${location.pathname}#c=${type}&d=${encodeURIComponent(JSON.stringify(data))}`;
    history.replaceState(null, '', url);
    try { await navigator.clipboard.writeText(url); toast('Link copied'); }
    catch { prompt('Copy this link:', url); }
  }

  let toastTimer;
  function toast(msg, ms = 1800) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }

  /* ------------------------------ Guide (English / ગુજરાતી / हिन्दी) ------------------------------ */
  function renderGuideLang(lang) {
    if (!window.Guide) return;
    const g = window.Guide.renderGuide(lang);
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

  /* ------------------------------ Init ------------------------------ */
  pfSet(PF_DEFAULTS);
  for (const type of Object.keys(calcs)) applyInputs(type, store.get(`cic.last.${type}`, null));
  $('#pf-month').addEventListener('change', () => run('portfolio'));
  let startTab = store.get('cic.tab', 'portfolio');
  try {
    const h = new URLSearchParams(location.hash.slice(1));
    const c = h.get('c');
    if (c && calcs[c] && h.get('d')) { applyInputs(c, JSON.parse(h.get('d'))); startTab = c; }
  } catch { /* ignore malformed link */ }
  let t0 = null; try { t0 = localStorage.getItem('cic.theme'); } catch { /* blocked */ }
  setThemeIcon(t0 || 'auto');
  showTab(startTab);
  refreshAll();
  refreshEchoes();

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
