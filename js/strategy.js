/*
 * Loans + investments strategy engine.
 *
 * Given the loans (from My loans), what the user owns and what money is coming in, it
 * simulates three ways of using spare money, month by month on the 1st:
 *   now    – as now: spare money stays in savings at the "spare cash" rate
 *   plan   – suggested: spare money prepays the costliest loan first (after tax), when that
 *            beats the guaranteed after-tax return on savings; after the loans are gone
 *            (or when prepaying isn't worth it) it is invested like `invest`
 *   invest – invest instead: spare money goes into the market at the expected return
 * compareOrders() runs the plan with the costliest loan first and with the smallest first.
 * Loans use the exact daily-interest engine (Calc.dailyLoan), with prepayments as lump sums.
 * Everything else compounds monthly at after-tax rates. Estimates only.
 */
(function (root) {
  'use strict';
  const Calc = root.Calc || (typeof require !== 'undefined' ? require('./calc.js') : null);
  const { dailyLoan, dayNum, isoDay, ymd, firstOf, nextFirst, balanceAt, num } = Calc;

  const KINDS = {
    savings: { label: 'Savings account / liquid fund', short: 'Savings', tax: 'slab', use: true, fields: ['amount', 'rate'] },
    fd: { label: 'Fixed deposit / CD', short: 'FD / CD', tax: 'slab', use: true, fields: ['amount', 'rate', 'start', 'maturity', 'penalty'] },
    rd: { label: 'Recurring deposit', short: 'RD', tax: 'slab', use: true, fields: ['amount', 'monthly', 'rate', 'maturity'] },
    market: { label: 'Mutual funds / stocks / ETFs', short: 'Market', tax: 'gains', use: false, fields: ['amount', 'rate', 'monthly'] },
    locked: { label: 'Bonds / PPF / NSC / EPF', short: 'Locked', tax: 'slab', use: true, fields: ['amount', 'rate', 'maturity'] },
    lent: { label: 'Money lent to someone', short: 'Lent', tax: 'slab', use: true, fields: ['amount', 'rate', 'maturity', 'sure'] },
    income: { label: 'Money coming in (bonus, refund…)', short: 'Coming in', tax: 'free', use: true, fields: ['amount', 'date', 'repeat'] },
    other: { label: 'Other (gold, property…)', short: 'Other', tax: 'gains', use: false, fields: ['amount', 'rate'] },
  };
  const LOAN_KINDS = { home: 'Home', education: 'Education', car: 'Car', personal: 'Personal', other: 'Other' };

  const mf = (annual) => Math.pow(1 + Math.max(-0.99, annual), 1 / 12) - 1;
  const yearsBetween = (a, b) => (b - a) / 365.25;
  const firstOnOrAfter = (d) => (ymd(d).d === 1 ? d : nextFirst(d));
  const addMonths = (d, n) => { const { y, m } = ymd(d); return firstOf(y, m + n); };

  function plan(s) {
    const basis = s.basis || 'act365';
    const today = dayNum(s.today) || dayNum(new Date().toISOString().slice(0, 10));
    const m0 = firstOnOrAfter(today);
    const tax = { ordinary: Math.max(0, num(s.tax?.ordinary)), gains: Math.max(0, num(s.tax?.gains)) };
    const surplus = Math.max(0, num(s.surplus));
    const every = [1, 3, 6, 12].includes(+s.every) ? +s.every : 3;
    const altAT = num(s.altRate, 6) / 100 * (1 - tax.ordinary);
    const mktAT = num(s.marketRate, 10) / 100 * (1 - tax.gains);
    const order = s.order === 'balance' ? 'balance' : 'rate';

    // Loans
    const loans = (s.loans || []).map((l, idx) => {
      const base = dailyLoan(l, { basis });
      const eff = Number.isFinite(num(s.loanEff?.[idx], NaN)) ? num(s.loanEff[idx]) : num(l.rate);
      return { idx, name: (l.name || '').trim() || `Loan ${idx + 1}`, kind: LOAN_KINDS[l.kind] ? l.kind : 'other', input: l, base, eff };
    });
    const valid = loans.filter((l) => !l.base.error);
    if (!valid.length) return { error: 'Add at least one loan in My loans first.' };
    const live = valid.filter((l) => l.base.endDue > m0 && balanceAt(l.base, m0) > 0.01 || l.base.start >= m0);
    if (!live.length) return { error: 'All your loans are already repaid by today.' };
    let H = Math.max(...valid.map((l) => l.base.endDue));
    if (H < addMonths(m0, 12)) H = addMonths(m0, 12);
    const months = [];
    for (let d = m0; d <= H; d = addMonths(d, 1)) months.push(d);

    const payMap = (res) => { const m = new Map(); for (const p of res.periods) m.set(p.due, (m.get(p.due) || 0) + p.payment); return m; };
    const baseMaps = valid.map((l) => payMap(l.base));
    const payA = months.map((d) => baseMaps.reduce((t, m) => t + (m.get(d) || 0), 0));

    // Emergency fund: N months of today's loan payments.
    const firstPay = payA.find((v) => v > 0) || 0;
    const reserveTarget = Math.max(0, num(s.reserveMonths, 6)) * firstPay;

    // Investments
    const atRate = (it) => num(it.rate) / 100 * (it.tax === 'free' ? 1 : 1 - (it.tax === 'gains' ? tax.gains : tax.ordinary));
    const items = (s.items || []).map((raw, i) => {
      const k = KINDS[raw.kind] ? raw.kind : 'other';
      const it = { ...raw, i, kind: k, name: (raw.name || '').trim() || KINDS[k].short, tax: raw.tax || KINDS[k].tax };
      it.use = raw.use == null ? KINDS[k].use : raw.use !== false && raw.use !== 'false';
      it.amount = Math.max(0, num(raw.amount));
      it.monthly = Math.max(0, num(raw.monthly));
      it.at = atRate(it);
      const start = dayNum(raw.start), mat = dayNum(raw.maturity), date = dayNum(raw.date);
      it.value0 = it.amount;
      if (k === 'fd') {
        const st = Number.isFinite(start) && start < m0 ? start : m0;
        const g = (r) => it.amount * Math.pow(1 + r / 4, 4 * yearsBetween(st, m0));
        it.value0 = g(it.at);
        it.breakValue = Math.max(it.amount, g(Math.max(0, num(raw.rate) - num(raw.penalty, 1)) / 100 * (it.tax === 'free' ? 1 : 1 - tax.ordinary)));
        it.penaltyCost = it.value0 - it.breakValue;
      }
      if (['fd', 'rd', 'locked', 'lent'].includes(k)) it.due = Number.isFinite(mat) ? firstOnOrAfter(Math.max(mat, m0)) : (k === 'lent' ? null : m0);
      if (k === 'lent') {
        it.sure = raw.sure !== false && raw.sure !== 'false';
        if (!it.sure) it.use = false;
        if (Number.isFinite(mat)) it.lentYears = Math.max(0, yearsBetween(Number.isFinite(start) ? start : today, mat));
      }
      if (k === 'income') {
        it.dates = [];
        if (Number.isFinite(date)) {
          const yearly = raw.repeat === 'yearly';
          for (let d = date, n = 0; d <= H && n < 60; n++) {
            if (d >= today) it.dates.push(firstOnOrAfter(d));
            if (!yearly) break;
            const { y, m, d: dd } = ymd(date);
            d = Math.round(Date.UTC(y + n + 1, m - 1, dd) / 86400000);
          }
        }
      }
      return it;
    });

    // FD: close early now, or wait? Break if the prepayment it buys now outgrows the FD by maturity.
    const topEff = Math.max(...live.map((l) => l.eff)) / 100;
    for (const it of items) {
      if (it.kind !== 'fd' || !it.use || !(it.due > m0)) continue;
      const tau = yearsBetween(m0, it.due);
      const atMaturity = it.value0 * Math.pow(1 + it.at / 4, 4 * tau);
      const viaLoan = it.breakValue * Math.pow(1 + topEff, tau);
      // Only worth the hassle if it gains at least 1% of the FD's value.
      it.breakNow = topEff * 100 > altAT * 100 && viaLoan > atMaturity + Math.max(1, 0.01 * it.breakValue);
      it.breakGain = viaLoan - atMaturity;
    }
    // Market investments you allowed us to use: only if they are expected to earn less than the costliest loan.
    for (const it of items) if (it.kind === 'market' && it.use) it.sellNow = it.at < topEff && topEff > altAT;

    function simulate(mode) {
      const res = valid.map((l) => l.base);
      const maps = baseMaps.slice();
      const added = valid.map(() => []);
      const vals = items.map((it) => (it.kind === 'income' || (it.kind === 'lent' && !it.sure) ? 0 : it.value0));
      const gone = items.map(() => false);
      let cash = 0, mkt = 0, pool = [], gap = 0;
      const rows = [], events = [];
      const toFree = (src, amt, label, d) => {
        if (amt <= 0.005) return;
        if (mode === 'now') { cash += amt; events.push({ d, label, amount: amt, to: 'savings' }); }
        else if (mode === 'plan') { pool.push({ src, amt }); events.push({ d, label, amount: amt, to: 'pool', src }); }
        else { mkt += amt; events.push({ d, label, amount: amt, to: 'invest' }); }
      };

      // Start: keep the emergency fund in savings; anything above it is free.
      const liquid = items.filter((it) => it.kind === 'savings');
      const liquidTotal = liquid.reduce((t, it) => t + it.value0, 0);
      const usable = liquid.filter((it) => it.use);
      const free = Math.max(0, liquidTotal - reserveTarget);
      gap = Math.max(0, reserveTarget - liquidTotal);
      if (mode !== 'now' && free > 0) {
        const usableTotal = usable.reduce((t, it) => t + it.value0, 0);
        let take = Math.min(free, usableTotal);
        for (const it of usable) {
          const part = usableTotal > 0 ? take * (it.value0 / usableTotal) : 0;
          vals[it.i] -= part;
          toFree(`savings:${it.i}`, part, `Above your emergency fund in ${it.name}`, m0);
        }
      }
      if (mode === 'plan') {
        for (const it of items) {
          if (it.breakNow) { gone[it.i] = true; vals[it.i] = 0; toFree(`break:${it.i}`, it.breakValue, `Close ${it.name} early`, m0); }
          if (it.sellNow) { gone[it.i] = true; const v = vals[it.i]; vals[it.i] = 0; toFree(`sell:${it.i}`, v, `Move money out of ${it.name}`, m0); }
        }
      }

      for (let k = 0; k < months.length; k++) {
        const d = months[k];
        if (k > 0) {
          for (const it of items) {
            if (gone[it.i] || it.kind === 'income') continue;
            if (it.kind === 'lent') continue; // valued at the amount until repaid
            vals[it.i] *= 1 + mf(it.at);
            if ((it.kind === 'market' || (it.kind === 'rd' && it.due > d)) && it.monthly) vals[it.i] += it.monthly;
          }
          cash *= 1 + mf(altAT);
          mkt *= 1 + mf(mktAT);
          for (const p of pool) p.amt *= 1 + mf(altAT);
        }
        // Money arriving this month
        for (const it of items) {
          if (gone[it.i]) continue;
          if (['fd', 'rd', 'locked'].includes(it.kind) && it.due != null && it.due <= d) {
            const v = vals[it.i]; gone[it.i] = true; vals[it.i] = 0;
            if (it.use) toFree(`item:${it.i}`, v, `${it.name} matures`, d);
            else { cash += v; events.push({ d, label: `${it.name} matures`, amount: v, to: 'savings' }); }
          }
          if (it.kind === 'lent' && it.sure && it.due != null && it.due <= d) {
            const v = it.amount * (1 + it.at * (it.lentYears || 0));
            gone[it.i] = true; vals[it.i] = 0;
            if (it.use) toFree(`item:${it.i}`, v, `${it.name} repaid`, d);
            else { cash += v; events.push({ d, label: `${it.name} repaid`, amount: v, to: 'savings' }); }
          }
          if (it.kind === 'income') {
            for (const when of it.dates) if (when === d) {
              if (it.use) toFree(`income:${it.i}`, it.amount, it.name, d);
              else { cash += it.amount; events.push({ d, label: it.name, amount: it.amount, to: 'savings' }); }
            }
          }
        }
        // Spare money this month: the surplus, plus anything the loans no longer need vs. as now.
        const payX = mode === 'now' ? payA[k] : maps.reduce((t, m) => t + (m.get(d) || 0), 0);
        let spare = surplus + payA[k] - payX;
        if (mode !== 'now' && gap > 0 && spare > 0) { const t = Math.min(gap, spare); cash += t; gap -= t; spare -= t; }
        if (spare > 0.005) {
          if (mode === 'now') cash += spare;
          else if (mode === 'invest') mkt += spare;
          else pool.push({ src: 'surplus', amt: spare });
        }
        // Prepay from the pool: one-off money straight away, monthly money every `every` months.
        if (mode === 'plan' && pool.length && (k % every === 0 || pool.some((p) => p.src !== 'surplus') || k === months.length - 1)) {
          let total = pool.reduce((t, p) => t + p.amt, 0);
          const targets = valid.map((l, j) => ({ l, j, bal: balanceAt(res[j], d) }))
            .filter((x) => x.bal > 0.01 && x.l.eff / 100 > altAT && d >= x.l.base.start)
            .sort((a, b) => (order === 'balance' ? a.bal - b.bal : b.l.eff - a.l.eff || a.bal - b.bal));
          // Hand out pool money first-in first-out, so each prepayment knows where its money came from.
          const take = (amt) => {
            const parts = {};
            while (amt > 0.005 && pool.length) {
              const p = pool[0], t = Math.min(p.amt, amt);
              parts[p.src] = (parts[p.src] || 0) + t; p.amt -= t; amt -= t;
              if (p.amt <= 0.005) pool.shift();
            }
            return parts;
          };
          for (const x of targets) {
            if (total <= 0.005) break;
            const amt = Math.min(total, x.bal);
            const parts = take(amt);
            added[x.j].push({ date: isoDay(d), amount: amt, parts });
            res[x.j] = dailyLoan({ ...x.l.input, lumps: [...(x.l.input.lumps || []), ...added[x.j].map(({ date, amount }) => ({ date, amount }))] }, { basis });
            maps[x.j] = payMap(res[x.j]);
            total -= amt;
            events.push({ d, label: `Prepay ${x.l.name}`, amount: amt, to: 'loan', loan: x.j, parts });
          }
          // Nothing left worth prepaying: invest it.
          if (total > 0.005) { mkt += total; pool = []; }
        }
        const debt = res.reduce((t, r) => t + balanceAt(r, d), 0);
        const assets = vals.reduce((t, v) => t + v, 0) + cash + mkt + pool.reduce((t, p) => t + p.amt, 0);
        rows.push({ d, debt, assets, net: assets - debt, cash, mkt });
      }
      const interestFrom = res.reduce((t, r) => t + r.periods.filter((p) => p.due >= m0).reduce((u, p) => u + p.interest, 0), 0);
      const debtFree = Math.max(...res.map((r) => (r.periods.length ? r.periods.at(-1).due : r.start)));
      return { mode, res, added, rows, events, interestFrom, debtFree, end: rows.at(-1) };
    }

    // compareOrders only needs the plan for the other order, so it can skip the other two ways.
    const pl = simulate('plan');
    const now = s._planOnly ? null : simulate('now'), inv = s._planOnly ? null : simulate('invest');
    const all = [now, pl, inv].filter(Boolean);

    // Tax saved on loan interest, year by year (the app passes a function that knows the rules).
    const taxStartMonth = s.taxYearStartMonth || 1;
    const tyOf = (d) => { const { y, m } = ymd(d); return m >= taxStartMonth ? y : y - 1; };
    function addBenefit(sc) {
      sc.taxBenefit = 0;
      if (typeof s.benefit !== 'function') { sc.benefitByRow = sc.rows.map(() => 0); return; }
      const years = new Map();
      sc.res.forEach((r, j) => {
        for (const p of r.periods) {
          if (p.due < firstOf(tyOf(m0), taxStartMonth)) continue;
          const y = tyOf(p.due);
          if (!years.has(y)) years.set(y, valid.map((l) => ({ kind: l.kind, rate: l.eff, interest: 0, principal: 0, balance: 0 })));
          const f = years.get(y)[j];
          f.interest += p.interest; f.principal += p.principal + p.prepaid;
          if (!f.balance) f.balance = p.open;
        }
      });
      const byYear = new Map();
      for (const [y, flows] of years) { const b = s.benefit(y, flows); byYear.set(y, b); sc.taxBenefit += b; }
      // Credit each year's saving at the start of the next tax year.
      let cum = 0;
      sc.benefitByRow = sc.rows.map((r) => {
        const { y, m } = ymd(r.d);
        if (m === taxStartMonth) cum += byYear.get(y - 1) || 0;
        return cum;
      });
      const left = sc.taxBenefit - cum;
      sc.benefitByRow[sc.benefitByRow.length - 1] += left;
      sc.rows.forEach((r, i) => { r.net += sc.benefitByRow[i]; });
    }
    for (const sc of all) addBenefit(sc);
    for (const sc of all) { sc.netEnd = sc.rows.at(-1).net; sc.netInterest = sc.interestFrom - sc.taxBenefit; }

    // What to do, in order, with how much each step saves on its own.
    const actions = [];
    const monthsBetween = (a, b) => { const A = ymd(a), B = ymd(b); return (B.y - A.y) * 12 + (B.m - A.m); };
    const groups = new Map();
    pl.added.forEach((list, j) => {
      for (const lp of list) {
        for (const [src, amt] of Object.entries(lp.parts)) {
          if (src === 'surplus') continue;
          let g = groups.get(src);
          if (!g) { g = { src, perLoan: new Map(), first: lp.date, total: 0 }; groups.set(src, g); }
          if (!g.perLoan.has(j)) g.perLoan.set(j, []);
          g.perLoan.get(j).push({ date: lp.date, amount: amt });
          g.total += amt;
          if (lp.date < g.first) g.first = lp.date;
        }
      }
    });
    // Loans in the order they get the money: earliest prepayment first, then the costliest.
    const loanOrder = (perLoan) => [...perLoan.entries()]
      .sort((a, b) => a[1][0].date.localeCompare(b[1][0].date) || valid[b[0]].eff - valid[a[0]].eff)
      .map(([j]) => valid[j].name);
    function alone(perLoan) {
      let saves = 0, sooner = 0;
      for (const [j, lumps] of perLoan) {
        const l = valid[j];
        const r = dailyLoan({ ...l.input, lumps: [...(l.input.lumps || []), ...lumps] }, { basis });
        saves += l.base.totalInterest - r.totalInterest;
        sooner = Math.max(sooner, monthsBetween(r.endDue, l.base.endDue));
      }
      return { saves, sooner };
    }
    const reserveHave = items.filter((it) => it.kind === 'savings').reduce((t, it) => t + it.value0, 0);
    actions.push({ type: 'reserve', target: reserveTarget, have: reserveHave, months: num(s.reserveMonths, 6) });
    for (const g of [...groups.values()].sort((a, b) => a.first.localeCompare(b.first))) {
      const [kind, ix] = g.src.split(':');
      const it = items[+ix];
      const { saves, sooner } = alone(g.perLoan);
      actions.push({ type: kind, item: it, date: dayNum(g.first), amount: g.total, loans: loanOrder(g.perLoan), saves, sooner });
    }
    // Monthly spare money
    const surplusLumps = valid.map(() => []);
    pl.added.forEach((list, j) => { for (const lp of list) if (lp.parts.surplus) surplusLumps[j].push({ date: lp.date, amount: lp.parts.surplus }); });
    const surplusTotal = surplusLumps.flat().reduce((t, x) => t + x.amount, 0);
    if (surplusTotal > 0.005) {
      const per = new Map(); surplusLumps.forEach((l, j) => { if (l.length) per.set(j, l); });
      const { saves, sooner } = alone(per);
      actions.push({ type: 'surplus', every, amount: surplusTotal, count: surplusLumps.flat().length, loans: loanOrder(per), first: Math.min(...surplusLumps.flat().map((x) => dayNum(x.date))), saves, sooner });
    }
    for (const it of items) {
      if (it.kind === 'fd' && it.use && it.due > m0 && !it.breakNow) actions.push({ type: 'keepfd', item: it, gain: it.breakGain, penalty: it.penaltyCost });
      if (it.kind === 'market') actions.push({ type: it.sellNow ? 'sold' : 'keepmkt', item: it, at: it.at, top: topEff });
      if (it.kind === 'lent' && !it.sure) actions.push({ type: 'unsure', item: it });
      if (!it.use && ['fd', 'rd', 'locked', 'income', 'lent'].includes(it.kind) && it.sure !== false) actions.push({ type: 'notused', item: it });
    }
    const notWorth = valid.filter((l) => l.eff / 100 <= altAT);
    for (const l of notWorth) actions.push({ type: 'cheaploan', loan: l.name, eff: l.eff, alt: altAT });

    // Rate ladder: every rate after tax, highest first.
    const ladder = [
      ...valid.map((l) => ({ label: l.name, rate: l.eff, nominal: num(l.input.rate), type: 'loan' })),
      ...items.filter((it) => it.kind !== 'income' && num(it.rate) > 0).map((it) => ({ label: it.name, rate: it.at * 100, nominal: num(it.rate), type: 'asset', kind: it.kind })),
      { label: 'Spare cash (savings rate)', rate: altAT * 100, nominal: num(s.altRate, 6), type: 'ref' },
    ].sort((a, b) => b.rate - a.rate);

    return {
      m0, H, months, today, every, order, altAT, mktAT, reserveTarget, reserveHave,
      validIdx: valid.map((l) => l.idx),
      loans: valid.map((l) => ({ name: l.name, kind: l.kind, rate: num(l.input.rate), eff: l.eff, balance: balanceAt(l.base, m0) || l.base.amount })),
      scen: { now, plan: pl, invest: inv }, actions, ladder, items,
      saved: now ? now.interestFrom - pl.interestFrom : null,
    };
  }

  /**
   * The suggested plan both ways: spare money to the costliest loan first after tax ('rate',
   * the "avalanche") or to the smallest balance first ('balance', the "snowball").
   * `s` is the input to plan(); pass plan(s) as `known` to reuse it.
   * Each way gives the interest from today (and after the tax it saves), the debt-free date and
   * the date each loan is closed. `same` is true when both orders prepay exactly the same.
   */
  function compareOrders(s, known) {
    const mine = s.order === 'balance' ? 'balance' : 'rate';
    const other = mine === 'rate' ? 'balance' : 'rate';
    const a = known && !known.error && known.order === mine ? known : plan({ ...s, order: mine });
    if (a.error) return { error: a.error };
    const b = plan({ ...s, order: other, _planOnly: true });
    const now = a.scen.now;
    const closed = (res) => (res.periods.length ? res.periods.at(-1).due : res.start);
    // Loans still being repaid today; one repaid already has nothing to compare.
    const live = a.loans.map((l, j) => closed(now.res[j]) >= a.m0);
    const way = (r) => {
      const P = r.scen.plan;
      const loans = P.res.map((res, j) => ({ name: r.loans[j].name, eff: r.loans[j].eff, balance: r.loans[j].balance, live: live[j], closes: closed(res), asNow: closed(now.res[j]) }));
      const first = loans.filter((l) => l.live).sort((x, y) => x.closes - y.closes || y.eff - x.eff)[0] || null;
      return {
        order: r.order, interestFrom: P.interestFrom, taxBenefit: P.taxBenefit, netInterest: P.netInterest,
        debtFree: P.debtFree, prepayments: P.added.flat().length, loans, first,
      };
    };
    const sig = (r) => JSON.stringify(r.scen.plan.added.map((l) => l.map((x) => [x.date, Math.round(x.amount * 100)])));
    const ways = { [mine]: way(a), [other]: way(b) };
    return {
      mine, rate: ways.rate, balance: ways.balance, same: sig(a) === sig(b),
      // Loans the plan would prepay at all: still running and costing more than spare cash earns.
      eligible: a.loans.filter((l, j) => live[j] && l.eff / 100 > a.altAT).length,
      now: { interestFrom: now.interestFrom, netInterest: now.netInterest, debtFree: now.debtFree },
    };
  }

  const api = { plan, compareOrders, KINDS, LOAN_KINDS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Strategy = api;
})(typeof window !== 'undefined' ? window : globalThis);
