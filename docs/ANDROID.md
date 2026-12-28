# Android app

The Android app is the website, packed inside an app. Every calculator, fix and translation is written once, in `web/public`, and both use it.

## How it works

- **The pages are inside the app.** Gradle takes `web/public` as the app's assets, so there is no second copy to keep in step. The calculators open and work without a connection; only accounts need one.
- **They answer for the website's own address.** `MainActivity` serves the packed files at `https://harshalgala.github.io/interest-calculator/` (`WebViewAssetLoader`). Nothing is fetched from there, but copied links, the Summary PDF and account emails point to the real site with no special cases.
- **Accounts are shared.** Sign in with the same email on the website and in the app and you see the same saved calculations.
- **What a page can't do in an app goes through `PageBridge`.** `web/public/js/native.js` sends a message, and the app does the work and answers whether it was done.

| Message | On the website | In the app |
|---|---|---|
| `save` | Downloads the file | Asks where to keep it |
| `share` | The browser's share sheet, where there is one | Android's share sheet |
| `open` | Downloads the calendar file | Opens it in the calendar app |
| `print` | The browser's print window | Android's print screen, which can also save a PDF |
| `copy` | The browser's clipboard | Android's clipboard |
| `theme` | – | Colours the bars at the top and bottom of the phone |

- **The back button** closes what is open, then goes to the Dashboard, then leaves the app (`Native.back` in `app.js`).
- **Guest saves stay on the phone.** On the website they go when the tab is closed. Android closes apps by itself, so the same rule would lose work without warning.
- **Links to other sites** open in the browser. The message channel is given only to the app's own pages.
- **Private by default:** the only permission is internet access, and Android's backup is off, so loans are not copied to a Google account.
- **Old phones:** Android 8 or newer, with Android System WebView 111 or newer. On an older WebView the app asks for an update.

Confirming an email or setting a new password opens the website in the browser. After that, sign in in the app.

## Build and run it

With [Android Studio](https://developer.android.com/studio): open the `android` folder and press **Run**.

Or from a terminal, with a JDK (17 or newer) and the Android SDK:

```bash
cd android
./gradlew installDebug        # build it and put it on a connected phone or emulator
./gradlew assembleDebug       # only build: app/build/outputs/apk/debug/app-debug.apk
./gradlew lintDebug           # check it
```

Every pull request that changes `android/` or `web/public/` also builds it ([workflow](../.github/workflows/android.yml)). The app to try is at the bottom of the run, as **loan-calculator-debug**. It installs beside the released app.

To look inside the running debug app, open `chrome://inspect` in Chrome on the computer the phone is connected to.

## Publish it

1. **Make a signing key, once.** Keep the file and its password somewhere safe, outside this repository: updates must be signed with the same key.

   ```bash
   keytool -genkeypair -v -keystore ~/loan-calculator.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
   ```

2. **Tell Gradle about it** in `android/keystore.properties`, which git ignores:

   ```properties
   storeFile=/home/you/loan-calculator.jks
   storePassword=…
   keyAlias=upload
   keyPassword=…
   ```

3. **For every release**, raise `versionCode` by 1 and set `versionName` in `android/app/build.gradle.kts`. The website updates by itself, but the app only changes when a new version is published.
4. **Build it:** `./gradlew bundleRelease` makes `app/build/outputs/bundle/release/app-release.aab` for the Play Store. `./gradlew assembleRelease` makes an APK to hand out directly.

The application ID, `io.github.harshalgala.interestcalculator`, can't be changed after the first release.

## Files

```
android/
  app/build.gradle.kts                Version, Android levels, signing, and where the web app is
  app/src/main/AndroidManifest.xml    Permission, screen, file sharing
  app/src/main/java/…/MainActivity.kt Shows the pages; back button, bars, dialogs, outside links
  app/src/main/java/…/PageBridge.kt   Save, share, open, print and copy
  app/src/main/res/                   Name, colours, light and dark theme, icon
  gradle/libs.versions.toml           Library versions
web/public/js/native.js               The page's half of PageBridge
web/tests/native.test.js              Checks that the two halves agree
```
