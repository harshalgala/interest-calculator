/* Strategy: the best way to use savings and spare money to pay the loans off. */
document.querySelector('main').insertAdjacentHTML('beforeend', /* html */ `
<section class="panel" id="panel-strategy" role="region" aria-label="Strategy" data-calc="strategy" hidden>
  <form class="card form" id="form-strategy" autocomplete="off" novalidate>
    <h2>Pay-off strategy</h2>
    <p class="form-intro">Add what you own and the money coming in. See the best way to use it to pay less interest, after tax.</p>

    <h3 class="form-sec"><span class="step">1</span> Your loans</h3>
    <div id="st-loans" class="st-loans"></div>
    <button type="button" class="btn ghost small" data-goto="portfolio">Edit loans in My loans</button>

    <h3 class="form-sec"><span class="step">2</span> What you have and what’s coming</h3>
    <div id="st-items" class="st-items"></div>
    <div class="st-add">
      <label class="sr-only" for="st-add-kind">Kind to add</label>
      <select id="st-add-kind"></select>
      <button type="button" class="btn ghost" id="st-add">+ Add</button>
    </div>

    <h3 class="form-sec"><span class="step">3</span> Each month</h3>
    <div class="row-2">
      <div class="field"><label for="st-surplus">Spare money <span class="unit">a month</span></label><input id="st-surplus" name="surplus" type="number" min="0" step="any" inputmode="decimal" data-echo /><small>Left after expenses, EMIs and SIPs.</small></div>
      <div class="field"><label for="st-reserve">Emergency fund <span class="unit">months of EMIs</span></label><input id="st-reserve" name="reserveMonths" type="number" min="0" step="1" inputmode="numeric" /><small>Kept in savings, never used.</small></div>
    </div>
    <div class="row-2">
      <div class="field"><label for="st-every">Prepay spare money</label>
        <select id="st-every" name="every"><option value="1">Every month</option><option value="3">Every 3 months</option><option value="6">Every 6 months</option><option value="12">Once a year</option></select></div>
      <div class="field"><label for="st-order">Pay off first</label>
        <select id="st-order" name="order"><option value="rate">Costliest loan (saves most)</option><option value="balance">Smallest loan (quick wins)</option></select></div>
    </div>
    <details class="advanced">
      <summary>Rates for comparison</summary>
      <div class="row-2">
        <div class="field"><label for="st-alt">Spare cash earns <span class="unit">% p.a.</span></label><input id="st-alt" name="altRate" type="number" step="any" inputmode="decimal" /><small>A safe rate, like an FD.</small></div>
        <div class="field"><label for="st-mkt">Market return <span class="unit">% p.a.</span></label><input id="st-mkt" name="marketRate" type="number" step="any" inputmode="decimal" /><small>Used for “Invest instead”. Not guaranteed.</small></div>
      </div>
    </details>

    <h3 class="form-sec"><span class="step">4</span> Tax <span class="unit">(estimate)</span></h3>
    <div class="field">
      <div class="segmented" role="radiogroup" aria-label="Tax country">
        <label><input type="radio" name="taxCountry" value="none" /><span>Skip</span></label>
        <label><input type="radio" name="taxCountry" value="IN" /><span>India</span></label>
        <label><input type="radio" name="taxCountry" value="US" /><span>United States</span></label>
      </div>
    </div>
    <div data-tax-any>
      <div class="field"><label for="st-year">Tax year</label><select id="st-year" name="taxYear"></select><small data-out="yearNote"></small></div>
      <div class="field"><label for="st-income">Yearly income <span class="unit">before tax</span></label><input id="st-income" name="income" type="number" min="0" step="any" inputmode="decimal" data-echo /><small>Salary and other income. Interest from step 2 is added for you.</small></div>
    </div>
    <div data-tax="IN">
      <div class="row-2">
        <div class="field"><span class="label">Regime you use</span>
          <div class="segmented" role="radiogroup" aria-label="Tax regime">
            <label><input type="radio" name="regime" value="new" /><span>New</span></label>
            <label><input type="radio" name="regime" value="old" /><span>Old</span></label>
          </div></div>
        <div class="field"><label for="st-age">Age</label>
          <select id="st-age" name="age"><option value="below60">Below 60</option><option value="senior">60 to 79</option><option value="superSenior">80 or more</option></select></div>
      </div>
      <label class="check"><input type="checkbox" name="salaried" checked /> Salaried or pensioner (standard deduction)</label>
      <div class="row-2">
        <div class="field"><label for="st-80c">Other 80C <span class="unit">a year</span></label><input id="st-80c" name="other80C" type="number" min="0" step="any" inputmode="decimal" /><small>PPF, EPF, ELSS, insurance (old regime).</small></div>
        <div class="field"><label for="st-oded">Other deductions</label><input id="st-oded" name="otherDed" type="number" min="0" step="any" inputmode="decimal" /><small>80D, NPS 80CCD(1B)… (old regime).</small></div>
      </div>
    </div>
    <div data-tax="US">
      <div class="row-2">
        <div class="field"><label for="st-status">Filing status</label>
          <select id="st-status" name="status"><option value="single">Single</option><option value="mfj">Married filing jointly</option><option value="hoh">Head of household</option></select></div>
        <div class="field"><label for="st-state">State income tax <span class="unit">%</span></label><input id="st-state" name="stateRate" type="number" min="0" step="any" inputmode="decimal" /><small>Your top state rate, 0 if none.</small></div>
      </div>
      <div class="row-2">
        <div class="field"><label for="st-salt">State &amp; local taxes paid</label><input id="st-salt" name="salt" type="number" min="0" step="any" inputmode="decimal" /><small>Income or sales tax + property tax, a year.</small></div>
        <div class="field"><label for="st-item">Other itemized</label><input id="st-item" name="otherItemized" type="number" min="0" step="any" inputmode="decimal" /><small>Charity, medical above the floor…</small></div>
      </div>
      <label class="check"><input type="checkbox" name="carQualifies" /> My car loan qualifies (new car assembled in the US, loan taken after 2024)</label>
    </div>
    <p class="fine">Tax is an estimate with simplified rules, not a quote or tax advice.</p>
  </form>

  <div class="results">
    <div class="card hero">
      <p class="hero-label" data-out="heroLabel">With the suggested plan</p>
      <p class="hero-value" data-out="hero">—</p>
      <p class="hero-sub" data-out="heroSub"></p>
    </div>
    <div class="notice warn" role="note"><b>Estimate only, not an exact quote.</b> Taxes, penalties and returns are simplified, and market returns are not guaranteed. Check figures with your bank and a tax adviser before acting.</div>
    <div class="notice" data-notice hidden></div>
    <div class="stats" data-stats></div>

    <div class="card half">
      <div class="card-head"><h3>What to do</h3></div>
      <p class="card-note">In date order. “On its own” is what that step saves if you did only that step.</p>
      <ol class="st-actions" id="st-actions"></ol>
      <div class="st-apply">
        <button type="button" class="btn" id="st-apply">Add these prepayments to My loans</button>
        <small class="muted">Adds the plan’s prepayments to your loans so My loans shows the exact day-by-day effect.</small>
      </div>
    </div>

    <div class="card order-card half" id="st-order-card" hidden>
      <div class="card-head"><h3>Costliest first or smallest first?</h3></div>
      <p class="card-note">Which loan your spare money goes to first. <b>Costliest first</b> pays the least interest. <b>Smallest first</b> closes a loan sooner, a quick win that keeps some people going.</p>
      <div data-order-ways></div>
      <p class="order-verdict" data-order-verdict></p>
      <div class="table-wrap compact"><table class="scen-table order-table" data-order-table></table></div>
      <div class="st-apply"><button type="button" class="btn ghost" id="st-order-switch" hidden></button></div>
    </div>

    <div class="card chart-card half">
      <div class="card-head"><h3>Every rate, after tax</h3></div>
      <p class="card-note">Loans cost what’s on the orange bars. Money earning less than a loan costs is worth using to prepay it.</p>
      <div class="chart-wrap" id="st-ladder-wrap"><canvas id="chart-st-ladder" role="img" aria-label="Rates after tax: loans compared with investments"></canvas></div>
    </div>

    <div class="card">
      <div class="card-head"><h3>Three ways compared <span class="pill real-tag">in today’s money</span></h3></div>
      <div class="real-bar" data-real></div>
      <div class="table-wrap"><table class="scen-table" id="st-scen"></table></div>
      <p class="card-note" data-out="scenNote"></p>
      <div class="chart-pair">
        <div>
          <p class="chart-sub">What you’re worth (what you own minus what you owe)</p>
          <div class="chart-wrap"><canvas id="chart-st-net" role="img" aria-label="Net worth over time for the three ways"></canvas></div>
        </div>
        <div>
          <p class="chart-sub">What you still owe</p>
          <div class="chart-wrap"><canvas id="chart-st-debt" role="img" aria-label="Loan balance over time for the three ways"></canvas></div>
        </div>
      </div>
    </div>

    <div class="card half" id="st-taxcard" hidden>
      <div class="card-head"><h3 data-out="taxTitle">Your tax picture</h3></div>
      <div id="st-tax"></div>
    </div>

    <div class="card table-card">
      <div class="card-head"><h3>Timeline</h3></div>
      <p class="card-note">Money coming in and what the suggested plan does with it.</p>
      <div class="table-wrap"><table data-table></table></div>
    </div>
    <div class="actions" data-actions></div>
  </div>
</section>
`);
