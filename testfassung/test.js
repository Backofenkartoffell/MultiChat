"use strict";
/* Testmodus, nur in Testfassungen (siehe testmodus.py). MultiChat prueft sich selbst, der Tester beantwortet den Rest,
   heraus kommt ein Bericht ohne private Angaben. Wird vor app.js geladen, damit es auch fruehe Fehler mitbekommt. */
const problems = [];
const problem = (text) => { problems.push(`${new Date().toTimeString().slice(0, 8)} ${String(text).slice(0, 300)}`); if (problems.length > 60) problems.shift(); };
addEventListener("error", (e) => problem(e.target?.tagName ? `${e.target.tagName} lädt nicht: ${e.target.src || e.target.href || ""}` : `${e.message} (${(e.filename || "").split("/").pop()}:${e.lineno})`), true);
addEventListener("unhandledrejection", (e) => problem("Promise: " + (e.reason?.message || e.reason)));
addEventListener("securitypolicyviolation", (e) => problem(`CSP ${e.violatedDirective}: ${e.blockedURI}`));

if (!location.search.startsWith("?obs")) addEventListener("load", async () => {
Object.assign(I18N, LANG === "en" ? {
 "Testmodus": "Test mode",
 "Danke, dass du MultiChat testest! Zuerst prüft es sich selbst. Danach probierst du die Punkte unten aus und klickst an, ob es geht. Du kannst das Fenster zwischendurch schließen, deine Antworten bleiben gespeichert. Zurück kommst du über Einstellungen, Allgemein, Testmodus.": "Thanks for testing MultiChat! First it checks itself. Then you try the points below and click whether they work. You can close this window in between, your answers are kept. You get back via Settings, General, Test mode.",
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
 "Du hast noch nichts ausprobiert. Die Punkte unter dem Selbsttest helfen uns am meisten.": "You have not tried anything yet. The points below the self-test help us most.",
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
    <p class="hint">Danke, dass du MultiChat testest! Zuerst prüft es sich selbst. Danach probierst du die Punkte unten aus und klickst an, ob es geht. Du kannst das Fenster zwischendurch schließen, deine Antworten bleiben gespeichert. Zurück kommst du über Einstellungen, Allgemein, Testmodus.</p>
    <h2>Selbsttest</h2>
    <ul id="test-auto"></ul>
    <h2>Zum Ausprobieren</h2>
    <ol id="test-list"></ol>
    <label class="field">Ist dir sonst etwas aufgefallen?<textarea id="test-note" rows="4" maxlength="3000" placeholder="Was hast du gemacht, und was ist passiert?"></textarea></label>
    <p class="hint">Im Bericht stehen dein System, die Ergebnisse, deine Notiz und technische Meldungen. Konten, Streamer und Chatnachrichten kommen nicht hinein.</p>
  </div>
  <div class="set-foot"><p id="test-msg" role="status"></p><button type="button" id="test-copy">Kopieren</button><button type="button" id="test-save" class="primary">Bericht speichern …</button></div>
</dialog>`);
{
  const all = document.createTreeWalker($("test"), NodeFilter.SHOW_TEXT);
  while (all.nextNode()) { const n = all.currentNode, key = n.data.trim().replace(/\s+/g, " "); if (key in I18N) n.data = n.data.replace(/\S[^]*\S|\S/, () => I18N[key]); }
  $("test-note").placeholder = tr($("test-note").placeholder);
  $("test").setAttribute("aria-modal", "true");
  $("test").addEventListener("close", () => { dialogs.splice(dialogs.indexOf($("test")), 1); layerDialogs(); });
}
const testData = await fetch("/api/test").then((r) => r.json());
// Fuer neue Systeme: MultiChat prueft sich selbst, der Tester beantwortet den Rest, heraus kommt ein Bericht ohne private Angaben.
const within = (ms, run) => Promise.race([run, wait(ms).then(() => { throw new Error(tr("keine Antwort")); })]);
const socket = (url) => within(8000, new Promise((done, fail) => { const s = new WebSocket(url); s.onopen = () => { s.close(); done(""); }; s.onerror = () => fail(new Error(tr("keine Verbindung"))); }));
const has = (ok, info = "") => { if (!ok) throw new Error(info || tr("fehlt")); return info; };
// Name, Pruefung (Rueckgabe: Zusatzinfo, Fehler: nicht bestanden), nur Hinweis?
const SELFTEST = [
  [tr("Programm und Seite reden miteinander"), async () => (await api("/api/status")).version],
  [tr("Anmeldungen sicher gespeichert"), async () => has((await api("/api/report")).safe, "")],
  [tr("Einstellungen lassen sich speichern"), async () => { await api("/api/test", testState()); return ""; }],
  [tr("Twitch erreichbar"), () => socket("wss://irc-ws.chat.twitch.tv:443")],
  [tr("Kick erreichbar"), async () => socket((await within(12000, api("/api/kick/channel?slug=kick"))).socket)],
  [tr("Plattformen für das Video"), async () => { const d = await within(12000, api("/api/online?p=twitch,kick,youtube")); has(["twitch", "kick", "youtube"].every((p) => d[p]), JSON.stringify(d)); return ""; }],
  ...Object.keys(EXTRA).map((t) => ["Emotes " + TABS[t], async () => has((await within(12000, api(`/api/extra?from=${t}&twitch=&kick=`))).global.length > 0)]),
  [tr("Bilder laden"), () => within(12000, new Promise((done, fail) => { const i = new Image(); i.onload = () => done(`${i.naturalWidth} px`); i.onerror = () => fail(new Error(tr("lädt nicht"))); i.src = EMOTE_URL.twitch({ id: "25" })[0]; }))],
  [tr("Video-Format H.264"), async () => has((window.ManagedMediaSource || window.MediaSource)?.isTypeSupported('video/mp4; codecs="avc1.64001f,mp4a.40.2"'))],
  [tr("Darstellung"), async () => { const no = [["has", CSS.supports("selector(:has(a))")], ["popover", "popover" in HTMLElement.prototype], ["round", CSS.supports("width", "round(1.5px, 1px)")], ["color-mix", CSS.supports("color", "color-mix(in srgb, red 50%, blue)")], ["nested", CSS.supports("selector(&)")]].filter((x) => !x[1]); has(!no.length, no.map((x) => x[0]).join(", ")); return document.startViewTransition ? "" : tr("ohne weiche Wechsel"); }],
  [tr("Flüssigkeit"), async () => { let n = 0, longest = 0, last = performance.now(); const t0 = last; await new Promise((done) => { const step = (t) => { n++; longest = Math.max(longest, t - last); last = t; t - t0 < 1500 ? requestAnimationFrame(step) : done(); }; requestAnimationFrame(step); }); const fps = Math.round(n / 1.5); has(fps >= 40, tr("{0} Bilder/s, längste Pause {1} ms", fps, Math.round(longest))); return tr("{0} Bilder/s, längste Pause {1} ms", fps, Math.round(longest)); }],
];
const TODO = [
  ["fenster", tr("Fenster"), tr("Verschieben, größer und kleiner ziehen, Vollbild und zurück.")],
  ["streamer", tr("Streamer eintragen"), tr("Einstellungen, Streamer: Trag jemanden ein, der gerade live ist. Der Chat soll loslaufen.")],
  ["laufen", tr("Chat läuft flüssig"), tr("Eine Minute zusehen: kein Ruckeln, Springen oder Stehenbleiben.")],
  ["scrollen", tr("Hochscrollen"), tr("Der Chat hält an, der gelbe Knopf unten bringt dich zurück.")],
  ["emotes", tr("Emotes"), tr("Sie werden angezeigt und bewegen sich. Der Smiley unten öffnet die Auswahl.")],
  ["video", tr("Video mit Ton"), tr("Oben „Video von …“ wählen und den Ton im Player einschalten.")],
  ["profil", tr("Profil"), tr("Klick im Chat auf einen Namen, rechts öffnet sich das Profil.")],
  ["design", tr("Design"), tr("Einstellungen, Design: Hell, Dunkel und OLED ausprobieren, Schrift größer machen.")],
  ["twitch", tr("Bei Twitch anmelden"), tr("Nur wenn du magst. Dauert ein paar Minuten, die Anleitung steht in den Einstellungen.")],
  ["kick", tr("Bei Kick anmelden"), tr("Nur wenn du magst.")],
  ["schreiben", tr("Nachricht schreiben"), tr("Nur mit Anmeldung. Beim Tippen von „ke“ sollen Emotes vorgeschlagen werden.")],
  ["umfrage", tr("Umfrage"), tr("Tippe /poll. Nimm den Haken bei „in den Chat schreiben“ raus, wenn es niemand sehen soll.")],
  ["backup", tr("Backup"), tr("Einstellungen, Backup: speichern und wieder öffnen.")],
  ["neustart", tr("Neustart"), tr("MultiChat ganz beenden und neu öffnen. Streamer und Einstellungen sind noch da.")],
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
let testRunning;
async function selfTest() {
  testResults = [];
  const rows = SELFTEST.map(([name]) => el("li", {}, el("i", {}, "…"), el("span", {}, name + " "), el("small", {})));
  $("test-auto").replaceChildren(...rows);
  for (const [i, [name, run]] of SELFTEST.entries()) {
    let ok = true, info = "";
    try { info = await within(45000, run()) || ""; } catch (e) { ok = false; info = e.message; }
    testResults.push([ok, name, info]);
    rows[i].className = ok ? "gut" : "schlecht"; rows[i].firstChild.textContent = ok ? "✓" : "✕"; rows[i].lastChild.textContent = info;
  }
}
async function report() {
  await testRunning; // sonst fehlen im Bericht die letzten Pruefungen
  const d = await api("/api/report"), a = testData.answers || {}, bad = testResults.filter((x) => !x[0]).length, no = TODO.filter(([id]) => a[id] === "nein");
  const mark = { ja: "[ok]  ", nein: "[FEHLER]", weg: "[--]  " }, line = (k, v) => `${k}: ${v}`;
  const open = PLATFORMS.filter((p) => rooms[p]).map((p) => `${LABEL[p]} ${rooms[p].live ? tr("verbunden") : tr("nicht verbunden")}`).join(", ");
  return [`MultiChat ${state.version} ${tr("Testbericht")}`, new Date().toLocaleString(LANG === "de" ? "de-DE" : "en-GB"), "",
    `== ${tr("Kurz")} ==`, `${tr("Selbsttest")}: ${testResults.length - bad} ok, ${bad} ${tr("Fehler")}`, `${tr("Ausprobiert")}: ${TODO.filter(([id]) => a[id] === "ja").length} ok, ${no.length} ${tr("Fehler")}`,
    ...(no.length ? [`${tr("Geht nicht")}: ${no.map((x) => x[1]).join(", ")}`] : []), "",
    `== ${tr("System")} ==`, line("System", d.system + (d.mac ? ` (macOS ${d.mac})` : "")), line("CPU", `${d.machine}, ${d.cores}`), line("Browser", navigator.userAgent), line("Python", d.python),
    line(tr("Fenster"), `${innerWidth}x${innerHeight}, ${tr("Bildschirm")} ${screen.width}x${screen.height}, x${devicePixelRatio}`), line(tr("Speicher"), `${d.mb} MB, CPU ${d.cpu} s`), line("App", d.frozen ? "ja" : "Quellcode"),
    line("Design", `${prefs.theme}, ${tr("Animationen")} ${prefs.anim ? "an" : "aus"}, Schrift ${prefs.font}`), line("Chats", open || "-"), line(tr("Nachrichten"), rate), "",
    `== ${tr("Selbsttest")} ==`, ...testResults.map(([ok, n, i]) => `${ok ? "[ok]  " : "[FEHLER]"} ${n}${i ? ": " + i : ""}`), "",
    `== ${tr("Ausprobiert")} ==`, ...TODO.map(([id, n]) => `${mark[a[id] || "weg"]} ${n}`), "",
    `== ${tr("Notiz")} ==`, $("test-note").value.trim() || "-", "",
    `== ${tr("Meldungen der Seite")} ==`, ...(problems.length ? problems : ["-"]), "",
    `== ${tr("Meldungen des Programms")} ==`, ...(d.log.length ? d.log : ["-"]), ""].join("\n");
}
function openTest() {
  if ($("setup").open) $("setup").close();
  $("test-note").value = testData.note;
  $("test-msg").textContent = "";
  showTodo();
  if (!$("test").open) openDialog($("test"));
  document.querySelector(".test-body").scrollTop = 0;
  testRunning = selfTest();
}
$("test-close").onclick = () => $("test").close();
$("test-note").oninput = keepTest;
const testDo = async (run) => { for (const b of [$("test-save"), $("test-copy")]) b.disabled = true; try { $("test-msg").textContent = await run() || ""; } catch (e) { $("test-msg").textContent = e.message; } for (const b of [$("test-save"), $("test-copy")]) b.disabled = false; };
$("test-save").onclick = () => testDo(async () => { const d = await api("/api/report/save", { text: await report() }); return d.name && tr("Gespeichert als {0}. Zieh die Datei einfach in den Discord-Chat.", d.name) + (Object.keys(testData.answers).length ? "" : " " + tr("Du hast noch nichts ausprobiert. Die Punkte unter dem Selbsttest helfen uns am meisten.")); });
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
  if ($("setup").open) $("setup").close();
  openTest();
}, 500);
});
