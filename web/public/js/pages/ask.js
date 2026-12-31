/* Ask AI: a question in the person's own words. app.js sends it, ask.js works out the answer. */
document.querySelector('main').insertAdjacentHTML('beforeend', /* html */ `
<section class="panel" id="panel-ask" role="region" aria-label="Ask AI" hidden>
  <div class="dash-head">
    <h2>Ask AI</h2>
    <p class="form-intro">Ask about your loans and savings in your own words, in English, हिन्दी or ગુજરાતી.</p>
  </div>
  <form class="card ask-form" id="askForm" autocomplete="off" novalidate>
    <label for="ask-q">Your question</label>
    <div class="ask-line">
      <input id="ask-q" type="text" maxlength="300" enterkeyhint="send" placeholder="Can I finish by 2030?" />
      <button type="submit" class="btn">Ask</button>
    </div>
    <small>Only your question is sent to the AI, to work out what you’re asking. The answer is worked out on this device from the loans you’ve entered here, and they aren’t sent.</small>
    <div class="ask-try" role="group" aria-label="Questions to try" data-ask-try></div>
  </form>
  <div class="ask-log" data-ask-log aria-live="polite"></div>
</section>
`);
