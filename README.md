# Interest & Loan Calculator

[![Deploy](https://github.com/harshalgala/interest-calculator/actions/workflows/deploy.yml/badge.svg)](https://github.com/harshalgala/interest-calculator/actions/workflows/deploy.yml)
![Works offline](https://img.shields.io/badge/PWA-works%20offline-1f9e7a)
![Android 8+](https://img.shields.io/badge/Android-8%2B-1f9e7a)
![iOS 17+](https://img.shields.io/badge/iOS%20%C2%B7%20iPadOS-17%2B-1f9e7a)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)

**Savings, loans and EMIs, worked out to the day.**

A free calculator for your loans and savings, on the web, Android and iPhone. Add your loans to see what is due on the 1st of each month and when you'll be debt-free. Add your savings to get a plan for paying the loans off faster, with taxes for India and the US taken into account. You don't need an account, and it works offline.

### ▶ [Open the calculator](https://harshalgala.github.io/interest-calculator/)

**[See every feature, with screenshots →](docs/FEATURES.md)** · [Android and iPhone apps](#android-and-iphone-apps)

![Dashboard: the next payment, what is owed, the debt-free date and how the plans are doing](docs/screenshots/dashboard.png)

## What it does

| Part | What it's for |
|---|---|
| **[My loans](docs/FEATURES.md#my-loans)** | All your loans together, with interest charged daily. Interest only or EMI, prepayments, rate changes, and [what if you switch lender](docs/FEATURES.md#tax-rate-changes-and-switching-lender). |
| **[Strategy](docs/FEATURES.md#strategy-paying-off-faster)** | A step-by-step plan that uses your savings, FDs, investments and bonuses to clear your loans sooner. |
| **[Payment reminders](docs/FEATURES.md#payment-reminders)** | Each payment in your calendar, with the amount and an alert. |
| **[Summary PDF](docs/FEATURES.md#summary-pdf)** | Your loans and your plan on one page, to keep, print or send. |
| **[EMI calculator](docs/FEATURES.md#emi-calculator)** | The EMI, amount, rate or term of a loan you're thinking about. |
| **[Savings](docs/FEATURES.md#savings-and-simple-interest), [SIP returns](docs/FEATURES.md#sip-returns) and [Goal planner](docs/FEATURES.md#goal-planner)** | What your money could grow to, and what to save each month to reach an amount. |
| **[Retirement](docs/FEATURES.md#retirement)** | How long your savings last, or how much you need to stop working. |

Everything is in one menu, behind the **☰** button at the top left: beside the page on a computer, and sliding over it on a phone. It has 13 currencies (₹ uses lakh and crore), light and dark themes, and a guide in English, ગુજરાતી and हिन्दी.

## Android and iPhone apps

The apps have the same calculators as the website, packed inside, so they open and work without a connection. They also use the phone's own screens to save, share and print. Sign in with the same account to see the same saved calculations everywhere.

| The Dashboard | The ☰ menu |
|---|---|
| <img src="docs/screenshots/app-android.png" width="260" alt="The Dashboard in the Android app"> | <img src="docs/screenshots/app-android-menu.png" width="260" alt="The menu open in the Android app, with every calculator, the currency and the theme"> |

| Android | iPhone and iPad |
|---|---|
| Needs Android 8 or newer | Needs iOS or iPadOS 17 or newer |
| Not in the Play Store yet. [Build it and put it on your phone](docs/ANDROID.md#build-and-run-it). | Not in the App Store yet. [Run it from a Mac, or preview it on any computer](docs/IOS.md). |

**To use it on your phone today,** open [the calculator](https://harshalgala.github.io/interest-calculator/) in the phone's browser and choose **Add to Home screen** (on an iPhone it is under **Share**). It opens like an app and works offline.

## Your data

- **Without an account,** your numbers stay on your device. Saves on the website go when you close the tab; in the apps they stay on that phone.
- **With a free account,** your saves are kept and open on any device. Other users can't see them.
- **No ads or tracking.**

More in [Saving your work](docs/FEATURES.md#saving-your-work).

## For developers

Plain HTML, CSS and JavaScript, with no framework and no build step. The Android and iPhone apps show the same files.

```bash
npm install       # once, for the tests
npm start         # the website, at http://localhost:8000
npm run android   # the Android app, on a connected phone or emulator
npm run iphone    # a preview of the iPhone app
npm test          # the calculations
npm run test:e2e  # the app in a real browser
```

| Folder | What is in it | Read more |
|---|---|---|
| [`web/`](web) | The web app (`public/`) and its tests | [How it is built, the maths, and setting up accounts](docs/ARCHITECTURE.md) |
| [`android/`](android) | The Android app | [Build, test and publish](docs/ANDROID.md) |
| [`ios/`](ios) | The iPhone and iPad app | [Build, test and publish](docs/IOS.md) |
| [`supabase/`](supabase) | The database for accounts, used by all three | [Turn on accounts](docs/ARCHITECTURE.md#turn-on-accounts-optional) |

What the two apps share is in [docs/APPS.md](docs/APPS.md).

## Disclaimer

Estimates for guidance only, not financial advice or an exact quote. Banks may round or count days differently, and tax figures use simplified rules, so check with your lender and a tax adviser.

## License

MIT. Chart.js and supabase-js are bundled under their MIT licenses (see `web/public/vendor/`). Inspired by the feature set of the Android app *Loan Calculator* by RK Apps. This is an independent project, not affiliated with RK Apps.
