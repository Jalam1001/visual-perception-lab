#!/usr/bin/env python3
"""Drive the installed Visual Perception Lab APK on an Android emulator.

Usage: emu_smoke.py <out-dir> <label>

Launches the app, finds elements through the accessibility tree that
Android WebView exposes to `uiautomator dump`, taps them, and saves a
screenshot per step plus <label>-results.json. Needs only adb + python3.
"""
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import driver as d

PKG = "io.github.jalam1001.visualperceptionlab"
d.setup(sys.argv[1], sys.argv[2])


def alive():
    return bool(d.adb("shell", "pidof", PKG).stdout.strip())


def launch(wait):
    d.adb("shell", "am", "force-stop", PKG)
    d.adb("shell", "am", "start", "-W", "-n", f"{PKG}/.MainActivity")
    time.sleep(wait)


d.adb("logcat", "-c")
launch(25)
d.record("launch", alive(), "process running 25 s after start")
d.shot("01-entrance")
d.record("entrance-title", d.find(r"Visual Perception Lab") is not None)
d.record("entrance-open-website", d.find(r"Open Website") is not None)
d.record("entrance-install-button", d.find(r"Install on Android") is not None)

ok = d.tap_text(r"Open Website", 2)
time.sleep(10)
d.record("open-site-index", ok and d.find(r"Shapes that aren") is not None)
d.shot("02-site-index")

exhibits = [
    ("03-illusions", r"Shapes that aren"),
    ("04-magic-eye", r"Hidden 3D shapes"),
    ("05-reversible", r"Which way is it turning"),
    ("06-motion", r"Motion plays tricks"),
    ("07-color", r"Paint versus light"),
    ("08-brain", r"Follow a signal"),
    ("09-gallery-3d", r"Luminous loops"),
]
for name, card in exhibits:
    launch(15)
    d.tap_text(r"Open Website", 2)
    time.sleep(8)
    ok = d.tap_text(card)
    time.sleep(15)
    d.shot(name)
    d.record(f"exhibit-{name[3:]}", ok and alive(), "card tapped" if ok else "card not found")

log = d.adb("logcat", "-d", "*:E").stdout
with open(os.path.join(d.OUT, f"{d.LABEL}-logcat-errors.txt"), "w") as f:
    f.write(log)
d.record("no-webview-crash", "crash detected" not in log and "FATAL EXCEPTION" not in log)
d.finish()
