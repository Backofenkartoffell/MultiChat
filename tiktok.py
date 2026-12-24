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
  const check = [...document.querySelectorAll('[class*="captcha" i], [id*="captcha" i]')].some((n) => n.offsetWidth > 100 && n.offsetHeight > 100);
  return JSON.stringify({ live: live(), check, items: window.__mc.splice(0) });
})()"""


class Reader:
    def __init__(self):
        self.lock = threading.RLock()
        self.name = None
        self.stop = threading.Event()
        self.reset()

    def reset(self):
        self.state, self.seq, self.events = "connecting", 0, deque(maxlen=400)

    def open(self, name):
        with self.lock:
            if self.name == name:
                return
            self.close()
            self.name, self.stop = name, threading.Event()
            self.reset()
            threading.Thread(target=self._run, args=(name, self.stop), daemon=True).start()

    def close(self):
        with self.lock:
            self.stop.set()
            self.name = None

    def poll(self, name, since):
        with self.lock:
            if name != self.name:
                return {"state": "closed", "seq": 0, "events": []}
            return {"state": self.state, "seq": self.seq, "events": [e for e in self.events if e["seq"] > since]}

    def _run(self, name, stop):
        while not stop.is_set():
            self._watch(name, stop)
            stop.wait(900 if self.state == "blocked" else 150)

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
