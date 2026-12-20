# Architecture and setup

Technical notes for the [Interest & Loan Calculator](../README.md): how it is built, how the maths works, how to run it, and how to turn on accounts.

## Overview

Plain HTML, CSS and JavaScript, with no framework and no build step. The maths engine is pure and kept apart from the UI, and it has its own tests.

```mermaid
flowchart LR
    U([User]) --> UI["app.js<br/>forms · charts · tables · saving"]
    UI --> ENG["calc.js<br/>maths engine (pure, tested)"]
    UI --> G["guide.js<br/>English · ગુજરાતી · हिन्दी"]
    UI --> C["cloud.js"]
    C -- "email + password" --> AUTH[("Supabase Auth")]
    C -- "saved calculations" --> DB[("Postgres<br/>row-level security")]
    UI -. "guest saves" .-> SS[("sessionStorage<br/>this tab only")]
    GH["GitHub Pages"] -. "static files" .-> UI
    SW["Service worker"] -. "offline cache" .-> UI
```

| Piece | What it does |
|---|---|
| **Hosting** | GitHub Pages. Every push to `main` runs the tests and then deploys ([workflow](../.github/workflows/deploy.yml)). |
| **Accounts** | [Supabase](https://supabase.com), which is open source (Postgres + Auth). The browser talks to it directly. [Row-level security](../supabase/schema.sql) lets each user read and change only their own rows. |
| **Offline** | A service worker caches the app and checks for a newer version on each load when online. |
| **Libraries** | Chart.js 4.4.6 and supabase-js 2.120.1, bundled in `vendor/` (MIT). |

## Where saves go

```mermaid
flowchart TD
    S[Save] --> Q{Signed in?}
    Q -- yes --> A[("Account<br/>kept, on every device")]
    Q -- no --> W["Warning: temporary<br/>offer to create an account"]
    W -- "save anyway" --> T[("This tab only<br/>sessionStorage")]
    W -- "create account / sign in" --> T
    T -- "on sign-in" --> A
```

- **Signed in:** saves go to the `calculations` table.
- **Guest** (accounts turned on but not signed in): saves go to `sessionStorage` and are lost when the tab closes. A guest bar, the save dialog, a "temporary" editing bar and a leave-page prompt all say so. Signing in moves them into the account.
- **Accounts turned off** (`js/config.js` blank): saves go to `localStorage` as before. Older browser saves still appear under *On this device* and can be moved into an account.

## The maths

| | |
|---|---|
| Daily interest | balance × rate ÷ 365 (366 or 360 can be chosen) for each day, at the rate in force that day. The start date counts. |
| Payment date | The 1st of each month, for the days of the month before. The first payment covers a broken period, so it is interest only. |
| EMI | P × r × (1+r)ⁿ ÷ ((1+r)ⁿ − 1), where r is the yearly rate ÷ 12. Each month's interest uses the actual days, and the last instalment clears what is left. |
| Rate change | Applies from its date. The EMI is either recalculated (keeping the end date) or kept the same (so the end date moves). |
| Prepayment | Reduces the principal from that day. Then either the EMI is kept and the loan ends sooner, or the end date is kept and the EMI goes down. |
| Compound savings | Simulated event by event. Interest accrues between events and is added at each compounding date. |
| Loan solver | Standard amortisation, with the rate solved by bisection. |

## Run it locally

```bash
python3 -m http.server 8000      # then open http://localhost:8000
node --test tests/               # engine tests (Node 20+)
```

## Turn on accounts (optional)

The app runs without accounts until `js/config.js` is filled in.

1. Create a project at [supabase.com](https://supabase.com) (the free tier is fine), or [self-host](https://supabase.com/docs/guides/self-hosting).
2. In **SQL Editor → New query**, paste [`supabase/schema.sql`](../supabase/schema.sql) and click **Run**.
3. In **Authentication → Sign In / Providers → Email**, keep **Confirm email** on and set the minimum password length to **8**.
4. In **Authentication → URL Configuration**, set the Site URL to your site (for example `https://<you>.github.io/interest-calculator/`). Add `https://<you>.github.io/interest-calculator/**` under Redirect URLs.
5. In **Authentication → Emails → SMTP Settings**, connect your own email provider (a Gmail app password, Resend, Brevo, SES…). The built-in mailer only reaches your project team.
6. In **Project Settings → API Keys**, copy the Project URL and the **publishable / anon** key into [`js/config.js`](../js/config.js). Never use the `service_role` / secret key.

## Project structure

```
index.html            App shell: tabs, forms, save and sign-in dialogs
css/styles.css        Styling (light/dark, phone, print)
js/calc.js            Maths engine: savings, loans, simple, daily multi-loan
js/app.js             UI: inputs, charts, tables, saving, accounts
js/guide.js           Guide text in English, Gujarati and Hindi
js/cloud.js           Accounts and saved calculations (Supabase)
js/config.js          Supabase URL + publishable key (blank = no accounts)
supabase/schema.sql   Table + row-level security policies
sw.js                 Service worker (offline); bump VERSION on each release
vendor/               Chart.js, supabase-js (bundled, MIT)
tests/                Engine tests (node --test)
docs/                 This page and the README screenshots
```

When you change a file, bump `VERSION` in `sw.js` so installed copies pick up the update.
