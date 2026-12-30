/* EMI calculator: the EMI, amount, rate or term of one loan. */
document.querySelector('main').insertAdjacentHTML('beforeend', /* html */ `
<section class="panel" id="panel-loan" role="region" aria-label="EMI calculator" data-calc="loan" hidden>
  <form class="card form" id="form-loan" autocomplete="off" novalidate>
    <h2>EMI calculator</h2>
    <p class="form-intro">Work out the EMI, how much you can borrow, the rate or the term, from the other three.</p>

    <div class="field">
      <label for="ln-solve">Calculate</label>
      <select id="ln-solve" name="solveFor">
        <option value="repayment">Repayment</option>
        <option value="amount">Loan amount I can borrow</option>
        <option value="rate">Interest rate</option>
        <option value="term">Loan term (how long?)</option>
      </select>
    </div>

    <div class="field" data-solve="amount">
      <label for="ln-amount">Loan amount</label>
      <input id="ln-amount" name="amount" type="number" min="0" step="any" inputmode="decimal" value="100000" data-echo />
    </div>
    <div class="field" data-solve="rate">
      <label for="ln-rate">Interest rate <span class="unit">% p.a.</span></label>
      <input id="ln-rate" name="rate" type="number" min="0" step="any" inputmode="decimal" value="10" />
    </div>
    <div class="row-2" data-solve="term">
      <div class="field">
        <label for="ln-years">Years</label>
        <input id="ln-years" name="years" type="number" min="0" max="100" step="1" inputmode="numeric" value="10" />
      </div>
      <div class="field">
        <label for="ln-months">Months</label>
        <input id="ln-months" name="months" type="number" min="0" max="11" step="1" inputmode="numeric" value="0" />
      </div>
    </div>
    <div class="field">
      <label for="ln-freq">Repayment frequency</label>
      <select id="ln-freq" name="freq">
        <option value="monthly">Monthly</option>
        <option value="fortnightly">Fortnightly</option>
        <option value="weekly">Weekly</option>
      </select>
    </div>
    <div class="field" data-solve="repayment">
      <label for="ln-repay">Repayment (principal &amp; interest)</label>
      <input id="ln-repay" name="repayment" type="number" min="0" step="any" inputmode="decimal" value="1000" />
    </div>

    <details class="advanced">
      <summary>Extra repayments &amp; offset</summary>
      <div class="field">
        <label for="ln-extra">Extra repayment each period</label>
        <input id="ln-extra" name="extra" type="number" min="0" step="any" inputmode="decimal" value="0" />
      </div>
      <div class="field">
        <label for="ln-offset">Offset account balance</label>
        <input id="ln-offset" name="offset" type="number" min="0" step="any" inputmode="decimal" value="0" />
        <small>Interest is charged on loan balance minus offset.</small>
      </div>
    </details>

    <details class="advanced">
      <summary>Interest-only period &amp; rate changes</summary>
      <div class="field">
        <label for="ln-io">Interest-only / repayment holiday (years)</label>
        <input id="ln-io" name="ioYears" type="number" min="0" step="any" inputmode="decimal" value="0" />
      </div>
      <div class="field">
        <span class="label">Rate changes</span>
        <div class="list" data-list="rateChanges" data-cols="year:From year,rate:New rate %"></div>
        <button type="button" class="btn ghost small" data-add="rateChanges">+ Add rate change</button>
      </div>
      <div class="field">
        <label for="ln-rcm">When the rate changes</label>
        <select id="ln-rcm" name="rateChangeMode">
          <option value="keepTerm">Change repayment, keep term</option>
          <option value="keepPayment">Keep repayment, term changes</option>
        </select>
      </div>
    </details>

    <details class="advanced">
      <summary>Fees &amp; extra costs</summary>
      <div class="field">
        <label for="ln-fu">Upfront fees</label>
        <input id="ln-fu" name="feeUpfront" type="number" min="0" step="any" inputmode="decimal" value="0" />
      </div>
      <div class="row-2">
        <div class="field">
          <label for="ln-fm">Monthly fees</label>
          <input id="ln-fm" name="feeMonthly" type="number" min="0" step="any" inputmode="decimal" value="0" />
        </div>
        <div class="field">
          <label for="ln-fa">Yearly costs</label>
          <input id="ln-fa" name="feeAnnual" type="number" min="0" step="any" inputmode="decimal" value="0" />
          <small>Insurance, tax, maintenance…</small>
        </div>
      </div>
    </details>
  </form>

  <div class="results">
    <div class="card hero">
      <p class="hero-label" data-out="heroLabel">Repayment</p>
      <p class="hero-value" data-out="hero">—</p>
      <p class="hero-sub" data-out="heroSub"></p>
    </div>
    <div class="notice" data-notice hidden></div>
    <div class="card real-bar" data-real></div>
    <div class="stats" data-stats></div>
    <div class="card chart-card pair">
      <div class="card-head"><h3>Balance &amp; interest <span class="pill real-tag">in today’s money</span></h3></div>
      <div class="chart-wrap"><canvas id="chart-loan" aria-label="Loan chart" role="img"></canvas></div>
    </div>
    <div class="card table-card pair">
      <div class="card-head">
        <h3>Amortization schedule</h3>
        <div class="segmented small" role="radiogroup" aria-label="Schedule view">
          <label><input type="radio" name="view-loan" value="years" checked /><span>Yearly</span></label>
          <label><input type="radio" name="view-loan" value="rows" /><span>Each repayment</span></label>
        </div>
      </div>
      <div class="table-wrap"><table data-table></table></div>
    </div>
    <div class="actions" data-actions></div>
  </div>
</section>
`);
