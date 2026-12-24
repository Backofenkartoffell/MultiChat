"use strict";
/* Testmodus, nur in Testfassungen (siehe testmodus.py). MultiChat bedient und prueft sich selbst, der Tester muss nichts tun,
   heraus kommt ein Bericht ohne private Angaben. Wird vor app.js geladen, damit es auch fruehe Fehler mitbekommt. */
const problems = [];
const problem = (text) => { problems.push(`${new Date().toTimeString().slice(0, 8)} ${String(text).slice(0, 300)}`); if (problems.length > 60) problems.shift(); };
addEventListener("error", (e) => problem(e.target?.tagName ? `${e.target.tagName} lädt nicht: ${e.target.src || e.target.href || ""}` : `${e.message} (${(e.filename || "").split("/").pop()}:${e.lineno})`), true);
addEventListener("unhandledrejection", (e) => problem("Promise: " + (e.reason?.message || e.reason)));
addEventListener("securitypolicyviolation", (e) => problem(`CSP ${e.violatedDirective}: ${e.blockedURI}`));

if (!location.search.startsWith("?obs")) addEventListener("load", async () => {
Object.assign(I18N, LANG === "en" ? {
 "Testmodus": "Test mode",
 "MultiChat testet sich jetzt selbst. Das dauert etwa vier Minuten. Bitte so lange nichts anklicken und das Fenster offen lassen. Es ändert dabei seine Größe, startet am Ende einmal neu, und kurz ist leise Musik zu hören.": "MultiChat is now testing itself. This takes about four minutes. Please do not click anything and leave the window open. It will change its size, restart once at the end, and you will hear quiet music for a moment.",
 "Fertig, danke! Beantworte unten noch kurz die erste Frage, dann klick auf „Bericht speichern“ und schick die Datei zurück. Deine Einstellungen sind wieder wie vorher.": "Done, thank you! Please answer the first question below, then click “Save report” and send the file back. Your settings are back to what they were.",
 "Noch einmal testen": "Test again",
 "Abbrechen": "Cancel",
 "abgebrochen": "cancelled",
 "Ergebnis": "Result",
 "{0} in Ordnung, {1} Fehler, {2} nicht prüfbar": "{0} fine, {1} errors, {2} could not be checked",
 "Kurze Fragen": "Quick questions",
 "Fenstergröße und Vollbild": "Window size and full screen",
 "ändert seine Größe nicht": "does not change its size",
 "Vollbild geht nicht": "full screen does not work",
 "kommt aus dem Vollbild nicht zurück": "does not leave full screen",
 "Streamer lässt sich nicht speichern": "streamer cannot be saved",
 "Chat {0}": "Chat {0}",
 "verbindet nicht": "does not connect",
 "gerade niemand live": "nobody live right now",
 "verbunden, aber niemand schreibt": "connected, but nobody is writing",
 "Fenster von TikTok ist zu sehen": "the TikTok window is visible",
 "keine Antwort von TikTok": "no answer from TikTok",
 "Chat bleibt stehen": "chat stops",
 "{0} Nachrichten": "{0} messages",
 "hält nicht an": "does not pause",
 "läuft nicht weiter": "does not continue",
 "Emotes im Chat": "Emotes in chat",
 "Emote-Auswahl und Vorschläge": "Emote picker and suggestions",
 "Auswahl ist leer": "picker is empty",
 "keine Vorschläge": "no suggestions",
 "Video {0}": "Video {0}",
 "Player lädt nicht": "player does not load",
 "Player geladen, das Bild lässt sich nicht prüfen": "player loaded, the picture cannot be checked",
 "Ton": "Sound",
 "geht nur mit einem Klick von Hand": "only works with a real click",
 "Kein Bild": "No picture",
 "Profil öffnet sich nicht": "profile does not open",
 "Farben ändern sich nicht": "colours do not change",
 "Schrift ändert sich nicht": "text size does not change",
 "Alle Einstellungen öffnen": "Open all settings",
 "Anmelde-Server erreichbar": "Sign-in servers reachable",
 "Zählt falsch": "counts wrong",
 "stellt nichts wieder her": "does not restore anything",
 "Suche nach Updates": "Update search",
 "Einstellungen sind weg": "settings are gone",
 "hat sich nicht beendet": "did not quit",
 "Chat kommt nicht zurück": "chat does not come back",
 "Chat war immer zu sehen": "Chat was always visible",
 "Oder war die Chatfläche während des Tests zwischendurch leer?": "Or was the chat area empty at times during the test?",
 "Hörst du den Ton, wenn du ihn im Player einschaltest?": "Do you hear the sound when you turn it on in the player?",
 "Selbsttest": "Self-test",
 "Zum Ausprobieren": "Things to try",
 "Ist dir sonst etwas aufgefallen?": "Did you notice anything else?",
 "Was hast du gemacht, und was ist passiert?": "What did you do, and what happened?",
 "Im Bericht stehen dein System, die Ergebnisse, deine Notiz und technische Meldungen. Konten, Streamer und Chatnachrichten kommen nicht hinein.": "The report contains your system, the results, your note and technical messages. Accounts, streamers and chat messages are not included.",
 "Kopieren": "Copy",
 "Bericht speichern …": "Save report …",
 "keine Antwort": "no answer",
 "fehlt": "missing",
 "Programm und Seite reden miteinander": "Program and page talk to each other",
 "Anmeldungen sicher gespeichert": "Sign-ins stored safely",
 "Einstellungen lassen sich speichern": "Settings can be saved",
 "Twitch erreichbar": "Twitch reachable",
 "Kick erreichbar": "Kick reachable",
 "Plattformen für das Video": "Platforms for the video",
 "Bilder laden": "Images load",
 "lädt nicht": "does not load",
 "Video-Format H.264": "Video format H.264",
 "Darstellung": "Display",
 "ohne weiche Wechsel": "without smooth transitions",
 "Flüssigkeit": "Smoothness",
 "{0} Bilder/s, längste Pause {1} ms": "{0} fps, longest pause {1} ms",
 "Verschieben, größer und kleiner ziehen, Vollbild und zurück.": "Move it, make it bigger and smaller, full screen and back.",
 "Streamer eintragen": "Add a streamer",
 "Einstellungen, Streamer: Trag jemanden ein, der gerade live ist. Der Chat soll loslaufen.": "Settings, Streamers: add someone who is live right now. The chat should start.",
 "Chat läuft flüssig": "Chat runs smoothly",
 "Eine Minute zusehen: kein Ruckeln, Springen oder Stehenbleiben.": "Watch for a minute: no stutter, jumping or stopping.",
 "Hochscrollen": "Scrolling up",
 "Der Chat hält an, der gelbe Knopf unten bringt dich zurück.": "The chat pauses, the yellow button at the bottom takes you back.",
 "Sie werden angezeigt und bewegen sich. Der Smiley unten öffnet die Auswahl.": "They are shown and move. The smiley at the bottom opens the picker.",
 "Video mit Ton": "Video with sound",
 "Oben „Video von …“ wählen und den Ton im Player einschalten.": "Choose “Video from …” at the top and turn on the sound in the player.",
 "Profil": "Profile",
 "Klick im Chat auf einen Namen, rechts öffnet sich das Profil.": "Click a name in chat, the profile opens on the right.",
 "Einstellungen, Design: Hell, Dunkel und OLED ausprobieren, Schrift größer machen.": "Settings, Design: try light, dark and OLED, make the text bigger.",
 "Bei Twitch anmelden": "Sign in to Twitch",
 "Nur wenn du magst. Dauert ein paar Minuten, die Anleitung steht in den Einstellungen.": "Only if you like. Takes a few minutes, the guide is in the settings.",
 "Bei Kick anmelden": "Sign in to Kick",
 "Nur wenn du magst.": "Only if you like.",
 "Nur mit Anmeldung. Beim Tippen von „ke“ sollen Emotes vorgeschlagen werden.": "Only when signed in. Typing “ke” should suggest emotes.",
 "Tippe /poll. Nimm den Haken bei „in den Chat schreiben“ raus, wenn es niemand sehen soll.": "Type /poll. Untick “Post … in chat” if nobody should see it.",
 "Einstellungen, Backup: speichern und wieder öffnen.": "Settings, Backup: save and open again.",
 "Neustart": "Restart",
 "MultiChat ganz beenden und neu öffnen. Streamer und Einstellungen sind noch da.": "Quit MultiChat completely and open it again. Streamers and settings are still there.",
 "Geht": "Works",
 "Geht nicht": "Doesn't work",
 "Nicht getestet": "Not tested",
 "nicht verbunden": "not connected",
 "Testbericht": "test report",
 "Kurz": "Summary",
 "Ausprobiert": "Tried",
 "System": "System",
 "Bildschirm": "Screen",
 "Speicher": "Memory",
 "Nachrichten": "Messages",
 "Notiz": "Note",
 "Meldungen der Seite": "Messages from the page",
 "Meldungen des Programms": "Messages from the program",
 "Gespeichert als {0}. Zieh die Datei einfach in den Discord-Chat.": "Saved as {0}. Just drag the file into the Discord chat.",
 "Kopiert": "Copied",
 "Kopieren ging nicht. Nimm „Bericht speichern“.": "Copying failed. Use “Save report”."
} : {});
document.head.insertAdjacentHTML("beforeend", `<style>/* Testmodus */
#test { width: min(680px, 94vw); height: min(760px, 92vh); }
#test[open] { display: flex; flex-direction: column; }
#test-close { width: 36px; height: 36px; padding: 0; line-height: 1; }
#test.laeuft { width: min(400px, 94vw); height: min(520px, 80vh); margin: auto 14px 14px auto; }
body.testlauf #shade[data-for=test] { display: none; }
body.testvideo #test { visibility: hidden; } /* Twitch startet nur, wenn nichts ueber dem Video liegt */
#test.laeuft .danach, #test:not(.laeuft) .dabei { display: none; }
#test-auto .weg { color: var(--dim); }
.test-body { flex: 1; min-height: 0; overflow-y: auto; padding: 16px 22px; }
.test-body h2 { font-size: 15px; color: var(--text); margin: 18px 0 8px; }
#test-auto, #test-list { margin: 0; padding: 0; list-style: none; }
#test-auto li { display: flex; gap: 9px; padding: 3px 0; font-size: 13.5px; }
#test-auto li > i { flex: none; width: 16px; font-style: normal; font-weight: 700; text-align: center; }
#test-auto .gut > i { color: var(--kick); }
#test-auto .schlecht > i { color: var(--danger); }
#test-auto small { color: var(--dim); overflow-wrap: anywhere; }
#test-list li { display: flex; align-items: center; gap: 12px; padding: 9px 0; border-bottom: 1px solid var(--line); }
#test-list li > div:first-child { flex: 1; min-width: 0; }
#test-list small { display: block; color: var(--dim); font-size: 12.5px; }
#test-list .chips { flex: none; flex-wrap: nowrap; }
#test-list [aria-pressed=true][data-v=ja] { background: var(--kick); border-color: var(--kick); color: var(--mark-text); }
#test-list [aria-pressed=true][data-v=nein] { background: var(--danger); border-color: var(--danger); color: var(--mark-text); }
#test-list [aria-pressed=true][data-v=weg] { border-color: var(--text); }
#test textarea { display: block; width: 100%; margin-top: 5px; font: inherit; font-weight: 400; color: inherit; background: var(--raised); border: 1px solid var(--line); border-radius: 5px; padding: 8px 10px; resize: vertical; }
#test .field { margin-top: 18px; }
#test-msg { flex: 1; margin: 0; font-size: 13px; color: var(--dim); }</style>`);
document.body.insertAdjacentHTML("beforeend", `<dialog id="test" aria-labelledby="test-title">
  <div class="set-head"><h1 id="test-title">Testmodus</h1><button type="button" id="test-close" aria-label="Schließen" title="Schließen">✕</button></div>
  <div class="test-body">
    <p class="hint dabei">MultiChat testet sich jetzt selbst. Das dauert etwa vier Minuten. Bitte so lange nichts anklicken und das Fenster offen lassen. Es ändert dabei seine Größe, startet am Ende einmal neu, und kurz ist leise Musik zu hören.</p>
    <p class="hint danach">Fertig, danke! Beantworte unten noch kurz die erste Frage, dann klick auf „Bericht speichern“ und schick die Datei zurück. Deine Einstellungen sind wieder wie vorher.</p>
    <h2 class="danach">Ergebnis</h2>
    <p class="danach" id="test-sum"></p>
    <ul id="test-auto"></ul>
    <h2 class="danach">Kurze Fragen</h2>
    <ol id="test-list" class="danach"></ol>
    <label class="field danach">Ist dir sonst etwas aufgefallen?<textarea id="test-note" rows="4" maxlength="3000" placeholder="Was hast du gemacht, und was ist passiert?"></textarea></label>
    <p class="hint danach">Im Bericht stehen dein System, die Ergebnisse, deine Notiz und technische Meldungen. Konten, Streamer und Chatnachrichten kommen nicht hinein.</p>
  </div>
  <div class="set-foot"><p id="test-msg" role="status"></p><button type="button" id="test-stop" class="dabei">Abbrechen</button><button type="button" id="test-again" class="danach">Noch einmal testen</button><button type="button" id="test-copy" class="danach">Kopieren</button><button type="button" id="test-save" class="primary danach">Bericht speichern …</button></div>
</dialog>`);
{
  const all = document.createTreeWalker($("test"), NodeFilter.SHOW_TEXT);
  while (all.nextNode()) { const n = all.currentNode, key = n.data.trim().replace(/\s+/g, " "); if (key in I18N) n.data = n.data.replace(/\S[^]*\S|\S/, () => I18N[key]); }
  $("test-note").placeholder = tr($("test-note").placeholder);
  $("test").setAttribute("aria-modal", "true");
  $("test").addEventListener("close", () => { dialogs.splice(dialogs.indexOf($("test")), 1); layerDialogs(); });
}
let testStop = false;
const testData = await fetch("/api/test").then((r) => r.json());
const within = (ms, run) => Promise.race([run, wait(ms).then(() => { throw new Error(tr("keine Antwort")); })]);
const socket = (url) => within(8000, new Promise((done, fail) => { const s = new WebSocket(url); s.onopen = () => { s.close(); done(""); }; s.onerror = () => fail(new Error(tr("keine Verbindung"))); }));
const has = (ok, info = "") => { if (!ok) throw new Error(info || tr("fehlt")); return info; };
class Skip extends Error {} // laesst sich hier nicht pruefen, ist aber kein Fehler
const until = async (ms, test, what) => {
  for (const end = performance.now() + ms; ;) {
    const v = await test();
    if (v) return v;
    if (testStop) throw new Skip(tr("abgebrochen"));
    if (performance.now() > end) throw new Error((typeof what === "function" ? what() : what) || tr("keine Antwort"));
    await wait(120);
  }
};
// Wartet, bis das Fenster seine Groesse eine Weile behalten hat. Waehrend macOS den Wechsel noch zeigt, nimmt es keinen neuen an.
async function settle(ms) {
  let old = "", since = performance.now();
  for (const end = since + 15000; performance.now() < end; await wait(100)) {
    const now = innerWidth + "x" + innerHeight;
    if (now !== old) { old = now; since = performance.now(); }
    if (performance.now() - since > ms) return;
  }
}
const auto = (what, more = {}) => api("/api/test/auto", { do: what, ...more });
const near = (a, b) => Math.abs(a - b) < 45;
// Eine erfundene Nachricht, nur hier im Fenster. Verschickt wird im ganzen Test nichts.
const fake = (text, user = "testfigur") => push({ room: WRITE.map((p) => rooms[p]).find(Boolean), id: "", userId: user, name: user, color: "", badges: [], time: Date.now(), text, parts: [text] });
async function frames(ms) {
  let n = 0, longest = 0, last = performance.now(); const t0 = last;
  await new Promise((done) => { const step = (t) => { n++; longest = Math.max(longest, t - last); last = t; t - t0 < ms ? requestAnimationFrame(step) : done(); }; requestAnimationFrame(step); });
  return [Math.round(n / ms * 1000), Math.round(longest)];
}
// Die Player von Twitch und YouTube erzaehlen der Seite, was sie gerade tun
const player = { twitch: {}, youtube: {} };
addEventListener("message", (e) => {
  let d = e.data;
  try { if (typeof d === "string") d = JSON.parse(d); } catch { return; }
  if (e.origin === "https://player.twitch.tv" && d?.eventName === "UPDATE_STATE") Object.assign(player.twitch, d.params);
  if (e.origin === "https://www.youtube-nocookie.com" && d?.info) Object.assign(player.youtube, d.info);
});
async function watchVideo(p) {
  document.body.classList.add("testvideo");
  try { return await videoRuns(p); } finally { document.body.classList.remove("testvideo"); }
}
async function videoRuns(p) {
  if (p !== "youtube" && !testLive[p] || !rooms[p] || p === "youtube" && !rooms.youtube.id) throw new Skip(tr("gerade niemand live"));
  player[p] = {};
  $("video").value = p; $("video").dispatchEvent(new Event("change"));
  const f = await until(45000, () => $("player").querySelector("iframe:not(.wait)"), () => `${tr("Player lädt nicht")} (${videoMode})`);
  if (p === "kick") { await wait(4000); has(f.isConnected, tr("Player lädt nicht")); return tr("Player geladen, das Bild lässt sich nicht prüfen"); }
  if (p === "twitch") {
    await until(40000, () => player.twitch.playback === "Playing", () => `${tr("Kein Bild")} (${player.twitch.playback || "-"})`);
    return "";
  }
  f.src += "&enablejsapi=1&origin=" + encodeURIComponent(location.origin); // ohne das erzaehlt YouTube nichts
  const tell = (func, ...args) => f.contentWindow?.postMessage(JSON.stringify(func ? { event: "command", func, args } : { event: "listening", id: 1 }), "https://www.youtube-nocookie.com");
  player.tell = tell;
  const from = () => player.youtube.currentTime;
  await until(20000, () => { tell(); return from() > 0; }, tr("Kein Bild"));
  const t = from();
  await until(15000, () => { tell(); return from() > t + 2; }, tr("Kein Bild"));
  return "";
}
let testLive = {}, tiktokSeen = null;
const CHANNEL = { youtube: "LofiGirl", tiktok: "skynews" };
const chatTest = (p) => async () => {
  if (!rooms[p]) throw new Skip(tr("gerade niemand live"));
  await until(40000, () => { if (rooms[p].text === tr("offline")) throw new Skip(tr("gerade niemand live")); return rooms[p].live; }, () => `${tr("verbindet nicht")}: ${rooms[p]?.text}`);
  try { await until(testLive[p] || p === "youtube" ? 40000 : 3000, () => messages.some((m) => m.platform === p && !m.system)); }
  catch { throw new Skip(tr("verbunden, aber niemand schreibt")); }
  return "";
};
const setLook = async (change) => { applyState(await sendConfig(change)); await wait(450); };
// Name, Pruefung. Rueckgabe: Zusatzinfo. Fehler: nicht bestanden. Skip: nicht pruefbar
const SELFTEST = [
  [tr("Programm und Seite reden miteinander"), async () => (await api("/api/status")).version],
  [tr("Anmeldungen sicher gespeichert"), async () => has((await api("/api/report")).safe, "")],
  [tr("Twitch erreichbar"), () => socket("wss://irc-ws.chat.twitch.tv:443")],
  [tr("Kick erreichbar"), async () => socket((await within(12000, api("/api/kick/channel?slug=kick"))).socket)],
  [tr("Plattformen für das Video"), async () => { const d = await within(12000, api("/api/online?p=twitch,kick,youtube")); has(["twitch", "kick", "youtube"].every((p) => d[p]), JSON.stringify(d)); return ""; }],
  ...Object.keys(EXTRA).map((t) => ["Emotes " + TABS[t], async () => has((await within(12000, api(`/api/extra?from=${t}&twitch=&kick=`))).global.length > 0)]),
  [tr("Bilder laden"), () => within(12000, new Promise((done, fail) => { const i = new Image(); i.onload = () => done(`${i.naturalWidth} px`); i.onerror = () => fail(new Error(tr("lädt nicht"))); i.src = EMOTE_URL.twitch({ id: "25" })[0]; }))],
  [tr("Video-Format H.264"), async () => has((window.ManagedMediaSource || window.MediaSource)?.isTypeSupported('video/mp4; codecs="avc1.64001f,mp4a.40.2"'))],
  [tr("Darstellung"), async () => { const no = [["has", CSS.supports("selector(:has(a))")], ["popover", "popover" in HTMLElement.prototype], ["round", CSS.supports("width", "round(1.5px, 1px)")], ["color-mix", CSS.supports("color", "color-mix(in srgb, red 50%, blue)")], ["nested", CSS.supports("selector(&)")]].filter((x) => !x[1]); has(!no.length, no.map((x) => x[0]).join(", ")); return document.startViewTransition ? "" : tr("ohne weiche Wechsel"); }],
 
  [tr("Fenstergröße und Vollbild"), async () => {
    const w = innerWidth, h = innerHeight;
    await auto("window", { w: 940, h: 640 });
    await until(6000, () => near(innerWidth, 940) && near(innerHeight, 640), () => `${tr("ändert seine Größe nicht")} (${innerWidth}x${innerHeight})`);
    const dw = 940 - innerWidth, dh = 640 - innerHeight;
    await wait(500);
    await auto("window", { full: true });
    const full = () => near(innerWidth, screen.width) && innerHeight > screen.height * 0.85, is = () => ` (${innerWidth}x${innerHeight})`;
    await until(20000, full, () => tr("Vollbild geht nicht") + is());
    await settle(2500);
    await auto("window", { full: true });
    await until(20000, () => !full(), () => tr("kommt aus dem Vollbild nicht zurück") + is());
    await settle(2500);
    await auto("window", { w: Math.min(w + dw, screen.availWidth), h: Math.min(h + dh, screen.availHeight) });
    await wait(600);
    return `${innerWidth}x${innerHeight}`;
  }],
  [tr("Streamer eintragen"), async () => {
    openSetup("channels"); await wait(400);
    $("add-streamer").click();
    const row = $("streamer-list").lastElementChild;
    for (const [k, v] of Object.entries({ name: "Autotest", ...testLive, ...CHANNEL })) { const i = row.querySelector(`[data-key=${k}]`); i.value = v; i.dispatchEvent(new Event("input", { bubbles: true })); }
    await wait(300);
    form.requestSubmit();
    await until(8000, () => !$("setup").open && state.streamers.some((x) => x.name === "Autotest"), tr("Streamer lässt sich nicht speichern"));
    // Das Fenster, das bei TikTok mitliest, gibt es nur kurz. Darum schon jetzt danach sehen.
    until(25000, async () => { const d = await auto("hidden"); if (d.there) tiktokSeen = tiktokSeen || d.seen; return d.seen; }).catch(() => {});
    return "";
  }],
  ...["twitch", "kick", "youtube"].map((p) => [tr("Chat {0}", LABEL[p]), chatTest(p)]),
  [tr("Chat läuft flüssig"), async () => {
    let n = 0, stuck = 0, worst = 0;
    const eye = new MutationObserver((all) => { for (const m of all) n += m.addedNodes.length; });
    eye.observe(lines, { childList: true });
    const look = setInterval(() => { stuck = atBottom() ? 0 : stuck + 1; worst = Math.max(worst, stuck); }, 200);
    const more = setInterval(() => fake("Test " + n), 700); // falls gerade wenig geschrieben wird
    const [fps, longest] = await frames(15000);
    clearInterval(look); clearInterval(more); eye.disconnect();
    const text = `${tr("{0} Nachrichten", n)}, ${tr("{0} Bilder/s, längste Pause {1} ms", fps, longest)}`;
    has(worst < 10, `${tr("Chat bleibt stehen")}. ${text}`); has(fps >= 40, text);
    return text;
  }],
  [tr("Hochscrollen"), async () => {
    for (let i = 0; log.scrollHeight < log.clientHeight * 2 && i < 80; i++) fake("Zeile " + i);
    await wait(500);
    // Nur anhalten, nicht per Skript hochspringen: Danach zeigt WebKit den Chat eine Weile leer. Mit echtem Mausrad passiert das nicht.
    log.dispatchEvent(new WheelEvent("wheel", { deltaY: -400 }));
    await wait(300);
    const at = log.scrollTop;
    for (let i = 0; i < 5; i++) { fake("Neu " + i); await wait(200); }
    has(paused && !atBottom() && log.scrollTop <= at + 5 && !$("resume").hidden, tr("hält nicht an"));
    $("resume").click();
    await until(3000, () => atBottom() && !paused, tr("läuft nicht weiter"));
    return "";
  }],
  [tr("Emotes im Chat"), async () => {
    const names = Object.keys(EXTRA).map((t) => extra[t].global[0]?.code).filter(Boolean);
    has(names.length === 3, tr("fehlt"));
    fake(names.join(" "));
    const node = messages.at(-1).node;
    await until(15000, () => { const all = [...node.querySelectorAll(".body img")]; return all.length === 3 && all.every((i) => i.complete && i.naturalWidth); }, tr("lädt nicht"));
    return "";
  }],
  [tr("Emote-Auswahl und Vorschläge"), async () => {
    openPicker(true); emoteTab = "7tv"; showEmotes();
    try { await until(30000, () => [...$("emote-list").querySelectorAll(".cell img")].filter((i) => i.naturalWidth).length > 5, tr("Auswahl ist leer")); }
    finally { openPicker(false); }
    const t = $("text"), code = [...codes.keys()].find((c) => /^[a-z]{5,}$/i.test(c));
    t.value = code.slice(0, 3); t.setSelectionRange(3, 3); t.dispatchEvent(new Event("input"));
    try { has(hints?.list.length, tr("keine Vorschläge")); takeHint(0); has(t.value.trim().length > 3, tr("keine Vorschläge")); }
    finally { t.value = ""; closeHints(); showTarget(); }
    return "";
  }],
  [tr("Profil"), async () => {
    const m = messages.findLast((x) => !x.system && x.name && !x.name.startsWith("testfigur")) || messages.findLast((x) => !x.system);
    m.node.querySelector(".name").click();
    await until(3000, () => !$("card").hidden && $("card").querySelectorAll(".history p").length, tr("Profil öffnet sich nicht"));
    await wait(500); closeCard();
    return "";
  }],
  [tr("Design"), async () => {
    const colors = new Set(), size = () => parseFloat(getComputedStyle(lines.lastElementChild).fontSize);
    for (const theme of ["light", "oled", "dark"]) { await setLook({ theme }); colors.add(getComputedStyle(document.body).backgroundColor); }
    has(colors.size === 3, `${tr("Farben ändern sich nicht")} ${[...colors].join(" ")}`);
    const a = size(); await setLook({ font: 22 }); const b = size(); await setLook({ font: 14 });
    has(b > a + 4, `${tr("Schrift ändert sich nicht")} ${a} ${b}`);
    return "";
  }],
  [tr("Alle Einstellungen öffnen"), async () => {
    const before = problems.length;
    openSetup("channels");
    for (const b of document.querySelectorAll("[data-tab]")) if (getComputedStyle(b).display !== "none") { b.click(); await wait(350); }
    $("setup").close();
    has(problems.length === before, problems.slice(before).join("; ").slice(0, 300));
    return "";
  }],
  [tr("Umfrage"), async () => {
    openPoll("Autotest | Eins | Zwei"); await wait(400);
    $("poll-say").checked = false; // nichts in den Chat schreiben
    pollForm.requestSubmit();
    await until(3000, () => poll && !$("poll").hidden);
    try {
      ["1", "1", "2"].forEach((v, i) => fake(v, "testfigur" + i));
      await until(3000, () => { const c = pollCounts(); return c[0] >= 2 && c[1] >= 1; }, tr("Zählt falsch"));
      $("poll-end").click(); await wait(300);
      has(poll.done, tr("Zählt falsch"));
    } finally { closePoll(); }
    return "";
  }],
  [tr("Backup"), async () => {
    openSetup("backup"); await wait(300);
    try {
      $("backup-save").click(); await until(6000, () => $("backup-done").textContent, () => $("setup-msg").textContent);
      await setLook({ font: 24 });
      $("backup-open").click(); await until(6000, () => !$("backup-found").hidden, () => $("setup-msg").textContent);
      $("backup-load").click(); await until(6000, () => prefs.font === 14, tr("stellt nichts wieder her"));
      await wait(300);
    } finally { $("setup").close(); }
    return "";
  }],
  ...["twitch", "kick", "youtube"].map((p) => [tr("Video {0}", LABEL[p]), () => watchVideo(p)]),
  [tr("Ton"), async () => {
    const y = player.youtube, tell = player.tell;
    if (!tell || !(y.currentTime > 0)) throw new Skip(tr("Kein Bild"));
    tell("setVolume", 12); tell("unMute");
    await wait(2000); tell(); await wait(800);
    const t = player.youtube.currentTime; await wait(2500);
    const good = player.youtube.muted === false && player.youtube.currentTime > t + 1;
    tell("mute");
    if (!good) throw new Skip(tr("geht nur mit einem Klick von Hand"));
    return "";
  }],
  [tr("Chat {0}", "TikTok"), async () => {
    const r = rooms.tiktok;
    has(r, tr("fehlt"));
    if (tiktokSeen) throw new Error(tr("Fenster von TikTok ist zu sehen"));
    await until(60000, () => r.live || [tr("offline"), tr("TikTok verlangt gerade eine Sicherheitsprüfung")].includes(r.text), () => `${tr("keine Antwort von TikTok")}: ${r.text}`);
    if (!r.live) throw new Skip(r.text === tr("offline") ? tr("gerade niemand live") : r.text);
    return "";
  }],
  [tr("Anmelde-Server erreichbar"), async () => { const bad = Object.entries(await auto("logins")).filter((x) => x[1]); has(!bad.length, bad.map((x) => x.join(": ")).join("; ")); return ""; }],
  [tr("Suche nach Updates"), async () => { try { await api("/api/update"); } catch (e) { throw /403|429/.test(e.message) ? new Skip(e.message) : e; } return ""; }],
];
const TODO = [
  ["sichtbar", tr("Chat war immer zu sehen"), tr("Oder war die Chatfläche während des Tests zwischendurch leer?")],
  ["ton", tr("Video mit Ton"), tr("Hörst du den Ton, wenn du ihn im Player einschaltest?")],
  ["twitch", tr("Bei Twitch anmelden"), tr("Nur wenn du magst. Dauert ein paar Minuten, die Anleitung steht in den Einstellungen.")],
  ["kick", tr("Bei Kick anmelden"), tr("Nur wenn du magst.")],
  ["schreiben", tr("Nachricht schreiben"), tr("Nur mit Anmeldung. Beim Tippen von „ke“ sollen Emotes vorgeschlagen werden.")],
];
const ANSWERS = { ja: tr("Geht"), nein: tr("Geht nicht"), weg: tr("Nicht getestet") };
let testResults = [], testTimer = 0;
const testState = () => ({ answers: { ...testData.answers }, note: $("test-note").value });
function keepTest() {
  clearTimeout(testTimer);
  testTimer = setTimeout(() => api("/api/test", testState()).catch((e) => { $("test-msg").textContent = e.message; }), 400);
}
function showTodo() {
  const answers = testData.answers;
  $("test-list").replaceChildren(...TODO.map(([id, title, how]) => {
    const chips = el("div", { class: "chips" }, ...Object.entries(ANSWERS).map(([v, label]) => {
      const b = el("button", { type: "button", onclick: () => { answers[id] = v; for (const x of chips.children) x.setAttribute("aria-pressed", x.dataset.v === v); keepTest(); } }, label);
      b.dataset.v = v; b.setAttribute("aria-pressed", answers[id] === v);
      return b;
    }));
    return el("li", {}, el("div", {}, el("b", {}, title), el("small", {}, how)), chips);
  }));
}
const SIGN = { ok: ["gut", "✓"], nein: ["schlecht", "✕"], weg: ["weg", "–"] };
function showRow(name, state = "", info = "") {
  const [cls, sign] = SIGN[state] || ["", "…"], row = el("li", { class: cls }, el("i", {}, sign), el("span", {}, name + " "), el("small", {}, info));
  $("test-auto").append(row);
  if (testRuns) document.querySelector(".test-body").scrollTop = 1e6;
  return row;
}
const count = (s) => testResults.filter((x) => x[0] === s).length;
let testRuns = false;
function runMode(on) { testRuns = on; $("test").classList.toggle("laeuft", on); document.body.classList.toggle("testlauf", on); $("test-close").hidden = on; }
async function step(name, run, ms = 120000) {
  const row = showRow(name);
  let ok = "ok", info = "";
  try { info = await within(ms, run()) || ""; }
  catch (e) { ok = e instanceof Skip ? "weg" : "nein"; info = e.message; }
  if (document.hidden) info += " (verdeckt)";
  testResults.push([ok, name, info]);
  row.remove(); showRow(name, ok, info);
}
const wholeState = () => ({ results: testResults, problems });
async function runAll() {
  testStop = false; testResults = []; problems.length = 0;
  $("test-auto").replaceChildren();
  showTest(true);
  try {
    const d = await auto("begin");
    testLive = Object.fromEntries(Object.entries(d.live).filter((x) => x[1]));
    applyState(d.status);
    for (const [name, run] of SELFTEST) { if (testStop) break; await step(name, run); }
    if (!testStop) {
      await setLook({ font: 18 }); // daran ist nach dem Neustart zu sehen, dass gespeichert wurde
      const again = await auto("restart", wholeState());
      if (again.ok) return; // weiter geht es in afterRestart()
      testResults.push(["weg", tr("Neustart"), again.why]);
    }
  } catch (e) { testResults.push(["nein", tr("Testmodus"), e.message]); }
  await finish();
}
async function afterRestart(old) {
  testResults = old.results; problems.unshift(...old.problems);
  showTest(true);
  for (const [ok, name, info] of testResults) showRow(name, ok, info);
  await step(tr("Neustart"), async () => {
    has(testData.pid !== old.pid, tr("hat sich nicht beendet"));
    has(state.streamers.some((x) => x.name === "Autotest") && prefs.font === 18, tr("Einstellungen sind weg"));
    await until(30000, () => PLATFORMS.some((p) => p !== "tiktok" && rooms[p]?.live), tr("Chat kommt nicht zurück"));
    return "";
  });
  await finish();
}
async function finish() {
  await wait(1200); // gemerkte Emotes werden verzoegert gespeichert, das darf nicht nach dem Aufraeumen kommen
  await auto("end", wholeState());
  location.reload(); // danach zeigt die Seite wieder alles wie vor dem Test, und dieses Fenster das Ergebnis
}
async function report() {
  const d = await api("/api/report"), a = testData.answers || {}, no = TODO.filter(([id]) => a[id] === "nein");
  const mark = { ja: "[ok]  ", ok: "[ok]  ", nein: "[FEHLER]", weg: "[--]  " }, line = (k, v) => `${k}: ${v}`;
  const open = PLATFORMS.filter((p) => rooms[p]).map((p) => `${LABEL[p]} ${rooms[p].live ? tr("verbunden") : tr("nicht verbunden")}`).join(", ");
  return [`MultiChat ${state.version} ${tr("Testbericht")}`, new Date().toLocaleString(LANG === "de" ? "de-DE" : "en-GB"), "",
    `== ${tr("Kurz")} ==`, tr("{0} in Ordnung, {1} Fehler, {2} nicht prüfbar", count("ok"), count("nein"), count("weg")),
    ...testResults.filter((x) => x[0] === "nein").map((x) => `${mark.nein} ${x[1]}: ${x[2]}`),
    ...(no.length ? [`${tr("Geht nicht")}: ${no.map((x) => x[1]).join(", ")}`] : []), "",
    `== ${tr("System")} ==`, line("System", d.system + (d.mac ? ` (macOS ${d.mac})` : "")), line("CPU", `${d.machine}, ${d.cores}`), line("Browser", navigator.userAgent), line("Python", d.python),
    line(tr("Fenster"), `${innerWidth}x${innerHeight}, ${tr("Bildschirm")} ${screen.width}x${screen.height}, x${devicePixelRatio}`), line(tr("Speicher"), `${d.mb} MB, CPU ${d.cpu} s`), line("App", d.frozen ? "ja" : "Quellcode"),
    line("Design", `${prefs.theme}, ${tr("Animationen")} ${prefs.anim ? "an" : "aus"}, Schrift ${prefs.font}`), line("Chats", open || "-"), line(tr("Nachrichten"), rate), "",
    `== ${tr("Selbsttest")} ==`, ...testResults.map(([ok, n, i]) => `${mark[ok]} ${n}${i ? ": " + i : ""}`), "",
    `== ${tr("Ausprobiert")} ==`, ...TODO.map(([id, n]) => `${mark[a[id] || "weg"]} ${n}`), "",
    `== ${tr("Notiz")} ==`, $("test-note").value.trim() || "-", "",
    `== ${tr("Meldungen der Seite")} ==`, ...(testProblems.length ? testProblems : ["-"]), "",
    `== ${tr("Meldungen des Programms")} ==`, ...(testLog.length ? testLog : d.log.length ? d.log : ["-"]), ""].join("\n");
}
let testProblems = [], testLog = [];
function showTest(running) {
  if ($("setup").open) $("setup").close();
  runMode(running);
  $("test-note").value = testData.note;
  $("test-msg").textContent = "";
  showTodo();
  $("test-sum").textContent = tr("{0} in Ordnung, {1} Fehler, {2} nicht prüfbar", count("ok"), count("nein"), count("weg"));
  if (!$("test").open) openDialog($("test"));
  document.querySelector(".test-body").scrollTop = 0;
}
function openTest() {
  const d = testData.auto;
  if (d.stage !== "done") { runAll(); return; }
  testResults = d.results; testProblems = d.problems; testLog = d.log;
  $("test-auto").replaceChildren();
  for (const s of ["nein", "weg", "ok"]) for (const [ok, name, info] of testResults) if (ok === s) showRow(name, ok, info);
  showTest(false);
}
$("test-again").onclick = () => runAll();
$("test-stop").onclick = () => { testStop = true; };
$("test").addEventListener("cancel", (e) => { if (testRuns) { e.preventDefault(); testStop = true; } });
$("test-close").onclick = () => $("test").close();
$("test-note").oninput = keepTest;
const testDo = async (run) => { for (const b of [$("test-save"), $("test-copy")]) b.disabled = true; try { $("test-msg").textContent = await run() || ""; } catch (e) { $("test-msg").textContent = e.message; } for (const b of [$("test-save"), $("test-copy")]) b.disabled = false; };
$("test-save").onclick = () => testDo(async () => { const d = await api("/api/report/save", { text: await report() }); return d.name && tr("Gespeichert als {0}. Zieh die Datei einfach in den Discord-Chat.", d.name); });
$("test-copy").onclick = () => testDo(async () => { await copyText((await api("/api/report/clean", { text: await report() })).text); return tr("Kopiert"); });
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); }
  catch { // Safari und WebKit erlauben es nach einer Wartezeit nicht mehr, dann ueber ein Textfeld
    const t = el("textarea", { value: text });
    $("test").append(t); t.select();
    const ok = document.execCommand("copy");
    t.remove();
    if (!ok) throw new Error(tr("Kopieren ging nicht. Nimm „Bericht speichern“."));
  }
}
$("tour-again").after(" ", el("button", { type: "button", onclick: openTest }, tr("Testmodus")));
// Beim Start von selbst, aber erst nach der Tour
const waitForStart = setInterval(() => {
  if (!state.version || state.tour || $("tour").open || $("splash")?.offsetWidth) return; // ohne Animationen bleibt das Startbild unsichtbar im Dokument
  clearInterval(waitForStart);
  if (testData.auto.stage === "restart") afterRestart(testData.auto);
  else if (testData.auto.stage !== "done" || !testData.auto.saved) openTest();
}, 500);
});
