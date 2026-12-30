/* SIP returns: what investing every month could grow to. */
document.querySelector('main').insertAdjacentHTML('beforeend', /* html */ `
<section class="panel" id="panel-sip" role="region" aria-label="SIP returns" data-calc="sip" hidden>
  <form class="card form" id="form-sip" autocomplete="off" novalidate>
    <h2>SIP &amp; mutual fund returns</h2>
    <p class="form-intro">What investing every month could grow to. Markets don’t pay a fixed rate, so you get a range.</p>

    <div class="field">
      <label for="sip-monthly">Invest each month <span class="unit">SIP</span></label>
      <input id="sip-monthly" name="monthly" type="number" min="0" step="any" inputmode="decimal" data-echo />
    </div>
    <div class="field">
      <label for="sip-initial">Invest once, today <span class="unit">optional</span></label>
      <input id="sip-initial" name="initial" type="number" min="0" step="any" inputmode="decimal" data-echo />
    </div>
    <div class="row-2">
      <div class="field">
        <label for="sip-years">Years</label>
        <input id="sip-years" name="years" type="number" min="1" max="100" step="any" inputmode="decimal" />
      </div>
      <div class="field">
        <label for="sip-step">Raise it each year <span class="unit">%</span></label>
        <input id="sip-step" name="stepPct" type="number" min="0" step="any" inputmode="decimal" />
      </div>
    </div>

    <fieldset>
      <legend>Yearly return, three ways</legend>
      <div class="field">
        <label for="sip-low">Pessimistic <span class="unit">% a year</span></label>
        <input id="sip-low" name="low" type="number" step="any" inputmode="decimal" />
      </div>
      <div class="field">
        <label for="sip-mid">Expected <span class="unit">% a year</span></label>
        <input id="sip-mid" name="mid" type="number" step="any" inputmode="decimal" />
      </div>
      <div class="field">
        <label for="sip-high">Optimistic <span class="unit">% a year</span></label>
        <input id="sip-high" name="high" type="number" step="any" inputmode="decimal" />
      </div>
      <small class="form-note">Your own guesses, not a forecast. A fund’s 10-year returns, in good and bad periods, are a useful guide. Use a minus sign for a loss.</small>
    </fieldset>
    <small class="form-note">Enter returns after the fund’s own costs, as funds report them. Tax is not taken off.</small>
  </form>

  <div class="results">
    <div class="card hero">
      <p class="hero-label" data-out="heroLabel">Expected value</p>
      <p class="hero-value" data-out="hero">—</p>
      <p class="hero-sub" data-out="heroSub"></p>
    </div>
    <div class="notice" data-notice hidden></div>
    <div class="card real-bar" data-real></div>
    <div class="card sip-range">
      <div class="card-head"><h3>What it could be worth <span class="pill real-tag">in today’s money</span></h3></div>
      <div class="cmp-opts" data-sip-range></div>
      <p class="card-note">Not guaranteed. Real returns go up and down each year, and can fall outside this range.</p>
    </div>
    <div class="stats" data-stats></div>
    <div class="card chart-card pair">
      <div class="card-head"><h3>The range over time <span class="pill real-tag">in today’s money</span></h3></div>
      <div class="chart-wrap"><canvas id="chart-sip" aria-label="Chart of the pessimistic, expected and optimistic values over time" role="img"></canvas></div>
    </div>
    <div class="card table-card pair">
      <div class="card-head">
        <h3>Year by year <span class="pill real-tag">in today’s money</span></h3>
        <div class="segmented small" role="radiogroup" aria-label="Schedule view">
          <label><input type="radio" name="view-sip" value="years" checked /><span>Yearly</span></label>
          <label><input type="radio" name="view-sip" value="months" /><span>Monthly</span></label>
        </div>
      </div>
      <div class="table-wrap"><table data-table></table></div>
    </div>
    <div class="actions" data-actions></div>
  </div>
</section>
`);
