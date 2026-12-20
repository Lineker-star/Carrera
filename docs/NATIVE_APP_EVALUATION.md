# Native app evaluation (Phase 14)

**Recommendation: do not build a native app yet. Keep the PWA, and re-evaluate when one of the triggers below is met.**

## What the PWA already covers

| Need                       | Today                                                                                     |
| -------------------------- | ----------------------------------------------------------------------------------------- |
| Install to home screen     | Web manifest (standalone, 192/512/maskable icons), service worker with offline page       |
| Low data                   | Lite mode (cookie / `Save-Data`), per-namespace message shipping, images via `next/image` |
| Notifications              | In-app bell (Realtime), email, **web push** (VAPID), SMS and WhatsApp (Phase 14, opt-in)  |
| Reach without a smartphone | WhatsApp bot and USSD menu (Phase 14)                                                     |
| Offline learning           | Lesson downloads for lite mode (Phase 4)                                                  |
| Payments                   | Mobile Money via redirect/USSD push, no app store billing needed                          |

## What a native app would add

- Reliable push on iOS (web push needs iOS 16.4+ and install to home screen) and OEM battery-saver survival on Android.
- Background download of course videos, deeper OS integration (share sheet, contacts, biometric lock).
- Play Store discoverability, which matters for the Android-dominant market (Cameroon pilot).

## What it would cost

- A second client to build, test and release (React Native / Expo reusing Zod schemas and Supabase), store accounts and review cycles, and a duplicate of the a11y and i18n effort.
- Store fees: Google Play and Apple take a cut of in-app digital goods. Courses are digital goods, so a native build would have to either use store billing or send users to the web to pay (allowed with restrictions that change by region).
- APK size and update friction on low-storage phones. The PWA is a few hundred KB.

## Cheaper intermediate step

Wrap the PWA as a **Trusted Web Activity** for Google Play (Bubblewrap/PWABuilder). It needs only the existing site, a `/.well-known/assetlinks.json` and a Play developer account (one-time USD 25). It gives Play Store presence and a launcher icon with no second codebase. Do this first if store discoverability is the only gap.

## Triggers to start a real native app

Re-evaluate quarterly. Build native only if at least two hold for a full month on production data:

1. Web push delivery to iOS users is under 50 percent of opted-in users, and notification opens drive more than 30 percent of applications.
2. More than 25 percent of weekly active users ask for or use offline video, and PWA cache eviction causes measurable re-downloads.
3. Installed-PWA share of mobile sessions is above 40 percent (the audience is already app-like) and store listing is the top acquisition request in user research.
4. A partner (telco bundle, university) makes a store-listed app a condition of distribution.

## Metrics to collect first

PostHog already receives anonymised events. Add and review: install prompt shown/accepted, standalone-mode sessions, push opt-in and delivery rate, offline page views, lesson download completions, Core Web Vitals by device class.

## Decision

Defer. Ship the TWA wrapper only if the owner wants a Play Store listing before the triggers are hit. Recorded as D-092.
