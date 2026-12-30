/* Retirement: how long money lasts, or how much is needed to stop working. */
document.querySelector('main').insertAdjacentHTML('beforeend', /* html */ `
<section class="panel" id="panel-retire" role="region" aria-label="Retirement" data-calc="retire" hidden>
  <form class="card form" id="form-retire" autocomplete="off" novalidate>
    <h2>Retirement &amp; withdrawals</h2>
    <p class="form-intro">Living off your savings: a systematic withdrawal plan (SWP), and what you need to stop working (FIRE).</p>
    <div class="field">
      <label for="rt-ask">What do you want to know?</label>
      <select id="rt-ask" name="ask">
        <option value="last">How long will it last?</option>
        <option value="income">How much can I take out?</option>
        <option value="need">How much do I need?</option>
      </select>
    </div>
    <div class="field" data-ask="last income">
      <label for="rt-corpus">What you have now</label>
      <input id="rt-corpus" name="corpus" type="number" step="any" inputmode="decimal" min="0" data-echo />
    </div>
    <div class="field" data-ask="last need">
      <label for="rt-spend"><span data-out="spendLabel">Take out each month</span> <span class="unit">in today’s money</span></label>
      <input id="rt-spend" name="spend" type="number" step="any" inputmode="decimal" min="0" data-echo />
      <small>It goes up each year with prices, so it keeps buying the same.</small>
    </div>
    <div class="field" data-ask="need">
      <label for="rt-stop">Stop working in <span class="unit">years</span></label>
      <input id="rt-stop" name="stopIn" type="number" step="any" inputmode="decimal" min="0" max="100" />
      <small>Enter 0 if you’re stopping now.</small>
    </div>
    <div class="field" data-ask="income need">
      <label for="rt-years">Make it last for <span class="unit">years</span></label>
      <input id="rt-years" name="years" type="number" step="any" inputmode="decimal" min="1" max="100" />
    </div>
    <div class="field" data-ask="need">
      <label for="rt-saved">Already saved for it</label>
      <input id="rt-saved" name="saved" type="number" step="any" inputmode="decimal" min="0" data-echo />
    </div>
    <div class="field">
      <label for="rt-inf">Prices rise <span class="unit">% a year</span></label>
      <input id="rt-inf" name="inflation" type="number" step="any" inputmode="decimal" min="0" max="100" />
    </div>

    <fieldset>
      <legend>Yearly return, three ways</legend>
    <div class="field">
      <label for="rt-low">Pessimistic <span class="unit">% a year</span></label>
      <input id="rt-low" name="low" type="number" step="any" inputmode="decimal" />
    </div>
    <div class="field">
      <label for="rt-mid">Expected <span class="unit">% a year</span></label>
      <input id="rt-mid" name="mid" type="number" step="any" inputmode="decimal" />
    </div>
    <div class="field">
      <label for="rt-high">Optimistic <span class="unit">% a year</span></label>
      <input id="rt-high" name="high" type="number" step="any" inputmode="decimal" />
    </div>
      <small class="form-note">Your own guesses, not a forecast. Money you live on is often kept in safer funds, which return less.</small>
    </fieldset>
    <div class="field">
      <span class="label">First year of taking money out</span>
      <div class="segmented" role="radiogroup" aria-label="First year of taking money out">
        <label><input type="radio" name="shock" value="0" checked /><span>Usual return</span></label>
        <label><input type="radio" name="shock" value="20" /><span>Markets fall 20%</span></label>
      </div>
      <small>A bad start does the most damage, because you sell while prices are low.</small>
    </div>
    <small class="form-note">Money comes out at the start of each month. Tax on withdrawals and fund exit charges are not taken off.</small>
  </form>

  <div class="results">
    <div class="card hero">
      <p class="hero-label" data-out="heroLabel">Expected to last</p>
      <p class="hero-value" data-out="hero">—</p>
      <p class="hero-sub" data-out="heroSub"></p>
    </div>
    <div class="notice" data-notice hidden></div>
    <div class="card real-bar" data-real data-own></div>
    <div class="card sip-range">
      <div class="card-head"><h3><span data-out="rangeTitle">How long it could last</span></h3></div>
      <div class="cmp-opts" data-range></div>
      <p class="card-note">Not guaranteed. Real returns go up and down each year, and can fall outside this range.</p>
    </div>
    <div class="stats" data-stats></div>
    <p class="card-note retire-rule" data-out="rule"></p>
    <div class="card chart-card">
      <div class="card-head"><h3>What you have left <span class="pill real-tag">in today’s money</span></h3></div>
      <p class="card-note" data-out="chartNote"></p>
      <div class="chart-wrap"><canvas id="chart-retire" aria-label="Chart of the money left over time at the three returns" role="img"></canvas></div>
    </div>
    <div class="card table-card">
      <div class="card-head">
        <h3>At the expected return <span class="pill real-tag">in today’s money</span></h3>
        <div class="segmented small" role="radiogroup" aria-label="Schedule view">
          <label><input type="radio" name="view-retire" value="years" checked /><span>Yearly</span></label>
          <label><input type="radio" name="view-retire" value="months" /><span>Monthly</span></label>
        </div>
      </div>
      <div class="table-wrap"><table data-table></table></div>
    </div>
    <div class="actions" data-actions></div>
  </div>
</section>
`);
