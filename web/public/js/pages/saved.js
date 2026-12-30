/* Saved: calculations in the account, this tab and this device. */
document.querySelector('main').insertAdjacentHTML('beforeend', /* html */ `
<section class="panel" id="panel-saved" role="region" aria-label="Saved calculations" hidden>
  <div class="card" id="cloudCard" hidden>
    <div class="card-head">
      <h2>In your account</h2>
      <button type="button" class="btn ghost small" id="cloudRefresh" hidden>Refresh</button>
    </div>
    <p class="muted" data-cloud-intro></p>
    <p class="notice" id="cloudNote" role="status" hidden></p>
    <div id="cloudList" class="saved-list"></div>
  </div>
  <div class="card temp-card" id="tabCard" hidden>
    <h2><span data-guest-title>This tab only</span> <span class="pill warn">temporary</span></h2>
    <p class="muted" data-guest-intro>Saved as a guest. These disappear when you close this tab or window. Sign in or create a free account and they move into your account automatically.</p>
    <div id="tabList" class="saved-list"></div>
  </div>
  <div class="card" id="deviceCard">
    <h2>On this device</h2>
    <p class="muted" data-local-intro>Saved in this browser only. Use “Copy link” on any calculator to share or move a calculation to another device.</p>
    <div id="savedList" class="saved-list"></div>
  </div>
</section>
`);
