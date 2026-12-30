/* Get the app: how to put it on a phone. app.js puts the visitor's own kind of phone first. The apps themselves don't show this page. */
document.querySelector('main').insertAdjacentHTML('beforeend', /* html */ `
<section class="panel" id="panel-apps" role="region" aria-label="Get the app" hidden>
  <div class="card apps-intro">
    <h2>Get the app on your phone</h2>
    <p class="muted">Free, with the same calculators as this website. It opens from its own icon and works without a connection. Sign in to the same account to see the same saved calculations.</p>
    <div class="apps-send" data-apps-send>
      <p>Open this page on your phone, or send it to someone:<br /><b data-apps-url></b></p>
      <button type="button" class="btn ghost small" data-apps-copy>Copy link</button>
    </div>
  </div>
  <div class="apps-phones">
    <div class="card" data-phone="android">
      <h2>Android</h2>
      <a class="btn apps-get" href="https://github.com/harshalgala/interest-calculator/releases/latest/download/loan-calculator.apk">Download for Android</a>
      <p class="muted">Android 8 or newer, about 0.5 MB.</p>
      <ol>
        <li>On your phone, tap <b>Download for Android</b>.</li>
        <li>Open <b>loan-calculator.apk</b> from the download message, or from <b>Downloads</b> in the Files app.</li>
        <li>The first time, Android says your browser isn’t allowed to install apps. Tap <b>Settings</b>, turn on <b>Allow from this source</b>, and go back.</li>
        <li>Tap <b>Install</b>. Then you can turn <b>Allow from this source</b> off again.</li>
      </ol>
      <p><b>To update,</b> download it again and install it over the old app. Your numbers and saves stay. It doesn’t update by itself.</p>
      <p><b>Your phone doesn’t let you, or you’d rather not install a file?</b> Open this website in Chrome, open the <b>⋮</b> menu and tap <b>Add to Home screen</b>. That version updates by itself.</p>
    </div>
    <div class="card" data-phone="iphone">
      <h2>iPhone and iPad</h2>
      <p class="muted">Nothing to download: you add this website to your Home Screen.</p>
      <ol>
        <li>Open this website in <b>Safari</b>.</li>
        <li>Tap <b>Share</b>, the square with an arrow pointing up. If you don’t see it, tap <b>•••</b> first.</li>
        <li>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</li>
        <li>Open it from its new icon, and sign in there if you have an account.</li>
      </ol>
      <p>It fills the screen like an app and updates by itself.</p>
      <details class="more">
        <summary>The app file, for technical users</summary>
        <p>Apple only opens apps signed with an Apple account, and this one isn’t in the App Store. So tapping the file on an iPhone <b>won’t install it</b>. You need a computer to sign it with your own Apple ID, and with a free one the app stops opening after 7 days until you do it again.</p>
        <p><a href="https://github.com/harshalgala/interest-calculator/releases/latest/download/loan-calculator-unsigned.ipa">Download the unsigned file</a> (iOS or iPadOS 17 or newer) · <a href="https://github.com/harshalgala/interest-calculator/blob/main/docs/INSTALL.md#the-app-itself-for-technical-users" target="_blank" rel="noopener">How to sign and install it</a></p>
      </details>
    </div>
  </div>
  <div class="card">
    <h2>Is it safe?</h2>
    <ul>
      <li>The app isn’t in the Play Store or the App Store, so Google and Apple haven’t reviewed it. Its <a href="https://github.com/harshalgala/interest-calculator" target="_blank" rel="noopener">code is public</a>, so anyone can check it.</li>
      <li>Download it only from this page or from the <a href="https://github.com/harshalgala/interest-calculator/releases/latest" target="_blank" rel="noopener">releases page</a>. Don’t install a copy that someone sends you.</li>
      <li>Google Play Protect may say it doesn’t know the app. If it says the app is <b>harmful</b>, don’t install it.</li>
      <li>There are no ads or tracking, and you don’t need an account.</li>
    </ul>
  </div>
</section>
`);
