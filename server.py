"""MultiChat: Twitch- und Kick-Chat zusammen lesen und moderieren.

Laeuft nur auf diesem PC (localhost). Das Programmfenster zeigt die Seite aus web/ an
und liest den Chat direkt, dieser Server kuemmert sich um Anmeldung, Tokens und Mod-Aktionen.
"""
import base64
import copy
import datetime
import functools
import hashlib
import json
import os
import re
import secrets
import socket
import socketserver
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
import zlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import ablage
import fenster
import installer
import obs
import sprache
import symbol
import tiktok
import youtube
from sprache import tr

PORT = 8765
BASE = f"http://localhost:{PORT}"
# In der EXE liegen die Webseiten-Dateien im entpackten Paket.
WEB = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent)) / "web"
DATA = ablage.folder() / "daten.json"
KICK_REDIRECT = f"{BASE}/kick/callback"
YOUTUBE_REDIRECT = f"{BASE}/youtube/callback"
CHANNELS = ("twitch", "kick", "youtube", "tiktok")  # lesen geht bei allen, schreiben nicht bei TikTok

TWITCH_SCOPES = " ".join([
    "user:write:chat", "user:read:moderated_channels",
    "moderator:manage:banned_users", "moderator:manage:chat_messages",
    "moderator:manage:chat_settings", "moderator:manage:warnings",
    "moderator:manage:announcements", "moderator:manage:shoutouts", "channel:manage:polls",
])
KICK_SCOPES = "user:read channel:read chat:write moderation:ban moderation:chat_message:manage"

THEMES = {"dark": "#14161a", "light": "#ffffff", "oled": "#000000", "glass": "#232936"}  # Name: Startfarbe des Fensters

CLIENT_IDS = ("twitch_client_id", "kick_client_id", "youtube_client_id")

RAM_MIN = 300  # MB, darunter kaeme nicht einmal der leere Chat aus

TINT_MIN = 50 if sys.platform == "win32" else 15  # so durchsichtig darf das Glas hoechstens werden

FILES = {
    "/": ("index.html", "text/html"),
    "/app.js": ("app.js", "text/javascript"),
    "/style.css": ("style.css", "text/css"),
    "/insults.txt": ("insults.txt", "text/plain"),
}
CSP = (
    "default-src 'self'; style-src 'self' 'unsafe-inline'; "
    "connect-src 'self' wss://irc-ws.chat.twitch.tv wss://*.pusher.com; "
    "img-src 'self' data: https://static-cdn.jtvnw.net https://files.kick.com https://cdn.betterttv.net "
    "https://cdn.frankerfacez.com https://cdn.7tv.app "
    "https://yt3.ggpht.com https://yt4.ggpht.com https://*.googleusercontent.com https://www.gstatic.com "
    "https://*.tiktokcdn.com https://*.tiktokcdn-eu.com https://*.tiktokcdn-us.com; "
    "frame-src https://player.twitch.tv https://player.kick.com https://www.youtube-nocookie.com; "
    "frame-ancestors 'none'; base-uri 'none'"
)


class ApiError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status, self.message = status, message


# ---------- Verschluesselte Ablage ----------

class Store:
    """Alle Daten der App, auf der Platte komplett verschluesselt."""

    def __init__(self, path):
        self.path, self.lock = path, threading.RLock()
        self.cfg, self.secret = {}, {}
        if path.exists():
            try:
                raw = json.loads(path.read_text("utf-8"))
                data = json.loads(ablage.unlock(raw["daten"]))
                self.cfg, self.secret = data["cfg"], data["secret"]
            except (OSError, ValueError, KeyError, TypeError) as e:
                # Zum Beispiel von einem anderen PC kopiert. Nicht ueberschreiben, beiseitelegen.
                os.replace(path, path.with_suffix(".unlesbar"))
                print(f"Hinweis: gespeicherte Daten nicht lesbar ({e}). Bitte neu einrichten.")

    def save(self):
        with self.lock:
            enc = ablage.lock(json.dumps({"cfg": self.cfg, "secret": self.secret}).encode())
            tmp = self.path.with_suffix(".tmp")
            tmp.write_text(json.dumps({"daten": enc}), "utf-8")
            os.replace(tmp, self.path)
        with changed:
            global revision
            revision += 1
            changed.notify_all()


# App und OBS-Dock zeigen dieselben Daten. Aendert sich etwas, erfahren es alle offenen Seiten sofort.
changed, revision = threading.Condition(), 1
store = Store(DATA)
# Neue Nutzer starten auf Englisch. Wer MultiChat schon vor der Sprachauswahl hatte, behaelt Deutsch.
# "seen": Version, deren Update-Hinweis schon bestaetigt ist. "tour": Einfuehrung steht noch aus.
if not store.cfg:
    store.cfg.update(seen=installer.VERSION, tour=True, lang="en", profile="")  # Leistungsprofil: fragt die Tour
if store.cfg.get("lang") not in sprache.LANGS:
    store.cfg["lang"] = "de"
sprache.lang = store.cfg["lang"]


# ---------- HTTP ----------

def http(method, url, headers=None, form=None, body=None):
    """Gibt (status, json) zurueck; Netzwerkfehler werden zu ApiError."""
    headers = {"User-Agent": "MultiChat/1.0", "Accept": "application/json", **(headers or {})}
    data = None
    if form is not None:
        data = urllib.parse.urlencode(form).encode()
        headers["Content-Type"] = "application/x-www-form-urlencoded"
    elif body is not None:
        data = json.dumps(body).encode()
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            status, raw = r.status, r.read()
    except urllib.error.HTTPError as e:
        status, raw = e.code, e.read()
    except OSError as e:
        raise ApiError(502, tr("Keine Verbindung zu {0}: {1}", urllib.parse.urlsplit(url).hostname, e))
    try:
        parsed = json.loads(raw) if raw else {}
    except ValueError:
        parsed = {}
    return status, parsed if isinstance(parsed, dict) else {"data": parsed}


def err_text(d):
    if isinstance(d.get("error"), dict):  # Google
        return str(d["error"].get("message") or "")
    return str(d.get("message") or d.get("error_description") or d.get("error") or "")


class Platform:
    name = label = ""
    token_url = ""

    def __init__(self):
        self.lock = threading.RLock()

    @property
    def auth(self):
        return store.secret.get(self.name)

    def set_auth(self, value):
        with store.lock:
            if value is None:
                store.secret.pop(self.name, None)
            else:
                store.secret[self.name] = value
            store.save()

    def credentials(self):
        raise NotImplementedError

    def refresh(self, old_token):
        # Refresh-Tokens sind nur einmal gueltig, deshalb nie zwei gleichzeitig.
        with self.lock:
            a = self.auth
            if not a:
                raise ApiError(401, tr("Nicht bei {0} angemeldet", self.label))
            if a["access_token"] != old_token:
                return
            st, d = http("POST", self.token_url, form={
                "grant_type": "refresh_token", "refresh_token": a["refresh_token"],
                **self.credentials()})
            if st in (400, 401):
                self.set_auth(None)
                raise ApiError(401, tr("{0}-Anmeldung abgelaufen, bitte neu anmelden", self.label))
            if st != 200:
                raise ApiError(502, tr("{0} antwortet gerade nicht ({1})", self.label, st))
            self.set_auth({**a, "access_token": d["access_token"],
                           "refresh_token": d.get("refresh_token", a["refresh_token"])})

    def call(self, method, path, query=None, body=None):
        url = self.api + path + ("?" + urllib.parse.urlencode(query) if query else "")
        for attempt in (0, 1):
            a = self.auth
            if not a:
                raise ApiError(401, tr("Nicht bei {0} angemeldet", self.label))
            st, d = http(method, url, self.headers(a["access_token"]), body=body)
            if st == 401 and attempt == 0:
                self.refresh(a["access_token"])
                continue
            if st >= 400:
                raise ApiError(st, self.explain(st, err_text(d)))
            return d

    def explain(self, st, msg):
        label = self.label
        if st == 403:
            return tr("{0} lehnt ab: Bist du in diesem Kanal Moderator? ({1})", label, msg or 403)
        if st == 429:
            return tr("{0}: zu viele Aktionen, kurz warten", label)
        return f"{label}: {msg or tr('Fehler')} ({st})"


class Twitch(Platform):
    name, label = "twitch", "Twitch"
    api = "https://api.twitch.tv/helix"
    token_url = "https://id.twitch.tv/oauth2/token"

    def __init__(self):
        super().__init__()
        self.device = None
        self.validated = 0
        self.shared = []

    def credentials(self):
        return {"client_id": store.cfg.get("twitch_client_id", "")}

    def explain(self, st, msg):
        if st == 401 and "scope" in msg.lower():  # angemeldet, bevor MultiChat dieses Recht brauchte
            return tr("Dafür fehlt deiner Twitch-Anmeldung noch ein Recht. Melde dich in den Einstellungen einmal ab und wieder an.")
        return super().explain(st, msg)

    def user(self, name):
        found = self.call("GET", "/users", {"login": name}).get("data")
        return {"id": found[0]["id"], "name": found[0]["display_name"]} if found else None

    def headers(self, token):
        return {"Authorization": f"Bearer {token}", "Client-Id": store.cfg.get("twitch_client_id", "")}

    def start_login(self):
        if not store.cfg.get("twitch_client_id"):
            raise ApiError(400, tr("Zuerst die Twitch Client-ID eintragen"))
        st, d = http("POST", "https://id.twitch.tv/oauth2/device",
                     form={**self.credentials(), "scopes": TWITCH_SCOPES})
        if st != 200:
            raise ApiError(400, tr("Twitch: {0}. Stimmt die Client-ID?", err_text(d) or st))
        if not d["verification_uri"].startswith("https://www.twitch.tv/"):
            raise ApiError(502, tr("Unerwartete Anmelde-Adresse von Twitch"))
        self.device = d["device_code"]
        return {"url": d["verification_uri"], "code": d["user_code"], "interval": d.get("interval", 5)}

    def poll_login(self):
        if not self.device:
            raise ApiError(400, tr("Keine Anmeldung aktiv"))
        st, d = http("POST", self.token_url, form={
            **self.credentials(), "scopes": TWITCH_SCOPES, "device_code": self.device,
            "grant_type": "urn:ietf:params:oauth:grant-type:device_code"})
        if st == 200:
            self.device = None
            self.finish(d)
            return {"done": True}
        if err_text(d) == "authorization_pending":
            return {"done": False}
        self.device = None
        raise ApiError(400, tr("Twitch-Anmeldung abgelaufen, bitte nochmal starten"))

    def finish(self, d):
        st, v = http("GET", "https://id.twitch.tv/oauth2/validate",
                     {"Authorization": f"OAuth {d['access_token']}"})
        if st != 200:
            raise ApiError(502, tr("Twitch hat die Anmeldung nicht bestätigt"))
        self.validated = time.time()
        self.set_auth({"access_token": d["access_token"], "refresh_token": d["refresh_token"],
                       "id": v["user_id"], "user": v["login"]})

    def validate(self):
        """Twitch verlangt, dass Apps ihre Tokens stuendlich pruefen."""
        a = self.auth
        if a and time.time() - self.validated > 3600:
            st, _ = http("GET", "https://id.twitch.tv/oauth2/validate",
                         {"Authorization": f"OAuth {a['access_token']}"})
            if st == 401:
                self.refresh(a["access_token"])
            self.validated = time.time()

    def is_mod(self, channel_id):
        me = self.auth["id"]
        if me == channel_id:
            return True
        cursor = None
        while True:
            q = {"user_id": me, "first": 100, **({"after": cursor} if cursor else {})}
            d = self.call("GET", "/moderation/channels", q)
            if any(c["broadcaster_id"] == channel_id for c in d.get("data", [])):
                return True
            cursor = d.get("pagination", {}).get("cursor")
            if not cursor:
                return False

    def emotes(self, channel):
        """Emotes des Kanals und die allgemeinen. lock: nur mit Abo, Follow oder Bits nutzbar."""
        locks = {"subscriptions": "Nur für Abonnenten", "follower": "Nur für Follower", "bitstier": "Nur mit Bits"}
        if not self.shared:
            self.shared = [{"id": e["id"], "code": e["name"], "lock": ""}
                           for e in self.call("GET", "/chat/emotes/global").get("data", [])]
        own = self.call("GET", "/chat/emotes", {"broadcaster_id": channel}).get("data", []) if channel else []
        return {"channel": [{"id": e["id"], "code": e["name"], "lock": locks.get(e.get("emote_type"), "")} for e in own],
                "global": self.shared}

    def act(self, action, p):
        if not self.auth:
            raise ApiError(401, tr("Nicht bei Twitch angemeldet"))
        me = self.auth["id"]
        q = {"broadcaster_id": p["channel"], "moderator_id": me}
        reason = str(p.get("reason") or "")[:500]
        if action in ("ban", "timeout"):
            data = {"user_id": p["user"], "reason": reason}
            if action == "timeout":
                data["duration"] = minutes(p, 20160) * 60
            self.call("POST", "/moderation/bans", q, {"data": data})
        elif action == "unban":
            self.call("DELETE", "/moderation/bans", {**q, "user_id": p["user"]})
        elif action == "delete":
            # Ohne message_id wuerde Twitch den GANZEN Chat leeren.
            if not p.get("message"):
                raise ApiError(400, tr("Nachrichten-ID fehlt"))
            self.call("DELETE", "/moderation/chat", {**q, "message_id": p["message"]})
        elif action == "warn":
            if not reason:
                raise ApiError(400, tr("Eine Verwarnung braucht einen Grund"))
            self.call("POST", "/moderation/warnings", q, {"data": {"user_id": p["user"], "reason": reason}})
        elif action == "settings":
            allowed = {"slow_mode", "slow_mode_wait_time", "follower_mode", "follower_mode_duration",
                       "subscriber_mode", "emote_mode", "unique_chat_mode"}
            self.call("PATCH", "/chat/settings", q,
                      {k: v for k, v in (p.get("settings") or {}).items() if k in allowed})
        elif action == "clear":  # eigene Aktion, damit ein Loeschen ohne ID nie hier landet
            self.call("DELETE", "/moderation/chat", q)
        elif action == "announce":
            self.call("POST", "/chat/announcements", q, {"message": str(p["text"])[:500]})
        elif action == "shoutout":
            self.call("POST", "/chat/shoutouts", {"from_broadcaster_id": p["channel"], "to_broadcaster_id": p["user"], "moderator_id": me})
        elif action == "poll":
            if p["channel"] != me:
                raise ApiError(400, tr("Eine Twitch-Umfrage kann nur der Streamer selbst starten"))
            self.call("POST", "/polls", body={
                "broadcaster_id": me, "title": str(p["title"])[:60],
                "choices": [{"title": str(x)[:25]} for x in p["choices"]][:5],
                "duration": max(15, min(1800, int(p["seconds"])))})
        elif action == "send":
            body = {"broadcaster_id": p["channel"], "sender_id": me, "message": p["text"][:500]}
            if p.get("reply"):
                body["reply_parent_message_id"] = p["reply"]
            r = (self.call("POST", "/chat/messages", body=body).get("data") or [{}])[0]
            if not r.get("is_sent"):
                why = (r.get("drop_reason") or {}).get("message", tr("unbekannter Grund"))
                raise ApiError(400, tr("Twitch hat die Nachricht nicht gesendet: {0}", why))
        else:
            raise ApiError(400, tr("Unbekannte Aktion"))


class Kick(Platform):
    name, label = "kick", "Kick"
    api = "https://api.kick.com/public/v1"
    token_url = "https://id.kick.com/oauth/token"

    def __init__(self):
        super().__init__()
        self.pending = {}

    def credentials(self):
        return {"client_id": store.cfg.get("kick_client_id", ""),
                "client_secret": store.secret.get("kick_client_secret", "")}

    def headers(self, token):
        return {"Authorization": f"Bearer {token}"}

    def login_url(self):
        c = self.credentials()
        if not (c["client_id"] and c["client_secret"]):
            raise ApiError(400, tr("Zuerst Kick Client-ID und Client-Secret eintragen"))
        state, verifier = secrets.token_urlsafe(24), secrets.token_urlsafe(64)
        self.pending = {state: verifier}
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
        return "https://id.kick.com/oauth/authorize?" + urllib.parse.urlencode({
            "response_type": "code", "client_id": c["client_id"], "redirect_uri": KICK_REDIRECT,
            "scope": KICK_SCOPES, "state": state,
            "code_challenge": challenge, "code_challenge_method": "S256"})

    def finish(self, code, state):
        verifier = self.pending.pop(state, None)
        if not verifier or not code:
            raise ApiError(400, tr("Kick-Anmeldung ungültig oder abgebrochen, bitte nochmal starten"))
        st, d = http("POST", self.token_url, form={
            "grant_type": "authorization_code", "code": code, "redirect_uri": KICK_REDIRECT,
            "code_verifier": verifier, **self.credentials()})
        if st != 200:
            raise ApiError(400, tr("Kick: {0}. Stimmt das Client-Secret?", err_text(d) or st))
        st, u = http("GET", self.api + "/users", self.headers(d["access_token"]))
        me = (u.get("data") or [{}])[0] if st == 200 else {}
        self.set_auth({"access_token": d["access_token"], "refresh_token": d["refresh_token"],
                       "id": str(me.get("user_id", "")), "user": me.get("name", "?")})

    def socket_url(self):
        """Kick wechselt den Chat-Schluessel gelegentlich, deshalb jedes Mal frisch abfragen."""
        st, d = http("POST", "https://web.kick.com/api/v1/realtime/connection", body={
            "client": {"id": str(uuid.uuid4()), "type": "web"},
            "capabilities": {"accepted_providers": [{"provider": "pusher"}]}})
        for c in (d.get("data") or {}).get("connections") or [] if st == 200 else []:
            cred = c.get("credentials") or {}
            key, cluster = str(cred.get("app_key")), str(cred.get("cluster"))
            if c.get("provider") == "pusher" and re.fullmatch(r"\w+", key) and re.fullmatch(r"[a-z0-9-]+", cluster):
                return f"wss://ws-{cluster}.pusher.com/app/{key}?protocol=7&client=js&version=8.4.0&flash=false"
        raise ApiError(502, tr("Kick gibt gerade keinen Chat-Zugang heraus ({0})", st))

    def channel(self, slug):
        """Chatroom-ID nachschlagen (dieselbe Abfrage wie die Kick-Webseite)."""
        cache = store.cfg.setdefault("kick_rooms", {})
        st = 0
        for s in dict.fromkeys([slug, slug.replace("_", "-")]):
            try:
                st, d = http("GET", f"https://kick.com/api/v2/channels/{s}")
            except ApiError:
                st, d = 502, {}
            if st == 200 and d.get("chatroom"):
                info = {"slug": s, "id": str(d["user_id"]), "room": str(d["chatroom"]["id"])}
                if cache.get(slug) != info:
                    cache[slug] = info
                    store.save()
                return info
            if st != 404:
                break
        if slug in cache:
            return cache[slug]
        raise ApiError(404 if st == 404 else 502,
                       tr("Kick-Kanal '{0}' nicht gefunden", slug) if st == 404
                       else tr("Kick gibt den Kanal gerade nicht heraus ({0})", st))

    def user(self, name):
        for s in dict.fromkeys([name, name.replace("_", "-")]):
            st, d = http("GET", f"https://kick.com/api/v2/channels/{s}")
            if st == 200 and d.get("user_id"):
                return {"id": str(d["user_id"]), "name": (d.get("user") or {}).get("username") or name}
            if st != 404:
                raise ApiError(502, tr("{0} antwortet gerade nicht ({1})", self.label, st))
        return None

    def emotes(self, slug):
        """Dieselbe Liste wie auf der Kick-Webseite."""
        st, d = http("GET", f"https://kick.com/emotes/{self.channel(slug)['slug']}")
        if st != 200:
            raise ApiError(502, tr("Kick gibt die Emotes gerade nicht heraus ({0})", st))
        out = {"channel": [], "global": []}
        for group in d.get("data") or []:
            out["channel" if group.get("slug") else "global"] += [
                {"id": str(e["id"]), "code": e["name"], "lock": "Nur für Abonnenten" if e.get("subscribers_only") else ""}
                for e in group.get("emotes") or [] if re.fullmatch(r"\w+", str(e.get("name")))]
        return out

    def act(self, action, p):
        if action in ("ban", "timeout", "unban"):
            body = {"broadcaster_user_id": int(p["channel"]), "user_id": int(p["user"])}
            if action == "unban":
                self.call("DELETE", "/moderation/bans", body=body)
                return
            if p.get("reason"):
                body["reason"] = str(p["reason"])[:100]
            if action == "timeout":
                body["duration"] = minutes(p, 10080)
            self.call("POST", "/moderation/bans", body=body)
        elif action == "delete":
            if not p.get("message"):
                raise ApiError(400, tr("Nachrichten-ID fehlt"))
            self.call("DELETE", "/chat/" + urllib.parse.quote(str(p["message"]), safe=""))
        elif action == "send":
            body = {"broadcaster_user_id": int(p["channel"]), "content": p["text"][:500], "type": "user"}
            if p.get("reply"):
                body["reply_to_message_id"] = p["reply"]
            r = self.call("POST", "/chat", body=body).get("data") or {}
            if not r.get("is_sent"):
                raise ApiError(400, tr("Kick hat die Nachricht nicht gesendet"))
        else:
            raise ApiError(400, tr("Das bietet die Kick-API nicht an"))


class Youtube(Platform):
    name, label = "youtube", "YouTube"
    api = "https://www.googleapis.com/youtube/v3"
    token_url = "https://oauth2.googleapis.com/token"
    scope = "https://www.googleapis.com/auth/youtube.force-ssl"

    def __init__(self):
        super().__init__()
        self.pending = {}
        self.chats = {}  # Video -> ID seines Livechats

    def credentials(self):
        return {"client_id": store.cfg.get("youtube_client_id", ""),
                "client_secret": store.secret.get("youtube_client_secret", "")}

    def headers(self, token):
        return {"Authorization": f"Bearer {token}"}

    def explain(self, st, msg):
        if st == 403 and "quota" in msg.lower():
            return tr("YouTube: Das Tageslimit deiner Google-App ist aufgebraucht. Morgen geht es weiter.")
        return super().explain(st, re.sub(r"<[^>]+>", "", msg))

    def login_url(self):
        c = self.credentials()
        if not (c["client_id"] and c["client_secret"]):
            raise ApiError(400, tr("Zuerst YouTube Client-ID und Client-Secret eintragen"))
        state, verifier = secrets.token_urlsafe(24), secrets.token_urlsafe(64)
        self.pending = {state: verifier}
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
        return "https://accounts.google.com/o/oauth2/v2/auth?" + urllib.parse.urlencode({
            "response_type": "code", "client_id": c["client_id"], "redirect_uri": YOUTUBE_REDIRECT,
            "scope": self.scope, "state": state, "access_type": "offline", "prompt": "consent",
            "code_challenge": challenge, "code_challenge_method": "S256"})

    def finish(self, code, state):
        verifier = self.pending.pop(state, None)
        if not verifier or not code:
            raise ApiError(400, tr("YouTube-Anmeldung ungültig oder abgebrochen, bitte nochmal starten"))
        st, d = http("POST", self.token_url, form={
            "grant_type": "authorization_code", "code": code, "redirect_uri": YOUTUBE_REDIRECT,
            "code_verifier": verifier, **self.credentials()})
        if st != 200 or not d.get("refresh_token"):
            raise ApiError(400, tr("YouTube: {0}. Stimmt das Client-Secret?", err_text(d) or d.get("error_description") or st))
        st, u = http("GET", self.api + "/channels?part=snippet&mine=true", self.headers(d["access_token"]))
        if st != 200:
            raise ApiError(400, self.explain(st, err_text(u)))
        if not u.get("items"):
            raise ApiError(400, tr("Dieses Google-Konto hat keinen YouTube-Kanal"))
        me = u["items"][0]
        self.set_auth({"access_token": d["access_token"], "refresh_token": d["refresh_token"],
                       "id": me["id"], "user": me["snippet"]["title"], "handle": str(me["snippet"].get("customUrl") or "").lstrip("@")})

    def chat_id(self, video):
        if video not in self.chats:
            if not re.fullmatch(r"[\w-]{11}", str(video)):
                raise ApiError(400, tr("Ungültiger Kanal"))
            found = self.call("GET", "/videos", {"part": "liveStreamingDetails", "id": video}).get("items") or [{}]
            chat = (found[0].get("liveStreamingDetails") or {}).get("activeLiveChatId")
            if not chat:
                raise ApiError(400, tr("Dieser Livechat ist nicht mehr offen"))
            self.chats[video] = chat
        return self.chats[video]

    def message_id(self, chat, p):
        """Beim Mitlesen heissen Nachrichten anders als in der offiziellen Schnittstelle: ueber Absender und Zeit zuordnen."""
        best, page = None, None
        for _ in range(3):
            d = self.call("GET", "/liveChat/messages", {"liveChatId": chat, "part": "snippet", "maxResults": 2000,
                                                        **({"pageToken": page} if page else {})})
            for m in d.get("items", []):
                sn = m["snippet"]
                if sn.get("authorChannelId") != p["user"]:
                    continue
                sent = datetime.datetime.fromisoformat(sn["publishedAt"].replace("Z", "+00:00")).timestamp()
                off = abs(sent - float(p["time"]) / 1000)
                if off < 1.5 and (best is None or off < best[0]):
                    best = (off, m["id"])
            page = d.get("nextPageToken")
            if best or not page or not d.get("items"):
                break
        if not best:
            raise ApiError(404, tr("YouTube kennt diese Nachricht nicht mehr"))
        return best[1]

    def act(self, action, p):
        if not self.auth:
            raise ApiError(401, tr("Nicht bei {0} angemeldet", self.label))
        bans = store.cfg.setdefault("youtube_bans", {})  # YouTube hebt Banns nur ueber deren ID auf
        if action == "unban":
            if p["user"] not in bans:
                raise ApiError(400, tr("Bei YouTube lassen sich nur Banns aufheben, die über MultiChat kamen. Sonst geht es in YouTube Studio."))
            self.call("DELETE", "/liveChat/bans", {"id": bans[p["user"]]})
            bans.pop(p["user"], None)
            store.save()
            return
        chat = self.chat_id(p["channel"])
        if action in ("ban", "timeout"):
            sn = {"liveChatId": chat, "type": "permanent", "bannedUserDetails": {"channelId": p["user"]}}
            if action == "timeout":
                sn.update(type="temporary", banDurationSeconds=str(minutes(p, 1440) * 60))
            ban = self.call("POST", "/liveChat/bans", {"part": "snippet"}, {"snippet": sn}).get("id")
            if ban:
                bans[p["user"]] = ban
                while len(bans) > 500:
                    bans.pop(next(iter(bans)))
                store.save()
        elif action == "delete":
            self.call("DELETE", "/liveChat/messages", {"id": self.message_id(chat, p)})
        elif action == "send":
            text = str(p["text"])
            if len(text) > 200:
                raise ApiError(400, tr("YouTube erlaubt höchstens 200 Zeichen"))
            self.call("POST", "/liveChat/messages", {"part": "snippet"}, {"snippet": {
                "liveChatId": chat, "type": "textMessageEvent", "textMessageDetails": {"messageText": text}}})
        else:
            raise ApiError(400, tr("Das bietet die YouTube-Schnittstelle nicht an"))


def minutes(p, maximum):
    # Fehlende Dauer hiesse bei beiden Plattformen "fuer immer", also nie durchlassen.
    try:
        n = int(p["minutes"])
    except (KeyError, TypeError, ValueError):
        raise ApiError(400, tr("Timeout-Dauer fehlt"))
    if not 1 <= n <= maximum:
        raise ApiError(400, tr("Timeout muss zwischen 1 und {0} Minuten liegen", maximum))
    return n


twitch, kick, yt = Twitch(), Kick(), Youtube()
platforms = {"twitch": twitch, "kick": kick, "youtube": yt}
tiktok_reader = tiktok.Readers()


def youtube_read(fn, *args):
    try:
        return fn(*args)
    except youtube.NotFound:
        raise ApiError(404, tr("YouTube-Kanal nicht gefunden"))
    except youtube.Offline:
        return None
    except (OSError, ValueError, KeyError, TypeError, IndexError, StopIteration) as e:
        raise ApiError(502, tr("YouTube antwortet gerade nicht ({0})", type(e).__name__))


HOSTS = {"twitch": "player.twitch.tv", "kick": "player.kick.com", "youtube": "www.youtube-nocookie.com", "tiktok": "www.tiktok.com"}


def reachable(names):
    """Welche Plattformen sind gerade erreichbar? Baut nur kurz eine Verbindung auf."""
    out = {n: False for n in names if n in HOSTS}

    def test(n):
        try:
            socket.create_connection((HOSTS[n], 443), timeout=4).close()
            out[n] = True
        except OSError:
            pass
    tests = [threading.Thread(target=test, args=(n,), daemon=True) for n in out]
    for t in tests:
        t.start()
    for t in tests:
        t.join(5)
    return dict(out)


class Live:
    """Wer von den eingetragenen Streamern gerade live ist und wie viele zusehen.
    TikTok gibt das ohne geoeffnete Seite nicht her."""

    def __init__(self):
        self.lock, self.known, self.checked, self.videos = threading.Lock(), {}, {}, {}

    def youtube(self, channel):
        """Zuschauer oder None. Das laufende Video merken, die kleine Abfrage reicht dann."""
        for fresh in (False, True):
            video = youtube_read(youtube.find_live, channel) if fresh else self.videos.get(channel)
            self.videos[channel] = video
            count = youtube_read(youtube.viewers, video) if video else None
            if count is not None:
                return count
        return -1 if video else None  # live, aber YouTube nennt keine Zahl

    def ask(self, name, channels):
        """Kanal -> Zuschauer, None wenn nicht live."""
        if name == "twitch":
            if not twitch.auth:
                return {}
            q = "&".join("user_login=" + urllib.parse.quote(c) for c in channels[:100])
            on = {x["user_login"].lower(): x.get("viewer_count", -1) for x in twitch.call("GET", "/streams?" + q).get("data", [])}
            return {c: on.get(c) for c in channels}
        out = {}
        for c in channels:
            try:
                if name == "kick":
                    st, d = http("GET", f"https://kick.com/api/v2/channels/{c}")
                    if st == 200:
                        out[c] = d["livestream"].get("viewer_count", -1) if d.get("livestream") else None
                else:
                    out[c] = self.youtube(c)
            except ApiError:
                pass  # letzter bekannter Stand bleibt
        return out

    def status(self):
        found = streamers()
        with self.lock:
            for name in ("twitch", "kick", "youtube"):
                channels = list(dict.fromkeys(x[name] for x in found if x[name]))
                key = (name, tuple(channels), bool(name != "twitch" or twitch.auth))
                if not channels or (self.checked.get(name, (0, None))[1] == key and time.time() - self.checked[name][0] < 45):
                    continue
                try:
                    self.known.update({(name, c): on for c, on in self.ask(name, channels).items()})
                except ApiError:
                    pass
                self.checked[name] = (time.time(), key)
            return {x["id"]: {n: self.known[n, x[n]] for n in ("twitch", "kick", "youtube")
                              if x[n] and (n, x[n]) in self.known} for x in found}  # None: sicher nicht live


live = Live()


MAX_STREAMERS = 30


def streamers():
    """Profile: je Streamer ein Twitch- und/oder Kick-Kanal."""
    c = store.cfg
    if "streamers" in c:
        return [{"id": x["id"], "name": x["name"], **{n: x.get(n, "") for n in CHANNELS}} for x in c["streamers"]]
    # Aeltere Versionen kannten nur einen Kanal je Plattform (die Testversion 1.5 Listen).
    lists = c.get("channels") or {n: [c[n + "_channel"]] if c.get(n + "_channel") else [] for n in ("twitch", "kick")}
    t, k = lists.get("twitch", []), lists.get("kick", [])
    if len(t) <= 1 and len(k) <= 1:
        pairs = [("".join(t), "".join(k))] if t or k else []
    else:
        pairs = [(n if n in t else "", n if n in k else "") for n in dict.fromkeys(t + k)]
    return [{"id": f"s{i}", "name": a or b, "twitch": a, "kick": b, "youtube": "", "tiktok": ""} for i, (a, b) in enumerate(pairs, 1)]


def active_streamer():
    found = streamers()
    return next((x for x in found if x["id"] == store.cfg.get("streamer")), found[0] if found else None)


def clean_streamers(value):
    if not isinstance(value, list) or not all(isinstance(x, dict) for x in value):
        raise ApiError(400, tr("Ungültige Streamer-Liste"))
    out, used = [], set()
    for x in value:
        chans = {n: str(x.get(n) or "").strip().lstrip("@") for n in CHANNELS}
        name = " ".join(str(x.get("name") or "").split())[:40]
        for n, v in chans.items():
            if not (n == "youtube" and re.fullmatch(r"UC[\w-]{22}", v)):  # nur Kanal-IDs unterscheiden Gross und klein
                chans[n] = v = v.lower()
            if v and not re.fullmatch({"youtube": r"[\w.·-]{1,40}", "tiktok": r"[a-z0-9_.]{1,40}"}.get(n, r"[a-z0-9_-]{1,40}"), v):
                raise ApiError(400, tr("Ungültiger Kanalname: {0}", v))
        if not any(chans.values()):
            if name:
                raise ApiError(400, tr("Bei {0} fehlt noch ein Kanal", name))
            continue  # leere Zeile
        key = str(x.get("id") or "")
        if not re.fullmatch(r"[a-z0-9]{1,16}", key) or key in used:
            key = secrets.token_hex(4)
        used.add(key)
        out.append({"id": key, "name": name or next(v for v in chans.values() if v), **chans})
    if len(out) > MAX_STREAMERS:
        raise ApiError(400, tr("Höchstens {0} Streamer", MAX_STREAMERS))
    return out


class Extra:
    """Emotes von BetterTTV, FrankerFaceZ und 7TV. Jeder Dienst liefert [{id, code, ...}] fuer den Kanal und fuer alle."""
    names = {"bttv": "BetterTTV", "ffz": "FrankerFaceZ", "7tv": "7TV"}

    def __init__(self):
        self.seen = {}  # Adresse -> (Zeit, Antwort): App und Docks fragen dasselbe

    def fetch(self, name, url):
        at, d = self.seen.get(url, (0, None))
        if d is not None and time.time() - at < 300:
            return d
        st, d = http("GET", url)
        if st == 404:  # Kanal nutzt den Dienst nicht
            d = {}
        elif st != 200:
            raise ApiError(502, tr("{0} antwortet gerade nicht ({1})", self.names[name], st))
        self.seen[url] = (time.time(), d)
        return d

    def emotes(self, name, twitch, kick):
        channel, shared = getattr(self, "_" + name)(twitch, kick)
        return {"channel": channel, "global": shared}

    def _bttv(self, twitch, _kick):
        def tidy(emotes):
            # Modifier wie "w!" veraendern nur das naechste Emote und sind selbst kein Bild.
            return [{"id": e["id"], "code": e["code"], **({"anim": True} if e.get("animated") else {})} for e in emotes or []
                    if not e.get("modifier") and re.fullmatch(r"[0-9a-f]{24}", str(e.get("id"))) and e.get("code")]
        api = "https://api.betterttv.net/3/cached"
        d = self.fetch("bttv", f"{api}/users/twitch/{twitch}") if twitch else {}
        return (tidy((d.get("channelEmotes") or []) + (d.get("sharedEmotes") or [])),
                tidy(self.fetch("bttv", api + "/emotes/global").get("data")))

    def _ffz(self, twitch, _kick):
        def tidy(sets):
            out = []
            for e in (e for x in sets for e in x.get("emoticons") or []):
                moving, urls = e.get("animated") or {}, e.get("urls") or {}
                if e.get("modifier") or not e.get("name") or not re.fullmatch(r"[0-9]{1,12}", str(e.get("id"))):
                    continue
                out.append({"id": str(e["id"]), "code": e["name"],
                            "file": ("animated/" if moving else "") + ("2" if "2" in (moving or urls) else "1")})
            return out
        api = "https://api.frankerfacez.com/v1"
        d, g = self.fetch("ffz", f"{api}/room/id/{twitch}") if twitch else {}, self.fetch("ffz", api + "/set/global")
        shared = [x for k, x in (g.get("sets") or {}).items() if k in map(str, g.get("default_sets") or [])]
        return tidy((d.get("sets") or {}).values()), tidy(shared)

    def _7tv(self, twitch, kick):
        def tidy(found):
            # over: liegt ueber dem Emote davor, z. B. Schnee oder ein Hut
            return [{"id": e["id"], "code": e["name"],
                     **({"anim": True} if (e.get("data") or {}).get("animated") else {}),
                     **({"over": True} if (e.get("flags") or 0) & 1 or ((e.get("data") or {}).get("flags") or 0) & 256 else {})}
                    for e in (found or {}).get("emotes") or [] if e.get("name") and re.fullmatch(r"[0-9A-Za-z]{20,30}", str(e.get("id")))]
        api = "https://7tv.io/v3"
        d = self.fetch("7tv", f"{api}/users/twitch/{twitch}") if twitch else {}
        if kick and not (d.get("emote_set") or {}).get("emotes"):  # nur auf Kick zu Hause
            d = self.fetch("7tv", f"{api}/users/kick/{kick}")
        return tidy(d.get("emote_set")), tidy(self.fetch("7tv", api + "/emote-sets/global"))


extra = Extra()
EMOTE_TABS = ("twitch", "kick", "bttv", "ffz", "7tv", "emoji")


def clean_emotes(value):
    """Favoriten und zuletzt verwendete Emotes. Unbrauchbare Eintraege fallen weg."""
    def tidy(found, limit):
        out = []
        for e in found if isinstance(found, list) else []:
            if (isinstance(e, dict) and e.get("t") in EMOTE_TABS and re.fullmatch(r"[\w-]{0,80}", str(e.get("id", "")))
                    and 0 < len(str(e.get("code") or "")) <= 100):
                out.append({"t": e["t"], "id": str(e.get("id", "")), "code": str(e["code"]), "lock": str(e.get("lock") or "")[:60]})
        return out[:limit]

    value = value if isinstance(value, dict) else {}
    recent = value.get("recent") if isinstance(value.get("recent"), dict) else {}
    return {"fav": tidy(value.get("fav"), 200), "recent": {t: tidy(recent.get(t), 12) for t in EMOTE_TABS}}



@functools.cache
def build():
    """Kennung der Oberflaeche. Aendert sie sich, laedt eine offene Seite (z. B. das Dock in OBS) sich neu."""
    return zlib.crc32(b"".join((WEB / name).read_bytes() for name in sorted({name for name, _ in FILES.values()})))


# Leistungsprofile. Was hier nicht steht (z. B. anim_off ohne Animationen), bleibt, wie es ist.
FEW = "bars,messages,mod,start,theme,video"  # Mittel: ohne die, die viel auf einmal bewegen
PROFILES = {
    "lowest": {"anim": False, "emote_anim": False, "bttv": False, "ffz": False, "seventv": False},
    "low": {"anim": False, "emote_anim": False, "bttv": True, "ffz": True, "seventv": True},
    "medium": {"anim": True, "anim_off": FEW, "emote_anim": True, "bttv": True, "ffz": True, "seventv": True},
    "high": {"anim": True, "anim_off": "", "emote_anim": True, "bttv": True, "ffz": True, "seventv": True},
}


def fits_profile():
    """Gilt das gewaehlte Profil noch, oder hat jemand etwas davon verstellt?"""
    now, want = prefs(), PROFILES.get(store.cfg.get("profile"))
    parts = lambda v: {x for x in v.split(",") if x} if isinstance(v, str) else v
    return want is None or all(parts(now[k]) == parts(v) for k, v in want.items())


def prefs():
    c = store.cfg
    return {"profile": c.get("profile", "custom"), "lang": sprache.lang, "words": c.get("words", ""), "people": c.get("people", ""), "muted": c.get("muted", []), "side_log": c.get("side_log") or ("events" if c.get("side_events") else "mod"), "hover": c.get("hover", True), "mentions": c.get("mentions", True), "insults": c.get("insults", False), "insults_tr": c.get("insults_tr", True), "suggest": c.get("suggest", True),
           "stream": c.get("stream", False), "mod": c.get("mod", True), "bttv": c.get("bttv", True),
           "ffz": c.get("ffz", True), "seventv": c.get("seventv", True), "emote_anim": c.get("emote_anim", True), "ram": c.get("ram", 0), "stats": c.get("stats", False), "skip_update": c.get("skip_update", ""), "slow_ignore": c.get("slow_ignore", False), "ram_ignore": c.get("ram_ignore", 0),
           "head_hidden": c.get("head_hidden", False), "side_hidden": c.get("side_hidden", False), "side_width": c.get("side_width", 320),
           "side_height": c.get("side_height", 35), "side_pos": c.get("side_pos", "right"),
           "chat_pos": c.get("chat_pos", "bottom"), "video": c.get("video", ""), "on_close": c.get("on_close", "ask"), "tray": c.get("tray", True),
           "video_h": c.get("video_h", 42), "video_w": c.get("video_w", 65),
           "theme": c.get("theme", "dark"), "accent": c.get("accent", "#a970ff"),
           "name_colors": c.get("name_colors", True), "zebra": c.get("zebra", False),
           # anim None: noch nichts gewaehlt, dann entscheidet die Einstellung des Systems
           "anim": c.get("anim"), "anim_off": c.get("anim_off", ""), "anim_speed": c.get("anim_speed", "normal"),
           "font": c.get("font", 14), "frost": c.get("frost", 40), "tint": max(TINT_MIN, c.get("tint", 65))}


def status():
    try:
        twitch.validate()
    except ApiError:
        pass
    c, active = store.cfg, active_streamer() or {}
    return {
        "system": sys.platform, "can_tray": symbol.available(), "can_frost": frame.can_frost(), "safe": ablage.SAFE,
        "version": installer.VERSION, "build": build(), "tour": c.get("tour", False),
        "updated": c.get("seen") != installer.VERSION, "updated_from": c.get("seen", ""),
        "prefs": prefs(),
        "profiles": PROFILES,
        "emotes": clean_emotes(c.get("emotes")),
        "streamers": streamers(), "active": active.get("id"),
        "channels": {n: active.get(n, "") for n in CHANNELS},
        "users": {n: (p.auth or {}).get("user") for n, p in platforms.items()},
        "handles": [p.auth["handle"] for p in platforms.values() if (p.auth or {}).get("handle")],  # YouTube markiert mit dem Handle
        "setup": {"twitch_client_id": c.get("twitch_client_id", ""),
                  "kick_client_id": c.get("kick_client_id", ""),
                  "kick_has_secret": bool(store.secret.get("kick_client_secret")),
                  "kick_redirect": KICK_REDIRECT,
                  "youtube_client_id": c.get("youtube_client_id", ""),
                  "youtube_has_secret": bool(store.secret.get("youtube_client_secret")),
                  "youtube_redirect": YOUTUBE_REDIRECT},
    }


greeted = False


def splash():
    """Startbild mit Logo, nur beim ersten Laden nach dem Programmstart. Wie es sich bewegt, steht in style.css."""
    global greeted
    c, first = store.cfg, not greeted
    greeted = True
    if not first or c.get("anim") is False or "start" in c.get("anim_off", "").split(","):
        return '<div id="splash" hidden'
    pace = {"slow": 1.7, "fast": 0.6}.get(c.get("anim_speed"), 1)
    return f'<div id="splash" class="{"always" if c.get("anim") else ""}" style="--pace:{pace}"'


def clean_muted(raw):
    """Ausgeblendete Nutzer: [{platform, id, name}], jeder nur einmal, hoechstens 500."""
    found = {}
    for x in raw if isinstance(raw, list) else []:
        if isinstance(x, dict) and x.get("platform") in CHANNELS and str(x.get("id") or ""):
            found[x["platform"], str(x["id"])[:100]] = str(x.get("name") or "?")[:100]
    return [{"platform": p, "id": i, "name": n} for (p, i), n in list(found.items())[-500:]]


def post_config(p):
    had_tray = store.cfg.get("tray", True)
    with store.lock:
        if p.get("profile") in PROFILES:
            store.cfg.update(PROFILES[p["profile"]], profile=p["profile"])
        elif p.get("profile") == "custom":
            store.cfg["profile"] = "custom"
        if "emotes" in p:
            store.cfg["emotes"] = clean_emotes(p["emotes"])
        if "streamers" in p:
            store.cfg["streamers"] = clean_streamers(p["streamers"])
        if "streamer" in p:
            if not any(x["id"] == p["streamer"] for x in streamers()):
                raise ApiError(400, tr("Diesen Streamer gibt es nicht mehr"))
            store.cfg["streamer"] = p["streamer"]
        for key in CLIENT_IDS:
            if key in p:
                store.cfg[key] = str(p[key]).strip()
        for key in ("words", "people"):
            if key in p:
                store.cfg[key] = str(p[key])[:1000]
        if "muted" in p:
            store.cfg["muted"] = clean_muted(p["muted"])
        for key in ("hover", "mentions", "insults", "insults_tr", "suggest", "stream", "mod", "bttv", "ffz", "seventv", "emote_anim", "stats", "slow_ignore", "tray", "head_hidden", "side_hidden", "name_colors", "zebra", "anim"):
            if key in p:
                store.cfg[key] = bool(p[key])
        for key, low, high in (("side_width", 220, 1600), ("side_height", 12, 80), ("video_h", 15, 85), ("video_w", 15, 85),
                               ("font", 11, 28), ("frost", 0, 100), ("tint", TINT_MIN, 100)):
            if key in p:
                try:
                    store.cfg[key] = max(low, min(high, round(float(p[key]), 1)))
                except (TypeError, ValueError, OverflowError):
                    raise ApiError(400, tr("Ungültige Größe"))
        if "ram" in p:  # 0: keine Grenze, MultiChat nimmt sich, was es braucht
            try:
                n = int(p["ram"] or 0)
            except (TypeError, ValueError, OverflowError):
                raise ApiError(400, tr("Ungültige Größe"))
            n = max(RAM_MIN, min(64000, n)) if n > 0 else 0
            if n != store.cfg.get("ram", 0):  # neue Grenze: ein ignorierter Hinweis gilt nicht mehr
                store.cfg["ram_ignore"] = 0
            store.cfg["ram"] = n
        if p.get("ram_ignore") is True:
            store.cfg["ram_ignore"] = store.cfg.get("ram", 0)
        if re.fullmatch(r"(\d{1,4}\.\d{1,4}\.\d{1,4})?", str(p.get("skip_update"))):  # ignorierte Version, die naechste zeigt sich wieder
            store.cfg["skip_update"] = p["skip_update"]
        if p.get("seen"):
            store.cfg["seen"] = installer.VERSION
        if p.get("tour") is False:
            store.cfg["tour"] = False
        if p.get("lang") in sprache.LANGS:
            store.cfg["lang"] = sprache.lang = p["lang"]
        if p.get("theme") in THEMES:
            store.cfg["theme"] = p["theme"]
        if re.fullmatch(r"#[0-9a-f]{6}", str(p.get("accent"))):
            store.cfg["accent"] = p["accent"]
        if p.get("video") in ("", "twitch", "kick", "youtube"):
            store.cfg["video"] = p["video"]
        if p.get("side_log") in ("mod", "events", "both"):
            store.cfg["side_log"] = p["side_log"]
        if p.get("side_pos") in ("right", "left", "bottom", "top"):
            store.cfg["side_pos"] = p["side_pos"]
        if p.get("chat_pos") in ("bottom", "right", "left"):
            store.cfg["chat_pos"] = p["chat_pos"]
        if re.fullmatch(r"[a-z,]{0,300}", str(p.get("anim_off"))) and "anim_off" in p:  # einzeln abgeschaltete, z. B. "bars,menus"
            store.cfg["anim_off"] = p["anim_off"]
        if p.get("anim_speed") in ("slow", "normal", "fast"):
            store.cfg["anim_speed"] = p["anim_speed"]
        if p.get("on_close") in ("ask", "tray", "quit"):
            store.cfg["on_close"] = p["on_close"]
        for key in ("kick_client_secret", "youtube_client_secret"):
            if p.get(key):
                store.secret[key] = str(p[key]).strip()
        if not fits_profile():  # etwas davon einzeln geaendert
            store.cfg["profile"] = "custom"
        store.save()
    if "theme" in p and hasattr(frame, "theme"):  # Mac: die Titelleiste gehoert dem System und folgt dem Design
        frame.theme(THEMES[store.cfg.get("theme", "dark")])
    if store.cfg.get("tray", True) != had_tray and window:
        threading.Thread(target=switch_tray, daemon=True).start()
    return status()


# ---------- Backup ----------

FILE_TYPES = ("MultiChat Backup (*.json)",)
opened = None  # ausgesuchtes Backup, wartet auf die Bestaetigung


def ask_file(save_name=""):
    """Dateifenster des Systems. Gibt den Pfad zurueck oder None, wenn abgebrochen."""
    import webview
    if not window or not (visible or in_tray):
        raise ApiError(400, tr("Das geht nur im Fenster von MultiChat"))
    if store.cfg.get("stream"):  # das Dateifenster zeigt Ordner und Namen vom PC
        raise ApiError(400, tr("Im Streaming-Modus ist das Backup gesperrt"))
    folder = Path.home() / "Documents"
    kind = webview.FileDialog.SAVE if save_name else webview.FileDialog.OPEN
    found = window.create_file_dialog(kind, directory=str(folder) if folder.is_dir() else "", save_filename=save_name, file_types=FILE_TYPES)
    return Path(found if isinstance(found, str) else found[0]) if found else None


# Verschluesselt wird in der Seite, mit dem, was der Browser mitbringt (web/app.js, lockBackup). Hier kommt nur die
# verschluesselte Fassung an und wird gespeichert, das Passwort nie.
def clean_box(raw):
    """Der verschluesselte Teil eines Backups. ValueError, wenn daran etwas nicht stimmt."""
    def data(key, low, high):
        text = str(raw[key])
        if not low <= len(base64.b64decode(text, validate=True)) <= high:
            raise ValueError(key)
        return text
    if not isinstance(raw, dict) or raw.get("cipher") != "AES-256-GCM" or raw.get("kdf") != "PBKDF2-SHA256":
        raise ValueError("cipher")
    rounds = raw["rounds"]
    if type(rounds) is not int or not 100_000 <= rounds <= 5_000_000:  # mehr wuerde die Seite nur lahmlegen
        raise ValueError("rounds")
    return {"cipher": raw["cipher"], "kdf": raw["kdf"], "rounds": rounds, "salt": data("salt", 16, 64), "iv": data("iv", 12, 12), "data": data("data", 17, 1_500_000)}


def post_backup_data(p):
    """Was ins Backup kommt. Anmeldungen und Secrets nie: Die Anmeldungen gelten ohnehin nur, bis die App sie das
    naechste Mal erneuert."""
    if store.cfg.get("stream"):
        raise ApiError(400, tr("Im Streaming-Modus ist das Backup gesperrt"))
    ids = {k: store.cfg[k] for k in CLIENT_IDS if store.cfg.get(k)}
    data = {k: v for k, v in prefs().items() if k not in ("stream", "skip_update") and v is not None}
    data.update(ids, streamers=streamers(), emotes=clean_emotes(store.cfg.get("emotes")))
    if active_streamer():
        data["streamer"] = active_streamer()["id"]
    return {"settings": data}


def post_backup_save(p):
    try:
        box = clean_box(p.get("box"))
    except (ValueError, KeyError, TypeError):
        raise ApiError(400, tr("Ungültige Anfrage"))
    now = datetime.datetime.now()
    path = ask_file(f"MultiChat-Backup-{now:%Y-%m-%d}.json")
    if not path:
        return {}
    if path.suffix.lower() != ".json":
        path = path.with_name(path.name + ".json")
    try:
        path.write_text(json.dumps({"multichat": 2, "version": installer.VERSION, "date": now.isoformat(timespec="minutes"), "locked": box},
                                   ensure_ascii=False, indent=1), "utf-8")
    except OSError as e:
        raise ApiError(400, tr("Die Datei ließ sich nicht speichern: {0}", e.strerror or e))
    return {"name": path.name}


def take_backup(settings):
    """Merkt sich ein lesbares Backup bis zur Bestaetigung. Gibt die Zahl der Streamer zurueck."""
    global opened
    if not isinstance(settings, dict):
        raise ValueError
    found = clean_streamers(settings.get("streamers", []))
    opened = settings
    return len(found)


def post_backup_open(p):
    global opened
    opened = None
    path = ask_file()
    if not path:
        return {}
    try:
        if path.stat().st_size > 2_500_000:
            raise ValueError
        d = json.loads(path.read_text("utf-8-sig"))
        date = datetime.datetime.fromisoformat(d["date"]).timestamp() * 1000
        about = {"date": date, "version": str(d.get("version", ""))[:20]}
        if d["multichat"] == 2:
            return {**about, "locked": clean_box(d["locked"])}
        if d["multichat"] != 1:  # 1: unverschluesselt, aus der Zeit vor 2.6.1
            raise ValueError
        return {**about, "streamers": take_backup(d["settings"])}
    except OSError as e:
        raise ApiError(400, tr("Die Datei ließ sich nicht lesen: {0}", e.strerror or e))
    except (ValueError, KeyError, TypeError, OverflowError):
        raise ApiError(400, tr("Das ist kein Backup von MultiChat"))


def post_backup_check(p):
    """Der Inhalt eines verschluesselten Backups, nachdem die Seite ihn mit dem Passwort geoeffnet hat."""
    global opened
    opened = None
    try:
        return {"streamers": take_backup(p.get("settings"))}
    except (ValueError, KeyError, TypeError):
        raise ApiError(400, tr("Das ist kein Backup von MultiChat"))


def post_backup_load(p):
    """Uebernimmt das ausgesuchte Backup ganz oder gar nicht."""
    global opened
    if opened is None:
        raise ApiError(400, tr("Zuerst eine Backup-Datei aussuchen"))
    new = {k: v for k, v in opened.items() if k in prefs() or k in ("streamers", "streamer", "emotes", *CLIENT_IDS)}
    if opened.get("side_events") and "side_log" not in new:  # Backup aus der Zeit vor 2.6
        new["side_log"] = "events"
    new.pop("stream", None)
    for name, plat in platforms.items():
        if plat.auth:  # eine Anmeldung gehoert zu ihrer Client-ID
            new.pop(name + "_client_id", None)
    with store.lock:
        old, lang = copy.deepcopy(store.cfg), sprache.lang
        try:
            if "streamers" in new and not new["streamers"]:
                new.pop("streamer", None)
            if new.get("anim") is None:
                store.cfg.pop("anim", None)
                new.pop("anim", None)
            done = post_config(new)
        except Exception as e:
            store.cfg.clear()
            store.cfg.update(old)
            sprache.lang = lang
            raise e if isinstance(e, ApiError) else ApiError(400, tr("Das ist kein Backup von MultiChat"))
    opened = None
    return done


def post_mod(p):
    plat = platforms.get(p.get("platform"))
    if not plat:
        raise ApiError(400, tr("Unbekannte Plattform"))
    try:
        plat.act(p.get("action"), p)
    except (KeyError, TypeError, ValueError):
        raise ApiError(400, tr("Angaben unvollständig"))
    return {"ok": True}


def post_logout(p):
    plat = platforms.get(p.get("platform"))
    if plat:
        plat.set_auth(None)
    return status()


server = window = None
visible = in_tray = quitting = False  # in_tray: Fenster zu, laeuft neben der Uhr weiter
# Fenster zu sehen? Ohne Fenster laeuft MultiChat nur fuer OBS.
obs_pid, obs_loaded = 0, ""     # laufendes OBS mit Plugin und dessen Version
frame = fenster.Frame()
update_lock = threading.Lock()


def obs_alive():
    return obs.alive(obs_pid)


def tray_on():
    """Ohne Symbol neben der Uhr kaeme man an ein geschlossenes Fenster nicht mehr heran."""
    return store.cfg.get("tray", True) and symbol.available()


def on_closing():
    """X am Fenster: beenden, neben die Uhr legen oder erst fragen. False haelt pywebview vom Beenden ab."""
    if quitting or fenster.ending:
        return True
    mode = store.cfg.get("on_close") if tray_on() else "quit"  # ohne Symbol kaeme man nicht zurueck
    if mode == "quit" and not obs_alive():
        return True
    threading.Thread(target=leave if mode in ("tray", "quit") else ask_leave, args=(mode,), daemon=True).start()
    return False


def ask_leave(_):
    try:
        window.restore()  # aus der Taskleiste geschlossen, waehrend das Fenster klein ist
        asked = window.evaluate_js("typeof askLeave === 'function' && askLeave()")
    except Exception as e:
        print("Frage beim Schliessen:", repr(e))
        asked = False
    if not asked:  # Seite laeuft nicht: das X muss trotzdem gehen
        leave("quit")


def leave(mode):
    """Fenster weg. Beim Beenden laeuft MultiChat nur weiter, wenn OBS gerade das Dock benutzt."""
    global visible, in_tray, greeted
    if not tray_on():
        mode = "quit"
    if mode == "quit" and not obs_alive():
        stop_soon()
        return
    if mode == "tray":
        try:
            tray.show(window.native)
        except Exception as e:  # ohne Symbol kaeme man nicht mehr an das Fenster
            print("Symbol neben der Uhr:", repr(e))
            window.minimize()
            return
        in_tray, visible = True, False
        window.evaluate_js("typeof setAway === 'function' && setAway(true)")  # Ton aus, Chat laeuft weiter
        window.hide()
        frame.pause(True)
    else:
        in_tray = visible = False
        greeted = False  # laeuft nur noch fuer OBS weiter, das naechste Oeffnen ist wieder ein Start
        window.hide()
        tray.hide(window.native)
        window.load_html("")


def watch_obs():
    while not quitting:
        time.sleep(4)
        if not visible and not in_tray and not obs_alive():
            stop_soon()
            return


def stop_soon():
    global quitting
    quitting = True
    # Kurz warten, damit die Antwort noch ankommt. Ohne Fenster beendet sich main() von selbst.
    def end():
        try:
            tray.hide(window.native)
        except Exception as e:
            print("Symbol neben der Uhr:", repr(e))
        window.destroy()
    threading.Timer(0.5, end).start()


def post_window(p):
    if p.get("action") == "leave":
        if p.get("mode") not in ("tray", "quit"):
            raise ApiError(400, tr("Ungültige Anfrage"))
        store.cfg["on_close"] = p["mode"]
        store.save()
        threading.Timer(0.2, leave, (p["mode"],)).start()  # erst antworten, dann verschwinden
        return {"ok": True}
    frame.action(p.get("action"))
    return {"native": frame.native, "full": bool(frame.before), "look": frame.look()}


def post_glass(p):
    ok = frame.glass(bool(p.get("on")), float(p.get("frost") or 0))
    return {"ok": ok, "smooth": frame.blur is not None}


def post_show(p):
    global visible, in_tray
    if window:
        was_tray = in_tray
        if not visible:
            visible, in_tray = True, False
            if not was_tray:
                window.load_url(BASE)
        window.show()
        window.restore()
        if was_tray:
            frame.pause(False)
            window.evaluate_js("setAway(false)")
        show_tray()
    return {"ok": bool(window)}


def post_obs_hello(p):
    global obs_pid, obs_loaded
    try:
        obs_pid, obs_loaded = int(p["pid"]), str(p.get("version", ""))[:20]
    except (KeyError, TypeError, ValueError):
        raise ApiError(400, tr("Ungültige Anfrage"))
    return {"ok": True}


def obs_status():
    v = obs.version()
    return {"obs": v, "fits": bool(v) and obs.fits(v), "installed": obs.installed(), "current": obs.current(),
            "loaded": obs_loaded if obs_alive() else ""}


def post_obs_install(p):
    try:
        obs.install()
    except OSError as e:
        raise ApiError(400, str(e))
    return obs_status()


def post_obs_remove(p):
    try:
        obs.remove()
    except OSError as e:
        raise ApiError(400, str(e))
    return obs_status()


def post_quit(p):
    stop_soon()
    return {"ok": True}


new_version = ""  # zuletzt auf GitHub gefundene Version, fuer das Menue am Symbol


def check_update():
    global new_version
    try:
        found = installer.find_update()
        new_version = found["version"] if found else ""
        return found
    except (OSError, ValueError) as e:
        raise ApiError(502, tr("Update-Suche fehlgeschlagen: {0}", e))


def post_update(p):
    if not update_lock.acquire(blocking=False):
        raise ApiError(409, tr("Das Update läuft schon"))
    try:
        found = check_update()
        if not found:
            raise ApiError(400, tr("MultiChat ist schon aktuell"))
        try:
            installer.start_update(found, visible or in_tray)
        except OSError as e:
            raise ApiError(502, tr("Update fehlgeschlagen: {0}", e))
    finally:
        update_lock.release()
    stop_soon()
    return {"version": found["version"]}


def tray_look():
    return {"theme": store.cfg.get("theme", "dark"), "accent": store.cfg.get("accent", "#a970ff"), "version": installer.VERSION,
            "open": tr("Öffnen"), "quit": tr("Schließen"), "wait": tr("Einen Moment …"),
            "update": tr("Update auf {0}", new_version) if new_version else tr("Nach Updates suchen")}


def tray_update(say):
    """Erster Klick sucht, der naechste installiert."""
    try:
        if new_version:
            say(tr("Update wird geladen"), True)
            post_update({})
        elif check_update():
            say(tr("Update auf {0}", new_version))
        else:
            say(tr("MultiChat ist aktuell"))
    except ApiError as e:
        say(str(e))


tray = symbol.Tray(tray_look, lambda: post_show({}), tray_update, lambda: leave("quit"))


def show_tray():
    """Das Symbol ist da, solange es die App gibt, nur nicht im reinen OBS-Betrieb."""
    try:
        if visible and store.cfg.get("tray", True):
            tray.show(window.native)
    except Exception as e:
        print("Symbol neben der Uhr:", repr(e))


def switch_tray():
    """Symbol in den Einstellungen an- oder abgeschaltet."""
    if store.cfg.get("tray", True):
        show_tray()
        return
    if in_tray:  # vom OBS-Dock aus abgeschaltet: Fenster zurueckholen, sonst ist es unerreichbar
        post_show({})
    tray.hide(window.native)


def post_youtube_poll(p):
    key = str(p.get("key") or "")
    if not re.fullmatch(r"[\w%=.-]{10,4000}", key):
        raise ApiError(400, tr("Ungültige Anfrage"))
    found = youtube_read(youtube.poll, key)
    return {"key": found[0], "events": found[1]} if found else {"offline": True}


def post_tiktok_open(p):
    name = str(p.get("name") or "")
    if not re.fullmatch(r"[a-z0-9_.]{1,40}", name):
        raise ApiError(400, tr("Ungültiger Kanalname"))
    tiktok_reader.open(name, str(p.get("viewer") or "")[:10])
    return {"ok": True}


def post_tiktok_close(p):
    tiktok_reader.close(str(p.get("name") or ""), str(p.get("viewer") or "")[:10])
    return {"ok": True}


POST = {
    "/api/obs/hello": post_obs_hello,
    "/api/obs/install": post_obs_install,
    "/api/obs/remove": post_obs_remove,
    "/api/youtube/poll": post_youtube_poll,
    "/api/tiktok/open": post_tiktok_open,
    "/api/tiktok/close": post_tiktok_close,
    "/api/quit": post_quit,
    "/api/show": post_show,
    "/api/window": post_window,
    "/api/glass": post_glass,
    "/api/trim": lambda p: {"ok": frame.trim()},
    "/api/update": post_update,
    "/api/config": post_config,
    "/api/mod": post_mod,
    "/api/backup/data": post_backup_data,
    "/api/backup/check": post_backup_check,
    "/api/backup/save": post_backup_save,
    "/api/backup/open": post_backup_open,
    "/api/backup/load": post_backup_load,
    "/api/logout": post_logout,
    "/api/twitch/login": lambda p: twitch.start_login(),
    "/api/twitch/poll": lambda p: twitch.poll_login(),
}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, code, body, ctype="application/json", extra=()):
        raw = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(code)
        for k, v in (("Content-Type", f"{ctype}; charset=utf-8"), ("Content-Length", str(len(raw))),
                     ("Cache-Control", "no-store"), ("Content-Security-Policy", CSP),
                     ("X-Content-Type-Options", "nosniff"), *extra):
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(raw)

    def guarded(self, fn):
        # Host-Pruefung: fremde Webseiten sollen diesen Server nicht ansprechen koennen.
        if self.headers.get("Host") != f"localhost:{PORT}":
            return self.reply(403, {"error": tr("Bitte {0} benutzen", BASE)})
        try:
            fn()
        except ApiError as e:
            self.reply(e.status, {"error": e.message})
        except ConnectionError:
            pass
        except Exception as e:
            self.reply(500, {"error": tr("Interner Fehler: {0}", repr(e))})

    def do_GET(self):
        self.guarded(self.get)

    def do_POST(self):
        self.guarded(self.post)

    def get(self):
        u = urllib.parse.urlsplit(self.path)
        q = dict(urllib.parse.parse_qsl(u.query))
        if u.path in FILES:
            name, ctype = FILES[u.path]
            raw = (WEB / name).read_bytes()
            if u.path == "/":  # Theme schon beim Laden setzen, sonst blitzt das dunkle kurz auf
                raw = raw.replace(b'lang="de"', f'lang="{sprache.lang}"'.encode())
                raw = raw.replace(b'data-theme="dark"', f'data-theme="{store.cfg.get("theme", "dark")}"'.encode(), 1)  # nur am html-Element, die Kacheln im Tab Design heissen auch so
                if q.get("obs") in ("stream", "viewers"):  # vor den Augen der Zuschauer: von Anfang an durchsichtig
                    raw = raw.replace(b"<body>", f'<body class="view-{q["obs"]}">'.encode(), 1)
                if not u.query:
                    raw = raw.replace(b'<div id="splash" hidden', splash().encode())
            self.reply(200, raw, ctype)
        elif u.path == "/lang.js":
            texts = json.dumps(sprache.EN if sprache.lang == "en" else {})
            self.reply(200, f'const LANG = "{sprache.lang}", I18N = {texts};'.encode(), "text/javascript")
        elif u.path == "/api/status":
            self.reply(200, status())
        elif u.path == "/api/update":
            self.reply(200, {"new": (check_update() or {}).get("version")})
        elif u.path == "/api/kick/channel":
            slug = q.get("slug", "")
            if not re.fullmatch(r"[a-z0-9_-]{1,40}", slug):
                raise ApiError(400, tr("Ungültiger Kanalname"))
            self.reply(200, {**kick.channel(slug), "socket": kick.socket_url()})
        elif u.path == "/api/extra":
            name, ids = q.get("from", ""), (q.get("twitch", ""), q.get("kick", ""))
            if name not in extra.names or not all(re.fullmatch(r"[0-9]{0,20}", x) for x in ids):
                raise ApiError(400, tr("Ungültiger Kanal"))
            self.reply(200, extra.emotes(name, *ids))
        elif u.path == "/api/twitch/emotes":
            if not re.fullmatch(r"[0-9]{1,20}", q.get("channel", "")):
                raise ApiError(400, tr("Ungültiger Kanal"))
            self.reply(200, twitch.emotes(q["channel"]))
        elif u.path == "/api/kick/emotes":
            if not re.fullmatch(r"[a-z0-9_-]{1,40}", q.get("slug", "")):
                raise ApiError(400, tr("Ungültiger Kanalname"))
            self.reply(200, kick.emotes(q["slug"]))
        elif u.path == "/api/changes":
            since = q.get("since", "")
            with changed:
                changed.wait_for(lambda: str(revision) != since, timeout=25)
                now = str(revision)
            self.reply(200, {"revision": now})
        elif u.path == "/api/memory":
            mb, cpu = fenster.usage()  # cpu zaehlt hoch, die Seite rechnet daraus den Anteil
            self.reply(200, {"mb": round(mb), "cpu": round(cpu, 2), "at": time.monotonic(), "cores": os.cpu_count() or 1})
        elif u.path == "/api/obs":
            self.reply(200, obs_status())
        elif u.path == "/api/online":
            self.reply(200, reachable(q.get("p", "").split(",")))
        elif u.path == "/api/live":
            self.reply(200, live.status())
        elif u.path == "/api/youtube/open":
            channel = q.get("channel", "")
            if not re.fullmatch(r"[\w.·-]{1,40}", channel):
                raise ApiError(400, tr("Ungültiger Kanalname"))
            video = youtube_read(youtube.find_live, channel)
            found = youtube_read(youtube.open_chat, video) if video else None
            self.reply(200, {"video": video, "key": found[0], "events": found[1]} if found else {"offline": True})
        elif u.path == "/api/tiktok/poll":
            self.reply(200, tiktok_reader.poll(q.get("name"), int(q["since"]) if q.get("since", "").isdigit() else 0, q.get("viewer", "")[:10]))
        elif u.path == "/api/user":  # Nutzer fuer Befehle wie /ban, der noch nichts geschrieben hat
            name, plat = q.get("name", "").lower(), platforms.get(q.get("platform"))
            if plat not in (twitch, kick) or not re.fullmatch(r"[a-z0-9_-]{1,40}", name):
                raise ApiError(400, tr("Diesen Nutzer gibt es nicht"))
            found = plat.user(name)
            if not found:
                raise ApiError(404, tr("Diesen Nutzer gibt es nicht"))
            self.reply(200, found)
        elif u.path == "/api/twitch/ismod":
            self.reply(200, {"mod": bool(twitch.auth) and twitch.is_mod(q.get("channel", ""))})
        elif u.path in ("/kick/login", "/youtube/login"):
            self.reply(302, b"", extra=(("Location", platforms[u.path.split("/")[1]].login_url()),))
        elif u.path in ("/kick/callback", "/youtube/callback"):
            plat = platforms[u.path.split("/")[1]]
            try:
                plat.finish(q.get("code"), q.get("state"))
                text = tr("{0} ist verbunden. Du kannst diese Seite schließen und zu MultiChat zurückgehen.", plat.label)
            except ApiError as e:
                text = e.message.replace("&", "&amp;").replace("<", "&lt;")
            self.reply(200, f"<!doctype html><meta charset=utf-8><title>MultiChat</title>"
                            f"<body style='font:18px system-ui;padding:3em'>{text}".encode(), "text/html")
        else:
            self.reply(404, {"error": tr("Nicht gefunden")})

    def post(self):
        size = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(size) if size <= (2_500_000 if self.path.startswith("/api/backup/") else 100_000) else b""
        # Eigener Header: den koennen fremde Webseiten nicht mitschicken.
        if self.headers.get("X-MultiChat") != "1":
            raise ApiError(403, tr("Nicht erlaubt"))
        fn = POST.get(self.path)
        if not fn:
            raise ApiError(404, tr("Nicht gefunden"))
        try:
            p = json.loads(raw or b"{}")
        except ValueError:
            raise ApiError(400, tr("Ungültige Anfrage"))
        if not isinstance(p, dict):
            raise ApiError(400, tr("Ungültige Anfrage"))
        self.reply(200, fn(p))


class Server(ThreadingHTTPServer):
    daemon_threads = True
    # Unter Windows duerften sonst zwei Programme denselben Port nehmen, unter Linux bliebe er nach dem Beenden kurz gesperrt
    allow_reuse_address = sys.platform != "win32"

    def server_bind(self):
        # Das Original fragt noch nach dem Namen des Rechners im Netz. Auf dem Mac dauert das eine halbe Minute.
        socketserver.TCPServer.server_bind(self)
        self.server_name, self.server_port = "localhost", self.server_address[1]


def show_running():
    """Holt das Fenster einer schon laufenden App nach vorn. False, wenn dort etwas anderes laeuft."""
    try:
        st, d = http("POST", f"{BASE}/api/show", {"X-MultiChat": "1"}, body={})
        return st == 200 and d.get("ok") is True
    except ApiError:
        return False


def renew_plugin():
    """Bringt ein installiertes OBS-Plugin auf den Stand dieser MultiChat-Version."""
    try:
        if installer.frozen() and obs.installed() and not obs.current():
            obs.install()
    except OSError as e:
        print("OBS-Plugin:", e)


def main():
    global server, window, visible, obs_pid
    if installer.handle(sys.argv[1:], PORT):
        return
    # --obs <Prozess>: vom OBS-Plugin gestartet, ohne Fenster, bis OBS zugeht
    for_obs = sys.argv[1:2] == ["--obs"]
    if for_obs:
        obs_pid = int(sys.argv[2]) if sys.argv[2:3] and sys.argv[2].isdigit() else 0
    try:
        server = Server(("127.0.0.1", PORT), Handler)
    except OSError:
        if not for_obs and not show_running():
            installer.message(tr("MultiChat kann nicht starten: Port {0} wird schon von einem anderen Programm oder einer alten MultiChat-Version benutzt.", PORT), error=True)
        return
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        import webview
        visible = not for_obs
        page = {"html": "", "hidden": True} if for_obs else {"url": BASE}
        window = webview.create_window("MultiChat", **page, width=1280, height=820, min_size=(480, 480),
                                       background_color=THEMES[store.cfg.get("theme", "dark")], text_select=True)
        window.events.closing += on_closing
        window.events.shown += show_tray
        window.events.closed += tiktok_reader.close_all  # sonst haelt das TikTok-Fenster die App offen
        frame.main = window
        if hasattr(frame, "theme"):
            window.events.shown += lambda: frame.theme(THEMES[store.cfg.get("theme", "dark")])
        threading.Thread(target=watch_obs, daemon=True).start()
        threading.Thread(target=renew_plugin, daemon=True).start()
        frame.hook()
        # Damit das TikTok-Fenster ausserhalb des Bildschirms weiterlaeuft
        os.environ["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = "--disable-features=CalculateNativeWinOcclusion"
        webview.start(gui="edgechromium")  # laeuft, bis das Fenster geschlossen wird
    except Exception as e:
        installer.message(tr("Das MultiChat-Fenster konnte nicht geöffnet werden. Meist fehlt die Microsoft Edge WebView2-Laufzeit.\n\n{0}", e), error=True)
    server.shutdown()


if __name__ == "__main__":
    main()
