"""TikTok-Livechat mitlesen.

TikTok bietet dafur keine Schnittstelle an. Darum oeffnet MultiChat die normale Live-Seite
in einem stummen Fenster ausserhalb des Bildschirms und liest nur mit, was dort im Chat steht.
Ohne Anmeldung, ohne Klicks. Fragt TikTok nach einer Sicherheitspruefung, hoert MultiChat auf.
"""
import json
import threading
import time
from collections import deque

JS = r"""(() => {
  if (!document.body) return ""; // Seite laedt noch
  // Den Chatbereich zeigt TikTok auch bei Leuten, die nicht live sind. Ein Videobild gibt es nur im laufenden Stream.
  const live = () => !!document.querySelector("video") || Date.now() - (window.__last || 0) < 60000;
  if (!window.__mc) {
    const seen = new WeakSet(), out = window.__mc = [];
    const add = () => {
      for (const n of document.querySelectorAll('[data-e2e="chat-message"]')) {
        const owner = n.querySelector('[data-e2e="message-owner-name"]');
        if (seen.has(n) || !owner) continue;
        seen.add(n);
        const col = [...n.children].find((c) => c.contains(owner)), parts = [];
        for (const c of col.children) {
          if (c.contains(owner)) continue;
          const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
          while (w.nextNode()) {
            const x = w.currentNode;
            if (x.nodeType === 3) parts.push(x.data);
            else if (x.tagName === "IMG") parts.push({ img: x.src, alt: x.alt || "" });
          }
        }
        const name = owner.getAttribute("title") || owner.textContent.trim();
        if (name && parts.length) { out.push({ name: name.slice(0, 80), parts }); window.__last = Date.now(); }
        if (out.length > 500) out.shift();
      }
    };
    new MutationObserver(add).observe(document.body, { childList: true, subtree: true });
    add();
    // Nur der Chat wird gebraucht: Ton aus, Video anhalten.
    setInterval(() => document.querySelectorAll("video, audio").forEach((v) => { v.muted = true; v.pause(); }), 1000);
  }
  // Zuschauerzahl: die sichtbaren Zahlen gehoeren zu fremden Vorschlaegen, die eigene steht nur in den Seitendaten
  if (!window.__count) {
    const read = (html) => { const m = /"liveRoomStats":\{[^}]*"userCount":(\d+)/.exec(html); if (m) window.__views = +m[1]; };
    window.__count = setInterval(() => fetch(location.pathname).then((r) => r.text()).then(read).catch(() => {}), 90000);
    read(document.querySelector("#SIGI_STATE")?.textContent || "");
  }
  const check = [...document.querySelectorAll('[class*="captcha" i], [id*="captcha" i]')].some((n) => n.offsetWidth > 100 && n.offsetHeight > 100);
  return JSON.stringify({ live: live(), check, views: window.__views ?? null, items: window.__mc.splice(0) });
})()"""


IDLE = 180  # so lange darf niemand nachfragen, bevor ein Leser aufhoert (verdeckte Fenster fragen selten)


class Readers:
    """Je Kanal ein Leser. App und OBS-Dock duerfen verschiedene Kanaele oder denselben lesen."""

    def __init__(self):
        self.lock = threading.RLock()
        self.open_ones = {}

    def open(self, name, viewer=""):
        with self.lock:
            r = self.open_ones.get(name)
            if not r or r.stop.is_set():
                r = self.open_ones[name] = Reader()
                r.viewers[viewer] = time.monotonic()
                threading.Thread(target=r._run, args=(name, r.stop), daemon=True).start()
            r.viewers[viewer] = time.monotonic()

    def close(self, name, viewer=""):
        with self.lock:
            r = self.open_ones.get(name)
            if r:
                r.viewers.pop(viewer, None)
                if r.idle():
                    r.stop.set()
                    del self.open_ones[name]

    def close_all(self):
        with self.lock:
            for r in self.open_ones.values():
                r.stop.set()
            self.open_ones.clear()

    def poll(self, name, since, viewer=""):
        with self.lock:
            r = self.open_ones.get(name)
            if not r or r.stop.is_set():
                return {"state": "closed", "seq": 0, "events": []}
            r.viewers[viewer] = time.monotonic()
        with r.lock:
            return {"state": r.state, "seq": r.seq, "views": r.views if r.state == "live" else None, "events": [e for e in r.events if e["seq"] > since]}


class Reader:
    def __init__(self):
        self.lock = threading.RLock()
        self.stop = threading.Event()
        self.viewers = {}
        self.state, self.seq, self.events = "connecting", 0, deque(maxlen=400)
        self.views = None

    def idle(self):
        now = time.monotonic()
        return all(now - t > IDLE for t in list(self.viewers.values()))

    def _run(self, name, stop):
        while not stop.is_set():
            self._watch(name, stop)
            end = time.monotonic() + (900 if self.state == "blocked" else 150)
            while time.monotonic() < end and not stop.wait(5):
                if self.idle():
                    stop.set()

    def _set(self, stop, state):
        with self.lock:
            if not stop.is_set():
                self.state = state

    def _watch(self, name, stop):
        import webview
        import webview.errors
        self._set(stop, "connecting")
        window = None
        try:
            window = webview.create_window("MultiChat TikTok", f"https://www.tiktok.com/@{name}/live",
                                           width=1000, height=760, x=-12000, y=0, focus=False)
            missing, started = 0, time.time()
            while not stop.wait(1):
                if self.idle():
                    stop.set()
                    break
                try:
                    raw = window.evaluate_js(JS)
                except webview.errors.JavascriptException as e:  # mitten im Seitenwechsel
                    print("TikTok:", repr(e)[:200])
                    raw = None
                if not raw:
                    if time.time() - started > 60:
                        break
                    continue
                d = json.loads(raw)
                if d["check"]:
                    self._set(stop, "blocked")
                    return
                missing = 0 if d["live"] else missing + 1
                if d["live"]:
                    self._set(stop, "live")
                    self.views = d.get("views")
                    with self.lock:
                        for e in d["items"]:
                            if stop.is_set():
                                break
                            self.seq += 1
                            self.events.append({**e, "seq": self.seq, "time": int(time.time() * 1000)})
                elif missing > 35:
                    break
            self._set(stop, "offline")
        except Exception as e:  # Fenster weg oder Seite kaputt: spaeter neu versuchen
            print("TikTok:", repr(e))
            self._set(stop, "offline")
        finally:
            if window:
                try:
                    window.destroy()
                except Exception:
                    pass
