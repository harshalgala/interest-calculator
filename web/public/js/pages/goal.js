/* Goal planner: what to save each month to reach an amount by a date. */
document.querySelector('main').insertAdjacentHTML('beforeend', /* html */ `
<section class="panel" id="panel-goal" role="region" aria-label="Goal planner" data-calc="goal" hidden>
  <form class="card form" id="form-goal" autocomplete="off" novalidate>
    <h2>Goal planner</h2>
    <p class="form-intro">How much to save each month to reach an amount by a date, with rising prices counted.</p>

    <div class="field">
      <label for="gp-target">Goal amount <span class="unit">in today’s money</span></label>
      <input id="gp-target" name="target" type="number" min="0" step="any" inputmode="decimal" data-echo />
    </div>
    <div class="field">
      <label for="gp-date">Reach it by</label>
      <input id="gp-date" name="date" type="date" />
    </div>
    <div class="field">
      <label for="gp-initial">Already saved for it</label>
      <input id="gp-initial" name="initial" type="number" min="0" step="any" inputmode="decimal" data-echo />
    </div>
    <div class="row-2">
      <div class="field">
        <label for="gp-rate">Return <span class="unit">% a year</span></label>
        <input id="gp-rate" name="rate" type="number" step="any" inputmode="decimal" />
      </div>
      <div class="field">
        <label for="gp-inf">Inflation <span class="unit">% a year</span></label>
        <input id="gp-inf" name="inflation" type="number" min="0" step="any" inputmode="decimal" />
      </div>
    </div>
    <small class="form-note">Inflation is how fast prices rise. It makes the goal cost more by the time you get there. Enter 0 to leave it out.</small>
    <div class="field">
      <label for="gp-step">Raise the monthly saving each year by <span class="unit">%</span></label>
      <input id="gp-step" name="stepPct" type="number" min="0" step="any" inputmode="decimal" />
      <small>For example, as your pay goes up. Starts lower, ends higher.</small>
    </div>
    <small class="form-note">Worked out from today, with the first saving a month from now. Returns are added monthly, before tax, and are not guaranteed.</small>
  </form>

  <div class="results">
    <div class="card hero">
      <p class="hero-label" data-out="heroLabel">Save each month</p>
      <p class="hero-value" data-out="hero">—</p>
      <p class="hero-sub" data-out="heroSub"></p>
    </div>
    <div class="notice" data-notice hidden></div>
    <div class="card real-bar" data-real data-own></div>
    <div class="stats" data-stats></div>
    <div class="card chart-card pair">
      <div class="card-head"><h3>On the way to your goal <span class="pill real-tag">in today’s money</span></h3></div>
      <div class="chart-wrap"><canvas id="chart-goal" aria-label="Goal chart" role="img"></canvas></div>
    </div>
    <div class="card table-card pair">
      <div class="card-head">
        <h3>Schedule <span class="pill real-tag">in today’s money</span></h3>
        <div class="segmented small" role="radiogroup" aria-label="Schedule view">
          <label><input type="radio" name="view-goal" value="years" checked /><span>Yearly</span></label>
          <label><input type="radio" name="view-goal" value="months" /><span>Monthly</span></label>
        </div>
      </div>
      <div class="table-wrap"><table data-table></table></div>
    </div>
    <div class="actions" data-actions></div>
  </div>
</section>
`);
