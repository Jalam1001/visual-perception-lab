#!/usr/bin/env python3
"""Best-effort PWA install check in emulator Chrome.

Usage: pwa_chrome.py <out-dir> <label> <url>
Opens the site in Chrome, opens the menu, looks for "Install app" /
"Add to Home screen", confirms, and screenshots each step.
"""
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import driver as d

OUT, LABEL, URL = sys.argv[1], sys.argv[2] + "-pwa", sys.argv[3]
d.setup(OUT, LABEL)
d.adb("shell", "sh", "-c", "'echo \"chrome --disable-fre --no-default-browser-check --no-first-run\" > /data/local/tmp/chrome-command-line'")
d.adb("shell", "am", "set-debug-app", "--persistent", "com.android.chrome")
d.adb("shell", "am", "force-stop", "com.android.chrome")
d.adb("shell", "am", "start", "-a", "android.intent.action.VIEW", "-d", URL, "com.android.chrome")
time.sleep(40)
for t in (r"No thanks", r"Use without an account", r"Accept & continue"):
    if d.tap_text(t, 0): time.sleep(5)
d.shot("01-chrome")
d.record("chrome-loaded-site", d.find(r"Visual Perception Lab|Open Website") is not None)
menu = d.find(r"More options|Customize and control")
if menu:
    d.adb("shell", "input", "tap", str(menu[0]), str(menu[1])); time.sleep(5)
d.shot("02-menu")
ok = d.tap_text(r"^\s*Install app|Add to Home screen|Install Visual", 0)
d.record("menu-has-install", ok)
time.sleep(6); d.shot("03-install-dialog")
if ok:
    if d.tap_text(r"^\s*Install\s*$|^\s*Add\s*$", 0):
        time.sleep(15)
    d.adb("shell", "input", "keyevent", "HOME"); time.sleep(5)
    d.shot("04-home")
    d.record("home-screen-icon", d.find(r"Perception") is not None)
d.finish()
