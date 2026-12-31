/* My loans: several loans charged by the day, and what goes with them. app.js adds the loans. */
document.querySelector('main').insertAdjacentHTML('beforeend', /* html */ `
<section class="panel" id="panel-portfolio" role="region" aria-label="My loans" data-calc="portfolio" hidden>
  <form class="card form" id="form-portfolio" autocomplete="off" novalidate>
    <h2>My loans</h2>
    <p class="form-intro">Interest charged every day, paid on the <b>1st of each month</b>. Add all your loans to see what you pay each month.</p>

    <div class="loans" id="pf-loans"></div>
    <button type="button" class="btn ghost" id="pf-add">+ Add another loan</button>
    <button type="button" class="btn ghost" id="pf-letter" data-letter-open>Fill in from a loan letter</button>

    <details class="advanced">
      <summary>Day count</summary>
      <div class="field">
        <label for="pf-basis">Days in a year</label>
        <select id="pf-basis" name="basis"></select>
        <small>Actual / 365 is what most banks use.</small>
      </div>
    </details>
  </form>

  <div class="results">
    <div class="card hero">
      <p class="hero-label" data-out="heroLabel">Next payment</p>
      <p class="hero-value" data-out="hero">—</p>
      <p class="hero-sub" data-out="heroSub"></p>
    </div>
    <div class="notice" data-notice hidden></div>
    <nav class="views" aria-label="Sections of My loans">
      <button type="button" data-view="overview">Overview</button>
      <button type="button" data-view="schedule">Schedule</button>
      <button type="button" data-view="tax">Tax</button>
      <button type="button" data-view="rates">Rate changes</button>
      <button type="button" data-view="switch">Switch lender</button>
      <button type="button" data-view="remind">Reminders</button>
    </nav>
    <div class="card real-bar" data-real data-in="overview"></div>
    <div class="stats" data-stats data-in="overview"></div>
    <button type="button" class="cross-link" data-goto="strategy" data-in="overview">
      <span><b>Have savings, FDs or a bonus coming?</b> See how to use them to pay these loans off faster, after tax.</span>
      <span class="cross-arrow" aria-hidden="true">→</span>
    </button>

    <div class="card table-card" data-in="overview">
      <div class="card-head"><h3>Interest only or EMI?</h3></div>
      <p class="card-note">Both ways of paying, for each loan. The highlighted one is what you picked; the schedule and charts use it.</p>
      <div class="cmp-grid" data-compare></div>
    </div>

    <div class="card remind-card" id="pf-remind" data-in="remind">
      <div class="card-head">
        <h3>Payment reminders</h3>
        <label class="check"><input type="checkbox" id="pf-remind-on" /> <span>Remind me</span></label>
      </div>
      <p class="card-note">Put each EMI or interest payment in your calendar, with the amount and an alert at the time you choose.</p>
      <div data-remind-body hidden>
        <div class="refi-form">
          <div class="field"><label for="pf-remind-when">Remind me</label>
            <select id="pf-remind-when"><option value="0">On the due date</option><option value="1">1 day before</option><option value="2">2 days before</option><option value="3">3 days before</option><option value="5">5 days before</option><option value="7">A week before</option><option value="day">On a date I pick</option></select>
            <small>Payments are due on the 1st.</small></div>
          <div class="field" data-remind-day><label for="pf-remind-day">Date each month <span class="unit">1 to 31</span></label><input id="pf-remind-day" type="number" min="1" max="31" step="1" inputmode="numeric" /><small data-remind-day-note></small></div>
          <div class="field"><label for="pf-remind-time">At</label><input id="pf-remind-time" type="time" /></div>
          <div class="field"><label for="pf-remind-span">For</label>
            <select id="pf-remind-span"><option value="12">Next 12 payments</option><option value="24">Next 24 payments</option><option value="all">All payments</option></select></div>
          <div class="field" data-remind-each><label for="pf-remind-each">With several loans</label>
            <select id="pf-remind-each"><option value="">One for all loans</option><option value="1">One for each loan</option></select></div>
        </div>
        <div data-remind-out></div>
        <button type="button" class="btn" id="pf-remind-add"></button>
        <details class="more">
          <summary>How to add, change or stop them</summary>
          <ul class="tips" data-remind-tips>
            <li><b>iPhone, iPad or Mac:</b> open the file, then choose <b>Add All</b>.</li>
            <li><b>Android:</b> open the file with your calendar app. If it can’t add it, use Google Calendar on a computer.</li>
            <li><b>Google Calendar on a computer:</b> Settings → <b>Import &amp; export</b> → choose the file. It may use its own alert time, so check the calendar’s notification setting.</li>
            <li><b>Tip:</b> put them in a calendar of their own, such as “Loans”. Then you can remove or replace them all at once.</li>
            <li><b>If your loans, rates or reminder time change,</b> delete the old reminders and add them again. This app can’t change or delete what is already in your calendar.</li>
          </ul>
        </details>
      </div>
    </div>

    <div class="card tax-loan-card" id="pf-tax" data-in="tax">
      <div class="card-head"><h3>Tax on your loans</h3></div>
      <p class="card-note" data-tax-src></p>
      <div class="tax-kinds" data-tax-kinds></div>
      <div data-tax-out></div>
    </div>

    <div class="card shock-card" id="pf-shock" data-in="rates">
      <div class="card-head"><h3>What if rates change?</h3></div>
      <p class="card-note">For floating-rate loans. Move the slider to see what a rise or cut would do to your EMI, or to how long you pay.</p>
      <div class="shock-controls">
        <div class="field shock-slider">
          <label for="pf-shock-delta">Rates go <output id="pf-shock-out" for="pf-shock-delta">up 1.00%</output></label>
          <input type="range" id="pf-shock-delta" min="-3" max="5" step="0.25" value="1" aria-describedby="pf-shock-scale" />
          <div class="shock-scale" id="pf-shock-scale" aria-hidden="true"><span>−3%</span><span>0</span><span>+5%</span></div>
        </div>
        <div class="field">
          <label for="pf-shock-from">From</label>
          <input type="date" id="pf-shock-from" />
        </div>
      </div>
      <div class="shock-loans" data-shock-loans></div>
      <div class="shock-ways" data-shock-ways></div>
      <div class="table-wrap compact"><table class="scen-table shock-table" data-shock-table></table></div>
      <p class="fine" data-shock-legend></p>
      <p class="chart-sub">Extra interest for each rate change</p>
      <div class="chart-wrap"><canvas id="chart-pf-shock" aria-label="Extra interest paid over the loans for rate changes from minus 3 to plus 5 percent, if the EMI changes or if it stays the same" role="img"></canvas></div>
      <p class="fine" data-shock-chartnote></p>
    </div>

    <div class="card refi-card" id="pf-refi" data-in="switch">
      <div class="card-head"><h3>Switch lender?</h3></div>
      <p class="card-note">Moving a loan to a lender with a lower rate (a balance transfer). See if the saving beats the fees, and when it pays them back.</p>
      <div class="refi-form">
        <div class="field" data-refi-loan-field><label for="pf-refi-loan">Loan</label><select id="pf-refi-loan"></select></div>
        <div class="field"><label for="pf-refi-rate">New rate <span class="unit">% p.a.</span></label><input id="pf-refi-rate" type="number" min="0" step="any" inputmode="decimal" /><small data-refi-rate-note></small></div>
        <div class="field"><label for="pf-refi-date">Switch on</label><input id="pf-refi-date" type="date" /><small>Moves on a payment date (the 1st).</small></div>
        <div class="field"><label for="pf-refi-fee">Processing fee <span class="unit">% incl. tax</span></label><input id="pf-refi-fee" type="number" min="0" step="any" inputmode="decimal" value="1" /><small>Charged by the new lender.</small></div>
        <div class="field"><label for="pf-refi-fc">Foreclosure charge <span class="unit">%</span></label><input id="pf-refi-fc" type="number" min="0" step="any" inputmode="decimal" value="0" /><small>Charged by your lender now, if any.</small></div>
        <div class="field"><label for="pf-refi-other">Other costs</label><input id="pf-refi-other" type="number" min="0" step="any" inputmode="decimal" value="0" /><small>Legal, valuation, stamp duty…</small></div>
        <div class="field"><label for="pf-refi-months">New term <span class="unit">months</span></label><input id="pf-refi-months" type="number" min="1" step="1" inputmode="numeric" /><small data-refi-term-note>Blank: same end date.</small></div>
      </div>
      <div data-refi-out></div>
      <p class="chart-sub" data-refi-chart-sub>Saving after costs, payment by payment</p>
      <div class="chart-wrap"><canvas id="chart-pf-refi" role="img" aria-label="Running saving from switching lender after costs, on each payment date"></canvas></div>
      <p class="fine">The new loan takes over what you owe on the switch date, with the same way of paying and your prepayments from then on. Costs are paid up front. Estimates only: check the offer letter for the exact fees.</p>
    </div>

    <div class="card chart-card half" data-in="overview">
      <div class="card-head"><h3>What you pay on each 1st <span class="pill real-tag">in today’s money</span></h3></div>
      <p class="card-note" data-out="payNote"></p>
      <div class="chart-wrap"><canvas id="chart-pf-pay" aria-label="Monthly payments chart: interest and principal paid on each due date" role="img"></canvas></div>
    </div>

    <div class="card chart-card half" data-in="overview">
      <div class="card-head"><h3>Principal still owed <span class="pill real-tag">in today’s money</span></h3></div>
      <div class="chart-wrap"><canvas id="chart-pf-bal" aria-label="Outstanding principal chart, one band per loan" role="img"></canvas></div>
    </div>

    <div class="card chart-card" data-in="overview">
      <div class="card-head"><h3>Interest only vs principal + interest, all loans <span class="pill real-tag">in today’s money</span></h3></div>
      <div class="chart-pair">
        <div>
          <p class="chart-sub">Total interest paid so far</p>
          <div class="chart-wrap"><canvas id="chart-pf-cmpint" aria-label="Cumulative interest: interest only compared with principal and interest" role="img"></canvas></div>
        </div>
        <div>
          <p class="chart-sub">Principal still owed</p>
          <div class="chart-wrap"><canvas id="chart-pf-cmpbal" aria-label="Outstanding principal: interest only compared with principal and interest" role="img"></canvas></div>
        </div>
      </div>
    </div>

    <div class="card table-card" data-in="schedule">
      <div class="card-head">
        <h3>Schedule</h3>
        <div class="head-controls">
          <select id="pf-month" class="small-select" aria-label="Month to show day by day" hidden></select>
          <div class="segmented small" role="radiogroup" aria-label="Schedule view">
            <label><input type="radio" name="view-portfolio" value="months" checked /><span>Monthly</span></label>
            <label><input type="radio" name="view-portfolio" value="years" /><span>Yearly</span></label>
            <label><input type="radio" name="view-portfolio" value="days" /><span>Daily</span></label>
          </div>
        </div>
      </div>
      <p class="card-note" data-out="tableNote"></p>
      <div class="table-wrap"><table data-table></table></div>
    </div>
    <div class="actions" data-actions></div>
  </div>
</section>
`);
