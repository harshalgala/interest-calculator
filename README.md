# Interest & Loan Calculator

[![Deploy](https://github.com/harshalgala/interest-calculator/actions/workflows/deploy.yml/badge.svg)](https://github.com/harshalgala/interest-calculator/actions/workflows/deploy.yml)
![Works offline](https://img.shields.io/badge/PWA-works%20offline-1f9e7a)
![Android 8+](https://img.shields.io/badge/Android-8%2B-1f9e7a)
![iOS 17+](https://img.shields.io/badge/iOS%20%C2%B7%20iPadOS-17%2B-1f9e7a)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)

**Savings, loans and EMIs, worked out to the day.**

A free calculator for your loans and savings, on the web, Android and iPhone. Add your loans to see what is due on the 1st of each month and when you'll be debt-free. Add your savings to get a plan for paying the loans off faster, with taxes for India and the US taken into account. You don't need an account, and it works offline.

**With free AI built in:** ask about your loans in your own words, or let it read your bank's letter. Your loans never leave your device to do it. [How the AI works](#free-ai-that-keeps-your-loans-private)

### ▶ [Open the calculator](https://harshalgala.github.io/interest-calculator/)

**[See every feature, with screenshots →](docs/FEATURES.md)** · [Android and iPhone apps](#android-and-iphone-apps)

![Dashboard: the next payment, what is owed, the debt-free date and how the plans are doing](docs/screenshots/dashboard.png)

## What it does

| Part | What it's for |
|---|---|
| **[My loans](docs/FEATURES.md#my-loans)** | All your loans together, with interest charged daily. Interest only or EMI, prepayments, rate changes, and [what if you switch lender](docs/FEATURES.md#tax-rate-changes-and-switching-lender). |
| **[Ask AI](docs/FEATURES.md#ask-ai)** | “What if I pay 5,000 extra a month?” Ask in English, हिन्दी or ગુજરાતી, and get the answer for your own loans. |
| **[Loan letter reader](docs/FEATURES.md#reading-a-loan-letter)** | Fills in a loan from your bank's PDF, a scan or a photo. The letter is read on your device and never uploaded. |
| **[Strategy](docs/FEATURES.md#strategy-paying-off-faster)** | A step-by-step plan that uses your savings, FDs, investments and bonuses to clear your loans sooner. |
| **[Payment reminders](docs/FEATURES.md#payment-reminders)** | Each payment in your calendar, with the amount and an alert. |
| **[Summary PDF](docs/FEATURES.md#summary-pdf)** | Your loans and your plan on one page, to keep, print or send. |
| **[EMI calculator](docs/FEATURES.md#emi-calculator)** | The EMI, amount, rate or term of a loan you're thinking about. |
| **[Savings](docs/FEATURES.md#savings-and-simple-interest), [SIP returns](docs/FEATURES.md#sip-returns) and [Goal planner](docs/FEATURES.md#goal-planner)** | What your money could grow to, and what to save each month to reach an amount. |
| **[Retirement](docs/FEATURES.md#retirement)** | How long your savings last, or how much you need to stop working. |

Everything is in one menu, behind the **☰** button at the top left: beside the page on a computer, and sliding over it on a phone. It has 13 currencies (₹ uses lakh and crore), light and dark themes, and a guide in English, ગુજરાતી and हिन्दी.

## Free AI that keeps your loans private

| Ask in your own words | In your own language | Read a loan letter |
|---|---|---|
| <img src="docs/screenshots/ask-ai.png" width="250" alt="Ask AI: “What if I pay 5,000 extra a month on my home loan?”, answered with the interest saved and the new debt-free date"> | <img src="docs/screenshots/ask-ai-hindi.png" width="250" alt="The same page answering a question about a bonus in Hindi"> | <img src="docs/screenshots/loan-letter.png" width="250" alt="The amount, rate, term and start date found in a loan letter, with the words they came from"> |

**The AI understands, and the calculator does the maths.** The AI only works out what you're asking. The answer comes from the same tested calculator as the rest of the app, and it shows what it understood. So the AI can't make up a number.

| | Ask AI | Loan letter reader |
|---|---|---|
| **The AI** | [Gemma 4](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/), an open model | [Tesseract](https://tesseract.projectnaptha.com/), open source, for scans and photos. A PDF with text needs no AI. |
| **Where it runs** | [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/) | On your device |
| **What is sent** | Only your question, never your loans | Nothing |
| **Kept, or used to train AI** | [Neither](https://developers.cloudflare.com/workers-ai/platform/data-usage/) | Neither |
| **Cost** | Free. Everyone shares a daily allowance, roughly 900 questions. | Free, with no limit |
| **Without a connection** | The suggested questions still work | Works in the apps |

It is the same on the website, Android and iPhone. How it is built: [asking a question](docs/ARCHITECTURE.md#asking-a-question) and [reading a loan letter](docs/ARCHITECTURE.md#reading-a-loan-letter).

## Android and iPhone apps

The apps have the same calculators as the website, packed inside, so they open and work without a connection. They also use the phone's own screens to save, share and print. Sign in with the same account to see the same saved calculations everywhere.

| Android: the Dashboard | Android: the ☰ menu | iPhone: the ☰ menu |
|---|---|---|
| <img src="docs/screenshots/app-android.png" width="250" alt="The Dashboard in the Android app"> | <img src="docs/screenshots/app-android-menu.png" width="250" alt="The menu open in the Android app, with every calculator, the currency and the theme"> | <img src="docs/screenshots/app-iphone-menu.png" width="250" alt="The same menu open in the iPhone app"> |

| Android | iPhone and iPad |
|---|---|
| Needs Android 8 or newer | Needs iOS or iPadOS 17 or newer |
| **[Download the APK](https://github.com/harshalgala/interest-calculator/releases/latest/download/loan-calculator.apk)** and open it on your phone. [Step by step](https://harshalgala.github.io/interest-calculator/#apps) | [Add it to your Home Screen](https://harshalgala.github.io/interest-calculator/#apps) from Safari. Technical users can [sign and install the app](docs/INSTALL.md#the-app-itself-for-technical-users). |
| Not in the Play Store yet | Not in the App Store yet |

**Without installing a file,** open [the calculator](https://harshalgala.github.io/interest-calculator/) in the phone's browser and choose **Add to Home screen** (on an iPhone it is under **Share**). It opens like an app and works offline.

**To share it,** send [this link](https://harshalgala.github.io/interest-calculator/#apps). It opens **Get the app** in the ☰ menu, with the steps for each phone.

## Your data

- **Without an account,** your numbers stay on your device. Saves on the website go when you close the tab; in the apps, or opened from the Home Screen, they stay on that phone.
- **With a free account,** your saves are kept and open on any device. Other users can't see them.
- **Without a connection,** you can still open, change, save and delete what is in your account. It is kept on your device and syncs by itself when you're back online (in the installed apps, from version 1.0.1). Only signing in, and typing your own question to Ask AI, need a connection.
- **Loan letters** are read on your device. The file isn't uploaded or kept; only the details you add to My loans stay.
- **Questions to Ask AI** are sent to be understood, without your loans. They aren't kept or used to train AI. Leave out names and account numbers.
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
| [`ask/`](ask) | The service behind Ask AI, on Cloudflare's free plan | [Turn on questions](docs/ARCHITECTURE.md#turn-on-questions-optional) |
| [`supabase/`](supabase) | The database for accounts, used by all three | [Turn on accounts](docs/ARCHITECTURE.md#turn-on-accounts-optional) |

What the two apps share is in [docs/APPS.md](docs/APPS.md).

## Disclaimer

Estimates for guidance only, not financial advice or an exact quote. Banks may round or count days differently, and tax figures use simplified rules, so check with your lender and a tax adviser.

## License

MIT. Chart.js and supabase-js are bundled under their MIT licenses, and PDF.js and Tesseract under the Apache License 2.0 (see `web/public/vendor/`). This is an independent project, not affiliated with anyone.
