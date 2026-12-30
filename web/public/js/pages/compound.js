/* Savings: how money grows with interest and regular deposits. */
document.querySelector('main').insertAdjacentHTML('beforeend', /* html */ `
<section class="panel" id="panel-compound" role="region" aria-label="Savings" data-calc="compound" hidden>
  <form class="card form" id="form-compound" autocomplete="off" novalidate>
    <h2>Savings growth</h2>
    <p class="form-intro">How much your money grows with compound interest, regular deposits or withdrawals.</p>

    <div class="field">
      <label for="ci-initial">Initial amount</label>
      <input id="ci-initial" name="initial" type="number" step="any" inputmode="decimal" value="10000" data-echo />
    </div>

    <div class="field">
      <label for="ci-rate">Annual interest rate <span class="unit">%</span></label>
      <input id="ci-rate" name="rate" type="number" step="any" inputmode="decimal" value="5" />
      <small>Use a negative rate to model a loss.</small>
    </div>

    <div class="row-2">
      <div class="field">
        <label for="ci-years">Years</label>
        <input id="ci-years" name="years" type="number" min="0" max="200" step="1" inputmode="numeric" value="10" />
      </div>
      <div class="field">
        <label for="ci-months">Months</label>
        <input id="ci-months" name="months" type="number" min="0" max="11" step="1" inputmode="numeric" value="0" />
      </div>
    </div>

    <div class="field">
      <span class="label">Interest type</span>
      <div class="segmented" role="radiogroup">
        <label><input type="radio" name="mode" value="compound" checked /><span>Compound</span></label>
        <label><input type="radio" name="mode" value="simple" /><span>Simple</span></label>
      </div>
    </div>

    <div class="field">
      <label for="ci-cf">Compounding frequency</label>
      <select id="ci-cf" name="compoundFreq" data-freq="all+continuous"></select>
    </div>

    <fieldset>
      <legend>Regular deposits / withdrawals</legend>
      <div class="field">
        <label for="ci-contrib">Amount each period</label>
        <input id="ci-contrib" name="contribution" type="number" step="any" inputmode="decimal" value="100" />
        <small>Positive = deposit, negative = withdrawal.</small>
      </div>
      <div class="row-2">
        <div class="field">
          <label for="ci-df">Frequency</label>
          <select id="ci-df" name="contribFreq" data-freq="all"></select>
        </div>
        <div class="field">
          <label for="ci-timing">Timing</label>
          <select id="ci-timing" name="contribTiming">
            <option value="end">End of period</option>
            <option value="start">Start of period</option>
          </select>
        </div>
      </div>

      <details class="advanced">
        <summary>Advanced contribution options</summary>
        <div class="row-2">
          <div class="field">
            <label for="ci-chg">Change each year</label>
            <select id="ci-chg" name="contribChangeType">
              <option value="none">No change</option>
              <option value="percent">By percentage</option>
              <option value="amount">By fixed amount</option>
            </select>
          </div>
          <div class="field">
            <label for="ci-chgv">Change by</label>
            <input id="ci-chgv" name="contribChangeValue" type="number" step="any" inputmode="decimal" value="0" />
            <small>Negative to decrease.</small>
          </div>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="ci-cs">Start after year</label>
            <input id="ci-cs" name="contribStart" type="number" min="0" step="any" inputmode="decimal" value="0" />
          </div>
          <div class="field">
            <label for="ci-ce">Stop after year</label>
            <input id="ci-ce" name="contribEnd" type="number" min="0" step="any" inputmode="decimal" placeholder="End" />
          </div>
        </div>
      </details>
    </fieldset>

    <fieldset>
      <legend>One-off lump sums</legend>
      <div class="list" data-list="lumps" data-cols="year:After year (e.g. 2.5),amount:Amount (− to withdraw)"></div>
      <button type="button" class="btn ghost small" data-add="lumps">+ Add lump sum</button>
    </fieldset>
  </form>

  <div class="results">
    <div class="card hero">
      <p class="hero-label" data-out="heroLabel">Future value</p>
      <p class="hero-value" data-out="futureValue">—</p>
      <p class="hero-sub" data-out="heroSub"></p>
    </div>
    <div class="card real-bar" data-real></div>
    <div class="stats" data-stats></div>
    <div class="card chart-card pair">
      <div class="card-head"><h3>Growth over time <span class="pill real-tag">in today’s money</span></h3></div>
      <div class="chart-wrap"><canvas id="chart-compound" aria-label="Growth chart" role="img"></canvas></div>
    </div>
    <div class="card table-card pair">
      <div class="card-head">
        <h3>Schedule <span class="pill real-tag">in today’s money</span></h3>
        <div class="segmented small" role="radiogroup" aria-label="Schedule view">
          <label><input type="radio" name="view-compound" value="years" checked /><span>Yearly</span></label>
          <label><input type="radio" name="view-compound" value="months" /><span>Monthly</span></label>
        </div>
      </div>
      <div class="table-wrap"><table data-table></table></div>
    </div>
    <div class="actions" data-actions></div>
  </div>
</section>
`);
