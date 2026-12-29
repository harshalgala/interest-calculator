# Android app

How the app works, and what it shares with the iPhone app, is in [APPS.md](APPS.md).

What is particular to Android:

- **Address:** the app serves the packed files at the website's own address (`page/Page.kt`). Nothing is fetched from there.
- **The back button** closes what is open, then goes to the Dashboard, then leaves the app (`Native.back` in `app.js`).
- **Private by default:** the only permission is internet access, and Android's backup is off, so loans are not copied to a Google account.
- **Old phones:** Android 8 or newer, with Android System WebView 111 or newer. On an older WebView the app asks for an update.

## Build and run it

With [Android Studio](https://developer.android.com/studio): open the `android` folder and press **Run**.

Or from a terminal, with a JDK (17 or newer) and the Android SDK:

```bash
npm run android               # build it, install it on a connected phone or emulator, and open it
cd android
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
