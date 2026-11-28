# Testing record — Visual Perception Lab v0.1

Everything below was run on 28 Nov 2026 (America/New_York). **No physical phone or tablet was used.**

The public version was later retagged from v1.0.0 to v0.1 (versionName `0.1`, versionCode 2). The tests below were run against the site and APK as they stood under the withdrawn v1.0.0 label; the only intended differences in v0.1 are version strings and download URLs.

## 1. Website — Playwright (automated)

Runner: `node tests/e2e/run-e2e.mjs <base-url> <shot-dir>` — Playwright 1.65 driving
headless Chromium 159 with SwiftShader (software WebGL). Run against both a local
static server and the live site https://jalam1001.github.io/visual-perception-lab/.

| Profile | Viewport (CSS px) | Touch |
|---|---|---|
| pixel7-portrait | 412×839 @2.625 | yes |
| pixel7-landscape | 863×360 @2.625 | yes |
| tab-s4-portrait (Galaxy Tab S4) | 712×1138 @2.25 | yes |
| tab-s4-landscape | 1138×712 @2.25 | yes |
| desktop-1440 | 1440×900 @1 | no |

For each profile, every page was checked (index, lab, gallery, illusions, magic-eye, reversible, motion, color,
brain, gallery-3d): HTTP 200, **zero console errors / page errors**, no horizontal overflow, and frame rate.

Live-site result: **0 failures.** Frame rates (SwiftShader software rendering on a CPU-only VM, so these are a
floor rather than real-device numbers): ~60 fps on nearly every page; the entrance sphere hits 44–53 fps on tablet/desktop
sizes, gallery-3d 47 fps on tablet portrait, and the brain cutaway 23–27 fps.

Interaction tests (touch events via CDP on the Pixel 7 profile), all passed: entrance section order, introduction
content, install panel (Chrome-menu fallback steps + Download APK href = release asset), 28 reference links,
Open Website / Explore navigation, Kanizsa touch drag to a solved triangle, dot-grid recolour regrouping, Magic Eye
generate + reveal (~150–210 ms per stereogram), reversible "I saw it reverse" tally + depth-cue toggle, motion-silencing
spin, motion-induced-blindness counter, motion-quartet timing (300 ms set / 300 ms measured), room paint-vs-light pixel
probe, brain signal-trace steps, gallery-3d touch orbit, pause, speed and scene switching.

PWA (Chrome DevTools Protocol `Page.getInstallabilityErrors`): **installable, no installability errors, no manifest
errors**; service worker registered, active and controlling; pages reload offline.

Screenshots: `/workspace/vpl-shots/live/` and `/workspace/vpl-shots/local/` on the build box (not in the repo).

## 2. Android APK

The signed release APK (`visual-perception-lab-v0.1.apk`, v2 signature, certificate SHA-256
`b2:f7:67:…:40:76:28`) was verified with `apksigner verify`.

### Local emulator (build box) — could not render
The build VM's KVM triggered a host kernel fault, so the Android emulator ran with pure software CPU emulation (TCG).
On both the Google APIs and AOSP Android 14 images, the release APK downloaded from the GitHub Release **installed
successfully and launched**, but the system WebView renderer (Chromium 113) crashed with SIGTRAP within seconds.
**Chrome on the same emulator crashed the same way on https://example.com**, so this is an emulation problem, not
an app bug. Flags tried without success: `--js-flags=--jitless`, GPU off, `-feature -Vulkan`, `-qemu -cpu max`.

### GitHub Actions emulator (KVM) — see section 3
`.github/workflows/android-emulator.yml` (manual trigger) downloads the release APK, installs it on KVM-accelerated
Android 14 phone (pixel_7) and tablet (pixel_tablet) emulators, drives the app through the accessibility tree
(`tests/android/emu_smoke.py`), screenshots the entrance and every exhibit, then tries the PWA install from emulator
Chrome (`tests/android/pwa_chrome.py`). Screenshots are uploaded as workflow artifacts.

## 3. GitHub Actions emulator results
Run [46169126025](https://github.com/Jalam1001/visual-perception-lab/actions/runs/46169126025), 28 Nov 2026 12:11–12:36 EST.
Both jobs downloaded the APK from the release (SHA-256 `135f186e…20f99`, matching the published asset) and got
`adb install` → **Success** on Android 14 (API 34, google_apis x86_64, KVM), system WebView 113.0.5672.136.

| Check | Phone (pixel_7, 1080×2400) | Tablet (pixel_tablet, 2560×1600 landscape) |
|---|---|---|
| App launches and stays running | pass | pass |
| Entrance renders (sphere, Open Website, Install on Android, Explore) | pass (screenshot) | pass (screenshot) |
| Open Website → site index | fail on the first try: the screenshot shows the home screen while the uiautomator test tool crashed (`FATAL EXCEPTION: UiAutomation`, Bad file descriptor). The same navigation then worked in all 6 later launches | pass |
| Exhibits opened from the index and screenshotted: illusions, magic-eye, reversible, motion, colour, brain | pass | pass |
| Gallery-3d | not reached: the card was below the script's 8-swipe limit (a limit in the test script) | pass |
| WebView renderer crash or app FATAL in logcat | none from the app (the only FATAL was the uiautomator tool itself) | none |
| Chrome loads the live site | pass | pass |
| Chrome menu offers **Install app**; the install sheet "Visual Perception Lab · Install" appears | pass | pass |
| Home-screen icon after tapping Install | **not visually confirmed**: the script's text match passed, but the home-screen screenshot shows no new icon (it may be in the app drawer, or minting the WebAPK may need Play services/Store, which this image lacks) | same |

The "entrance-title" check failed on both devices only because the gradient title isn't exposed as one accessibility text
node; the title is visible in the screenshots. The screenshots are workflow artifacts and are also copied on the build box under
`/workspace/vpl-shots/ci-emu/`.

## Not tested
- Any physical Android phone or tablet, iOS/iPadOS Safari, Firefox, desktop Safari.
- Real-GPU frame rates (all WebGL ran on SwiftShader software rendering).
- Interaction gestures inside the APK (dragging, orbiting): only navigation and rendering were exercised on the emulators; gestures were tested in Playwright.
- Play Store distribution (the APK is sideloaded).
