/* Guide: the words are in guide.js. */
document.querySelector('main').insertAdjacentHTML('beforeend', /* html */ `
<section class="panel" id="panel-guide" role="region" aria-label="Guide" hidden>
  <article class="card guide" id="guide">
    <div class="guide-top">
      <h2 data-g="title">How to use</h2>
      <div class="segmented small" role="radiogroup" aria-label="Language / ભાષા / भाषा">
        <label><input type="radio" name="guide-lang" value="en" /><span lang="en">English</span></label>
        <label><input type="radio" name="guide-lang" value="gu" /><span lang="gu">ગુજરાતી</span></label>
        <label><input type="radio" name="guide-lang" value="hi" /><span lang="hi">हिन्दी</span></label>
      </div>
    </div>
    <button type="button" class="btn guide-tour" id="guideTour">▶ Take the tour</button>
    <div id="guideBody"></div>
  </article>
</section>
`);
