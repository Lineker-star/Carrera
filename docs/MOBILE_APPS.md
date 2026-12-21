# Mobile apps (Android and iOS)

Carrera is one codebase. The installed app is the same web app, shipped three ways. All three open full screen, use the same login, notifications, offline pages and bottom navigation.

| Channel                            | Needs                                                       | What the landing page does                                                                                                                           |
| ---------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Install from the browser (PWA)** | nothing; works today                                        | "Download for Android" triggers the browser install prompt (Chrome/Edge/Samsung). "Download for iPhone" shows the Safari "Add to Home Screen" steps. |
| **Android APK / Google Play**      | Google Play developer account (USD 25 one time), a keystore | Set `NEXT_PUBLIC_PLAY_STORE_URL` (or `NEXT_PUBLIC_ANDROID_APK_URL` for a direct APK) and the Android button links to it.                             |
| **iOS App Store**                  | Apple Developer Program (USD 99/year), a Mac with Xcode     | Set `NEXT_PUBLIC_APP_STORE_URL` and the iPhone button links to it.                                                                                   |

Nothing here can be built from this repository alone: signing keys and store accounts belong to the owner.

## Android (Trusted Web Activity)

1. Deploy to the production domain first (HTTPS required).
2. Edit `mobile/android/twa-manifest.json`: replace `REPLACE_WITH_PRODUCTION_DOMAIN`.
3. `npm i -g @bubblewrap/cli`, then in `mobile/android`: `bubblewrap init --manifest=https://<domain>/manifest.webmanifest` (or reuse the file) and `bubblewrap build`. It needs JDK 17 and the Android SDK; Bubblewrap offers to download both.
4. Bubblewrap creates the signing key. Run `bubblewrap fingerprint` and put the SHA-256 value in `ANDROID_SHA256_FINGERPRINTS` (Vercel env). The site then serves `/.well-known/assetlinks.json`, which removes the browser address bar from the app.
5. Upload the `.aab` to Google Play (internal testing first) and, for a direct download, host the `.apk` and set `NEXT_PUBLIC_ANDROID_APK_URL`.
6. Back up the keystore: losing it means you can never update the app.

## iOS (Capacitor shell)

Apple requires apps to be more than a bare website view. The shell in `mobile/ios` adds native push notifications and a native launch screen around the live site; before submitting, add at least native push registration and sharing so review passes (guideline 4.2).

1. On a Mac: `cd mobile/ios && npm init -y && npm i @capacitor/core @capacitor/cli @capacitor/ios @capacitor/push-notifications @capacitor/splash-screen`.
2. Replace the domain in `capacitor.config.json`, then `npx cap add ios` and `npx cap open ios`.
3. In Xcode: set the Team and bundle id `africa.carrera.app`, enable the Push Notifications and Associated Domains capabilities, add the app icon (use `public/icons/icon-512.png`).
4. Archive and upload to App Store Connect, test with TestFlight, then submit. Set `NEXT_PUBLIC_APP_STORE_URL` after approval.
5. Apple Pay is not involved; payments are mobile money in a web view. Courses are digital goods, so check Apple's rules on external purchases for the regions you launch in (see D-092).

## What the web app already does for a native feel

- Manifest with shortcuts (Jobs, Learn, Messages, Passport), maskable icons, `display: standalone`.
- Full-bleed layout with safe-area insets, bottom tab bar on phones, 44px touch targets, no iOS input zoom.
- Opens straight into the dashboard when launched from the home screen.
- Service worker: offline page, cached lists, web push.
- No pull-to-refresh bounce, no text selection on controls, no tap highlight.

## Owner checklist

- [ ] Production domain live over HTTPS.
- [ ] Android: keystore created and backed up, fingerprint set, Play listing (privacy policy URL, screenshots, content rating).
- [ ] iOS: Apple Developer account, App Store listing, push certificates.
- [ ] Set the three `NEXT_PUBLIC_*_URL` variables once each build is live.
