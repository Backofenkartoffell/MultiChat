"""Wartet, bis der automatische Test der laufenden, fertigen App durch ist (samt Neustart), und zeigt das Ergebnis (fuer mac.yml)."""
import json
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

end, shots, auto, done = time.time() + 420, 0, {}, False
while time.time() < end:
    time.sleep(3)
    try:
        with urllib.request.urlopen("http://localhost:8765/api/test", timeout=10) as r:
            auto = json.load(r)["auto"]
    except (OSError, ValueError):  # startet gerade neu
        continue
    if time.time() - end + 420 > shots * 12 and shots < 20:
        shots += 1
        subprocess.run(["screencapture", "-x", f"{sys.argv[1]}-auto{shots}.png"])
    if auto.get("stage") == "done":
        done = True
        break
time.sleep(4)
subprocess.run(["screencapture", "-x", f"{sys.argv[1]}-auto-ende.png"])
if not done:
    log = Path(tempfile.gettempdir()) / "multichat-neustart.txt"
    print("Auto Neustart-Protokoll:", log.read_text().split("\n") if log.exists() else "keins")
    print("Auto Abstuerze:", [p.name for p in (Path.home() / "Library/Logs/DiagnosticReports").glob("*MultiChat*")])
sign = {"ok": "ok    ", "nein": "FEHLER", "weg": "--    "}
for state, name, info in auto.get("results", []):
    print(sign[state], "Auto:", name, "|", info)
for line in auto.get("problems", []):
    print("Seite:", line)
for line in auto.get("log", []):
    print("Programm:", line)
# Die Testrechner haben keine Grafikkarte, fluessig ist es dort nie
bad = [x[1] for x in auto.get("results", []) if x[0] == "nein" and "flüssig" not in x[1]]
if not done:
    bad.append(f"nicht fertig geworden, Stand: {auto.get('stage')}")
print("Auto fertig:", len(auto.get("results", [])), "Punkte, Fehler:", bad)
sys.exit(bool(bad))
