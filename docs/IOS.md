# iPhone and iPad app

How the app works, and what it shares with the Android app, is in [APPS.md](APPS.md).

What is particular to iPhones:

- **Address:** iOS doesn't let an app answer for an `https` address, so the pages run at `loancalculator://app/` (`Page/PageFiles.swift`). Changing it would lose what guests saved.
- **Reminders** are added to the calendar by the app itself, with permission to *add only*: it can't see, change or delete what is in the calendar (`Bridge/CalendarAdder.swift`).
- **Private by default:** nothing is tracked. What the app keeps on the phone is part of the person's own iPhone backup.
- **Needs** iOS 17 or newer.

## With a Mac

Open `ios/LoanCalculator.xcodeproj` in Xcode 26 or newer, choose an iPhone at the top and press **Run**. **Product → Test** uses the app like a person would and keeps pictures of every step.

To look inside the running debug app, use **Develop** in Safari on the Mac.

## Without a Mac

- **On your computer:** `npm run iphone` opens the pages as an iPhone shows them, in Safari's engine, and `npm run test:iphone` checks them. A stand-in answers for the app: files it would save go to `web/tests/iphone/files`.
- **The real app:** every pull request that changes `ios/` or `web/public/` builds it on GitHub's Mac and uses it in a simulated iPhone and iPad ([workflow](../.github/workflows/ios.yml)). Pictures of every step are at the bottom of the run, as **iphone-pictures**. You can also start it by hand: **Actions → iPhone app → Run workflow**.

## Release it on GitHub

When all its tests pass, the [iPhone app workflow](../.github/workflows/ios.yml) also packs the app, as **loan-calculator-unsigned** at the bottom of the run. Unpack the download and add **loan-calculator-unsigned.ipa** to the release, next to the Android app. Keep that name: [INSTALL.md](INSTALL.md) links to it.

It isn't signed, so an iPhone won't open it until someone signs it with their own Apple ID. [INSTALL.md](INSTALL.md#iphone-and-ipad) explains how, and why Add to Home Screen is easier.

## On your own iPhone, and in the App Store

This isn't set up yet, because it needs an [Apple Developer Program](https://developer.apple.com/programs/) membership. With one, the app can be signed and sent to TestFlight (to try it on iPhones) and to the App Store, from Xcode on a Mac or with a build service such as [EAS](https://docs.expo.dev/build/introduction/), which also works from Linux.

- **For every release**, raise `CURRENT_PROJECT_VERSION` by 1 and set `MARKETING_VERSION` in the Xcode project. The website updates by itself, but the app only changes when a new version is published.
- The bundle ID, `io.github.harshalgala.interestcalculator`, can't be changed after the first release. Debug builds add `.debug`, so they install beside the released app.
- Keep signing keys and certificates outside this repository.
