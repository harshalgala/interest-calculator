# The Android and iPhone apps

Both apps are the website, packed inside an app. Every calculator, fix and translation is written once, in `web/public`, and the website and both apps use it.

- [Install them on your phone](INSTALL.md)
- [Android: build, test and publish](ANDROID.md)
- [iPhone and iPad: build, test and publish](IOS.md)
- [What the calculators do, with screenshots](FEATURES.md)

## How they work

- **The pages are inside the app.** Each app takes `web/public` as it is, so there is no second copy to keep in step. The calculators open and work without a connection. Saved calculations do too: they are kept on the phone and [sync later](ARCHITECTURE.md#saving-without-a-connection). Only signing in, and typing a question to Ask AI, need one.
- **One account everywhere.** Sign in with the same email on the website, on Android and on an iPhone, and you see the same saved calculations.
- **Links open the website.** Copied links, the Summary PDF and account emails use the website's address (`pageUrl` in `native.js`), so they work for anyone.
- **What a page can't do in an app goes through a bridge.** `web/public/js/native.js` sends a message, and the app does the work and answers whether it was done:

| Message | On the website | Android | iPhone and iPad |
|---|---|---|---|
| `save` | Downloads the file | Asks where to keep it | Save to Files |
| `share` | The browser's share sheet, where there is one | Share sheet | Share sheet |
| `calendar` | Downloads the calendar file | Opens it in the calendar app | Adds the reminders to the calendar |
| `print` | The browser's print window | Print screen, can also save a PDF | Print screen, can also save a PDF |
| `copy` | The browser's clipboard | Clipboard | Clipboard |
| `theme` | – | Colours the bars at the top and bottom | Colours the bars at the top and bottom |

- **Choosing a loan letter** opens the phone's own screen: files on Android, and files, photos or the camera on an iPhone. The app gets only the file that is chosen, and [reads it on the phone](ARCHITECTURE.md#reading-a-loan-letter).
- **Ask AI** is the same page as on the website, from version 1.2.0. Its [service](ARCHITECTURE.md#asking-a-question) answers only the website and the two apps: the Android app's pages use the website's address, and the iPhone app's use `loancalculator://app`.
- **Guest saves stay on the phone.** On the website they go when the tab is closed. Phones close apps by themselves, so the same rule would lose work without warning.
- **Links to other sites** open in the browser. The bridge is given only to the app's own pages.

Confirming an email or setting a new password opens the website in the browser. After that, sign in in the app.

## Where the code is

The two apps are divided the same way:

| | Android (`android/app/src/main/java/…`) | iPhone (`ios/LoanCalculator`) |
|---|---|---|
| Starts the app | `MainActivity.kt` | `App/` |
| Shows the pages: files, boxes, outside links | `page/` | `Page/` |
| Answers the messages: save, share, print, calendar | `bridge/` | `Bridge/` |
| Name, icon, colours | `res/` | `Resources/` |

`web/tests/native.test.js` checks that both apps know every message, use the same names and have the same version.

**To add a message:** add it to `native.js`, then to `PageBridge.kt` and `PageBridge.swift`. The test fails until all three agree.

## Try and test them on your computer

You need [Node](https://nodejs.org) 20 or newer. Then, once:

```bash
npm install             # Playwright, which drives the browsers
npm run setup:iphone    # Safari's engine; on Linux it asks for your password to add what it needs
```

| Command | What it does | Works on |
|---|---|---|
| `npm start` | The website, at http://localhost:8000 | Any computer |
| `npm run iphone` | A window with the pages as an iPhone shows them, connected to a stand-in for the app | Any computer |
| `npm run android` | Builds the Android app and opens it on the connected phone or emulator | Any computer with the Android SDK |
| `npm test` | The calculations and the bridge | Any computer |
| `npm run test:e2e` | The website used as a person would, in Chrome and Safari's engine | Any computer |
| `npm run test:iphone` | The pages in Safari's engine, with the stand-in | Any computer |
| `npm run layout` | Cut-off or overlapping text; add `-- --safari` for Safari's engine | Any computer |

In VS Code, the same commands are under **Terminal → Run Task**, and it offers to install the extensions that help.

The iPhone app itself can only be built on a Mac. If you don't have one, GitHub does it for you: see [IOS.md](IOS.md#without-a-mac).
