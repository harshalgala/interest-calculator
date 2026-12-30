/* Dashboard: filled in by app.js from the other pages’ results. */
document.querySelector('main').insertAdjacentHTML('beforeend', /* html */ `
<section class="panel" id="panel-dashboard" role="region" aria-label="Dashboard" hidden>
  <div class="dash-head">
    <div class="dash-top"><h2>Dashboard</h2><button type="button" class="btn ghost small" id="dashReport" hidden>Summary PDF</button></div>
    <p class="form-intro">Where your loans, plans and savings stand today. Open any of them to change the numbers.</p>
  </div>
  <div data-dash></div>
</section>
`);
