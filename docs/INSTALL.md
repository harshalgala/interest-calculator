# Install the app

The [website](https://harshalgala.github.io/interest-calculator/) does everything without installing. The apps have the same calculators, open without a connection, and use your phone's own screens to save, share and print.

The website has these steps too, starting with those for your own phone: **☰ → Get the app**, or [this link](https://harshalgala.github.io/interest-calculator/#apps), which you can send to others.

All downloads are on the [releases page](https://github.com/harshalgala/interest-calculator/releases/latest). Only install files from there.

## Android

Needs Android 8 or newer.

1. On your phone, download [**loan-calculator.apk**](https://github.com/harshalgala/interest-calculator/releases/latest/download/loan-calculator.apk).
2. Open the file from the download message, or from **Downloads** in the Files app.
3. The first time, Android says your browser isn't allowed to install apps. Tap **Settings**, turn on **Allow from this source**, and go back.
4. Tap **Install**. Google Play Protect may say it doesn't know the app, because it isn't from the Play Store. If it says the app is **harmful**, don't install it.

You can turn **Allow from this source** off again afterwards.

**To update,** install the newer file the same way, over the old app. Your numbers and saves stay. The app doesn't update by itself.

If your phone doesn't let you, use **Add to Home screen** in Chrome's menu on the website instead. During 2027, Google plans to [ask for more steps](https://developer.android.com/developer-verification/guides/faq), with a one-day wait the first time, for apps whose maker isn't registered with it.

## iPhone and iPad

### The easy way: Add to Home Screen

This is what we suggest for almost everyone. It is free, takes a few seconds, works offline, and updates by itself.

1. Open [the calculator](https://harshalgala.github.io/interest-calculator/) in **Safari**.
2. Tap **Share** (if you don't see it, tap **•••** first), then **Add to Home Screen**, then **Add**.

It opens full screen from its own icon, like an app.

### The app itself: for technical users

Apple only lets an iPhone open apps that are signed with an Apple account, and this app isn't in the App Store yet. So the file on the releases page is **unsigned**: tapping it on your phone won't install it. You can sign it with your own Apple ID, from a computer.

You need iOS or iPadOS 17 or newer, a Mac or Windows computer, a cable, and a tool such as [Sideloadly](https://sideloadly.io) or [AltStore](https://altstore.io). These tools are made by others and ask for your Apple ID, so decide for yourself whether you trust them.

1. On the computer, download [**loan-calculator-unsigned.ipa**](https://github.com/harshalgala/interest-calculator/releases/latest/download/loan-calculator-unsigned.ipa).
2. Connect the phone, open the file in the tool and sign in with your Apple ID.
3. On the phone, turn on **Settings → Privacy & Security → Developer Mode**.
4. If the app says its developer isn't trusted, allow it in **Settings → General → VPN & Device Management**.

With a free Apple ID, the app **stops opening after 7 days** until you install it again the same way, and you can have 3 such apps. Don't delete it first, or you lose what you saved in it.

## Check a download (optional)

Each release lists the SHA-256 of its files. To compare, run `sha256sum loan-calculator.apk` on Linux, `shasum -a 256 loan-calculator.apk` on a Mac, or `certutil -hashfile loan-calculator.apk SHA256` on Windows.
