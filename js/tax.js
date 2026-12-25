/*
 * Tax estimates for India and the United States, used by the Strategy tab to turn loan
 * rates and investment returns into after-tax figures.
 *
 * ESTIMATES ONLY. These are simplified models of personal income tax for one person:
 * no state rules beyond a flat rate you enter, no AMT, no surcharge marginal relief,
 * no carry-forwards. They are not an exact quote, and not tax advice.
 *
 * Sources (checked December 2026):
 *  US 2027: IRS Rev. Proc. 2026-35 (tax rate tables, standard deduction, capital gains
 *           thresholds, § 221 student loan phase-out).
 *  US 2026: IRS Rev. Proc. 2025-32 and IR-2025-103 (same items, including the One, Big,
 *           Beautiful Bill amendments).
 *  US 2023–2025: Rev. Proc. 2022-38, 2023-34, 2024-40; 2025 standard deduction as raised by
 *           the One, Big, Beautiful Bill Act (P.L. 119-21).
 *  US SALT cap ($40,000 for 2025, +1% a year to 2029, 30% phase-down above $500,000 MAGI,
 *           floor $10,000) and car loan interest deduction (up to $10,000, tax years
 *           2025–2028, new US-assembled vehicles, phase-out above $100,000 / $200,000 MAGI):
 *           P.L. 119-21, IRS guidance on Schedule 1-A.
 *  India FY 2025-26: incometax.gov.in "Salaried Individuals for AY 2026-27" (slabs, 87A,
 *           surcharge, cess, deductions). FY 2023-24 and 2024-25: Finance Acts 2023 and
 *           (No. 2) 2024. FY 2026-27: Budget 2026 made no change to slabs, rebate or
 *           standard deduction; the Income-tax Act, 2025 applies from 1 April 2026 and
 *           renumbers sections (e.g. 80C → 123, 24(b) → 22) without changing these limits.
 *  Years marked "projected" have not been announced yet; they repeat the latest figures.
 */
(function (root) {
  'use strict';
  const INF = Infinity;

  /* ------------------------------ India ------------------------------ */
  const IN_NEW_2023 = { slabs: [[300000, 0], [600000, 0.05], [900000, 0.10], [1200000, 0.15], [1500000, 0.20], [INF, 0.30]], stdDed: 50000, rebate: { limit: 700000, max: 25000 } };
  const IN_NEW_2024 = { slabs: [[300000, 0], [700000, 0.05], [1000000, 0.10], [1200000, 0.15], [1500000, 0.20], [INF, 0.30]], stdDed: 75000, rebate: { limit: 700000, max: 25000 } };
  const IN_NEW_2025 = { slabs: [[400000, 0], [800000, 0.05], [1200000, 0.10], [1600000, 0.15], [2000000, 0.20], [2400000, 0.25], [INF, 0.30]], stdDed: 75000, rebate: { limit: 1200000, max: 60000 } };
  const IN_OLD = {
    slabs: {
      below60: [[250000, 0], [500000, 0.05], [1000000, 0.20], [INF, 0.30]],
      senior: [[300000, 0], [500000, 0.05], [1000000, 0.20], [INF, 0.30]],
      superSenior: [[500000, 0], [1000000, 0.20], [INF, 0.30]],
    },
    stdDed: 50000, rebate: { limit: 500000, max: 12500 },
  };
  const IN_CG_2023 = { stcg: 0.15, ltcg: 0.10, ltcgExempt: 100000 };
  const IN_CG_2024 = { stcg: 0.20, ltcg: 0.125, ltcgExempt: 125000 };
  const IN_LIMITS = { sec80C: 150000, homeInterest: 200000, sec80TTA: 10000, sec80TTB: 50000 };

  const IN_YEARS = [
    { id: '2023-24', label: 'FY 2023-24 (AY 2024-25)', status: 'final', start: '2023-04-01', newR: IN_NEW_2023, cg: IN_CG_2023 },
    { id: '2024-25', label: 'FY 2024-25 (AY 2025-26)', status: 'final', start: '2024-04-01', newR: IN_NEW_2024, cg: IN_CG_2024,
      note: 'Equity gains on sales before 23 July 2024 were taxed at the older 15% / 10% rates; this estimate uses the newer 20% / 12.5% rates.' },
    { id: '2025-26', label: 'FY 2025-26 (AY 2026-27)', status: 'final', start: '2025-04-01', newR: IN_NEW_2025, cg: IN_CG_2024 },
    { id: '2026-27', label: 'Tax year 2026-27', status: 'final', start: '2026-04-01', newR: IN_NEW_2025, cg: IN_CG_2024, act2025: true,
      note: 'Budget 2026 kept the slabs, rebate and standard deduction. The Income-tax Act, 2025 now applies and renumbers sections (80C is now 123, 24(b) is now 22); the limits are the same.' },
    { id: '2027-28', label: 'Tax year 2027-28', status: 'projected', start: '2027-04-01', newR: IN_NEW_2025, cg: IN_CG_2024, act2025: true,
      note: 'Not announced yet (Budget 2027 is due on 1 Feb 2027). Uses the 2026-27 rules.' },
    { id: '2028-29', label: 'Tax year 2028-29', status: 'projected', start: '2028-04-01', newR: IN_NEW_2025, cg: IN_CG_2024, act2025: true,
      note: 'Not announced yet. Uses the 2026-27 rules.' },
  ];

  function slabTax(income, slabs) {
    let tax = 0, lo = 0;
    for (const [hi, r] of slabs) {
      if (income <= lo) break;
      tax += (Math.min(income, hi) - lo) * r;
      lo = hi;
    }
    return tax;
  }
  function slabRate(income, slabs) {
    let lo = 0;
    for (const [hi, r] of slabs) { if (income < hi) return r; lo = hi; }
    return slabs.at(-1)[1];
  }
  function inSurchargeRate(income, regime) {
    const r = income > 5e7 ? 0.37 : income > 2e7 ? 0.25 : income > 1e7 ? 0.15 : income > 5e6 ? 0.10 : 0;
    return regime === 'new' ? Math.min(r, 0.25) : r;
  }

  /**
   * India, one resident individual, one regime.
   * p = { year, regime: 'new'|'old', age: 'below60'|'senior'|'superSenior', salaried,
   *       income (salary + other income taxed at slab rates, before deductions),
   *       interest (interest income from savings/FDs/bonds), savingsInterest (part of it from savings accounts),
   *       stcg, ltcg (listed equity / equity funds, realised this year),
   *       homeInterest, homePrincipal (self-occupied home loan, paid this year), eduInterest,
   *       other80C, otherDed (80D, 80CCD(1B) and the like) }
   */
  function indiaTax(p) {
    const Y = IN_YEARS.find((y) => y.id === p.year) || IN_YEARS.at(-3);
    const regime = p.regime === 'old' ? 'old' : 'new';
    const age = IN_OLD.slabs[p.age] ? p.age : 'below60';
    const R = regime === 'new' ? Y.newR : { ...IN_OLD, slabs: IN_OLD.slabs[age] };
    const gross = Math.max(0, num(p.income)) + Math.max(0, num(p.interest));
    const ded = {};
    if (p.salaried !== false && num(p.income) > 0) ded.standard = Math.min(R.stdDed, num(p.income));
    if (regime === 'old') {
      ded.sec80C = Math.min(IN_LIMITS.sec80C, Math.max(0, num(p.homePrincipal)) + Math.max(0, num(p.other80C)));
      ded.homeInterest = Math.min(IN_LIMITS.homeInterest, Math.max(0, num(p.homeInterest)));
      ded.eduInterest = Math.max(0, num(p.eduInterest));
      ded.savingsInterest = age === 'below60'
        ? Math.min(IN_LIMITS.sec80TTA, Math.max(0, num(p.savingsInterest)))
        : Math.min(IN_LIMITS.sec80TTB, Math.max(0, num(p.interest)));
      ded.other = Math.max(0, num(p.otherDed));
    }
    const totalDed = Object.values(ded).reduce((s, v) => s + v, 0);
    const taxable = Math.max(0, gross - totalDed);
    const stcg = Math.max(0, num(p.stcg)), ltcg = Math.max(0, num(p.ltcg));
    const totalIncome = taxable + stcg + ltcg;

    let normal = slabTax(taxable, R.slabs);
    let rebate = 0;
    if (totalIncome <= R.rebate.limit) rebate = Math.min(normal, R.rebate.max);
    else if (regime === 'new') {
      // Marginal relief: just above the limit, tax on normal income can't exceed the income above the limit.
      const over = totalIncome - R.rebate.limit;
      if (normal > over) { rebate = normal - over; }
    }
    normal -= rebate;
    const cg = Y.cg;
    const cgTax = stcg * cg.stcg + Math.max(0, ltcg - cg.ltcgExempt) * cg.ltcg;
    const sr = inSurchargeRate(totalIncome, regime);
    const surcharge = normal * sr + cgTax * Math.min(sr, 0.15);
    const cess = (normal + cgTax + surcharge) * 0.04;
    const total = normal + cgTax + surcharge + cess;
    // Marginal rate on one more unit of interest income (0 while the rebate still covers it).
    const mult = (1 + sr) * 1.04;
    const marginal = totalIncome + 10000 <= R.rebate.limit ? 0 : slabRate(taxable, R.slabs) * mult;
    const gainsMarginal = cg.ltcg * (1 + Math.min(sr, 0.15)) * 1.04;
    return { country: 'IN', year: Y.id, regime, gross, deductions: ded, totalDed, taxable, normal: normal + rebate, rebate, cgTax, surcharge, cess, total, marginal, gainsMarginal, stdDed: R.stdDed };
  }

  /* ------------------------------ United States ------------------------------ */
  // Upper limits of the 10, 12, 22, 24, 32 and 35% brackets; 37% above the last.
  const US_RATES = [0.10, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37];
  const US = {
    2023: { status: 'final', src: 'Rev. Proc. 2022-38',
      single: [11000, 44725, 95375, 182100, 231250, 578125], mfj: [22000, 89450, 190750, 364200, 462500, 693750], hoh: [15700, 59850, 95350, 182100, 231250, 578100],
      std: { single: 13850, mfj: 27700, hoh: 20800 },
      cg0: { single: 44625, mfj: 89250, hoh: 59750 }, cg15: { single: 492300, mfj: 553850, hoh: 523050 },
      salt: { cap: 10000 }, student: { single: [75000, 90000], mfj: [155000, 185000] }, car: false },
    2024: { status: 'final', src: 'Rev. Proc. 2023-34',
      single: [11600, 47150, 100525, 191950, 243725, 609350], mfj: [23200, 94300, 201050, 383900, 487450, 731200], hoh: [16550, 63100, 100500, 191950, 243700, 609350],
      std: { single: 14600, mfj: 29200, hoh: 21900 },
      cg0: { single: 47025, mfj: 94050, hoh: 63000 }, cg15: { single: 518900, mfj: 583750, hoh: 551350 },
      salt: { cap: 10000 }, student: { single: [80000, 95000], mfj: [165000, 195000] }, car: false },
    2025: { status: 'final', src: 'Rev. Proc. 2024-40; standard deduction per P.L. 119-21',
      single: [11925, 48475, 103350, 197300, 250525, 626350], mfj: [23850, 96950, 206700, 394600, 501050, 751600], hoh: [17000, 64850, 103350, 197300, 250500, 626350],
      std: { single: 15750, mfj: 31500, hoh: 23625 },
      cg0: { single: 48350, mfj: 96700, hoh: 64750 }, cg15: { single: 533400, mfj: 600050, hoh: 566700 },
      salt: { cap: 40000, phase: 500000 }, student: { single: [85000, 100000], mfj: [170000, 200000] }, car: true },
    2026: { status: 'final', src: 'Rev. Proc. 2025-32',
      single: [12400, 50400, 105700, 201775, 256225, 640600], mfj: [24800, 100800, 211400, 403550, 512450, 768700], hoh: [17700, 67450, 105700, 201750, 256200, 640600],
      std: { single: 16100, mfj: 32200, hoh: 24150 },
      cg0: { single: 49450, mfj: 98900, hoh: 66200 }, cg15: { single: 545500, mfj: 613700, hoh: 579600 },
      salt: { cap: 40400, phase: 505000 }, student: { single: [85000, 100000], mfj: [175000, 205000] }, car: true },
    2027: { status: 'final', src: 'Rev. Proc. 2026-35',
      single: [12800, 52025, 109125, 208325, 264550, 661375], mfj: [25600, 104050, 218250, 416650, 529100, 793650], hoh: [18250, 69650, 109100, 208300, 264550, 661350],
      std: { single: 16600, mfj: 33200, hoh: 24925 },
      cg0: { single: 51050, mfj: 102100, hoh: 68350 }, cg15: { single: 563200, mfj: 633600, hoh: 598400 },
      salt: { cap: 40804, phase: 510050 }, student: { single: [90000, 105000], mfj: [180000, 210000] }, car: true },
  };
  // 2028: inflation figures come out in late 2027. Uses 2027's, with the SALT cap set by law.
  US[2028] = { ...US[2027], status: 'projected', src: 'Not published yet: uses the 2027 figures (SALT cap per P.L. 119-21)', salt: { cap: 41212, phase: 515151 } };
  const US_YEARS = Object.keys(US).map((y) => ({
    id: y, label: `Tax year ${y}`, status: US[y].status, start: `${y}-01-01`,
    note: US[y].status === 'projected' ? 'Not published yet: uses the 2027 IRS figures.' : null,
  }));
  const NIIT = { single: 200000, mfj: 250000, hoh: 200000 };

  function bracketTax(income, limits) {
    let tax = 0, lo = 0;
    for (let i = 0; i < US_RATES.length; i++) {
      const hi = i < limits.length ? limits[i] : INF;
      if (income <= lo) break;
      tax += (Math.min(income, hi) - lo) * US_RATES[i];
      lo = hi;
    }
    return tax;
  }

  /**
   * US federal income tax for one return (single, married filing jointly or head of household).
   * p = { year, status, income (wages and other ordinary income), interest, ltcg,
   *       salt (state and local taxes paid), otherItemized, mortgageInterest, mortgageBalance,
   *       studentInterest, carInterest, carQualifies, stateRate (% on ordinary income) }
   */
  function usTax(p) {
    const yr = US[p.year] ? String(p.year) : '2026';
    const Y = US[yr];
    const st = ['single', 'mfj', 'hoh'].includes(p.status) ? p.status : 'single';
    const income = Math.max(0, num(p.income)), interest = Math.max(0, num(p.interest)), ltcg = Math.max(0, num(p.ltcg));
    const magi0 = income + interest + ltcg;
    // Student loan interest: up to $2,500, phased out over the MAGI range.
    const [s0, s1] = Y.student[st === 'mfj' ? 'mfj' : 'single'];
    const studentDed = Math.min(2500, Math.max(0, num(p.studentInterest))) * Math.max(0, Math.min(1, (s1 - magi0) / (s1 - s0)));
    const agi = magi0 - studentDed;
    // Itemised: SALT (capped), mortgage interest (on up to $750,000 of debt), other.
    let saltCap = Y.salt.cap;
    if (Y.salt.phase) saltCap = Math.max(10000, Y.salt.cap - 0.3 * Math.max(0, agi - Y.salt.phase));
    const salt = Math.min(Math.max(0, num(p.salt)), saltCap);
    const bal = Math.max(0, num(p.mortgageBalance));
    const mortFrac = bal > 750000 ? 750000 / bal : 1;
    const mortgage = Math.max(0, num(p.mortgageInterest)) * mortFrac;
    const itemized = salt + mortgage + Math.max(0, num(p.otherItemized));
    const std = Y.std[st];
    const itemizes = itemized > std;
    // Car loan interest (2025–2028): up to $10,000, whether or not you itemise; less $200 per $1,000 over the threshold.
    let carDed = 0;
    if (Y.car && p.carQualifies) {
      const thr = st === 'mfj' ? 200000 : 100000;
      const cut = agi > thr ? Math.ceil((agi - thr) / 1000) * 200 : 0;
      carDed = Math.max(0, Math.min(10000, Math.max(0, num(p.carInterest))) - cut);
    }
    const taxable = Math.max(0, agi - Math.max(std, itemized) - carDed);
    const pref = Math.min(ltcg, taxable);
    const ordinary = taxable - pref;
    const ordTax = bracketTax(ordinary, Y[st]);
    // Long-term gains stack on top of ordinary income: 0%, 15%, 20% bands.
    const z = Y.cg0[st], f = Y.cg15[st];
    const at0 = Math.max(0, Math.min(taxable, z) - ordinary);
    const at15 = Math.max(0, Math.min(taxable, f) - Math.max(ordinary, z));
    const at20 = Math.max(0, pref - at0 - at15);
    const cgTax = at15 * 0.15 + at20 * 0.20;
    const niit = 0.038 * Math.max(0, Math.min(interest + ltcg, agi - NIIT[st]));
    const total = ordTax + cgTax + niit;
    return {
      country: 'US', year: yr, status: st, agi, std, itemized, itemizes, salt, saltCap, mortgage, mortFrac, studentDed, carDed,
      taxable, ordTax, cgTax, niit, total, stateRate: Math.max(0, num(p.stateRate)) / 100,
    };
  }

  /* ------------------------------ Shared ------------------------------ */
  function num(v, d = 0) { const n = typeof v === 'number' ? v : parseFloat(v); return Number.isFinite(n) ? n : d; }
  const years = (country) => (country === 'IN' ? IN_YEARS : country === 'US' ? US_YEARS : []);

  /** The tax year that contains a date (YYYY-MM-DD), within the years we have, else the nearest. */
  function yearFor(country, iso) {
    const list = years(country);
    if (!list.length) return null;
    let pick = list[0];
    for (const y of list) if (y.start <= iso) pick = y;
    return pick.id;
  }

  /** Total tax for a profile with this year's loan interest, investment income and so on. */
  function taxFor(profile, flows) {
    if (profile.country === 'IN') {
      return indiaTax({
        year: profile.year, regime: profile.regime, age: profile.age, salaried: profile.salaried,
        income: profile.income, other80C: profile.other80C, otherDed: profile.otherDed,
        interest: flows.interest, savingsInterest: flows.savingsInterest, ltcg: flows.ltcg, stcg: flows.stcg,
        homeInterest: flows.homeInterest, homePrincipal: flows.homePrincipal, eduInterest: flows.eduInterest,
      });
    }
    if (profile.country === 'US') {
      return usTax({
        year: profile.year, status: profile.status, income: profile.income, salt: profile.salt,
        otherItemized: profile.otherItemized, stateRate: profile.stateRate, carQualifies: profile.carQualifies,
        interest: flows.interest, ltcg: flows.ltcg,
        mortgageInterest: flows.homeInterest, mortgageBalance: flows.homeBalance,
        studentInterest: flows.eduInterest, carInterest: flows.carInterest,
      });
    }
    return null;
  }

  /**
   * Tax saved this year because of the loan interest (and, in India, home-loan principal).
   * loans: [{ kind: 'home'|'education'|'car'|'personal'|'other', interest, principal, balance }]
   */
  function loanFlows(loans) {
    const f = { homeInterest: 0, homePrincipal: 0, homeBalance: 0, eduInterest: 0, carInterest: 0 };
    for (const l of loans) {
      if (l.kind === 'home') { f.homeInterest += l.interest; f.homePrincipal += l.principal || 0; f.homeBalance += l.balance || 0; }
      else if (l.kind === 'education') f.eduInterest += l.interest;
      else if (l.kind === 'car') f.carInterest += l.interest;
    }
    return f;
  }
  function loanBenefit(profile, base, loans) {
    if (!profile || !profile.country || profile.country === 'none') return 0;
    const none = taxFor(profile, { ...base });
    const withLoans = taxFor(profile, { ...base, ...loanFlows(loans) });
    return Math.max(0, none.total - withLoans.total);
  }

  /**
   * Full picture for the Strategy tab.
   * profile = { country, year, ...country fields }
   * base = { interest, savingsInterest, ltcg, stcg }   investment income this year
   * loans = [{ name, kind, rate, interest, principal, balance }]  this year's figures per loan
   */
  function analyse(profile, base, loans) {
    const country = profile && profile.country;
    if (country !== 'IN' && country !== 'US') return null;
    const list = years(country);
    const yInfo = list.find((y) => y.id === String(profile.year)) || list.find((y) => y.id === yearFor(country, new Date().toISOString().slice(0, 10)));
    const P = { ...profile, year: yInfo.id };
    const flows = { ...base, ...loanFlows(loans) };
    const cur = taxFor(P, flows);
    const tips = [];
    let alt = null;

    // Marginal rates: on one more unit of interest income, and of long-term gains.
    const step = country === 'IN' ? 10000 : 1000;
    const bump = (k) => (taxFor(P, { ...flows, [k]: (flows[k] || 0) + step }).total - cur.total) / step;
    let ordinary = bump('interest');
    let gains = country === 'US' ? bump('ltcg') : cur.gainsMarginal;
    if (country === 'US') { ordinary += cur.stateRate; gains += cur.stateRate; }
    if (country === 'IN' && (flows.ltcg || 0) + step <= (IN_YEARS.find((y) => y.id === P.year).cg.ltcgExempt)) {
      // Within the yearly exemption the next rupee of gains is tax-free, but long-run returns are taxed.
      gains = cur.gainsMarginal;
    }
    ordinary = Math.max(0, Math.min(0.6, ordinary));
    gains = Math.max(0, Math.min(0.6, gains));

    // Each loan: how much tax its interest saves, and the effective rate after that.
    // Marginal: what you'd lose in tax if this loan's interest went down a little (that's what a prepayment does).
    const perLoan = loans.map((l, i) => {
      const without = loans.map((x, j) => (j === i ? { ...x, interest: Math.max(0, x.interest - Math.max(1, x.interest * 0.05)) } : x));
      const d = Math.max(1, l.interest * 0.05);
      const tWith = taxFor(P, { ...base, ...loanFlows(loans) }).total;
      const tLess = taxFor(P, { ...base, ...loanFlows(without) }).total;
      const marginal = l.interest > 0 ? Math.max(0, Math.min(0.6, (tLess - tWith) / d)) : 0;
      const alone = loanBenefit(P, base, loans) - loanBenefit(P, base, loans.filter((_, j) => j !== i));
      return { ...l, marginal, saves: Math.max(0, alone), effRate: l.rate * (1 - marginal) };
    });
    const totalBenefit = loanBenefit(P, base, loans);

    if (country === 'IN') {
      const other = taxFor({ ...P, regime: P.regime === 'old' ? 'new' : 'old' }, flows);
      alt = { label: other.regime === 'old' ? 'Old regime' : 'New regime', total: other.total, result: other };
      const diff = other.total - cur.total;
      const curName = cur.regime === 'old' ? 'old regime' : 'new regime';
      const altName = other.regime === 'old' ? 'old regime' : 'new regime';
      if (diff < -500) tips.push({ kind: 'save', text: `The ${altName} looks about ${fmt(-diff, 'IN')} cheaper for you this year. Salaried people can choose each year when filing; check with your employer or a tax adviser before switching.` });
      else if (diff > 500) tips.push({ kind: 'ok', text: `You're on the cheaper regime: the ${altName} would cost about ${fmt(diff, 'IN')} more.` });
      const home = loans.filter((l) => l.kind === 'home');
      const hi = home.reduce((s, l) => s + l.interest, 0);
      if (home.length && cur.regime === 'new') tips.push({ kind: 'info', text: 'Under the new regime, interest on a self-occupied home loan gives no tax deduction, so the loan costs its full rate. Prepaying it is a tax-free saving.' });
      if (home.length && cur.regime === 'old' && hi > IN_LIMITS.homeInterest) tips.push({ kind: 'info', text: `Your home-loan interest (${fmt(hi, 'IN')} a year) is above the ${fmt(IN_LIMITS.homeInterest, 'IN')} limit for a self-occupied home. Interest above the limit gets no deduction, so prepaying it saves the full rate.` });
      if (cur.regime === 'old') {
        const used = cur.deductions.sec80C || 0;
        if (used < IN_LIMITS.sec80C) tips.push({ kind: 'save', text: `You have about ${fmt(IN_LIMITS.sec80C - used, 'IN')} of unused 80C room. Home-loan principal (prepayments count too), PPF, EPF, ELSS and life insurance fill it, worth up to ${pctTxt(slabRate(cur.taxable, IN_OLD.slabs[P.age] || IN_OLD.slabs.below60) * 1.04)} of the amount.` });
        if (home.length) tips.push({ kind: 'info', text: 'With a joint home loan, each co-owner who also repays it can claim their own interest and principal limits.' });
      }
      if (loans.some((l) => l.kind === 'education') && cur.regime === 'old') tips.push({ kind: 'info', text: 'Education-loan interest is fully deductible under the old regime (section 80E) for up to 8 years, so its effective cost is lower. Prepay other loans first.' });
      if ((base.interest || 0) > 0) tips.push({ kind: 'info', text: `FD and savings interest is taxed at your slab rate: about ${pctTxt(ordinary)} for you. A 7% FD earns about ${pctTxt(0.07 * (1 - ordinary))} after tax.` });
      tips.push({ kind: 'info', text: `Long-term gains on equity and equity funds are tax-free up to ${fmt(IN_YEARS.find((y) => y.id === P.year).cg.ltcgExempt, 'IN')} a year, then ${pctTxt(IN_YEARS.find((y) => y.id === P.year).cg.ltcg)}. Booking gains each year within the limit can lower future tax.` });
    } else {
      const std = cur.std;
      alt = { label: cur.itemizes ? 'Standard deduction instead' : 'If you itemised', total: null };
      const home = loans.filter((l) => l.kind === 'home');
      if (home.length) {
        if (cur.itemizes) tips.push({ kind: 'ok', text: `Itemising (${fmt(cur.itemized, 'US')}) beats the standard deduction (${fmt(std, 'US')}), so your mortgage interest lowers your tax.` });
        else tips.push({ kind: 'info', text: `Your itemised deductions (${fmt(cur.itemized, 'US')}) are below the standard deduction (${fmt(std, 'US')}), so mortgage interest saves no tax. The mortgage costs its full rate, which makes prepaying more valuable.` });
        if (cur.mortFrac < 1) tips.push({ kind: 'info', text: 'Mortgage interest is only deductible on up to $750,000 of home debt; this estimate scales it down.' });
      }
      if (cur.saltCap < US[P.year].salt.cap) tips.push({ kind: 'info', text: `Your state and local tax deduction is capped at ${fmt(cur.saltCap, 'US')} at this income (the cap shrinks above ${fmt(US[P.year].salt.phase, 'US')}).` });
      if (loans.some((l) => l.kind === 'education')) tips.push({ kind: 'info', text: cur.studentDed > 0 ? `Student-loan interest: you can deduct ${fmt(cur.studentDed, 'US')} this year (up to $2,500, less at higher incomes).` : 'Student-loan interest gives no deduction at your income (it phases out), so the loan costs its full rate.' });
      if (loans.some((l) => l.kind === 'car')) {
        if (!US[P.year].car) tips.push({ kind: 'info', text: 'Car-loan interest was not deductible in this year.' });
        else if (P.carQualifies) tips.push({ kind: cur.carDed > 0 ? 'save' : 'info', text: cur.carDed > 0 ? `Car-loan interest deduction: ${fmt(cur.carDed, 'US')} this year (new car assembled in the US, loan taken out after 2024; tax years 2025 to 2028).` : 'Your car-loan interest deduction is phased out at this income.' });
        else tips.push({ kind: 'info', text: 'For 2025 to 2028, interest on a loan for a new car assembled in the US (taken out after 2024) can be deductible up to $10,000. Tick “qualifies” if yours does.' });
      }
      tips.push({ kind: 'info', text: `Interest from savings, CDs and bonds is taxed as ordinary income: about ${pctTxt(ordinary)} for you including the state rate you entered. Long-term gains are taxed at about ${pctTxt(gains)}.` });
      if (cur.niit > 0) tips.push({ kind: 'info', text: `The 3.8% net investment income tax applies at your income (${fmt(cur.niit, 'US')}).` });
    }
    return { country, year: yInfo, years: list, tax: cur, alt, ordinary, gains, perLoan, totalBenefit, tips };
  }

  /**
   * Tax saved on loans, tax year by tax year, over their whole life (for My loans).
   * profile: as for analyse (country, income, regime…), the same every year; each year uses
   *   that year's rules, and years after the last we have repeat it (marked projected).
   * base: investment income each year { interest, savingsInterest, ltcg, stcg }.
   * loans: [{ name, kind, periods: [{ due (day number), interest, added, principal, prepaid, open }] }]
   * Interest counts in the tax year it is paid (India: April to March; US: calendar year). Interest
   * added to the loan is not paid, so it is not claimed. India: education-loan interest (80E) only
   * for 8 years from the first year it is paid. US: the car-loan deduction ends after 2028.
   */
  const CAR_LAST_YEAR = 2028;
  function loanTaxByYear(profile, base = {}, loans = []) {
    const country = profile && profile.country;
    if (country !== 'IN' && country !== 'US') return null;
    const list = years(country);
    const startMonth = country === 'IN' ? 4 : 1;
    const lastStart = +list.at(-1).start.slice(0, 4);
    const taxYearOf = (due) => { const d = new Date(due * 86400000); const y = d.getUTCFullYear(); return d.getUTCMonth() + 1 >= startMonth ? y : y - 1; };
    const labelOf = (y) => (country === 'US' ? String(y) : `${y < 2026 ? 'FY' : 'Tax year'} ${y}-${String((y + 1) % 100).padStart(2, '0')}`);

    // Each loan's interest paid, principal repaid and opening balance, by tax year.
    const byYear = new Map();
    loans.forEach((l, j) => {
      for (const p of l.periods || []) {
        const y = taxYearOf(p.due);
        if (!byYear.has(y)) byYear.set(y, loans.map((x) => ({ kind: x.kind, interest: 0, principal: 0, balance: 0, seen: false })));
        const f = byYear.get(y)[j];
        f.interest += p.interest - (p.added || 0);
        f.principal += p.principal + (p.prepaid || 0);
        if (!f.seen) { f.balance = p.open; f.seen = true; }
      }
    });
    const ys = [...byYear.keys()].sort((a, b) => a - b);
    // 80E: the first tax year each education loan's interest is paid.
    const eduFirst = loans.map((l, j) => (l.kind === 'education' ? ys.find((y) => byYear.get(y)[j].interest > 0.005) : null));

    function run(P0) {
      const rows = ys.map((y) => {
        const yearId = yearFor(country, `${y}-${String(startMonth).padStart(2, '0')}-01`);
        const P = { ...P0, country, year: yearId };
        const flows = byYear.get(y).map((f, j) => {
          let { interest } = f;
          if (country === 'IN' && f.kind === 'education' && eduFirst[j] != null && y > eduFirst[j] + 7) interest = 0;
          if (country === 'US' && f.kind === 'car' && y > CAR_LAST_YEAR) interest = 0;
          return { ...f, interest };
        });
        const none = taxFor(P, { ...base });
        const withL = taxFor(P, { ...base, ...loanFlows(flows) });
        const paid = byYear.get(y);
        const sum = (kind, k) => paid.filter((f) => !kind || f.kind === kind).reduce((t, f) => t + f[k], 0);
        const row = {
          y, label: labelOf(y), yearId, projected: y > lastStart || list.find((x) => x.id === yearId).status === 'projected',
          interest: sum(null, 'interest'), principal: sum(null, 'principal'),
          homeInterest: sum('home', 'interest'), homePrincipal: sum('home', 'principal'),
          eduInterest: sum('education', 'interest'), carInterest: sum('car', 'interest'),
          eduClaimable: flows.filter((f) => f.kind === 'education').reduce((t, f) => t + f.interest, 0),
          taxWithout: none.total, taxWith: withL.total, saved: Math.max(0, none.total - withL.total),
        };
        row.claims = country === 'IN'
          ? { homeInterest: withL.deductions.homeInterest || 0, homePrincipal: Math.max(0, (withL.deductions.sec80C || 0) - (none.deductions.sec80C || 0)), edu: withL.deductions.eduInterest || 0 }
          : { mortgage: withL.itemizes ? withL.mortgage : 0, mortFrac: withL.mortFrac, student: withL.studentDed, car: withL.carDed, itemizes: withL.itemizes, std: withL.std, itemized: withL.itemized };
        return row;
      });
      const tot = (k) => rows.reduce((t, r) => t + r[k], 0);
      return { rows, interest: tot('interest'), saved: tot('saved'), taxWith: tot('taxWith'), taxWithout: tot('taxWithout') };
    }

    const cur = run(profile);
    const out = { country, regime: country === 'IN' ? (profile.regime === 'old' ? 'old' : 'new') : null, ...cur, net: cur.interest - cur.saved };
    const has = (kind) => loans.some((l) => l.kind === kind);
    if (country === 'IN') {
      // The other regime, over the same years: total tax, and what the loans save in it.
      const other = run({ ...profile, regime: out.regime === 'old' ? 'new' : 'old' });
      out.alt = { regime: out.regime === 'old' ? 'new' : 'old', taxWith: other.taxWith, saved: other.saved };
      if (out.regime === 'old') {
        out.overCap = cur.rows.reduce((t, r) => t + Math.max(0, r.homeInterest - r.claims.homeInterest), 0);
        out.overCapYears = cur.rows.filter((r) => r.homeInterest - r.claims.homeInterest > 0.5).length;
        // Home-loan principal that 80C had no room for (other 80C investments fill it first).
        out.principalUnused = cur.rows.reduce((t, r) => t + Math.max(0, Math.min(r.homePrincipal, IN_LIMITS.sec80C) - r.claims.homePrincipal), 0);
        out.eduLost = cur.rows.reduce((t, r) => t + Math.max(0, r.eduInterest - r.eduClaimable), 0);
      }
    } else {
      out.noItemizeYears = has('home') ? cur.rows.filter((r) => r.homeInterest > 0.5 && !r.claims.itemizes).length : 0;
      out.mortgageCapped = cur.rows.some((r) => r.homeInterest > 0.5 && r.claims.mortFrac < 1);
      out.carEnded = has('car') && cur.rows.some((r) => r.y > CAR_LAST_YEAR && r.carInterest > 0.5);
    }
    return out;
  }

  // Minimal number formatting for tip text (the app re-formats figures it shows itself).
  function fmt(v, country) {
    return country === 'IN'
      ? `₹${Math.round(v).toLocaleString('en-IN')}`
      : `$${Math.round(v).toLocaleString('en-US')}`;
  }
  function pctTxt(v) { return `${(Math.round(v * 1000) / 10).toLocaleString('en-US')}%`; }

  const SOURCES = {
    IN: [
      ['Income Tax Department: tax rates for salaried individuals (AY 2026-27)', 'https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1'],
      ['Union Budget 2026-27 speech', 'https://www.indiabudget.gov.in/doc/budget_speech.pdf'],
    ],
    US: [
      ['IRS: 2026 inflation adjustments (Rev. Proc. 2025-32)', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill'],
      ['IRS Rev. Proc. 2026-35 (2027 figures)', 'https://www.irs.gov/pub/irs-drop/rp-26-35.pdf'],
      ['IRS: car loan interest deduction guidance', 'https://www.irs.gov/pub/irs-pdf/p6126.pdf'],
    ],
  };

  const api = { years, yearFor, indiaTax, usTax, taxFor, loanBenefit, analyse, loanTaxByYear, SOURCES, IN_LIMITS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Tax = api;
})(typeof window !== 'undefined' ? window : globalThis);
