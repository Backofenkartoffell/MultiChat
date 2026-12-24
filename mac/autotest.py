"""Wartet, bis der automatische Test der laufenden, fertigen App durch ist (samt Neustart), und zeigt das Ergebnis (fuer mac.yml)."""
import json
import subprocess
import sys
import time
import urllib.request

end, seen, shots = time.time() + 420, 0, 0
while time.time() < end:
    time.sleep(3)
    try:
        with urllib.request.urlopen("http://localhost:8765/api/test", timeout=10) as r:
            auto = json.load(r)["auto"]
    except (OSError, ValueError):  # startet gerade neu
        continue
    if time.time() - end + 420 > shots * 25 and shots < 8:
        shots += 1
        subprocess.run(["screencapture", "-x", f"{sys.argv[1]}-auto{shots}.png"])
    if auto.get("stage") == "done":
        break
else:
    sys.exit("FEHLER Der automatische Test wurde nicht fertig")
time.sleep(4)
subprocess.run(["screencapture", "-x", f"{sys.argv[1]}-auto-ende.png"])
sign = {"ok": "ok    ", "nein": "FEHLER", "weg": "--    "}
for state, name, info in auto["results"]:
    print(sign[state], "Auto:", name, "|", info)
for line in auto["problems"]:
    print("Seite:", line)
for line in auto["log"]:
    print("Programm:", line)
bad = [x[1] for x in auto["results"] if x[0] == "nein"]
print("Auto fertig:", len(auto["results"]), "Punkte, Fehler:", bad)
sys.exit(bool(bad))
