"""Tiny adb + uiautomator helpers shared by the emulator test scripts."""
import json, os, re, subprocess, time, xml.etree.ElementTree as ET

OUT = LABEL = None
results = []


def setup(out, label):
    global OUT, LABEL
    OUT, LABEL = out, label
    os.makedirs(out, exist_ok=True)


def adb(*args, text=True):
    return subprocess.run(["adb", *args], capture_output=True, text=text)


def shot(name):
    path = os.path.join(OUT, f"{LABEL}-{name}.png")
    with open(path, "wb") as f:
        f.write(adb("exec-out", "screencap", "-p", text=False).stdout)
    return path


def nodes():
    for _ in range(3):
        adb("shell", "uiautomator", "dump", "/sdcard/ui.xml")
        xml = adb("exec-out", "cat", "/sdcard/ui.xml").stdout
        try:
            return list(ET.fromstring(xml).iter("node"))
        except ET.ParseError:
            time.sleep(3)
    return []


def find(pattern):
    rx = re.compile(pattern, re.I)
    for n in nodes():
        for label in (n.get("text") or "", n.get("content-desc") or ""):
            if label and rx.search(label):
                m = re.findall(r"\d+", n.get("bounds", ""))
                if len(m) == 4:
                    x1, y1, x2, y2 = map(int, m)
                    if x2 > x1 and y2 > y1:
                        return (x1 + x2) // 2, (y1 + y2) // 2
    return None


def size():
    m = re.search(r"(\d+)x(\d+)", adb("shell", "wm", "size").stdout)
    return (int(m.group(1)), int(m.group(2))) if m else (1080, 2400)


def scroll():
    w, h = size()
    adb("shell", "input", "swipe", str(w // 2), str(int(h * .75)), str(w // 2), str(int(h * .35)), "400")
    time.sleep(2)


def tap_text(pattern, scrolls=8):
    for i in range(scrolls + 1):
        p = find(pattern)
        if p:
            adb("shell", "input", "tap", str(p[0]), str(p[1]))
            return True
        if i < scrolls:
            scroll()
    return False


def record(step, ok, note=""):
    results.append({"step": step, "ok": bool(ok), "note": note})
    print(("ok   " if ok else "FAIL ") + step, note, flush=True)


def finish():
    with open(os.path.join(OUT, f"{LABEL}-results.json"), "w") as f:
        json.dump(results, f, indent=2)
    fails = [r for r in results if not r["ok"]]
    print(f"{len(results) - len(fails)}/{len(results)} steps passed", flush=True)
