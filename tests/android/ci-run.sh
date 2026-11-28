#!/usr/bin/env bash
# Runs inside reactivecircus/android-emulator-runner (see .github/workflows/android-emulator.yml).
# Downloads the APK from the GitHub Release, installs it, drives it, and tries the PWA install in Chrome.
set -u
LABEL="$1"; OUT="emu-shots"; mkdir -p "$OUT"
APK_URL="https://github.com/Jalam1001/visual-perception-lab/releases/download/v1.0.0/visual-perception-lab-v1.0.0.apk"
SITE="https://jalam1001.github.io/visual-perception-lab/"
curl -sSL -o vpl.apk "$APK_URL"
sha256sum vpl.apk | tee "$OUT/$LABEL-apk-sha256.txt"
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
adb shell getprop ro.build.version.release > "$OUT/$LABEL-device.txt"
adb shell wm size >> "$OUT/$LABEL-device.txt"
adb shell dumpsys webviewupdate | grep -i "current webview package" >> "$OUT/$LABEL-device.txt" || true
adb install -r vpl.apk | tee "$OUT/$LABEL-install.txt"
python3 tests/android/emu_smoke.py "$OUT" "$LABEL" || true
python3 tests/android/pwa_chrome.py "$OUT" "$LABEL" "$SITE" || true
exit 0
