/* Simple interest: principal × rate × time. */
document.querySelector('main').insertAdjacentHTML('beforeend', /* html */ `
<section class="panel" id="panel-simple" role="region" aria-label="Simple interest" data-calc="simple" hidden>
  <form class="card form" id="form-simple" autocomplete="off" novalidate>
    <h2>Simple interest</h2>
    <p class="form-intro">Interest on the principal only, never on earlier interest.</p>
    <div class="field">
      <label for="si-p">Principal</label>
      <input id="si-p" name="principal" type="number" step="any" inputmode="decimal" value="10000" data-echo />
    </div>
    <div class="field">
      <label for="si-r">Annual interest rate <span class="unit">%</span></label>
      <input id="si-r" name="rate" type="number" step="any" inputmode="decimal" value="5" />
    </div>
    <div class="row-3">
      <div class="field">
        <label for="si-y">Years</label>
        <input id="si-y" name="years" type="number" min="0" step="1" inputmode="numeric" value="5" />
      </div>
      <div class="field">
        <label for="si-m">Months</label>
        <input id="si-m" name="months" type="number" min="0" step="1" inputmode="numeric" value="0" />
      </div>
      <div class="field">
        <label for="si-d">Days</label>
        <input id="si-d" name="days" type="number" min="0" step="1" inputmode="numeric" value="0" />
      </div>
    </div>
    <p class="formula">Interest = Principal × Rate × Time</p>
  </form>

  <div class="results">
    <div class="card hero">
      <p class="hero-label" data-out="heroLabel">Maturity amount</p>
      <p class="hero-value" data-out="hero">—</p>
      <p class="hero-sub" data-out="heroSub"></p>
    </div>
    <div class="card real-bar" data-real></div>
    <div class="stats" data-stats></div>
    <div class="card table-card">
      <div class="card-head"><h3>Year by year <span class="pill real-tag">in today’s money</span></h3></div>
      <div class="table-wrap"><table data-table></table></div>
    </div>
    <div class="actions" data-actions></div>
  </div>
</section>
`);
