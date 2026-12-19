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
    moneyFmt = new Intl.NumberFormat(locale, opts);
    compactFmt = new Intl.NumberFormat(locale, { ...(currency === 'NONE' ? {} : { style: 'currency', currency }), notation: 'compact', maximumFractionDigits: 1 });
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
  curSel.addEventListener('change', () => { currency = curSel.value; store.set('cic.currency', currency); buildFormatters(); refreshAll(); });
  buildFormatters();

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
      `<label class="field"><span class="label">${l}</span><input type="number" step="any" inputmode="decimal" data-k="${k}" value="${values[k] ?? ''}" /></label>`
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
  function drawChart(id, labels, datasets, { stacked = false } = {}) {
    if (!window.Chart) return;
    const canvas = document.getElementById(id);
    if (charts[id]) charts[id].destroy();
    const grid = cssVar('--border'), text = cssVar('--muted');
    charts[id] = new Chart(canvas, {
      type: 'line',
      data: { labels, datasets },
      options: {
        responsive: true, maintainAspectRatio: false, animation: { duration: 250 },
        interaction: { mode: 'index', intersect: false },
        elements: { point: { radius: 0, hoverRadius: 4 }, line: { tension: 0.15, borderWidth: 2 } },
        scales: {
          x: { grid: { display: false }, ticks: { color: text, maxTicksLimit: 10, autoSkip: true }, title: { display: true, text: 'Year', color: text } },
          y: { stacked, grid: { color: grid }, border: { display: false }, ticks: { color: text, callback: (v) => compactFmt.format(v) } },
        },
        plugins: {
          legend: { labels: { color: text, usePointStyle: true, pointStyle: 'rectRounded', boxWidth: 10 } },
          tooltip: { callbacks: { title: (it) => `Year ${it[0].label}`, label: (c) => ` ${c.dataset.label}: ${money(c.parsed.y)}` } },
        },
      },
    });
  }
  function ds(label, data, color, fill) {
    return { label, data, borderColor: color, backgroundColor: color + (fill ? '55' : ''), fill: fill || false };
  }
  const yearLabel = (t) => (Math.abs(t - Math.round(t)) < 1e-6 ? String(Math.round(t)) : t.toFixed(2).replace(/0+$/, ''));

  /* ------------------------------ Tables ------------------------------ */
  function renderTable(panel, cols, rows, opening) {
    const table = $('[data-table]', panel);
    const head = `<thead><tr>${cols.map((c) => `<th${c.num ? ' class="num"' : ''}>${c.label}</th>`).join('')}</tr></thead>`;
    const body = [];
    if (opening) body.push(`<tr class="opening">${cols.map((c, i) => `<td${c.num ? ' class="num"' : ''}>${i === 0 ? 'Start' : (opening[c.key] != null ? fmtCell(c, opening[c.key]) : '')}</td>`).join('')}</tr>`);
    for (const r of rows) body.push(`<tr>${cols.map((c) => `<td${c.num ? ' class="num"' : ''}>${fmtCell(c, r[c.key], r)}</td>`).join('')}</tr>`);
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
    const lines = [t.cols.map((c) => esc(c.label)).join(',')];
    const raw = (c, r) => (c.money ? (Math.round((r[c.key] ?? 0) * 100) / 100).toFixed(2) : (c.csv ? c.csv(r[c.key], r) : r[c.key] ?? ''));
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

  /* ------------------------------ Calculators ------------------------------ */
  const calcs = {
    compound: {
      title: 'Compound interest',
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
      title: 'Loan',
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
  };

  /* ------------------------------ Wiring ------------------------------ */
  const lastSummary = {};
  function run(type) {
    const panel = document.getElementById(`panel-${type}`);
    const form = $('form', panel);
    const inp = gather(form);
    try {
      const res = calcs[type].run(panel, inp);
      lastSummary[type] = res.summary;
    } catch (e) {
      console.error(e);
    }
    store.set(`cic.last.${type}`, gather(form));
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
    $('[data-actions]', panel).innerHTML = `
      <button type="button" class="btn" data-act="save">Save</button>
      <button type="button" class="btn ghost" data-act="link">Copy link</button>
      ${$('[data-table]', panel) ? '<button type="button" class="btn ghost" data-act="csv">Export CSV</button>' : ''}
      <button type="button" class="btn ghost" data-act="print">Print / PDF</button>
      <button type="button" class="btn ghost" data-act="reset">Reset</button>`;
    $('[data-actions]', panel).addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      if (act === 'save') saveCalc(type);
      if (act === 'link') copyLink(type);
      if (act === 'csv') csvFor(panel, `${type}-schedule`);
      if (act === 'print') window.print();
      if (act === 'reset') { form.reset(); for (const l of $$('[data-list]', form)) l.innerHTML = ''; for (const s of $$('select[data-freq]', form)) s.value = 'monthly'; run(type); toast('Reset to defaults'); }
    });
  }

  /* ------------------------------ Tabs ------------------------------ */
  function showTab(name) {
    for (const b of $$('[role="tab"]')) b.setAttribute('aria-selected', String(b.dataset.tab === name));
    for (const p of $$('[role="tabpanel"]')) p.hidden = p.id !== `panel-${name}`;
    store.set('cic.tab', name);
    if (name === 'saved') renderSaved();
    if (charts[`chart-${name}`]) charts[`chart-${name}`].resize();
    if (typeof updateMiniBar === 'function') updateMiniBar();
  }
  for (const b of $$('[role="tab"]')) b.addEventListener('click', () => { showTab(b.dataset.tab); window.scrollTo({ top: 0 }); });

  /* ------------------------------ Save / share ------------------------------ */
  function saveCalc(type) {
    const form = $(`#form-${type}`);
    const name = prompt('Name this calculation:', `${calcs[type].title} – ${new Date().toLocaleDateString(locale)}`);
    if (name == null) return;
    const list = store.get('cic.saved', []);
    list.unshift({ id: Date.now().toString(36), name: name.trim() || calcs[type].title, type, inputs: gather(form), summary: lastSummary[type] || '', created: Date.now() });
    store.set('cic.saved', list);
    toast('Saved');
  }
  function renderSaved() {
    const list = store.get('cic.saved', []);
    const el = $('#savedList');
    if (!list.length) { el.innerHTML = '<p class="empty">No saved calculations yet. Use the <b>Save</b> button on any calculator.</p>'; return; }
    el.innerHTML = list.map((s) => `
      <div class="saved-item" data-id="${s.id}">
        <div>
          <p class="saved-name">${escapeHtml(s.name)}</p>
          <p class="saved-meta"><span class="pill">${calcs[s.type]?.title || s.type}</span> ${escapeHtml(s.summary)} · ${new Date(s.created).toLocaleDateString(locale)}</p>
        </div>
        <div class="saved-actions">
          <button class="btn small" data-open>Open</button>
          <button class="btn ghost small" data-del>Delete</button>
        </div>
      </div>`).join('');
  }
  $('#savedList').addEventListener('click', (e) => {
    const item = e.target.closest('.saved-item'); if (!item) return;
    const list = store.get('cic.saved', []);
    const s = list.find((x) => x.id === item.dataset.id); if (!s) return;
    if (e.target.closest('[data-open]')) { setInputs($(`#form-${s.type}`), s.inputs); run(s.type); showTab(s.type); }
    if (e.target.closest('[data-del]') && confirm(`Delete “${s.name}”?`)) { store.set('cic.saved', list.filter((x) => x.id !== s.id)); renderSaved(); }
  });
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  async function copyLink(type) {
    const data = gather($(`#form-${type}`));
    const url = `${location.origin}${location.pathname}#c=${type}&d=${encodeURIComponent(JSON.stringify(data))}`;
    history.replaceState(null, '', url);
    try { await navigator.clipboard.writeText(url); toast('Link copied'); }
    catch { prompt('Copy this link:', url); }
  }

  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
  }

  /* ------------------------------ Init ------------------------------ */
  for (const type of Object.keys(calcs)) setInputs($(`#form-${type}`), store.get(`cic.last.${type}`, null));
  let startTab = store.get('cic.tab', 'compound');
  try {
    const h = new URLSearchParams(location.hash.slice(1));
    const c = h.get('c');
    if (c && calcs[c] && h.get('d')) { setInputs($(`#form-${c}`), JSON.parse(h.get('d'))); startTab = c; }
  } catch { /* ignore malformed link */ }
  let t0 = null; try { t0 = localStorage.getItem('cic.theme'); } catch { /* blocked */ }
  setThemeIcon(t0 || 'auto');
  showTab(startTab);
  refreshAll();

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
