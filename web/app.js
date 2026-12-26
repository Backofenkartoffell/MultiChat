"use strict";
const $ = (id) => document.getElementById(id);
const DOCK = location.search.startsWith("?obs"); // laeuft als Dock in OBS
// Neben dem Chat gibt es in OBS eigene Docks fuer das Mod-Protokoll und fuer Events
const VIEW = { "?obs=mod": "mod", "?obs=events": "events" }[location.search] || /^\?obs=(stream|viewers)\b/.exec(location.search)?.[1] || "chat";
const COUNTER = VIEW === "viewers", STREAM = COUNTER || VIEW === "stream"; // Quellen in OBS: Chat und Zuschauerzahl, das sehen die Zuschauer
document.body.classList.add("view-" + VIEW);

/* Sprache: Im Code stehen die Texte auf Deutsch, I18N (aus /lang.js) enthaelt die englischen. */
function tr(text, ...values) {
  const out = I18N[text] ?? text;
  return values.length ? out.replace(/\{(\d)\}/g, (_, i) => values[i]) : out;
}
{
  const all = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (all.nextNode()) {
    const n = all.currentNode, key = n.data.trim().replace(/\s+/g, " ");
    if (key in I18N) n.data = n.data.replace(/\S[^]*\S|\S/, () => I18N[key]);
  }
  for (const n of document.querySelectorAll("[title], [aria-label], [placeholder]"))
    for (const a of ["title", "aria-label", "placeholder"]) if (n.hasAttribute(a)) n.setAttribute(a, tr(n.getAttribute(a)));
}
const LABEL = { twitch: "Twitch", kick: "Kick", youtube: "YouTube", tiktok: "TikTok" };
// Nachrichten im Chat, und hoechstens so viele, solange er angehalten ist. Die hinteren Werte gelten, wenn der Speicher knapp wird.
const MAX = [600, 300, 150], HARD_MAX = [3000, 1200, 600];
let saver = 0; // 0: normal, siehe watchMemory()

// Alles aus dem Chat landet nur als Text im DOM, nie als HTML.
function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n[k] = v;
  }
  n.append(...kids.filter((k) => k !== null && k !== undefined));
  return n;
}
const LOGO = {
  twitch: "M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z",
  kick: "M1.333 0h8v5.333H12V2.667h2.667V0h8v8H20v2.667h-2.667v2.666H20V16h2.667v8h-8v-2.667H12v-2.666H9.333V24h-8Z",
  youtube: "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z",
  tiktok: "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z",
};
function logo(p) {
  const ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg"), t = document.createElementNS(ns, "title"), d = document.createElementNS(ns, "path");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "logo " + p); s.setAttribute("role", "img");
  t.textContent = LABEL[p]; d.setAttribute("d", LOGO[p]);
  s.append(t, d);
  return s;
}
// Symbole in den Auswahlfeldern der Kopfzeile. Ein <select> kann kein SVG enthalten, darum als Hintergrundbild.
const ICONS = {
  chats: '<path d="M2.5 3.5h9.5v6.5H6.5L4 12.3V10H2.5z"/><path d="M14.5 7.5h3v6.5H16v2.3L13.5 14H9v-1.5"/>',
  camera: '<rect x="2" y="5" width="11" height="10" rx="2"/><path d="M13 9l5-3v8l-5-3"/>',
  nocamera: '<rect x="2" y="5" width="11" height="10" rx="2"/><path d="M13 9l5-3v8l-5-3M3 17.5L16 2.5"/>',
  bottom: '<rect x="2" y="3" width="16" height="14" rx="2"/><path fill="COLOR" d="M2 11.5h16V15a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z"/>',
  right: '<rect x="2" y="3" width="16" height="14" rx="2"/><path fill="COLOR" d="M12 3h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-4z"/>',
  left: '<rect x="2" y="3" width="16" height="14" rx="2"/><path fill="COLOR" d="M8 3H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4z"/>',
};
function showIcons() {
  const css = getComputedStyle(document.documentElement), color = (n) => css.getPropertyValue("--" + n).trim();
  const set = (id, svg) => { $(id).style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(svg)}")${["linux", "darwin"].includes(state.system) ? ", var(--pfeil)" : ""}`; };
  const line = (id, name, c) => set(id, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none" stroke="${c}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${ICONS[name].replaceAll("COLOR", c)}</svg>`);
  const f = $("filter").value, v = $("video").value;
  if (f) set("filter", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 28 28"><path fill="${color(f)}" d="${LOGO[f]}"/></svg>`);
  else line("filter", "chats", color("text"));
  line("video", v ? "camera" : "nocamera", color(v || "text"));
  line("chatpos", $("chatpos").value, color("text"));
}
const clock = (t) => new Date(t).toLocaleTimeString(LANG === "de" ? "de-DE" : "en-GB", { hour: "2-digit", minute: "2-digit" });

function toast(text, bad) {
  const t = el("div", { class: "toast" + (bad ? " bad" : "") }, text);
  $("toasts").append(t);
  setTimeout(() => t.remove(), bad ? 8000 : 3000);
}

async function api(path, body) {
  let r, d;
  try {
    r = await fetch(path, body === undefined ? {} : {
      method: "POST", headers: { "X-MultiChat": "1", "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    d = await r.json();
  } catch { throw new Error(tr("MultiChat reagiert nicht. Bitte neu starten.")); }
  if (!r.ok) throw new Error(d.error || tr("Fehler {0}", r.status));
  return d;
}

const prefs = { words: "", people: "", muted: [], side_log: "mod", hover: true, mentions: true, insults: false, insults_tr: true, suggest: true, stream: false, mod: true, bttv: true, ffz: true, seventv: true, emote_anim: true, ram: 0, ram_ignore: 0, stats: false, skip_update: "", slow_ignore: false, profile: "custom", head_hidden: false, side_hidden: false, side_width: 320, side_height: 35, side_pos: "right", chat_pos: "bottom", video: "", video_h: 42, video_w: 65, theme: "dark", accent: "#a970ff", name_colors: true, zebra: false, anim: true, anim_off: "", anim_speed: "normal", font: 14, frost: 40, tint: 65 }; // liegt verschluesselt beim Server, nichts in der Seite
let state = { channels: {}, streamers: [], users: {}, setup: {} };
const PLATFORMS = ["twitch", "kick", "youtube", "tiktok"];
const WRITE = ["twitch", "kick", "youtube"]; // TikTok laesst Programme nur mitlesen
const EMOTES = ["twitch", "kick"];           // Plattformen mit eigener Emote-Seite
// Verbundene Kanaele des gewaehlten Streamers. Jede Nachricht kennt ihren Raum, damit Mod-Aktionen nach einem Wechsel nie im falschen Kanal landen.
const rooms = { twitch: null, kick: null, youtube: null, tiktok: null }; // {platform,name,id,live,text,modes,mod,stop,closed}
const messages = []; // {room,platform,id,userId,name,text,time,node,gone}
const byId = new Map();
let card = null, reply = null;

const CHROMIUM = navigator.userAgent.includes("Chrome/"); // Windows und OBS. Sonst WebKit: Linux und Mac

/* ---------- Chat-Verlauf ---------- */
const lines = $("lines"), log = $("log");
let paused = false, hovering = false, unseen = 0;
const atBottom = () => log.scrollHeight - log.scrollTop - log.clientHeight < 40;
// Liegt ein Fenster vor dem Chat, zaehlt die Maus nicht, auch wenn sie noch darueber steht
const frozen = () => paused || (hovering && prefs.hover && !dialogs.length);

function showResume() {
  $("resume").hidden = !frozen() || !unseen;
  $("resume").textContent = unseen === 1 ? tr("1 neue Nachricht") : tr("{0} neue Nachrichten", unseen);
}
function follow() {
  if (frozen()) return;
  while (messages.length > (slow ? Math.min(200, MAX[saver]) : MAX[saver])) drop();
  log.scrollTop = log.scrollHeight;
  unseen = 0;
  showResume();
}
function drop() {
  const m = messages.shift();
  m.node.remove();
  byId.delete(m.platform + m.id);
}
// Angehalten wird nur, wenn der Nutzer selbst scrollt. Werden Zeilen von allein hoeher (Timeout-Hinweis, geladenes Emote),
// ist der Chat zwar auch kurz nicht ganz unten, laeuft aber weiter.
let byHand = 0; // bis wann ein scroll-Ereignis vom Nutzer stammt
const hand = (ms) => { byHand = performance.now() + ms; };
log.addEventListener("wheel", (e) => { hand(1000); if (e.deltaY < 0) paused = true; }, { passive: true });
log.addEventListener("keydown", (e) => { if (/^(Page|Arrow|Home|End| )/.test(e.key)) hand(1000); });
log.addEventListener("pointerdown", (e) => { hand(e.button === 1 ? 20000 : Infinity); }); // Scrollbalken, Text markieren, Mausrad gedrueckt
log.addEventListener("touchmove", () => hand(1500), { passive: true });
for (const end of ["pointerup", "pointercancel"]) addEventListener(end, (e) => { if (byHand === Infinity) hand(300); });
// Aendert sich die Groesse, verschiebt der Browser den Chat selbst. Das ist kein Hochscrollen von Hand.
let logSize = "";
const sizeOf = () => log.clientWidth + "x" + log.clientHeight;
log.addEventListener("scroll", () => {
  if (sizeOf() !== logSize) return;
  if (atBottom()) { paused = false; unseen = 0; } else if (performance.now() < byHand) { if (!hovering) paused = true; } else follow();
  showResume();
});
// Passen alle Knoepfe neben den Text der letzten Zeile? Sonst steht dort nur "...", siehe .tight
function fitTools(node) {
  const tools = node.querySelector(".tools"), end = node.querySelector(":scope > .note") || node.querySelector(".body");
  if (!tools || !end) return;
  tools.classList.remove("tight");
  const box = [...end.getClientRects()].at(-1), spare = parseFloat(getComputedStyle(end, "::after").width) || 0;
  if (box && tools.offsetWidth) tools.classList.toggle("tight", tools.getBoundingClientRect().left < box.right - spare + 4);
}
let toolsAt = null;
for (const kind of ["pointerover", "focusin"]) $("lines").addEventListener(kind, (e) => {
  const node = e.target.closest(".msg");
  if (node && (node !== toolsAt || kind === "focusin")) fitTools(node);
  toolsAt = node;
});
$("lines").addEventListener("pointerleave", () => { toolsAt = null; });
log.addEventListener("mouseenter", () => { hovering = true; });
log.addEventListener("mouseleave", () => { hovering = false; follow(); });
document.documentElement.addEventListener("mouseleave", () => { hovering = false; follow(); });
$("resume").onclick = () => { paused = false; hovering = false; follow(); };
new ResizeObserver(() => { logSize = sizeOf(); follow(); }).observe(log);
new ResizeObserver(() => follow()).observe(lines); // ein geladenes Emote kann eine Zeile umbrechen lassen

// Ausgeblendete Nutzer: Ihre Nachrichten sind nur hier unsichtbar, auf der Plattform passiert nichts.
const isMuted = (platform, id) => !!id && prefs.muted.some((x) => x.platform === platform && x.id === id);
function setMuted(user, on) {
  const rest = prefs.muted.filter((x) => x.platform !== user.platform || x.id !== user.id);
  savePrefs({ muted: on ? [...rest, user] : rest });
  showMuted();
}
function showMuted() {
  for (const m of messages) m.node.hidden = !matches(m); // was schon da war, kommt beim Einblenden zurueck
  follow();
  $("muted").replaceChildren(...prefs.muted.map((x) => el("li", {}, logo(x.platform), el("b", {}, x.name),
    el("button", { type: "button", onclick: () => { setMuted(x, false); toast(tr("{0} wird wieder angezeigt", x.name)); } }, tr("Einblenden")))));
  $("no-muted").hidden = prefs.muted.length > 0;
  if (card) card.showMute?.();
}
if (VIEW === "events") lines.dataset.empty = tr("Subs, Bits, Kicks und Raids erscheinen hier.");
const matches = (m) => {
  const q = $("search").value.trim().toLowerCase(), f = $("filter").value;
  if (STREAM && !m.system && streamOpts.users.includes((m.raw?.name ?? m.name).toLowerCase())) return false;
  return !isMuted(m.platform, m.userId) && (!f || m.platform === f) && (!q || (m.name + " " + m.text).toLowerCase().includes(q));
};
function refilter() { for (const m of messages) m.node.hidden = !matches(m); paused = false; follow(); }
$("search").oninput = refilter;
$("filter").onchange = () => { refilter(); showIcons(); };

// Antwortet mir jemand oder schreibt @MeinName? "Ich" sind alle angemeldeten Konten, egal in welchem Chat.
const isMe = (platform, name) => !!name && (state.users[platform] || "").toLowerCase() === name.toLowerCase();
let meFor = "", meTest = null;
function forMe(m) {
  if (!prefs.mentions || isMe(m.platform, m.name)) return "";
  if (isMe(m.platform, m.to)) return "reply";
  const names = [...Object.values(state.users), ...(state.handles || [])].filter(Boolean), key = names.join("\n");
  if (key !== meFor) {
    meFor = key;
    meTest = key ? new RegExp(`@(${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![\\p{L}\\p{N}_])`, "iu") : null;
  }
  return meTest?.test(m.text) ? "mention" : "";
}
const marksOf = () => JSON.stringify([prefs.words, prefs.people, prefs.mentions, prefs.insults, prefs.insults_tr, state.users, state.handles]);
/* Beleidigungen erkennen. Die Liste liegt unlesbar in insults.txt und wird erst geladen, wenn der Haken gesetzt ist:
   [Sprache (mul: auf Deutsch und Englisch gleich), Bedeutung, Muster ...], wort = ganzes Wort, wort* = Wortanfang, *wort* = irgendwo, sonst Wortfolge */
const MEANING = { son: tr("Hurensohn"), whore: tr("Hure, Schlampe"), cunt: tr("Fotze"), mother: tr("Beleidigung der Mutter"), mf: tr("Mutterficker"),
  fmother: tr("Ich ficke deine Mutter"), ass: tr("Arschloch"), wank: tr("Wichser"), idiot: tr("Idiot"), disab: tr("Behinderter, abwertend"), gay: tr("Schwuchtel"),
  trans: tr("trans, abwertend"), race: tr("rassistisch"), jew: tr("antisemitisch"), scum: tr("Drecksack"), suck: tr("Schwanzlutscher"), fyou: tr("Fick dich"), off: tr("Verpiss dich"),
  shut: tr("Halt die Fresse"), lick: tr("Leck mich"), die: tr("Stirb, bring dich um"), bast: tr("Bastard"), shit: tr("Stück Scheiße"), pedo: tr("Pädophiler"), incel: "Incel",
  ill: tr("wünscht Krankheit"), dick: tr("Schwanz"), pimp: tr("Zuhälter"), dog: tr("Tier als Schimpfwort"), sister: tr("Beleidigung der Schwester") };
const languages = new Intl.DisplayNames([LANG], { type: "language" });
const PLAIN = { ß: "ss", ı: "i", ł: "l", ø: "o", æ: "ae", đ: "d" }, LEET = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "@": "a", $: "s", "!": "i" };
const NO_GAPS = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u; // ohne Leerzeichen zwischen den Woertern
// ohne Akzente und Sonderformen, nur Vietnamesisch braucht sie, sonst waere "me may" schon eine Beleidigung
const plain = (t) => t.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").normalize("NFC").replace(/[ßıłøæđ]/g, (c) => PLAIN[c]);
let insults = null, insultsAsked = false;
async function loadInsults() {
  if (insults || insultsAsked) return;
  insultsAsked = true;
  try {
    const raw = Uint8Array.from(atob((await (await fetch("/insults.txt")).text()).trim()), (c) => c.charCodeAt(0));
    const list = { word: new Map(), start: new Map(), any: [], phrase: [], viet: [] };
    for (const [lang, mean, ...patterns] of JSON.parse(new TextDecoder().decode(raw))) for (const p of patterns) {
      const hit = { lang, mean }, text = lang === "vi" ? p.normalize("NFC") : plain(p.replaceAll("*", ""));
      if (lang === "vi") list.viet.push([` ${text} `, hit]);
      else if (p.startsWith("*") || NO_GAPS.test(p)) list.any.push([text, hit]);
      else if (p.endsWith("*")) list.start.set(text, hit);
      else if (p.includes(" ")) list.phrase.push([` ${text} `, hit]);
      else if (!list.word.has(text)) list.word.set(text, hit);
    }
    insults = list;
    messages.forEach(markHit);
  } catch (e) { insultsAsked = false; console.error(e); }
}
// Gibt { lang, mean, text } der ersten gefundenen Beleidigung zurueck
function insultIn(m) {
  // Links zaehlen nicht, Emotes nur als Teil eines ganzen Ausdrucks. Aus "@anna" wird "atname": Bei mehrdeutigen
  // Kuerzeln wie "hs" (auch Headshot) stehen in der Liste nur Ausdruecke wie "du hs" oder "atname hs".
  const text = m.parts.filter((p) => typeof p === "string").join(" ").split(/\s+/).filter((w) => w && !/:\/\//.test(w)).map((w) => /^@[\p{L}\p{N}]/u.test(w) ? "atname" : w).join(" ");
  const emotes = new Set(text.split(" ").filter((w) => codes.has(w)).map(plain));
  if (!text) return null;
  const raw = " " + text.toLowerCase().normalize("NFC").replace(/[^\p{L}\p{M}]+/gu, " ") + " ";
  for (const [p, hit] of insults.viet) if (raw.includes(p)) return { ...hit, text: p.trim() };
  // "n1ce", "a$$hole": Ziffern und Zeichen nur in Woertern, die auch Buchstaben haben
  const base = plain(text).split(" ").map((w) => /\p{L}/u.test(w) ? w.replace(/[!]+$/, "").replace(/[013457@$!]/g, (c) => LEET[c]) : w).join(" ");
  const long = /(\p{L})\1\1/u.test(base), tries = long ? [base.replace(/(\p{L})\1{2,}/gu, "$1"), base.replace(/(\p{L})\1{2,}/gu, "$1$1")] : [base];
  // "h*rensohn", "f*ck you": jeder Stern steht fuer einen Buchstaben
  for (const w of base.match(/\p{L}+[*#]+\p{L}[\p{L}*#]*/gu) || []) {
    if (w.replace(/[*#]/g, "").length < 3) continue;
    const like = new RegExp("^" + w.replace(/[*#]/g, "\\p{L}"), "u"), same = new RegExp(like.source + "$", "u");
    const at = [...insults.word].find(([p]) => same.test(p)) || insults.any.find(([p]) => like.test(p) || p.length > 5 && new RegExp("^" + [...p].map((c) => `[${c}*#]`).join("")).test(w))
      || [...insults.start].find(([p]) => p.length > 3 && new RegExp("^" + [...p].map((c) => `[${c}*#]`).join("")).test(w));
    if (at) return { ...at[1], text: w };
  }
  tries.push(...tries.filter((t) => /f[*#]+ck/.test(t)).map((t) => t.replace(/f[*#]+ck/g, "fuck")));
  for (const t of tries) {
    const words = t.split(/[^\p{L}\p{M}]+/u).filter(Boolean);
    // "h u r e" oder "h.u.r.e" zusammensetzen
    let single = "";
    for (const w of [...words, "  "]) if (w.length === 1) single += w; else { if (single.length > 3) words.push(single); single = ""; }
    // erst ganze Ausdruecke, sonst waere "hijo de puta" nur "puta"
    const line = ` ${words.join(" ")} `;
    for (const [p, hit] of insults.phrase) if (line.includes(p)) return { ...hit, text: p.trim() };
    const own = words.filter((w) => !emotes.has(w));
    for (const w of own) {
      const hit = insults.word.get(w);
      if (hit) return { ...hit, text: w };
      for (let n = w.length; n > 1; n--) { const h = insults.start.get(w.slice(0, n)); if (h) return { ...h, text: w }; }
    }
    for (const [p, hit] of insults.any) if (own.join(" ").includes(p)) return { ...hit, text: p };
  }
  return null;
}
const listOf = (v) => v.toLowerCase().split(",").map((x) => x.trim()).filter(Boolean);
function markHit(m) {
  if (m.system) return;
  const text = m.text.toLowerCase(), name = m.name.toLowerCase();
  m.node.classList.toggle("hit", listOf(prefs.words).some((w) => text.includes(w)));
  m.node.classList.toggle("person", listOf(prefs.people).some((p) => p.replace(/^@/, "") === name));
  m.node.querySelector(".insult")?.remove();
  const bad = prefs.insults && insults && insultIn(m);
  m.node.classList.toggle("insulting", !!bad);
  if (bad) {
    const mean = prefs.insults_tr && ![LANG, "mul"].includes(bad.lang) ? ` (${languages.of(bad.lang)}: ${MEANING[bad.mean]})` : "";
    m.node.querySelector(".badge, .name").before(el("span", { class: "insult", title: tr("Gefunden: {0}", bad.text) }, "⚠ " + tr("Enthält Beleidigung") + mean));
  }
  const me = forMe(m);
  m.node.classList.toggle("me", !!me);
  m.node.querySelector(".for-me")?.remove();
  if (me) m.node.querySelector(".badge, .name").before(el("span", { class: "for-me" }, me === "reply" ? tr("↩ An dich") : tr("@ Für dich")));
}

let alt = false;
// Kostet eine Nachricht auf diesem Rechner zu viel Zeit, wird gespart: Es bleiben weniger alte Zeilen stehen, neue
// Nachrichten erscheinen viermal in der Sekunde gemeinsam, und nichts gleitet. Sonst bleibt auf alten Rechnern neben dem
// Video keine Zeit, beides laeuft im selben Prozess. Erst nach fuenf leichten Minuten geht es zurueck.
let slow = false, cost = 0, costs = 0, easy = 0, waiting = [], waitTimer = 0;
function measure(start) {
  if (document.hidden) return;
  // Gleitender Schnitt in ms. Ein einzelner langer Haenger (Start, Spiel im Hintergrund) zaehlt nur wie 30 ms, sonst gaelte jeder Rechner danach als langsam.
  cost += (Math.min(30, performance.now() - start) - cost) / 20;
  if (++costs < 20) return;
  if (!slow && cost > 9) { slow = true; easy = start; setTimeout(warnSlow, 10000); }
  else if (slow && cost > 5) easy = start;
  else if (slow && start - easy > 300000) { slow = false; costs = 0; }
}
// Hinweis mit Knoepfen, wie bei der Speichergrenze. Nur wenn es nach zehn Sekunden noch hakt, nicht bei einem kurzen Schwall.
// Angeboten wird, was noch an ist. Nach einem Klick bleibt eine Minute Ruhe, erst dann zeigt sich, ob es gereicht hat.
// Ab acht Prozessorkernen kommt er nie: Dort liegt es nicht am Chat, und das stille Sparen oben reicht.
let slowRest = 0;
const strongPC = () => navigator.hardwareConcurrency >= 8;
function warnSlow() {
  const anim = moves("messages"), emotes = prefs.emote_anim;
  const show = slow && cost > 5 && !strongPC() && (anim || emotes) && !prefs.slow_ignore && !DOCK && performance.now() > slowRest;
  $("slow-anim").hidden = !anim; $("slow-emotes").hidden = !emotes; $("slow-both").hidden = !anim || !emotes;
  for (const id of ["slow-anim", "slow-emotes"]) $(id).classList.toggle("primary", !anim || !emotes);
  if ($("slow-warn").hidden === show) $("slow-warn").hidden = !show;
}
function eased(change) {
  slowRest = performance.now() + 60000;
  setTimeout(warnSlow, 60500);
  savePrefs(change);
  showAnimation(prefs); swapEmotes(); warnSlow();
}
const withoutSlide = () => ({ anim_off: [...new Set(prefs.anim_off.split(",").filter(Boolean)).add("messages")].join(",") });
$("slow-both").onclick = () => {
  eased({ ...withoutSlide(), emote_anim: false });
  toast(tr("Beides ausgeschaltet. Zurück geht es in den Einstellungen unter „Animation“ und „Chat“."));
};
$("slow-anim").onclick = () => {
  eased(withoutSlide());
  toast(tr("Ausgeschaltet. Zurück geht es in den Einstellungen unter „{0}“.", tr("Animation")));
};
$("slow-emotes").onclick = () => {
  eased({ emote_anim: false });
  toast(tr("Ausgeschaltet. Zurück geht es in den Einstellungen unter „{0}“.", tr("Chat")));
};
$("slow-hide").onclick = () => { savePrefs({ slow_ignore: true }); warnSlow(); };
function push(m) {
  const start = performance.now(), now = !slow;
  add(m);
  if (now) measure(start);
}
function showWaiting() {
  const start = performance.now(), all = waiting.filter((m) => messages.includes(m)); // manche sind schon wieder weg
  waiting = []; waitTimer = 0;
  lines.append(...all.map((m) => m.node));
  follow(); showResume();
  measure(start);
}
function add(m) {
  if (m.room.closed || VIEW === "events" && !m.event || STREAM && !forStream(m)) return;
  m.platform = m.room.platform;
  if (m.id && byId.has(m.platform + m.id)) return;
  m.name = m.name || "";
  countVote(m); rate++;
  if (m.event && !DOCK) eventlog(m);
  if (m.quiet && VIEW !== "events") m.event = m.label = ""; // Raids und Spenden auf YouTube faerbt nur das Event-Dock
  const node = m.node = el("div", { class: "msg " + m.platform + (m.system ? " system" : "") + (m.event ? " event " + m.event : "") + ((alt = !alt) ? " alt" : "") });
  if (m.quote) node.append(el("span", { class: "quote" }, tr("Antwort an {0}", m.quote)));
  node.append(el("time", {}, clock(m.time)));
  node.append(logo(m.platform));
  if (m.event) node.append(el("span", { class: "gift" }, m.label));
  if (m.system) node.append(m.text);
  else {
    for (const b of m.badges) node.append(el("span", { class: "badge" + (b === "Mod" || b === "Streamer" ? " mod" : "") }, b));
    const name = el("button", { class: "name", title: tr("Profil öffnen"), onclick: () => openCard(m) }, m.name);
    name.style.color = readable(m.color, m.name);
    node.append(name, el("span", { class: "body" }, ...withEmotes(m.parts)));
    markHit(m);
    if (WRITE.includes(m.platform)) node.append(el("div", { class: "tools" },
      el("button", { class: "t-reply", onclick: () => setReply(m), title: tr("Antworten"), "aria-label": tr("Antworten") }),
      el("span", { class: "modonly" },
        toolButton("t-delete", tr("Diese Nachricht löschen"), () => act("delete", m)),
        toolButton("t-timeout", tr("10 Minuten Timeout"), () => act("timeout", m, { minutes: 10 })),
        toolButton("t-ban", tr("Bannen"), () => act("ban", m)))));
  }
  node.hidden = !matches(m);
  if (STREAM) fadeOut(m);
  messages.push(m);
  if (m.id) byId.set(m.platform + m.id, m);
  if (messages.length > (slow ? Math.min(1000, HARD_MAX[saver]) : HARD_MAX[saver])) drop();
  if (slow && !document.hidden) {
    waiting.push(m);
    if (!node.hidden) unseen++;
    if (card && !m.system && card.room === m.room && card.userId === m.userId) renderHistory();
    waitTimer ||= setTimeout(showWaiting, 250);
    return;
  }
  if (waiting.length) { clearTimeout(waitTimer); showWaiting(); } // Reihenfolge halten
  const slide = moves("messages") && !document.hidden && !frozen() && !node.hidden;
  lines.append(node);
  if (!node.hidden) unseen++;
  if (card && !m.system && card.room === m.room && card.userId === m.userId) renderHistory();
  follow(); showResume();
  if (slide) {
    // Solange der Chat nicht voll ist, rueckt nichts nach oben. Dann bleibt alles stehen, und nur die neue Zeile gleitet herein.
    const moved = Math.min(node.offsetHeight, log.scrollHeight - log.clientHeight);
    if (moved > 0) slideUp(lines, moved);
    if (moved < node.offsetHeight) node.animate([{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], { duration: 240 * pace, easing: "cubic-bezier(.2, .7, .3, 1)" });
  }
}
const system = (room, text, extra) => push({ room, system: true, text, time: Date.now(), ...extra });
// Subs und Spenden (Bits, Kicks) bekommen eine Farbe und ein Schildchen, damit sie im Chat auffallen
const subs = (n) => ({ event: "sub", label: "★ " + (n > 1 ? tr("{0} Subs", n) : "Sub") });
const raid = (n) => ({ event: "raid", label: "➜ Raid" + (n > 0 ? " " + n : ""), quiet: true });
const coins = (n, what) => ({ event: "coins", label: `◆ ${n} ${what}` });

// Loeschen, Timeout und Bann brauchen einen zweiten Klick, damit im schnellen Chat nichts schiefgeht.
function sureButton(label, run, props = {}) {
  const b = el("button", props, label);
  let t;
  const reset = () => { clearTimeout(t); b.classList.remove("armed"); b.textContent = label; b.style.minWidth = ""; };
  b.onclick = () => {
    if (b.classList.contains("armed")) { reset(); run(); return; }
    b.style.minWidth = b.offsetWidth + "px"; // schrumpft nicht unter der Maus weg
    b.classList.add("armed"); b.textContent = tr("Sicher?");
    t = setTimeout(reset, 3000);
  };
  return b;
}
// Symbol an einer Nachricht: Nach dem ersten Klick wird es ein rotes Haekchen, gleich gross, damit nichts verrutscht.
function toolButton(kind, title, run) {
  const b = el("button", { class: kind, title, "aria-label": title });
  let t;
  const set = (on) => { clearTimeout(t); b.classList.toggle("armed", on); b.title = on ? tr("Sicher? Nochmal klicken") : title; b.setAttribute("aria-label", b.title); };
  b.onclick = () => {
    if (b.classList.contains("armed")) { set(false); run(); return; }
    set(true);
    t = setTimeout(set, 3000, false);
  };
  return b;
}
const banButton = (run) => sureButton(tr("Bannen"), run, { class: "danger" });

// Namensfarben an das Farbschema anpassen: auf dunklem Grund aufhellen, auf hellem abdunkeln.
function readable(hex, name) {
  if (!/^#[0-9a-f]{6}$/i.test(hex || "")) {
    let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
    return `hsl(${h} 70% ${light() ? 33 : 70}%)`;
  }
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return `hsl(${h * 60} ${s * 100}% ${light() ? Math.min(l * 100, 33) : Math.max(l * 100, 72)}%)`;
}

/* ---------- Fenster: Titelleiste und Glas ---------- */
let native = false, glassWant = "", glassBusy = false;
// Beim Ziehen am Regler laeuft immer nur eine Anfrage, danach zaehlt der neueste Wert.
async function setGlass(on, frost) {
  if (!native) { document.body.classList.remove("clear"); return; } // das Glas gehoert zum App-Fenster
  const want = JSON.stringify(on ? { on, frost } : { on });
  if (!on) document.body.classList.remove("clear");
  if (want === glassWant) return;
  glassWant = want;
  if (glassBusy) return;
  glassBusy = true;
  for (let sent = ""; sent !== glassWant;) {
    sent = glassWant;
    let ok = false;
    try { ok = (await api("/api/glass", JSON.parse(sent))).ok; } catch { /* dann bleibt das Glas deckend */ }
    document.body.classList.toggle("clear", ok && JSON.parse(glassWant).on);
  }
  glassBusy = false;
}
/* Dialoge sperren alles hinter sich, nur nicht die Titelleiste. showModal() wuerde auch sie sperren,
   dann liesse sich das Fenster nicht mehr verschieben. */
const dialogs = [];
function layerDialogs() {
  const top = dialogs.at(-1);
  for (const n of document.body.children) if (!["titlebar", "edge", "toasts", "shade"].includes(n.id)) n.inert = !!top && n !== top;
  dialogs.forEach((d, i) => { d.style.zIndex = 11 + i * 2; });
  $("shade").hidden = !top;
  $("shade").style.zIndex = 10 + (dialogs.length - 1) * 2;
  $("shade").dataset.for = top ? top.id : "";
  follow();
}
// Punkt, aus dem das Einstellungsfenster waechst: die Mitte des Knopfs, gemessen vom Fenster aus
function growFrom(d, button) {
  const b = button.getBoundingClientRect(), seen = b.width > 0;
  d.style.transformOrigin = seen ? `${b.left + b.width / 2 - d.offsetLeft}px ${b.top + b.height / 2 - d.offsetTop}px` : "50% 0";
}
function openDialog(d) {
  d.from = document.activeElement;
  dialogs.push(d);
  d.show();
  growFrom(d, $("open-setup"));
  layerDialogs();
}
for (const d of document.querySelectorAll("dialog")) {
  d.setAttribute("aria-modal", "true");
  d.addEventListener("close", () => {
    dialogs.splice(dialogs.indexOf(d), 1);
    layerDialogs();
    if (d.from?.isConnected) d.from.focus();
  });
}
document.addEventListener("keydown", (e) => {
  const top = dialogs.at(-1);
  if (e.key !== "Escape" || !top || e.defaultPrevented) return;
  e.preventDefault();
  if (top.dispatchEvent(new Event("cancel", { cancelable: true }))) top.close();
});
const winAction = (action) => api("/api/window", { action }).catch((e) => toast(e.message, true));
for (const b of document.querySelectorAll("[data-win]")) b.onclick = () => {
  // Im Vollbild gibt es nichts zu maximieren, der Knopf fuehrt dann hinaus (wie der gruene auf dem Mac)
  if (b.dataset.win === "max" && document.body.classList.contains("full")) toggleFull(); else winAction(b.dataset.win);
};
const winButtons = Object.fromEntries([...document.querySelectorAll("#tb-right button")].map((n) => [n.dataset.win || "full", n]));
function showFull(on) {
  const b = winButtons.full;
  document.body.classList.toggle("full", !!on);
  placeCounts();
  b.setAttribute("aria-pressed", !!on);
  showMaximized();
  b.title = on ? tr("Vollbild beenden (Esc)") : tr("Vollbild (F11)");
  b.setAttribute("aria-label", b.title);
}
async function toggleFull() {
  winButtons.full.blur();
  const r = await winAction("full");
  if (!r) return;
  showFull(r.full);
  if (r.full) toast(tr("Vollbild beenden: Esc oder F11"));
}
/* Linux: Im Vollbild faehrt am oberen Rand oft die Leiste des Desktops herein und wuerde unsere verdecken.
   Darum schwebt unsere etwas tiefer und bleibt kurz stehen, bis die Maus bei ihr ist. */
let peekTimer = 0;
function peek(on, after = 0) {
  clearTimeout(peekTimer);
  peekTimer = setTimeout(() => document.body.classList.toggle("peek", on), after);
}
$("edge").onmouseenter = $("titlebar").onmouseenter = () => peek(true);
$("edge").onmouseleave = () => peek(false, 3000);
$("titlebar").onmouseleave = () => peek(false, 900);
$("full").onclick = toggleFull;
document.addEventListener("keydown", (e) => {
  if (!native || e.repeat) return;
  const busy = document.querySelector("dialog[open]") || !$("picker").hidden || !$("streamer-menu").hidden;
  if (e.key === "F11" || (e.key === "Escape" && !busy && document.body.classList.contains("full"))) { e.preventDefault(); toggleFull(); }
}, true);
// Unter Windows zieht WebView2 das Fenster an der Titelleiste selbst, unter Linux stoesst es die Seite an
$("titlebar").onpointerdown = (e) => {
  if (state.system !== "linux" || e.button || e.target.closest("button")) return;
  const full = document.body.classList.contains("full");
  if (e.detail === 2 || e.timeStamp - lastPress < 350) { lastPress = 0; full ? toggleFull() : winAction("max"); return; }
  lastPress = e.timeStamp;
  if (!full) winAction("drag");
};
let lastPress = 0;
$("tb-resize").onpointerdown = (e) => { if (!e.button) winAction("resize-top"); };
let linuxMax = null; // unter Linux meldet das Fenster selbst, ob es maximiert ist
function windowState(s) { linuxMax = s.max; showFull(s.full); showMaximized(); }
// Linux: Seite, Reihenfolge und Aussehen der Fensterknoepfe gibt der Desktop vor
function windowStyle(look) {
  if (!look) return;
  const root = document.documentElement, b = (n) => winButtons[n], closeLeft = look.left.includes("close");
  root.classList.toggle("round", look.round);
  root.classList.toggle("mac", look.mac);
  $("tb-left").replaceChildren(...look.left.map(b));
  $("tb-right").replaceChildren(...look.right.map(b));
  // Vollbild kommt zur Fenstermitte hin, bei den drei Punkten auf die andere Seite
  if (closeLeft && !look.mac) $("tb-left").append(b("full"));
  else $("tb-right").prepend(b("full"));
}
for (const e of ["focus", "blur"]) addEventListener(e, () => document.documentElement.classList.toggle("asleep", e === "blur"));
function showMaximized() {
  const max = linuxMax ?? (outerWidth >= screen.availWidth && outerHeight >= screen.availHeight), b = winButtons.max;
  document.body.classList.toggle("maximized", max);
  b.title = document.body.classList.contains("full") ? tr("Vollbild beenden (Esc)") : max ? tr("Verkleinern") : tr("Maximieren");
  b.setAttribute("aria-label", b.title);
}
addEventListener("resize", showMaximized);

// Ohne Milchglas-Regler waere "Toenung" unter Linux missverstaendlich, dort stellt man die Durchsichtigkeit ein (0 bis 100)
const tintOf = (v) => state.system === "linux" ? Math.round(1000 - v * 8.5) / 10 : v;
const sliderOf = (tint) => state.system === "linux" ? Math.round((100 - tint) / 0.85) : tint;
const light = () => document.documentElement.dataset.theme === "light";
/* Animationen. Jede steht hier mit Namen und hat ihren eigenen Schalter, prefs.anim schaltet alle zusammen.
   Der Name wird zur Klasse "an-<Name>" am body, abgeschaltete stehen in prefs.anim_off. Die Dauer haengt an --pace.
   Hat der Nutzer noch nichts gewaehlt, gilt die Einstellung des Systems. */
const ANIMS = [
  ["start", tr("Start"), tr("Beim Öffnen erscheint kurz das Logo.")],
  ["messages", tr("Neue Nachrichten"), tr("Der Chat gleitet weich nach oben.")],
  ["mod", tr("Moderation"), tr("Gelöschte Nachrichten leuchten kurz auf, neue Einträge gleiten ins Mod-Protokoll.")],
  ["settings", tr("Einstellungen"), tr("Das Fenster wächst aus seinem Knopf heraus und wieder hinein.")],
  ["lists", tr("Listen"), tr("Streamer-Liste, Auswahlfelder und Vorschläge gleiten auf.")],
  ["emotes", tr("Emote-Auswahl"), tr("Kommt weich von unten.")],
  ["dialogs", tr("Rückfragen"), tr("Kleine Fenster und die Tour blenden sich ein.")],
  ["notices", tr("Hinweise"), tr("Meldungen unten links gleiten herein.")],
  ["bars", tr("Leisten"), tr("Obere Leiste und Seitenleiste fahren herein.")],
  ["video", tr("Video"), tr("Das Video gleitet von seiner Seite herein, beim Umstellen wandert der Chat mit.")],
  ["theme", tr("Designwechsel"), tr("Die Farben gehen weich ineinander über.")],
  ["buttons", tr("Knöpfe"), tr("Reagieren weich auf Maus und Klick.")],
];
const lessMotion = matchMedia("(prefers-reduced-motion: reduce)");
const PACE = { slow: 1.7, normal: 1, fast: 0.6 };
const moves = (name) => document.body.classList.contains("an-" + name);
let pace = 1;
const slides = new Map(); // Liste -> laufende Bewegung
function showAnimation(d) {
  const off = d.anim_off.split(",");
  for (const [name] of ANIMS) document.body.classList.toggle("an-" + name, !!d.anim && !off.includes(name));
  if (!moves("messages")) for (const run of slides.values()) run.cancel();
  pace = PACE[d.anim_speed] || 1;
  document.documentElement.style.setProperty("--pace", pace);
}
// Startbild: Beim Programmstart setzt es der Server. Kommt das Fenster von neben der Uhr zurueck, spielt es noch einmal.
const splashNew = $("splash").cloneNode(true);
const splashEnds = (n) => n.addEventListener("animationend", (e) => { if (e.target === n) n.remove(); });
splashEnds($("splash"));
// ready: liegt schon still bereit, waehrend das Fenster weg ist. So blitzt beim Zurueckholen nicht erst der Chat auf.
function splash(ready) {
  $("splash")?.remove();
  if (!moves("start")) return;
  const n = splashNew.cloneNode(true);
  n.hidden = false;
  n.className = ready ? "always ready" : "always";
  n.style.setProperty("--pace", pace);
  splashEnds(n);
  document.body.prepend(n);
}
// Setzt eine Klasse nur fuer die Dauer ihrer Animation, damit sie beim Filtern nicht noch einmal ablaeuft
function animate(node, name) {
  node.classList.add(name);
  node.addEventListener("animationend", (e) => { if (e.target === node) node.classList.remove(name); });
}
// Rueckt eine Liste weich nach oben, nachdem unten "height" Pixel dazugekommen sind. Laeuft noch eine
// Bewegung, geht es von deren Stand aus weiter. Den Stand rechnen wir selbst aus: Die Bewegung laeuft ausserhalb
// der Seite, und getComputedStyle nennt dort bei schnellem Chat noch die alte Stelle, dann springt alles zurueck.
// Der Abstand nimmt exponentiell ab. So addieren sich mehrere Bewegungen von selbst zu einer ohne Ruck.
const SLIDE = 340, fade = (x) => (Math.exp(-5.5 * x) - Math.exp(-5.5)) / (1 - Math.exp(-5.5));
const SLIDE_STEPS = Array.from({ length: 25 }, (_, i) => fade(i / 24));
function slideUp(list, height) {
  const old = slides.get(list), now = performance.now();
  // Auch auf startTime ist unter Last kein Verlass. Alte und neue Bewegung sind etwa gleich spaet zu sehen, darum zaehlt der Aufruf.
  const rest = old ? old.from * fade(Math.min(1, (now - old.made) / old.time)) : 0;
  const from = Math.min(rest + height, innerHeight), time = SLIDE * pace;
  const run = list.animate(SLIDE_STEPS.map((x) => ({ translate: `0 ${from * x}px` })), { duration: time });
  old?.cancel();
  slides.set(list, Object.assign(run, { from, time, made: now }));
}
// Wechselt das Design. Aendern sich Farbschema oder Akzentfarbe, blendet der Browser vom alten Bild ins neue ueber.
// Beim Ziehen im Farbwaehler nicht, dort soll die Farbe sofort folgen.
let look = null;
function showDesign(d) {
  const old = look;
  look = { ...d }; // Kopie, denn prefs aendert sich an Ort und Stelle
  const blend = old && (old.theme !== d.theme || old.accent !== d.accent && document.activeElement !== f.accent);
  if (!blend || !moves("theme") || document.hidden || !document.startViewTransition) return paintDesign(d);
  const run = document.startViewTransition(() => paintDesign(look)); // laeuft erst im naechsten Bild, dann zaehlt der neueste Stand
  run.ready.catch(() => {}); run.finished.catch(() => {});           // abgebrochen, weil schon der naechste Wechsel kam
}
function accentOn(node, color) {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(color.slice(i, i + 2), 16) / 255) ** 2.2);
  node.style.setProperty("--accent", color);
  node.style.setProperty("--on-accent", 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? "#14161a" : "#ffffff");
}
function paintDesign(d) {
  const root = document.documentElement, was = light();
  root.dataset.theme = d.theme;
  accentOn(root, d.accent);
  document.body.classList.toggle("plain-names", !d.name_colors);
  document.body.classList.toggle("zebra", d.zebra);
  showAnimation(d);
  root.style.setProperty("--tint", d.tint / 100);
  root.style.setProperty("--chat", d.font + "px");
  showIcons();
  follow();
  setGlass(d.theme === "glass" && !prefs.stream, d.frost);
  if (was !== light()) for (const m of messages) if (!m.system) m.node.querySelector(".name").style.color = readable(m.color, m.name);
}

function strike(room, test, note) {
  for (const m of messages) {
    if (m.room !== room || m.system || m.gone || !test(m)) continue;
    m.gone = true;
    if (moves("mod")) animate(m.node, "struck");
    m.node.classList.add("gone");
    m.node.append(el("span", { class: "note" }, note));
  }
  if (card) renderHistory();
}

/* ---------- Mod-Aktionen ---------- */
const length = (min) => min >= 1440 ? tr("{0} T", +(min / 1440).toFixed(1)) : min >= 60 ? tr("{0} Std", +(min / 60).toFixed(1)) : min >= 1 ? `${+min.toFixed(1)} min` : `${Math.round(min * 60)} s`;
async function act(action, m, extra = {}) {
  const r = m.room, p = r.platform;
  if (!prefs.mod) { toast(tr("Der Mod-Modus ist aus. Oben neben den Einstellungen einschalten."), true); return false; }
  if (r.closed) { toast(tr("Diese Nachricht gehört zu einem anderen Streamer."), true); return false; }
  if (!state.users[p]) { toast(tr("Zum Moderieren erst bei {0} anmelden (Einstellungen).", LABEL[p]), true); return false; }
  if (!r.id) { toast(tr("{0}-Kanal ist noch nicht verbunden.", LABEL[p]), true); return false; }
  try {
    await api("/api/mod", { platform: p, action, channel: r.id, user: m.userId, message: m.id, time: m.time, ...extra });
    toast({
      delete: tr("Nachricht von {0} gelöscht", m.name), ban: tr("{0} gebannt", m.name), unban: tr("{0} entsperrt", m.name),
      timeout: `${m.name}: ${length(extra.minutes || 0)} Timeout`, warn: tr("{0} verwarnt", m.name),
    }[action] + ` (${LABEL[p]})`);
    return true;
  } catch (e) { toast(e.message, true); return false; }
}

/* Seitenleiste: Mod-Protokoll, Events oder beides nach der Zeit gemischt. Jeder Eintrag steht in seiner Liste und noch einmal in "Beides". */
const LOGS = { mod: "modlog", events: "eventlog", both: "bothlog" };
function addLog(kind, make) {
  for (const [id, max] of [[LOGS[kind], 200], ["bothlog", 400]]) {
    const box = $(id), row = make();
    box.querySelector(".empty")?.remove();
    if (moves("mod")) animate(row, "new");
    box.prepend(row);
    while (box.children.length > max) box.lastChild.remove();
  }
}
function clearLogs() {
  const text = { modlog: tr("Bans, Timeouts und gelöschte Nachrichten erscheinen hier."), eventlog: tr("Subs, Bits, Kicks und Raids erscheinen hier."), bothlog: tr("Mod-Aktionen und Events erscheinen hier zusammen.") };
  for (const id in text) $(id).replaceChildren(el("p", { class: "empty" }, text[id]));
}
// Dieselben Events wie im eigenen Dock von OBS
function eventlog(m) {
  addLog("events", () => el("div", { class: `entry ${m.platform} event ${m.event}` }, el("time", {}, clock(m.time) + " "), logo(m.platform),
    el("span", { class: "gift" }, m.label), m.system ? "" : el("b", {}, m.name + " "), m.text));
}
function modlog(room, text, user, secret) {
  if (room.closed) return;
  const time = clock(Date.now()), buttons = [];
  // Der Knopf steht zweimal da, in der eigenen Liste und in "Beides". Beide gehen zusammen aus und weg.
  const undo = async () => {
    for (const b of buttons) b.disabled = true;
    const ok = await act("unban", user);
    for (const b of buttons) if (ok) b.remove(); else b.disabled = false;
  };
  addLog("mod", () => {
    const row = el("div", { class: "entry " + room.platform }, el("time", {}, time + " "), text);
    if (secret) row.append(el("span", { class: "private" }, ": " + secret));
    if (user) { const b = el("button", { class: "modonly", onclick: undo }, tr("Aufheben")); buttons.push(b); row.append(b); }
    return row;
  });
}
let logShown = null;
function showLogTab() {
  const names = Object.keys(LOGS), now = DOCK ? "mod" : names.includes(prefs.side_log) ? prefs.side_log : "mod", was = logShown;
  if (was !== now) {
    logShown = now;
    for (const n of names) { $(LOGS[n]).hidden = n !== now; $("tab-" + n).setAttribute("aria-selected", n === now); }
    // Die neue Liste gleitet von der Seite herein, auf der ihr Reiter liegt
    if (was && moves("bars") && !document.hidden) $(LOGS[now]).animate([{ opacity: 0, translate: `${names.indexOf(now) > names.indexOf(was) ? 34 : -34}px 0` }, { opacity: 1, translate: "0 0" }], { duration: 240 * pace, easing: "cubic-bezier(.2, .7, .3, 1)" });
  }
  markLogTab();
}
// Der Strich unter dem gewaehlten Reiter gleitet mit
function markLogTab() {
  const b = $("tab-" + (logShown || "mod")), bar = $("tab-bar");
  if (!b.offsetWidth) return;
  const first = !bar.style.width;
  bar.style.width = b.offsetWidth + "px"; bar.style.translate = b.offsetLeft + "px 0";
  if (first) for (const a of bar.getAnimations()) a.finish(); // beim Start steht er gleich richtig
}
for (const n in LOGS) $("tab-" + n).onclick = () => { savePrefs({ side_log: n }); showLogTab(); };
new ResizeObserver(markLogTab).observe(document.querySelector(".logtabs"));

function openCard(m) {
  card = { room: m.room, platform: m.platform, userId: m.userId, name: m.name };
  const c = $("card"), who = card;
  c.className = m.platform; c.hidden = false; showSide();
  // Ausblenden geht ohne Mod-Rechte, es aendert nur die eigene Ansicht
  const me = { platform: m.platform, id: m.userId, name: m.name }, mute = el("button", { onclick: () => {
    const on = !isMuted(me.platform, me.id);
    setMuted(me, on);
    toast(on ? tr("{0} ist ausgeblendet. Zurückholen kannst du Leute in den Einstellungen unter „Chat“.", me.name) : tr("{0} wird wieder angezeigt", me.name));
  } });
  // Dieselbe Liste wie "Nutzer hervorheben" in den Einstellungen
  const same = (x) => x.trim().replace(/^@/, "").toLowerCase() === m.name.toLowerCase();
  const names = () => prefs.people.split(",").map((x) => x.trim()).filter(Boolean);
  const star = el("button", { onclick: () => {
    const on = !names().some(same), next = (on ? [...names(), m.name] : names().filter((x) => !same(x))).join(", ");
    if (next.length > 1000) { toast(tr("Die Liste ist voll. Nimm in den Einstellungen erst jemanden heraus."), true); return; }
    savePrefs({ people: next });
    messages.forEach(markHit);
    who.showMute();
  } });
  star.hidden = !m.name || m.name.includes(","); // das Komma trennt in der Liste die Namen
  who.showMute = () => {
    const lit = names().some(same);
    star.textContent = lit ? tr("Hervorgehoben") : tr("Hervorheben");
    star.className = lit ? "lit" : "";
    star.setAttribute("aria-pressed", lit);
    star.title = lit ? tr("Klick hebt die Nachrichten nicht mehr hervor") : tr("Alle Nachrichten von {0} im Chat markieren", m.name);
    const on = isMuted(me.platform, me.id);
    mute.textContent = on ? tr("Einblenden") : tr("Ausblenden");
    mute.title = on ? tr("Nachrichten wieder im Chat zeigen") : tr("Nachrichten nur bei dir ausblenden, niemand wird gebannt");
  };
  who.showMute();
  const reason = el("input", { placeholder: tr("Grund (optional)"), maxLength: m.platform === "kick" ? 100 : 500 });
  reason.setAttribute("aria-label", tr("Grund"));
  const to = (label, minutes) => sureButton(label, () => act("timeout", who, { minutes, reason: reason.value }));
  c.replaceChildren(...[
    el("div", { class: "head" }, el("b", {}, logo(m.platform), m.name), el("span", { class: "row" }, star, mute, el("button", { onclick: closeCard }, tr("Schließen")))),
    el("p", { class: "hint" }, LABEL[m.platform] + (m.badges?.length ? ", " + m.badges.join(", ") : "")),
    WRITE.includes(m.platform) ? el("div", { class: "modonly" }, reason,
    el("div", { class: "chips" }, to("1 min", 1), to("10 min", 10), to(tr("1 Std"), 60), to(tr("1 Tag"), 1440), m.platform === "youtube" ? null : to(tr("7 Tage"), 10080),
      m.platform === "twitch" ? el("button", { onclick: () => {
        if (!reason.value.trim()) { toast(tr("Für eine Verwarnung bitte einen Grund eintragen."), true); reason.focus(); } else act("warn", who, { reason: reason.value });
      } }, tr("Verwarnen")) : null,
      banButton(() => act("ban", who, { reason: reason.value })),
      el("button", { onclick: () => act("unban", who) }, tr("Entsperren")))) : null,
    el("div", { class: "history" })].filter(Boolean));
  renderHistory();
}
function closeCard() { card = null; $("card").hidden = true; showSide(); }
function renderHistory() {
  const own = messages.filter((m) => !m.system && m.room === card.room && m.userId === card.userId).slice(-30).reverse();
  // Wer nach unten gerollt hat, liest an derselben Stelle weiter, auch wenn oben etwas dazukommt
  const box = $("card").querySelector(".history"), rows = [...box.querySelectorAll("p")], seen = box.scrollTop && rows.find((p) => p.offsetTop >= box.scrollTop + box.offsetTop);
  const gap = seen ? seen.offsetTop - box.scrollTop : 0;
  box.replaceChildren(el("h2", {}, tr("Letzte Nachrichten")),
    ...own.map((m) => el("p", { class: m.gone ? "gone" : "", from: m }, el("time", {}, clock(m.time) + " "), m.text)));
  const same = seen && [...box.querySelectorAll("p")].find((p) => p.from === seen.from);
  if (same) box.scrollTop = same.offsetTop - gap;
}

/* ---------- Emotes von BetterTTV, FrankerFaceZ und 7TV ---------- */
// "global" gilt ueberall, "channel" gehoert zum Streamer und gilt in allen seinen Chats.
const EXTRA = { "7tv": "seventv", bttv: "bttv", ffz: "ffz" }; // Dienst -> Schalter in den Einstellungen
const extra = Object.fromEntries(Object.keys(EXTRA).map((t) => [t, { channel: [], global: [], load: 0 }]));
let codes = new Map(); // Name -> Emote. Bei gleichem Namen geht der Kanal vor, sonst der spaetere Dienst.
// Zu jedem Emote zwei Adressen: bewegt und als Standbild
const EXTRA_URL = {
  bttv: (e) => [`https://cdn.betterttv.net/emote/${e.id}/2x.webp`, e.anim && `https://cdn.betterttv.net/emote/${e.id}/static/2x.webp`],
  ffz: (e) => [`https://cdn.frankerfacez.com/emote/${e.id}/${e.file || "2"}`, e.file?.startsWith("animated/") && `https://cdn.frankerfacez.com/emote/${e.id}/${e.file.slice(9)}`],
  "7tv": (e) => [`https://cdn.7tv.app/emote/${e.id}/2x.webp`, e.anim && `https://cdn.7tv.app/emote/${e.id}/2x_static.webp`],
};
const still = () => !prefs.emote_anim || saver > 1;
function emotePic([moving, frozen], props) {
  const n = el("img", props);
  if (frozen) {
    n.urls = [moving, frozen];
    n.onerror = () => { if (n.src !== moving) { n.urls = null; n.src = moving; } }; // doch kein Standbild
  }
  n.src = frozen && still() ? frozen : moving;
  return n;
}
let wasStill = false;
function swapEmotes() {
  if (wasStill === still()) return;
  wasStill = still();
  for (const m of messages) for (const n of m.node.querySelectorAll("img")) if (n.urls) n.src = n.urls[+wasStill];
  if (!$("picker").hidden) showEmotes();
}
const findExtra = (t, e) => [...extra[t].channel, ...extra[t].global].find((x) => x.id === e.id);
const emoteImg = (e) => emotePic(EXTRA_URL[e.t](e), { alt: e.code, title: e.code, loading: "lazy" });
function withEmotes(parts) {
  if (!codes.size) return parts;
  const out = [];
  for (const p of parts) {
    if (typeof p !== "string") { out.push(p); continue; }
    for (const w of p.split(/(\s+)/)) {
      const e = codes.get(w);
      if (!e) { if (w) out.push(w); continue; }
      const img = emoteImg(e), blank = typeof out.at(-1) === "string" && !out.at(-1).trim(), at = out.length - (blank ? 2 : 1);
      if (e.over && out[at] instanceof Element) { // liegt auf dem Emote davor
        const below = out[at];
        out.length = at;
        if (below.className === "stack") below.append(img);
        out.push(below.className === "stack" ? below : el("span", { class: "stack" }, below, img));
      } else out.push(img);
    }
  }
  return out;
}
function setEmotes(t, channel, global) {
  const tag = (e) => ({ ...e, t });
  Object.assign(extra[t], { channel: channel.map(tag), global: global.map(tag) });
  const all = Object.values(extra);
  codes = new Map([...all.flatMap((x) => x.global), ...all.flatMap((x) => x.channel)].map((e) => [e.code, e]));
  for (const m of messages) if (!m.system) m.node.querySelector(".body").replaceChildren(...withEmotes(m.parts));
  if (!$("picker").hidden) showEmotes();
  follow();
}
// Eigene Emotes der Plattformen, erst beim Oeffnen der Auswahl geladen. key merkt sich, fuer welchen Kanal.
const own = { twitch: { key: "", channel: [], global: [], text: "" }, kick: { key: "", channel: [], global: [], text: "" } };
async function loadOwn(p) {
  const r = rooms[p], o = own[p], key = r && (p === "twitch" ? r.id && state.users.twitch ? r.id : "" : r.name);
  if (!key) {
    Object.assign(o, { key: "", channel: [], global: [], text: !r ? "" : !state.users[p] ? tr("Für {0}-Emotes erst bei {1} anmelden (Einstellungen).", LABEL[p], LABEL[p]) : tr("Kanal ist noch nicht verbunden.") });
    return;
  }
  if (o.key === key) return;
  Object.assign(o, { key, channel: [], global: [], text: tr("Wird geladen") });
  try {
    const d = await api(p === "twitch" ? "/api/twitch/emotes?channel=" + key : "/api/kick/emotes?slug=" + encodeURIComponent(key));
    if (o.key === key) Object.assign(o, d, { text: "" });
  } catch (e) { if (o.key === key) Object.assign(o, { key: "", text: e.message }); }
  if (!$("picker").hidden) showEmotes();
  if (document.activeElement === $("text")) suggest();
}
function loadEmotes() { for (const t in EXTRA) loadExtra(t); }
async function loadExtra(t, tries = 0) {
  const x = extra[t], mine = ++x.load;
  if (!prefs[EXTRA[t]]) { if (x.channel.length || x.global.length) setEmotes(t, [], []); return; }
  try {
    const d = await api(`/api/extra?from=${t}&twitch=${rooms.twitch?.id || ""}&kick=${rooms.kick?.id || ""}`);
    if (mine === x.load) setEmotes(t, d.channel, d.global);
  } catch { if (mine === x.load && tries < 5) setTimeout(() => mine === x.load && loadExtra(t, tries + 1), 15000); }
}

/* Auswahl neben "Senden" */
const EMOJI = [..."😀😂🤣😅😊😍😘😎🤔😏😴😢😭😡🤯😱🥳🤡💀👀👋👍👎👏🙏💪🤝🔥❤💜💚💙🎉🎮🏆⭐✅❌❓❗"];
const EMOTE_URL = {
  twitch: (e) => ["default", "static"].map((x) => `https://static-cdn.jtvnw.net/emoticons/v2/${encodeURIComponent(e.id)}/${x}/dark/2.0`),
  kick: (e) => ["fullsize", "static"].map((x) => `https://files.kick.com/emotes/${encodeURIComponent(e.id)}/${x}`),
};
// Favoriten und zuletzt verwendete, gespeichert beim Server
let mine = null, mineTimer = 0;
const emoteKey = (e) => e.t + ":" + (e.id || e.code);
const isFav = (e) => mine.fav.some((x) => emoteKey(x) === emoteKey(e));
function saveMine() {
  state.emotes = mine;
  clearTimeout(mineTimer);
  mineTimer = setTimeout(() => api("/api/config", { emotes: mine }).catch((e) => toast(e.message, true)).finally(() => { mineTimer = 0; }), 500);
}
function toggleFav(e) {
  if (!isFav(e) && mine.fav.length >= 200) { toast(tr("Mehr als 200 Favoriten gehen nicht."), true); return; }
  mine = { ...mine, fav: isFav(e) ? mine.fav.filter((x) => emoteKey(x) !== emoteKey(e)) : [...mine.fav, e] };
  saveMine();
}
function used(e) {
  mine = { ...mine, recent: { ...mine.recent, [e.t]: [e, ...mine.recent[e.t].filter((x) => emoteKey(x) !== emoteKey(e))].slice(0, 12) } };
  saveMine();
}
// Kanal-Emotes von BetterTTV, FrankerFaceZ und 7TV gibt es nur beim jeweiligen Streamer.
const usable = (e) => e.t === "emoji" || (EXTRA[e.t] ? !!prefs[EXTRA[e.t]] && !!findExtra(e.t, e) : !!rooms[e.t]);
const TABS = { fav: tr("Favoriten"), twitch: "Twitch", kick: "Kick", bttv: "BetterTTV", ffz: "FrankerFaceZ", "7tv": "7TV", emoji: "Emojis" };
const SHORT = { fav: "★", bttv: "BTTV", ffz: "FFZ", emoji: "😀" };
const HINTS = {
  twitch: tr("Nachrichten mit Twitch-Emotes gehen nur an Twitch."),
  kick: tr("Nachrichten mit Kick-Emotes gehen nur an Kick."),
  ...Object.fromEntries(Object.keys(EXTRA).map((t) => [t, tr("Das Bild sieht nur, wer {0} oder MultiChat nutzt. Für andere steht dort der Name.", TABS[t])])),
};
let emoteTab = "";
function showEmotes() {
  const q = $("emote-search").value.trim().toLowerCase();
  const tabs = Object.keys(TABS).filter((t) => t === "emoji" || t === "fav" || (EXTRA[t] ? prefs[EXTRA[t]] : rooms[t]));
  if (!tabs.includes(emoteTab)) emoteTab = mine.fav.length ? "fav" : tabs[1];
  $("emote-tabs").replaceChildren(...tabs.map((t) => {
    const b = el("button", { type: "button", class: t, title: TABS[t], onclick: () => { emoteTab = t; $("emote-search").value = ""; showEmotes(); $("emote-list").scrollTop = 0; } },
      EMOTES.includes(t) ? logo(t) : null, SHORT[t] || TABS[t]);
    if (SHORT[t]) b.setAttribute("aria-label", TABS[t]);
    b.setAttribute("role", "tab"); b.setAttribute("aria-selected", !q && t === emoteTab);
    return b;
  }));
  const button = (t, x) => {
    const e = { t, id: x.id || "", code: x.code, lock: x.lock || "" }, ok = usable(e);
    const title = e.code + (e.lock ? ` (${tr(e.lock)})` : "") + (ok ? "" : tr(" (gibt es bei diesem Streamer nicht)"));
    const pic = t === "emoji" ? e.code : EXTRA[t] ? emoteImg(findExtra(t, e) || e) : emotePic(EMOTE_URL[t](e), { alt: e.code, loading: "lazy" });
    const b = el("button", { type: "button", class: "emote", title, disabled: !ok, onclick: () => insertEmote(t, e) }, pic);
    b.setAttribute("aria-label", title);
    const star = el("button", { type: "button", class: "star", tabIndex: -1 }, "★");
    const cell = el("div", { class: "cell" + (e.lock ? " locked" : "") }, b, star);
    const mark = () => { const on = isFav(e); cell.classList.toggle("fav", on); star.title = on ? tr("Aus Favoriten entfernen") : tr("Zu Favoriten"); star.setAttribute("aria-label", `${e.code}: ${star.title}`); };
    const flip = () => { toggleFav(e); if (emoteTab === "fav" && !q) showEmotes(); else for (const c of document.querySelectorAll("#emote-list .cell")) c.mark(); };
    cell.mark = mark; mark();
    star.onclick = flip;
    cell.oncontextmenu = (ev) => { ev.preventDefault(); flip(); };
    return cell;
  };
  const group = (t, title, list, cls = "") => {
    const found = q ? list.filter((e) => e.code.toLowerCase().includes(q)) : list;
    return found.length ? [el("h2", {}, title), el("div", { class: "grid" + cls }, ...found.map((e) => button(t, e)))] : [];
  };
  const recent = (t) => q ? [] : group(t, tr("Zuletzt verwendet"), mine.recent[t].filter(usable).slice(0, 7), " row");
  const streamer = state.streamers.find((x) => x.id === state.active)?.name || tr("Kanal");
  const body = (q ? tabs : [emoteTab]).flatMap((t) => { // Suche geht ueber alle Kategorien
    if (t === "fav") return q ? [] : mine.fav.length ? Object.keys(TABS).flatMap((k) => group(k, TABS[k], mine.fav.filter((e) => e.t === k)))
      : [el("p", { class: "empty" }, tr("Noch keine Favoriten. Fahr mit der Maus über ein Emote und klick auf den Stern, oder klick es mit der rechten Maustaste an."))];
    if (t === "emoji") return q ? [] : [...recent(t), ...group(t, tr("Alle Emojis"), EMOJI.map((code) => ({ code })))];
    const src = extra[t] || own[t], pre = q ? TABS[t] + ": " : "";
    return [...recent(t), ...group(t, pre + tr("Von {0}", streamer), src.channel), ...group(t, pre + tr("Für alle"), src.global),
      ...(!q && src.text ? [el("p", { class: "empty" }, src.text)] : [])];
  });
  $("emote-list").replaceChildren(...(body.length ? body : [el("p", { class: "empty" }, tr("Kein Emote gefunden."))]));
  const locked = own[emoteTab]?.channel.some((e) => e.lock) ? tr(" Gelber Punkt: nur mit Abo, Follow oder Bits.") : "";
  $("emote-hint").textContent = q ? "" : (HINTS[emoteTab] || "") + locked;
  $("emote-hint").hidden = !$("emote-hint").textContent;
}

/* Emotes einer Plattform binden die Nachricht an diese Plattform. picked: Name -> {p, send} */
const picked = new Map();
let wanted = "both"; // selbst gewaehltes Ziel, gilt wieder, sobald nichts mehr bindet
const words = (text) => text.split(/(\s+)/);
const emotePlatform = () => words($("text").value).map((w) => picked.get(w)?.p).find(Boolean) || "";
function showTarget() {
  const t = $("target"), p = emotePlatform(), force = reply?.platform || p;
  t.value = force || wanted;
  if (t.selectedIndex < 0) t.selectedIndex = 0;
  t.disabled = !!force;
  t.title = p ? tr("Enthält ein {0}-Emote, geht deshalb nur an {1}", LABEL[p], LABEL[p]) : "";
  // Senden in der Farbe der Plattform. Hat der Streamer nur eine, geht auch "An beide" nur dorthin.
  const one = WRITE.filter((x) => rooms[x] && (t.value === "both" || t.value === x));
  $("send").className = "primary icon " + (one.length === 1 ? one[0] : "");
}
$("target").onchange = () => { wanted = $("target").value; showTarget(); };
$("text").addEventListener("input", () => { showTarget(); suggest(); });
function insertEmote(tab, e) {
  const t = $("text"), a = t.value.slice(0, t.selectionStart), b = t.value.slice(t.selectionEnd), code = e.code;
  const p = EMOTES.includes(tab) ? tab : "", bound = reply?.platform || emotePlatform();
  if (p && bound && bound !== p) { toast(reply ? tr("Die Antwort geht an {0}, dort gibt es keine {1}-Emotes.", LABEL[bound], LABEL[p]) : tr("Twitch- und Kick-Emotes gehen nicht zusammen in eine Nachricht."), true); return; }
  const add = (a && !/\s$/.test(a) ? " " : "") + code + (/^\s/.test(b) ? "" : " ");
  if ((a + add + b).length > t.maxLength) { toast(tr("Die Nachricht ist schon zu lang."), true); return; }
  if (p) picked.set(code, { p, send: p === "kick" ? `[emote:${e.id}:${code}]` : code });
  else if (!words(t.value).includes(code)) picked.delete(code); // gleicher Name, diesmal von BetterTTV, FrankerFaceZ oder 7TV
  t.value = a + add + b;
  t.focus();
  t.setSelectionRange((a + add).length, (a + add).length);
  showTarget();
  used(e); // die Zeile ordnet sich erst beim naechsten Oeffnen neu, damit beim Klicken nichts verrutscht
}
function openPicker(on) {
  $("picker").hidden = !on;
  $("emotes").setAttribute("aria-expanded", on);
  if (!on) return;
  $("emote-search").value = "";
  EMOTES.forEach(loadOwn);
  showEmotes();
  $("emote-list").scrollTop = 0; $("emote-search").focus();
}
$("emotes").onclick = () => openPicker($("picker").hidden);
$("emote-search").oninput = showEmotes;
document.addEventListener("pointerdown", (e) => { if (!$("picker").hidden && !e.target.closest("#picker, #composer")) openPicker(false); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("picker").hidden) { openPicker(false); $("text").focus(); } });

/* ---------- Auswahllisten in OBS ---------- */
// Der Browser in OBS ist aelter und kann die Liste eines Auswahlfelds nicht gestalten. Dort zeigt MultiChat eine
// eigene, die aussieht und sich bewegt wie in der App. Das Feld selbst bleibt ein normales <select>.
const ownLists = !CSS.supports("appearance", "base-select") && "popover" in HTMLElement.prototype;
let options = null; // offene Liste: { node, field, up }
function openOptions(field) {
  closeOptions();
  const pick = (value) => {
    closeOptions(true);
    if (field.value === value) return;
    field.value = value;
    for (const type of ["input", "change"]) field.dispatchEvent(new Event(type, { bubbles: true }));
  };
  const node = el("div", { class: "options" }, ...[...field.options].map((o) => {
    const b = el("button", { type: "button", onclick: () => pick(o.value) }, o.textContent);
    b.setAttribute("role", "option"); b.setAttribute("aria-selected", o.selected);
    return b;
  }));
  node.popover = "manual"; node.setAttribute("role", "listbox");
  document.body.append(node);
  node.showPopover();
  const r = field.getBoundingClientRect(), below = innerHeight - r.bottom - 10, above = r.top - 10;
  const up = node.offsetHeight > below && above > below;
  node.style.maxHeight = (up ? above : below) + "px";
  node.style.minWidth = r.width + "px";
  node.style.left = Math.max(4, Math.min(r.left, innerWidth - node.offsetWidth - 4)) + "px";
  node.style.top = (up ? r.top - node.offsetHeight - 4 : r.bottom + 4) + "px";
  options = { node, field, up };
  if (moves("lists")) node.animate(roll(up), { duration: 260 * pace, easing: "cubic-bezier(.3, .6, .25, 1)" });
  (node.querySelector("[aria-selected=true]") || node.firstChild)?.focus();
}
const roll = (up) => [{ clipPath: up ? "inset(100% -40px -40px -40px)" : "inset(-40px -40px 100% -40px)", translate: `0 ${up ? 14 : -14}px` }, { clipPath: "inset(-40px)", translate: "0 0" }];
function closeOptions(focus) {
  if (!options) return;
  const { node, field, up } = options;
  options = null;
  if (focus) field.focus();
  if (!moves("lists") || document.hidden) return node.remove();
  node.inert = true;
  node.animate(roll(up), { duration: 200 * pace, easing: "ease-in", direction: "reverse", fill: "forwards" }).onfinish = () => node.remove();
}
if (ownLists) {
  const field = (e) => !document.body.classList.contains("linux") && e.target.closest?.("select:not(:disabled)");
  addEventListener("mousedown", (e) => {
    const s = field(e), was = options?.field;
    if (options && !options.node.contains(e.target)) closeOptions();
    if (!s || e.button) return;
    e.preventDefault(); // sonst kommt die Liste des Systems
    s.focus();
    if (was !== s) openOptions(s);
  }, true);
  addEventListener("keydown", (e) => {
    if (!options) {
      const s = field(e);
      if (s && ([" ", "Enter", "F4"].includes(e.key) || e.altKey && ["ArrowDown", "ArrowUp"].includes(e.key))) { e.preventDefault(); openOptions(s); }
      return;
    }
    const all = [...options.node.children], at = all.indexOf(document.activeElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to !== undefined) all[Math.max(0, Math.min(to, all.length - 1))].focus();
    else if (e.key === "Escape" || e.key === "Tab") closeOptions(true);
    else return; // Eingabe und Leertaste druecken den Knopf
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  addEventListener("resize", () => closeOptions());
  addEventListener("blur", () => closeOptions());
  addEventListener("scroll", (e) => { if (options && e.target !== log && !options.node.contains(e.target)) closeOptions(); }, true);
}

/* ---------- Seitenleiste ---------- */
let dragging = false;
function showSide() {
  // Ein geoeffnetes Profil holt die ausgeblendete Leiste zurueck, solange es offen ist.
  // Ohne Mod-Modus stuende in der Leiste nur Mod-Werkzeug, dann gibt es sie nur fuer Profile.
  const hidden = VIEW === "chat" ? (DOCK || prefs.side_hidden || !prefs.mod) && !card : VIEW !== "mod", // im Dock nur fuer Profile
    b = $("toggle-side"), mod = $("modmode");
  document.body.classList.toggle("nomod", !prefs.mod);
  foldHead(prefs.head_hidden);
  $("fold").setAttribute("aria-expanded", !prefs.head_hidden);
  $("fold").title = prefs.head_hidden ? tr("Obere Leiste einblenden") : tr("Obere Leiste ausblenden");
  $("fold").setAttribute("aria-label", $("fold").title);
  placeSearch();
  b.hidden = !prefs.mod || DOCK;
  mod.setAttribute("aria-pressed", prefs.mod);
  mod.title = prefs.mod ? tr("Mod-Modus ist an. Klick blendet alle Mod-Werkzeuge aus") : tr("Mod-Modus ist aus. Klick blendet die Mod-Werkzeuge ein");
  mod.setAttribute("aria-label", tr("Mod-Modus"));
  $("modtext").textContent = prefs.mod ? tr("Mod an") : tr("Mod aus");
  // Bleibt neben dem Griff, wenn die obere Leiste eingeklappt ist
  $("fold-mod").querySelector("b").textContent = $("modtext").textContent;
  $("fold-mod").setAttribute("aria-pressed", prefs.mod);
  $("fold-mod").title = mod.title;
  const main = document.querySelector("main");
  if (main.dataset.side !== sideAt()) { sideRun?.finish(); sideFull = null; main.dataset.side = sideAt(); } // bleibt nicht halb auf dem alten Weg
  if (!dragging) { setSide(prefs.side_width); setSideHeight(prefs.side_height); }
  foldSide(hidden);
  placeSearch();
  $("resizer").setAttribute("aria-orientation", flat() ? "horizontal" : "vertical");
  b.setAttribute("aria-expanded", !hidden);
  b.title = hidden ? tr("Seitenleiste einblenden") : tr("Seitenleiste ausblenden");
  b.setAttribute("aria-label", b.title);
  b.title = tr("{0}. Ziehen setzt sie an eine andere Kante", b.title);
}
// In schmalen Fenstern liegt die Leiste unter dem Chat, dann zaehlt ihre Hoehe in Prozent.
const stacked = matchMedia("(max-width: 760px)");
// An welcher Kante die Leiste wirklich liegt: links und rechts ist im schmalen Fenster kein Platz. Im OBS-Dock zeigt sie nur Profile.
const sideAt = () => { const want = DOCK ? "right" : prefs.side_pos; return stacked.matches && want !== "top" ? "bottom" : want; };
const flat = () => ["top", "bottom"].includes(sideAt());
stacked.addEventListener("change", () => { showSide(); placeCounts(); });
function setSideHeight(percent) {
  const v = Math.round(Math.max(12, Math.min(percent, 80)) * 10) / 10;
  document.documentElement.style.setProperty("--sideh", v + "%");
  return v;
}
function setSide(px) {
  const w = Math.round(Math.max(220, Math.min(px, innerWidth * 0.65)));
  document.documentElement.style.setProperty("--side", w + "px");
  return w;
}
// Das Dock merkt sich Aufteilung, Streamer, Mod-Ansicht und Design selbst. Alles andere teilt es mit der App.
const DOCK_LOOK = ["theme", "accent", "name_colors", "zebra", "font", "frost", "tint", "anim", "anim_off", "anim_speed"];
const dockPrefs = { streamer: null, mod: null, head_hidden: false, side_hidden: true, side_width: 320, side_height: 35, chat_pos: "bottom", video: "", video_h: 42, video_w: 65,
  ...Object.fromEntries(DOCK_LOOK.map((k) => [k, null])) };
if (DOCK) document.body.classList.add("dock");
if (DOCK && !STREAM) { try { Object.assign(dockPrefs, JSON.parse(localStorage.dock || "{}")); } catch { /* Vorgaben bleiben */ } }
// Die anderen Docks folgen dem Chat-Dock, wenn dort Streamer oder Design wechseln
if (DOCK && !STREAM) addEventListener("storage", async (e) => {
  if (e.key !== "dock" || !e.newValue) return;
  try { Object.assign(dockPrefs, JSON.parse(e.newValue)); applyState(await api("/api/status")); } catch { /* beim naechsten Abgleich */ }
});
function saveDock() {
  if (STREAM) return; // dort steht alles in den Einstellungen der Quelle
  try { localStorage.dock = JSON.stringify(dockPrefs); } catch { /* gilt dann bis zum Neustart */ }
}
// Setzt im Dock den eigenen Streamer ein. Beim ersten Mal uebernimmt es den Stand der App.
function dockView(s) {
  if (!DOCK) return s;
  const was = JSON.stringify(dockPrefs);
  if (STREAM) { lastStatus = s; dockPrefs.streamer = streamOpts.streamer || s.active; }
  dockPrefs.mod ??= s.prefs.mod;
  for (const k of DOCK_LOOK) dockPrefs[k] ??= s.prefs[k];
  dockPrefs.anim ??= !lessMotion.matches;
  if (!STREAM && !s.streamers.some((x) => x.id === dockPrefs.streamer)) dockPrefs.streamer = s.active;
  if (JSON.stringify(dockPrefs) !== was) saveDock();
  const mine = s.streamers.find((x) => x.id === dockPrefs.streamer) || {};
  return { ...s, active: mine.id ?? null, channels: Object.fromEntries(PLATFORMS.map((p) => [p, mine[p] || ""])) };
}
function sendConfig(change) {
  if (DOCK) {
    change = { ...change };
    for (const k of Object.keys(dockPrefs)) if (k in change) { dockPrefs[k] = change[k]; delete change[k]; }
    saveDock();
    if (!Object.keys(change).length) return { ...state };
  }
  return api("/api/config", change);
}
async function savePrefs(change) {
  Object.assign(prefs, change);
  if (!DOCK) state.prefs = { ...state.prefs, ...change };
  showSide(); showLayout();
  try { await sendConfig(change); } catch (e) { toast(e.message, true); }
}
/* Quelle fuer den Stream (?obs=stream&...): Was sie zeigt, steht in der Adresse. Aendert man es in OBS, meldet das Plugin
   die neuen Werte als Ereignis "multichat", so bleibt der Chat dabei stehen. */
let streamOpts = {}, lastStatus = null;
function readStream() {
  const q = new URLSearchParams(location.search), on = (k) => q.get(k) === "1", hex = (k, or) => /^[0-9a-f]{6}$/i.test(q.get(k)) ? "#" + q.get(k) : or;
  const num = (k, or, low, high) => q.get(k) ? Math.min(high, Math.max(low, +q.get(k) || 0)) : or;
  streamOpts = { streamer: q.get("streamer") || "", events: on("events"), insults: q.get("insults") !== "0", commands: on("commands"), fade: num("fade", 0, 0, 3600), demo: on("demo"),
    users: listOf(q.get("users") || "").map((x) => x.replace(/^@/, "")),
    mode: q.get("mode") || "sum", word: q.get("word") || "", short: on("short"), idle: on("idle"), only: PLATFORMS.filter((p) => on(p)) };
  // Nichts von dem, was nur fuer Mods gedacht ist: keine Markierungen, keine Warnungen
  Object.assign(dockPrefs, { mod: false, theme: "dark", accent: "#a970ff", zebra: false, frost: 0, tint: 100, name_colors: on("names"), font: num("size", 24, 8, 100),
    anim: on("anim"), anim_off: "mod", anim_speed: "normal", words: "", people: "", mentions: false, insults: false, hover: false, stats: false, stream: false, ram: 0 });
  for (const k of ["icons", "time", "badges", "outline"]) document.body.classList.toggle("no-" + k, !on(k));
  document.body.style.setProperty("--ink", hex("color", "#ffffff"));
  document.body.style.setProperty("--back", hex("back", "#000000") + Math.round(num("opacity", 0, 0, 100) * 2.55).toString(16).padStart(2, "0"));
}
// Ein Text mit Sternchen statt Beleidigungen. Erst jedes Wort fuer sich, dann Ausdruecke aus mehreren Woertern und
// auseinandergeschriebene: Es verschwindet immer das kuerzeste Stueck, das die Erkennung noch findet.
function censor(parts) {
  const out = parts.map((p) => typeof p === "string" ? p.split(/(\s+)/) : p), words = [];
  out.forEach((p, i) => { if (Array.isArray(p)) p.forEach((w, k) => { if (w.trim()) words.push([p, k]); }); });
  const text = (from, n) => words.slice(from, from + n).map(([p, k]) => p[k]).join(" "), bad = (t) => insultIn({ parts: [t] });
  const hide = (from, n) => { for (const [p, k] of words.slice(from, from + n)) p[k] = "*".repeat(Math.min(12, [...p[k]].length)); };
  for (let i = 0; i < words.length; i++) if (bad(text(i, 1))) hide(i, 1);
  for (let left = 20; bad(text(0, words.length)); left--) {
    let found = false;
    for (let n = 2; n <= Math.min(words.length, 12) && !found && left > 0; n++)
      for (let i = 0; i + n <= words.length && !found; i++) if (bad(text(i, n))) {
        // Buchstabe fuer Buchstabe geschrieben: auch den Rest des Wortes nehmen
        let from = i, to = i + n;
        const single = (k) => words[k] && [...words[k][0][words[k][1]]].length === 1;
        if (single(from)) while (single(from - 1)) from--;
        if (single(to - 1)) while (single(to)) to++;
        hide(from, to - from); found = true;
      }
    if (!found) { hide(0, words.length); break; }
  }
  return out.map((p) => Array.isArray(p) ? p.join("") : p);
}
function clean(m) {
  m.raw ??= { parts: m.parts, name: m.name || "", text: m.text };
  const { parts, name, text } = m.raw, on = streamOpts.insults;
  m.name = on ? censor([name])[0] : name;
  if (m.system) m.text = on ? censor([text])[0] : text; else m.parts = on ? censor(parts) : parts;
}
let held = []; // kommt, sobald die Liste der Beleidigungen da ist, vorher ginge etwas ungeprueft auf den Stream
async function needInsults() {
  while (!insults) { await loadInsults(); if (!insults) await wait(3000); }
  const all = held; held = [];
  all.forEach(push);
}
function forStream(m) {
  if (COUNTER) return false;
  if (m.system && !m.event || m.event && m.system && !streamOpts.events) return false;
  if (streamOpts.commands && !m.system && /^!\S/.test(m.text)) return false;
  if (streamOpts.fade && !m.demo && Date.now() - m.time > streamOpts.fade * 1000) return false;
  if (streamOpts.insults && !insults) { held.push(m); if (held.length > 200) held.shift(); return false; }
  if (!streamOpts.events) m.event = m.label = "";
  clean(m);
  return true;
}
function fadeOut(m) {
  clearTimeout(m.fading);
  if (!streamOpts.fade || m.demo) return;
  m.fading = setTimeout(async () => {
    await m.node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500 }).finished.catch(() => {});
    takeOut(m);
  }, Math.max(0, m.time + streamOpts.fade * 1000 - Date.now()));
}
function takeOut(m) {
  const at = messages.indexOf(m);
  if (at < 0) return;
  messages.splice(at, 1); byId.delete(m.platform + m.id); m.node.remove();
}
// Quelle "Zuschauer": Summe, einzeln je Plattform oder beides. Gezaehlt wird nur, was sicher bekannt ist.
function eye() {
  const ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg"), d = document.createElementNS(ns, "path");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "logo eye"); s.setAttribute("aria-hidden", "true");
  d.setAttribute("fill-rule", "evenodd");
  d.setAttribute("d", "M12 4C6.5 4 2.3 7.6.5 12c1.8 4.4 6 8 11.5 8s9.7-3.6 11.5-8C21.7 7.6 17.5 4 12 4Zm0 13a5 5 0 1 1 0-10 5 5 0 0 1 0 10Zm0-2a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z");
  s.append(d);
  return s;
}
const viewersBox = COUNTER && el("div", { id: "viewers" });
function showViewers() {
  const o = streamOpts, sample = { twitch: 1234, kick: 567, youtube: 89, tiktok: 45 };
  const seen = o.only.filter((p) => o.demo || rooms[p]).map((p) => [p, o.demo ? sample[p] : viewsOf(p)]);
  const known = seen.filter(([, n]) => n >= 0), sum = known.reduce((all, [, n]) => all + n, 0);
  const text = (n) => o.short ? short(n) : n.toLocaleString(LANG);
  viewersBox.className = "at-" + (/^(center|right)$/.exec(new URLSearchParams(location.search).get("align"))?.[0] || "left");
  viewersBox.hidden = !known.length && !o.idle;
  // Live, aber ohne bekannte Zahl: lieber ein Strich als eine falsche Null
  const total = el("b", {}, eye(), known.length || !seen.some(([, n]) => n === -1) ? text(sum) : "–");
  const each = known.map(([p, n]) => el("span", { class: "one " + p }, logo(p), text(n)));
  viewersBox.replaceChildren(...(o.mode === "each" && each.length ? each : o.mode === "both" ? [total, ...each] : [total]), ...(o.word ? [el("span", { class: "word" }, o.word)] : []));
}
function showSamples() {
  if (COUNTER) return showViewers();
  for (const m of messages.filter((x) => x.demo)) takeOut(m);
  held = held.filter((m) => !m.demo);
  if (!streamOpts.demo) return;
  const say = (platform, name, color, text, more) => push({ room: { platform }, demo: true, id: "", userId: "", name, color, badges: [], time: Date.now(), text, parts: [text], ...more });
  say("twitch", "LunaFlux", "#ff7ac6", tr("Hallo zusammen, endlich live!"), { badges: ["Sub"] });
  say("kick", "ModMax", "#53fc18", tr("Willkommen im Stream"), { badges: ["Mod"] });
  say("youtube", "Tim K.", "", tr("So sieht der Chat im Stream aus."));
  push({ room: { platform: "twitch" }, demo: true, system: true, name: "", time: Date.now(), text: tr("PixelPia hat abonniert"), ...subs(1) });
  say("tiktok", "nora.x", "", "🔥🔥🔥");
}
function changeStream() {
  readStream();
  for (const m of messages.filter((x) => !x.demo)) {
    if (streamOpts.insults && !insults) { takeOut(m); if (m.raw) Object.assign(m, m.raw); held.push(m); continue; }
    clean(m); fadeOut(m); m.node.hidden = !matches(m);
    if (m.system) continue;
    m.node.querySelector(".body").replaceChildren(...withEmotes(m.parts));
    m.node.querySelector(".name").textContent = m.name;
  }
  if (streamOpts.insults && !COUNTER) needInsults(); else { const all = held; held = []; all.forEach(push); }
  showSamples();
  if (lastStatus) applyState(lastStatus);
  follow();
}
if (STREAM) {
  MAX.fill(80); HARD_MAX.fill(120); // mehr passt nicht ins Bild
  readStream();
  if (COUNTER) document.body.prepend(viewersBox); else if (streamOpts.insults) needInsults();
  addEventListener("multichat", (e) => { history.replaceState(null, "", "?obs=" + e.detail.query); changeStream(); });
}
const searchbar = document.querySelector(".searchbar");
// Bei eingeklappter Leiste stehen die Live-Zahlen in der Titelleiste, im schmalen Fenster, im Vollbild und
// im OBS-Dock neben dem Griff.
function placeCounts() {
  const c = $("counts"), bar = $("titlebar"), up = !bar.hidden && !stacked.matches && !document.body.classList.contains("full");
  if (up && c.parentNode !== bar) bar.querySelector("span").after(c);
  else if (!up && c.parentNode !== $("foldline")) $("foldline").prepend(c);
  placeSearch();
}
// Worauf liegt der Pfeil der eingeklappten Leiste, auf dem Chat, dem Video oder auf beidem? Danach richtet sich, wer ihm Platz macht.
const area = document.querySelector("main");
function placeArrow() {
  const side = area.dataset.side, b = $("toggle-side").getBoundingClientRect(), m = document.querySelector(".chat").getBoundingClientRect(), tall = side === "left" || side === "right";
  const on = (e) => {
    const r = e.getBoundingClientRect();
    if (!b.width || !r.width || !area.classList.contains("noside") || Math.abs(r[side] - m[side]) > 3) return false;
    return tall ? r.top < b.bottom && r.bottom > b.top : r.left < b.right && r.right > b.left;
  };
  area.classList.toggle("arrow-chat", on(document.querySelector(".chatcol")));
  area.classList.toggle("arrow-video", on($("player")));
  document.body.classList.toggle("arrow-top", b.width > 0 && side === "top" && area.classList.contains("noside"));
  area.classList.toggle("arrow-search", tall && on(searchbar)); // bei hohem Video sitzt er genau neben der Suche
}
function placeSearch() {
  placeArrow();
  const s = searchbar.getBoundingClientRect(), a = $("fold").getBoundingClientRect(), m = $("fold-mod").getBoundingClientRect(), b = $("toggle-side").getBoundingClientRect();
  const right = Math.max(a.right, m.right, area.dataset.side === "top" && area.classList.contains("noside") ? b.right : 0); // der Pfeil haengt dann daneben
  const c = $("counts").getBoundingClientRect(), beside = c.width > 0 && $("counts").parentNode === $("foldline");
  searchbar.classList.toggle("under", s.top < a.bottom && s.left < right + 8 && s.right > (beside ? c.left : a.left) - 8);
  searchbar.classList.toggle("tall", beside && c.height > 18);
  // Liegt darunter nicht die Suche, sondern das Video, brauchen die Zahlen einen Hintergrund
  $("counts").classList.toggle("float", beside && !(s.top < a.bottom && s.left <= c.left && s.right >= c.right));
}
new ResizeObserver(placeSearch).observe(document.querySelector(".chatcol"));
new ResizeObserver(placeSearch).observe($("foldline"));
new ResizeObserver(placeSearch).observe($("counts")); // eine Zahl mehr kann eine zweite Zeile bedeuten
// Faehrt die Seitenleiste herein oder hinaus, der Chat daneben (schmal: darueber) gibt den Platz mit frei.
// Der Chat bricht dabei nur einmal um, gleich zu Beginn auf die Breite am Ende. In jedem Bild neu waere bei
// 600 Nachrichten viel zu langsam.
// Startet eine Bewegung erst, wenn ihr erstes Bild gezeichnet ist. Das kostet mit vollem Chat oder Video am meisten
// Zeit, sonst waere die halbe Strecke schon vorbei, bevor man etwas sieht.
function soften(run) {
  run.pause();
  requestAnimationFrame(() => requestAnimationFrame(() => { if (run.playState === "paused") run.play(); }));
  return run;
}
let sideRun = null, sideFull = null, sideShown = false;
function foldSide(hide) {
  const main = document.querySelector("main"), side = $("side"), was = main.classList.contains("noside"), first = !sideShown;
  sideShown = true; // beim Start steht alles gleich am Platz
  if (was === hide) return;
  const slide = !first && moves("bars") && !document.hidden;
  const prop = flat() ? "gridTemplateRows" : "gridTemplateColumns", size = flat() ? "height" : "width", before = ["left", "top"].includes(sideAt());
  // Trennlinie und Leiste, von innen nach aussen
  const tracks = () => { const all = getComputedStyle(main)[prop].split(" ").map(parseFloat); return before ? all.slice(0, -1).reverse() : all.slice(1); };
  const now = slide && (sideRun || !was) ? tracks() : [0, 0];
  if (hide && !sideRun) sideFull = now;
  sideRun?.cancel(); sideRun = null;
  const reset = () => { main.classList.remove("sliding"); side.style[size] = lines.style.width = ""; };
  reset();
  main.classList.toggle("noside", hide);
  if (!slide) return;
  if (!hide) sideFull = tracks();
  if (now.length < 2 || sideFull?.length !== 2) return;
  lines.style.width = lines.offsetWidth + "px";
  side.style[size] = sideFull[1] + "px"; // auch ihr Inhalt bricht unterwegs nicht um
  main.classList.add("sliding"); // haelt die Leiste sichtbar, bis sie draussen ist
  const at = ([a, b]) => ({ [prop]: before ? `${b}px ${a}px minmax(0px, 1fr)` : `minmax(0px, 1fr) ${a}px ${b}px` });
  const run = sideRun = soften(main.animate([at(now), at(hide ? [0, 0] : sideFull)], { duration: 260 * pace, easing: "cubic-bezier(.35, .05, .2, 1)" }));
  run.onfinish = () => { if (sideRun === run) { sideRun = null; reset(); } };
  follow(); // wie in foldHead
}
// Klappt die obere Leiste weg oder auf. Sie faehrt dabei nach oben hinaus, der Chat darunter waechst mit.
let headRun = null;
function foldHead(hide) {
  const body = document.body, head = document.querySelector("header"), was = body.classList.contains("nohead");
  if (was === hide) return;
  const slide = moves("bars") && !document.hidden && !body.classList.contains("tour");
  const from = headRun?.playState === "running" ? -parseFloat(getComputedStyle(head).marginTop) : was ? null : 0;
  const conns = $("conns").getBoundingClientRect();
  headRun?.cancel(); headRun = null;
  body.classList.toggle("nohead", hide);
  body.classList.toggle("sliding", slide); // haelt die Leiste sichtbar, bis sie draussen ist
  placeCounts();
  if (!slide) return;
  const height = head.offsetHeight, at = (up) => ({ "--up": `${up}px` }), time = { duration: 260 * pace, easing: "cubic-bezier(.35, .05, .2, 1)" };
  const run = headRun = head.animate([at(from ?? height), at(hide ? height : 0)], time);
  // Die Live-Zahlen wandern von ihrem Platz in der Leiste an den neuen
  const spot = $("counts").getBoundingClientRect();
  if (hide && from === 0 && spot.width) $("counts").animate([{ translate: `${conns.left - spot.left}px ${conns.top + (conns.height - spot.height) / 2 - spot.top}px`, opacity: 1 }, { translate: "0 0", opacity: 1 }], time);
  run.onfinish = () => { if (headRun === run) { headRun = null; body.classList.remove("sliding"); } };
  follow(); // gleich wieder ans Ende, sonst haelt der Chat das Messen oben fuer Hochscrollen und pausiert
}
$("fold").onclick = () => { openMenu(false); savePrefs({ head_hidden: !prefs.head_hidden }); };
$("modmode").onclick = $("fold-mod").onclick = () => savePrefs({ mod: !prefs.mod });
// Ein Griff wird fast durchsichtig, wenn man ihn fuenf Sekunden nicht braucht, und kommt wieder, sobald die Maus in seine Naehe kommt.
// Jeder fuer sich: Es weckt immer nur der, dem die Maus am naechsten ist.
const grips = ["toggle-side", "fold", "fold-mod"].map($), restTimers = new Map();
let lookedAt = 0;
function wakeGrip(b) {
  b.classList.remove("resting");
  clearTimeout(restTimers.get(b));
  restTimers.set(b, setTimeout(() => b.classList.add("resting"), 5000));
}
addEventListener("pointermove", (e) => {
  if (performance.now() - lookedAt < 80) return;
  lookedAt = performance.now();
  let best = null, least = 70;
  for (const b of grips) {
    const r = b.getBoundingClientRect(), away = r.width ? Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)) : 1e9;
    if (away < least) { best = b; least = away; }
  }
  if (best) wakeGrip(best);
}, { passive: true });
for (const b of grips) { b.addEventListener("pointerenter", () => wakeGrip(b)); wakeGrip(b); }
// Der unsichtbare Bereich um einen Griff (style.css, .resting) weckt ihn nur, ein Klick dort drueckt ihn nicht
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("#toggle-side, #fold, #fold-mod"), r = b?.getBoundingClientRect();
  if (r && e.detail && (e.clientX < r.left - 1 || e.clientX > r.right + 1 || e.clientY < r.top - 1 || e.clientY > r.bottom + 1)) { e.preventDefault(); e.stopPropagation(); }
}, true);
// Die Leiste am Pfeil an eine andere Kante ziehen, wie ein Dock in OBS
{
  const b = $("toggle-side"), area = document.querySelector("main");
  let from = null, zone = null, to = "";
  const stop = () => { from = null; to = ""; zone?.remove(); zone = null; document.body.classList.remove("docking", "resizing"); };
  b.onpointerdown = (e) => { if (!e.button && !DOCK) { from = [e.clientX, e.clientY]; b.setPointerCapture(e.pointerId); } };
  b.onpointermove = (e) => {
    if (!from || !zone && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 12) return;
    if (!zone) { zone = el("div", { id: "dropzone" }); document.body.append(zone); document.body.classList.add("docking", "resizing"); }
    const r = area.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    const gaps = { ...(stacked.matches ? {} : { right: 1 - x, left: x }), bottom: 1 - y, top: y };
    to = Object.keys(gaps).reduce((a, k) => gaps[k] < gaps[a] ? k : a);
    const w = Math.min(prefs.side_width, r.width * .65), h = r.height * prefs.side_height / 100, tall = to === "left" || to === "right";
    Object.assign(zone.style, { left: (to === "right" ? r.right - w : r.left) + "px", top: (to === "bottom" ? r.bottom - h : r.top) + "px", width: (tall ? w : r.width) + "px", height: (tall ? r.height : h) + "px" });
  };
  b.onpointerup = () => {
    const target = to;
    if (!zone) { from = null; return; }
    b.dataset.moved = "1"; setTimeout(() => delete b.dataset.moved); // der Klick danach klappt nicht auch noch ein
    stop();
    savePrefs({ side_pos: target, side_hidden: false });
  };
  b.onpointercancel = b.onlostpointercapture = stop;
  addEventListener("keydown", (e) => { if (e.key === "Escape" && zone) { e.preventDefault(); e.stopPropagation(); b.dataset.moved = "1"; stop(); setTimeout(() => delete b.dataset.moved, 1000); } }, true);
}
$("toggle-side").onclick = () => {
  if ($("toggle-side").dataset.moved) return;
  const visible = !document.querySelector("main").classList.contains("noside");
  if (visible && card) closeCard();
  savePrefs({ side_hidden: visible });
};
{
  const r = $("resizer"), area = document.querySelector("main");
  let key = "side_width", value = 320, offset = 0, way = 1; // way: -1, wenn die Leiste links oder oben liegt
  r.onpointerdown = (e) => {
    if (e.button) return;
    e.preventDefault();
    r.setPointerCapture(e.pointerId);
    dragging = true; r.classList.add("drag"); document.body.classList.add("resizing");
    key = flat() ? "side_height" : "side_width";
    way = ["left", "top"].includes(sideAt()) ? -1 : 1;
    value = prefs[key];
    offset = flat() ? way * e.clientY + $("side").offsetHeight : way * e.clientX + $("side").offsetWidth;
  };
  r.onpointermove = (e) => {
    if (dragging) value = key === "side_height" ? setSideHeight((offset - way * e.clientY) / area.offsetHeight * 100) : setSide(offset - way * e.clientX);
  };
  r.onlostpointercapture = () => {
    if (!dragging) return;
    dragging = false; r.classList.remove("drag"); document.body.classList.remove("resizing");
    if (value !== prefs[key]) savePrefs({ [key]: value });
  };
  r.ondblclick = () => savePrefs(flat() ? { side_height: 35 } : { side_width: 320 });
  r.onkeydown = (e) => {
    const step = (flat() ? { ArrowUp: 3, ArrowDown: -3 } : { ArrowLeft: 20, ArrowRight: -20 })[e.key] * (["left", "top"].includes(sideAt()) ? -1 : 1);
    if (!step) return;
    e.preventDefault();
    savePrefs(flat() ? { side_height: setSideHeight(prefs.side_height + step) } : { side_width: setSide($("side").offsetWidth + step) });
  };
}

/* ---------- Schreiben ---------- */
function setReply(m) {
  reply = m;
  showTarget();
  $("replying").hidden = false;
  $("replying").replaceChildren(tr("Antwort an {0} ({1}) ", m.name, LABEL[m.platform]), el("button", { type: "button", onclick: clearReply }, tr("Abbrechen")));
  $("text").focus();
}
function clearReply() { reply = null; showTarget(); $("replying").hidden = true; }

$("composer").onsubmit = async (e) => {
  e.preventDefault();
  const text = $("text").value.trim(), t = $("target").value, bound = emotePlatform();
  closeHints();
  if (text.startsWith("/")) { remember(text); runCommand(text); return; }
  if (bound && reply && reply.platform !== bound) { toast(tr("Die Antwort geht an {0}, die Nachricht enthält aber ein {1}-Emote.", LABEL[reply.platform], LABEL[bound]), true); return; }
  const content = words(text).map((w) => picked.get(w)?.send ?? w).join("");
  if (!text) return;
  const to = (t === "both" ? WRITE : [t]).map((p) => rooms[p]).filter(Boolean);
  const out = to.filter((r) => !state.users[r.platform] || !r.id);
  if (out.length || !to.length) { toast(tr("Nicht gesendet: {0} nicht angemeldet oder verbunden.", out.map((r) => LABEL[r.platform]).join(tr(" und ")) || tr("Kein Kanal")), true); return; }
  if (content.length > 500) { toast(tr("Mit den Emotes ist die Nachricht zu lang."), true); return; }
  // YouTube kennt keine Antworten, dort steht der Name davor.
  const textFor = (r) => r.platform === "youtube" && reply ? `@${reply.name} ${content}` : content;
  if (to.some((r) => r.platform === "youtube" && textFor(r).length > 200)) { toast(tr("YouTube erlaubt höchstens 200 Zeichen"), true); return; }
  const replyId = reply?.id, sends = to.map((r) => ({ platform: r.platform, action: "send", channel: r.id, text: textFor(r), reply: replyId }));
  openPicker(false);
  remember(text);
  $("text").value = "";
  const res = await Promise.allSettled(sends.map((x) => api("/api/mod", x)));
  const bad = res.filter((r) => r.status === "rejected");
  bad.forEach((r) => toast(r.reason.message, true));
  if (bad.length === to.length) { if (!$("text").value) $("text").value = text; showTarget(); return; }
  if (!$("text").value) picked.clear();
  clearReply();
};

/* ---------- Vorschlaege beim Tippen: Emotes, Namen und Befehle ---------- */
let hints = null; // offene Liste: { list, at, from, to, moved }, moved: mit den Pfeiltasten ausgewaehlt
let ownAsked = "", ownTime = 0, named = null; // named: Nutzer, den man aus der Liste genommen hat
function closeHints() { hints = null; $("suggest").hidden = true; $("text").removeAttribute("aria-activedescendant"); }
function askOwn() {
  const key = [rooms.twitch?.id, rooms.kick?.name, state.users.twitch, state.users.kick].join();
  if (key === ownAsked && Date.now() - ownTime < 60000) return;
  ownAsked = key; ownTime = Date.now();
  EMOTES.forEach(loadOwn);
}
$("text").addEventListener("focus", () => { if (prefs.suggest) askOwn(); });
// Emotes, die mit dem getippten Wort anfangen. Zuerst zuletzt benutzte und Favoriten, gesperrte ganz hinten.
function emoteHints(word) {
  const q = word.toLowerCase(), bare = q.replace(/^:/, ""), t = $("target").value, out = [];
  const known = new Set([...mine.fav, ...Object.values(mine.recent).flat()].map(emoteKey));
  const add = (kind, list) => {
    for (const x of list) {
      const c = x.code.toLowerCase();
      if (c.startsWith(q) || bare.length > 1 && c.startsWith(bare)) out.push({ kind, x, rank: x.lock ? 2 : known.has(emoteKey({ ...x, t: kind })) ? 0 : 1 });
    }
  };
  for (const e of codes.values()) add(e.t, [e]);
  for (const p of EMOTES) if (rooms[p] && own[p].key && (t === "both" || t === p)) add(p, [...own[p].channel, ...own[p].global]);
  out.sort((a, b) => a.rank - b.rank || a.x.code.length - b.x.code.length || a.x.code.localeCompare(b.x.code));
  const seen = new Set(), url = (h) => EXTRA[h.kind] ? EXTRA_URL[h.kind](h.x) : EMOTE_URL[h.kind](h.x);
  const best = out.filter((h) => { const k = h.kind + h.x.code; return !seen.has(k) && seen.add(k); }).slice(0, 7);
  if (best.length === 1 && best[0].x.code === word) return []; // steht schon da
  return best.map((h) => ({ from: EMOTES.includes(h.kind) ? logo(h.kind) : TABS[h.kind], text: h.x.code, note: h.x.lock ? tr(h.x.lock) : "",
    pic: emotePic(url(h), { alt: "" }), run: () => insertEmote(h.kind, { t: h.kind, id: h.x.id, code: h.x.code, lock: h.x.lock || "" }) }));
}
// Wer zuletzt geschrieben hat, jeder Nutzer einmal
function chatters(platforms, test) {
  const found = new Map();
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i], key = m.platform + m.userId;
    if (!m.system && m.userId && !found.has(key) && platforms.includes(m.platform) && test(m.name.toLowerCase().replace(/^@/, ""))) found.set(key, m);
  }
  return [...found.values()];
}
function nameHints(q, platforms, at) {
  return chatters(platforms, (n) => n.startsWith(q.toLowerCase()) && !/\s/.test(n)).slice(0, 7).map((m) => ({ from: logo(m.platform), text: m.name.replace(/^@/, ""),
    run: () => { replaceText(at + m.name.replace(/^@/, "") + " "); named = m; } }));
}
function replaceText(text) {
  const t = $("text");
  if (t.value.length - (hints.to - hints.from) + text.length > t.maxLength) { toast(tr("Die Nachricht ist schon zu lang."), true); return; }
  t.setRangeText(text, hints.from, hints.to, "end");
  t.focus();
  showTarget();
}
function suggest() {
  const t = $("text"), to = t.selectionStart, before = t.value.slice(0, to);
  let list = [], word = /\S*$/.exec(before)[0], first = false;
  if (to !== t.selectionEnd || /^\S/.test(t.value.slice(to))) word = null;
  else if (/^\/\S*$/.test(before)) {
    first = true;
    list = COMMANDS.filter((c) => c.name.startsWith(word.slice(1).toLowerCase()) && usableCommand(c)).map((c) => ({ from: c.open ? "" : c.on ? logo(c.on[0]) : "", text: "/" + c.name, args: c.args, note: c.text,
      run: () => { if (c.args) { replaceText("/" + c.name + " "); suggest(); } else { replaceText("/" + c.name); runCommand("/" + c.name); } } }));
  } else if (before.startsWith("/")) {
    const c = commandOf(before);
    if (c?.user && /^\/\S+ +@?\S*$/.test(before)) list = nameHints(word.replace(/^@/, ""), platformsFor(c), "");
    if (c && !list.length) { list = [{ from: c.on ? logo(c.on[0]) : "", text: "/" + c.name, args: c.args, note: c.text }]; }
  } else if (/^@\S/.test(word)) list = nameHints(word.slice(1), PLATFORMS, "@");
  else if (prefs.suggest && word.length > 1) list = emoteHints(word);
  if (!list.length || word === null) return closeHints();
  hints = { list, at: 0, from: to - word.length, to, moved: false, first };
  $("suggest").replaceChildren(...list.map((h, i) => {
    const row = el("button", { type: "button", tabIndex: -1, id: "hint" + i, disabled: !h.run, onclick: () => takeHint(i) },
      h.pic || null, el("b", {}, h.text), h.args ? el("i", {}, h.args) : null, h.note ? el("small", {}, h.note) : null, el("span", {}, h.from));
    row.setAttribute("role", "option");
    return row;
  }), ...(list[0].run ? [el("p", { class: "hint" }, tr("Tab fügt ein, ↑ ↓ wählt aus, Esc schließt"))] : []));
  $("suggest").hidden = false;
  $("suggest").scrollTop = 0;
  markHint();
}
function markHint() {
  hints.list.forEach((h, i) => $("hint" + i).setAttribute("aria-selected", i === hints.at && !!h.run));
  $("hint" + hints.at).scrollIntoView({ block: "nearest" });
  $("text").setAttribute("aria-activedescendant", "hint" + hints.at);
}
function takeHint(i) {
  const h = hints?.list[i], t = $("text");
  if (!h?.run) return;
  t.setSelectionRange(hints.from, hints.to); // insertEmote ersetzt die Auswahl
  h.run();
  if (hints?.list[i] === h) closeHints(); // nach einem Befehl steht dort schon die naechste Liste
}
$("suggest").onpointerdown = (e) => e.preventDefault(); // der Cursor bleibt im Eingabefeld
$("text").addEventListener("blur", closeHints);
$("text").addEventListener("keydown", (e) => {
  if (!hints || e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key], n = hints.list.length, ready = !!hints.list[0].run;
  if (step && ready) { hints.at = (hints.at + step + n) % n; hints.moved = true; markHint(); }
  else if (e.key === "Tab" && !e.shiftKey && ready) takeHint(hints.at);
  // Eingabe sendet weiter die Nachricht. Nur wer in der Liste gewaehlt hat oder einen halben Befehl tippt, uebernimmt damit.
  else if (e.key === "Enter" && ready && (hints.moved || hints.first && !commandOf($("text").value))) takeHint(hints.at);
  else if (e.key === "Escape") closeHints();
  else return;
  e.preventDefault(); e.stopPropagation();
});

/* ---------- Verlauf: Pfeil nach oben holt Gesendetes zurueck, wie im Terminal ---------- */
// Nur bis zum Beenden und nur hier, nichts davon wird gespeichert. at: Stelle im Verlauf, am Ende steht der eigene Entwurf.
const past = { list: [], at: 0, draft: null };
const entryOf = (text) => ({ text, emotes: words(text).filter((w) => picked.has(w)).map((w) => [w, picked.get(w)]) });
function remember(text) {
  if (past.list.at(-1)?.text !== text) past.list.push(entryOf(text));
  if (past.list.length > 50) past.list.shift();
  past.at = past.list.length; past.draft = null;
}
$("text-clear").onpointerdown = (e) => e.preventDefault(); // das Feld behaelt den Fokus
$("text-clear").onclick = () => {
  $("text").value = ""; picked.clear(); past.at = past.list.length; commandSure = "";
  closeHints(); showTarget(); $("text").focus();
};
$("text").addEventListener("input", () => { past.at = past.list.length; }); // wer weitertippt, faengt wieder beim Neuesten an
$("text").addEventListener("keydown", (e) => {
  const step = { ArrowUp: -1, ArrowDown: 1 }[e.key], to = past.at + step;
  if (!step || e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
  e.preventDefault(); // sonst springt die Schreibmarke
  if (to < 0 || to > past.list.length) return;
  if (past.at === past.list.length) past.draft = entryOf($("text").value);
  past.at = to;
  const { text, emotes } = past.list[to] || past.draft;
  $("text").value = text;
  for (const [w, x] of emotes) picked.set(w, x);
  commandSure = ""; closeHints(); showTarget();
  $("text").setSelectionRange(text.length, text.length);
});

/* ---------- Befehle ---------- */
// on: Plattformen, die das von anderen Programmen annehmen. user: das erste Wort ist ein Name. open: braucht keine Mod-Rechte
const twitchMode = (settings) => (_, room) => api("/api/mod", { platform: "twitch", action: "settings", channel: room.id, settings });
const twitchAct = (action, more) => api("/api/mod", { platform: "twitch", action, channel: rooms.twitch.id, ...more });
const COMMANDS = [
  { name: "poll", args: "", text: tr("Umfrage starten"), open: true, run: (rest) => { openPoll(rest); return true; } },
  { name: "user", args: "Name", text: tr("Profil öffnen"), open: true, user: true, run: (_, __, u) => { openCard(u); return true; } },
  { name: "ban", args: tr("Name Grund"), text: tr("Nutzer bannen"), user: true, run: (rest, _, u) => act("ban", u, { reason: rest }) },
  { name: "timeout", args: tr("Name 10m Grund"), text: tr("Nutzer eine Zeit lang sperren"), user: true, run: (rest, _, u) => {
    const [, time, reason] = /^(\d+[a-z]*)?\s*(.*)$/i.exec(rest);
    return act("timeout", u, { minutes: time ? minutesOf(time) : 10, reason });
  } },
  { name: "unban", args: "Name", text: tr("Bann oder Timeout aufheben"), user: true, run: (_, __, u) => act("unban", u) },
  { name: "warn", args: tr("Name Grund"), text: tr("Nutzer verwarnen"), on: ["twitch"], user: true, run: (rest, _, u) => {
    if (!rest) throw new Error(tr("Für eine Verwarnung bitte einen Grund eintragen."));
    return act("warn", u, { reason: rest });
  } },
  { name: "announce", args: "Text", text: tr("Ankündigung in den Chat schreiben"), on: ["twitch"], run: (rest) => {
    if (!rest) throw new Error(tr("Schreib den Text hinter den Befehl."));
    return twitchAct("announce", { text: rest });
  } },
  { name: "shoutout", args: "Name", text: tr("Kanal empfehlen"), on: ["twitch"], user: true, run: (_, __, u) => twitchAct("shoutout", { user: u.userId }) },
  { name: "clear", args: "", text: tr("Ganzen Chat leeren"), on: ["twitch"], sure: true, run: () => twitchAct("clear") },
  { name: "slow", args: "30", text: tr("Slow-Modus, Sekunden zwischen Nachrichten"), on: ["twitch"], run: (rest, room) => {
    const s = rest ? +rest.replace(/s$/i, "") : 30;
    if (!(s >= 3 && s <= 120)) throw new Error(tr("Der Slow-Modus geht von 3 bis 120 Sekunden."));
    return twitchMode({ slow_mode: true, slow_mode_wait_time: Math.round(s) })(rest, room);
  } },
  { name: "slowoff", args: "", text: tr("Slow-Modus aus"), on: ["twitch"], run: twitchMode({ slow_mode: false }) },
  { name: "followers", args: "10m", text: tr("Nur Follower, die so lange folgen"), on: ["twitch"], run: (rest, room) =>
    twitchMode({ follower_mode: true, follower_mode_duration: rest ? minutesOf(rest) : 10 })(rest, room) },
  { name: "followersoff", args: "", text: tr("Nur Follower aus"), on: ["twitch"], run: twitchMode({ follower_mode: false }) },
  { name: "subscribers", args: "", text: tr("Nur Subs"), on: ["twitch"], run: twitchMode({ subscriber_mode: true }) },
  { name: "subscribersoff", args: "", text: tr("Nur Subs aus"), on: ["twitch"], run: twitchMode({ subscriber_mode: false }) },
  { name: "emoteonly", args: "", text: tr("Nur Emotes"), on: ["twitch"], run: twitchMode({ emote_mode: true }) },
  { name: "emoteonlyoff", args: "", text: tr("Nur Emotes aus"), on: ["twitch"], run: twitchMode({ emote_mode: false }) },
  { name: "uniquechat", args: "", text: tr("Keine doppelten Nachrichten"), on: ["twitch"], run: twitchMode({ unique_chat_mode: true }) },
  { name: "uniquechatoff", args: "", text: tr("Doppelte Nachrichten wieder erlauben"), on: ["twitch"], run: twitchMode({ unique_chat_mode: false }) },
];
const commandOf = (text) => COMMANDS.find((c) => c.name === /^\/(\S*)/.exec(text)?.[1].toLowerCase());
const platformsFor = (c) => (c.open ? PLATFORMS : c.on || WRITE).filter((p) => rooms[p]?.id && (state.users[p] || c.open) && ["both", p].includes($("target").value));
const usableCommand = (c) => c.open || prefs.mod && platformsFor(c).length > 0;
// "10m", "2h", "1d". Ohne Einheit meint Twitch Sekunden und Kick Minuten, darum fragt MultiChat lieber nach.
function minutesOf(text) {
  const [, n, unit] = /^(\d+)([smhdw])$/i.exec(text) || [];
  if (!n) throw new Error(tr("Schreib die Dauer mit Einheit, zum Beispiel 10m, 2h oder 1d."));
  return Math.max(1, Math.ceil(n * { s: 1 / 60, m: 1, h: 60, d: 1440, w: 10080 }[unit.toLowerCase()]));
}
// Derselbe Name kann auf jeder Plattform jemand anderem gehoeren, darum im Zweifel nie raten
async function findUser(c, name) {
  const n = name.replace(/^@/, "").toLowerCase(), on = platformsFor(c), which = (list) => list.map((p) => LABEL[p]).join(tr(" und "));
  if (!n) throw new Error(tr("Schreib einen Namen hinter den Befehl."));
  if (named && !named.room.closed && on.includes(named.platform) && named.name.replace(/^@/, "").toLowerCase() === n) return named;
  const seen = chatters(on, (x) => x === n), places = [...new Set(seen.map((m) => m.platform))];
  if (seen.length === 1 || c.open && seen.length) return seen[0];
  if (c.open) throw new Error(tr("{0} hat hier noch nichts geschrieben.", name));
  if (places.length > 1) throw new Error(tr("{0} gibt es auf {1}. Wähle links neben dem Textfeld die Plattform.", name, which(places)));
  if (seen.length) throw new Error(tr("Bei YouTube geht das nur über den Klick auf den Namen im Chat."));
  if (on.length > 1) throw new Error(tr("{0} hat hier noch nichts geschrieben. Wähle links neben dem Textfeld die Plattform.", name));
  if (on[0] === "youtube") throw new Error(tr("Bei YouTube geht das nur über den Klick auf den Namen im Chat."));
  const room = rooms[on[0]], u = await api(`/api/user?platform=${on[0]}&name=${encodeURIComponent(n)}`);
  if (room.closed) throw new Error(tr("Diese Nachricht gehört zu einem anderen Streamer."));
  return { room, platform: on[0], userId: u.id, name: u.name };
}
let commandBusy = false, commandSure = "";
$("text").addEventListener("input", () => { commandSure = ""; });
async function runCommand(text) {
  const c = commandOf(text), t = $("text"), rest = text.replace(/^\/\S*\s*/, "");
  if (commandBusy) return;
  if (!c) { toast(tr("Diesen Befehl kennt MultiChat nicht. Tippe / für die Liste."), true); return; }
  if (!usableCommand(c)) {
    toast(!prefs.mod ? tr("Der Mod-Modus ist aus. Oben neben den Einstellungen einschalten.")
      : tr("/{0} geht nur auf {1}, und du musst dort angemeldet und verbunden sein.", c.name, (c.on || WRITE).map((p) => LABEL[p]).join(", ")), true);
    return;
  }
  if (c.sure && commandSure !== text) { commandSure = text; toast(tr("Sicher? Nochmal Eingabe führt /{0} aus.", c.name)); return; }
  commandSure = ""; commandBusy = true;
  try {
    const [, name, more] = /^(\S*)\s*(.*)$/.exec(rest), u = c.user ? await findUser(c, name) : null;
    const done = await c.run(u ? more : rest, rooms[platformsFor(c)[0]], u);
    if (done === false) return; // act() hat den Fehler schon gemeldet
    if (typeof done === "object") toast(tr("Erledigt: {0}", text) + ` (${LABEL[c.on[0]]})`);
    if (t.value.trim() === text) t.value = "";
    named = null;
  } catch (e) { toast(e.message, true); }
  finally { commandBusy = false; showTarget(); }
}

/* ---------- Umfragen ---------- */
// Zuschauer schreiben die Nummer in den Chat, MultiChat zaehlt auf allen Plattformen mit. Das braucht keine Rechte.
let poll = null, pollTimer = 0, pollDraw = 0; // { title, choices: [Text], votes: Map(Nutzer -> Nummer), since, end, done, said }
const pollForm = $("poll-form");
const canSay = () => WRITE.map((p) => rooms[p]).filter((r) => r?.id && state.users[r.platform]);
function pollField(text = "") {
  const i = el("input", { maxLength: 25, value: text }), n = $("poll-choices").children.length + 1;
  i.placeholder = tr("Antwort {0}", n); i.setAttribute("aria-label", i.placeholder);
  $("poll-choices").append(i);
  $("poll-more").hidden = $("poll-choices").children.length >= 5;
  return i;
}
function openPoll(text = "") {
  const [title, ...choices] = text.split("|").map((x) => x.trim()), say = canSay();
  $("poll-title").value = title.slice(0, 60);
  $("poll-choices").replaceChildren();
  for (let i = 0; i < Math.max(2, Math.min(5, choices.length)); i++) pollField((choices[i] || "").slice(0, 25));
  $("poll-say").disabled = !say.length; $("poll-say").checked = say.length > 0;
  $("poll-where").textContent = say.length ? tr("Geht an {0}.", say.map((r) => LABEL[r.platform]).join(", ")) : tr("Dafür musst du angemeldet sein. Die Stimmen zählt MultiChat trotzdem.");
  // Eine echte Twitch-Umfrage erlaubt Twitch nur dem Streamer selbst, auch Mods nicht
  $("poll-kind").value = "chat";
  $("poll-kind-field").hidden = !(rooms.twitch?.id && isMe("twitch", rooms.twitch.name));
  $("poll-msg").textContent = "";
  showPollKind();
  if (!$("poll-new").open) openDialog($("poll-new"));
  (title ? $("poll-choices").firstChild : $("poll-title")).focus();
}
function showPollKind() {
  const real = $("poll-kind").value === "twitch";
  $("poll-say-field").hidden = $("poll-how").hidden = real;
  $("poll-time").querySelector("[value='0']").disabled = real;
  if (real && $("poll-time").value === "0") $("poll-time").value = "120";
}
$("poll-kind").onchange = showPollKind;
$("poll-more").onclick = () => pollField().focus();
$("poll-cancel").onclick = () => $("poll-new").close();
pollForm.onsubmit = async (e) => {
  e.preventDefault();
  const title = $("poll-title").value.trim(), choices = [...$("poll-choices").children].map((i) => i.value.trim()).filter(Boolean), seconds = +$("poll-time").value;
  const bad = !title ? tr("Schreib noch eine Frage dazu.") : choices.length < 2 ? tr("Es braucht mindestens zwei Antworten.")
    : new Set(choices.map((c) => c.toLowerCase())).size < choices.length ? tr("Zwei Antworten sind gleich.") : "";
  $("poll-msg").textContent = bad;
  if (bad) return;
  if ($("poll-kind").value === "twitch") {
    try { await twitchAct("poll", { title, choices, seconds }); $("poll-new").close(); toast(tr("Die Umfrage läuft jetzt auf Twitch")); }
    catch (err) { $("poll-msg").textContent = err.message; }
    return;
  }
  poll = { title, choices, votes: new Map(), since: Date.now(), end: seconds ? Date.now() + seconds * 1000 : 0, done: false, said: false };
  clearInterval(pollTimer);
  pollTimer = setInterval(tickPoll, 500);
  $("poll-new").close();
  showPoll();
  if ($("poll-say").checked) say(`📊 ${title} ${choices.map((c, i) => `${i + 1}: ${c}`).join(" | ")}`, tr("Schreib die Nummer in den Chat!"));
};
// Schreibt in alle Chats, in denen man angemeldet ist. YouTube nimmt nur 200 Zeichen, dort entfaellt noetigenfalls der Zusatz.
async function say(text, extra = "") {
  const long = extra ? `${text} – ${extra}` : text;
  const res = await Promise.allSettled(canSay().map((r) => api("/api/mod", { platform: r.platform, action: "send", channel: r.id,
    text: r.platform !== "youtube" || long.length <= 200 ? long : text.slice(0, 200) })));
  for (const x of res) if (x.status === "rejected") toast(x.reason.message, true);
  return res.some((x) => x.status === "fulfilled");
}
function countVote(m) {
  if (!poll || poll.done || m.system || !m.userId || m.time < poll.since - 15000 || isMuted(m.platform, m.userId)) return;
  const text = m.text.trim().replace(/^@\S+\s+/, "").toLowerCase(), n = /^[#!]?(\d)[.)!]*$/.exec(text)?.[1];
  const i = n ? n - 1 : poll.choices.findIndex((c) => c.toLowerCase() === text);
  if (i < 0 || i >= poll.choices.length) return;
  poll.votes.set(m.platform + m.userId, i); // wer sich umentscheidet, zaehlt nur mit der letzten Stimme
  if (!pollDraw) pollDraw = setTimeout(() => { pollDraw = 0; showPoll(); }, 150);
}
const pollCounts = () => poll.choices.map((_, i) => [...poll.votes.values()].filter((v) => v === i).length);
function tickPoll() {
  if (!poll || poll.done) return clearInterval(pollTimer);
  if (poll.end && Date.now() >= poll.end) endPoll(); else showPollTime();
}
function endPoll() { poll.done = true; clearInterval(pollTimer); showPoll(); }
function closePoll() { poll = null; clearInterval(pollTimer); showPoll(); }
function showPollTime() {
  const left = Math.max(0, Math.ceil((poll.end - Date.now()) / 1000)), n = poll.votes.size;
  $("poll-info").textContent = [poll.done ? tr("beendet") : poll.end ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : tr("läuft"),
    n === 1 ? tr("1 Stimme") : tr("{0} Stimmen", n)].join(" · ");
}
function showPoll() {
  const box = $("poll");
  if (!poll) { box.hidden = true; delete box.dataset.id; return; }
  if (box.dataset.id !== String(poll.since)) { // neue Umfrage, danach aendern sich nur noch Zahlen und Balken
    box.dataset.id = poll.since;
    $("poll-name").textContent = poll.title;
    $("poll-bars").replaceChildren(...poll.choices.map((c, i) => el("li", {}, el("i"), el("b", {}, String(i + 1)), el("span", {}, c), el("em"))));
  }
  const counts = pollCounts(), sum = poll.votes.size, most = Math.max(...counts);
  [...$("poll-bars").children].forEach((row, i) => {
    const part = sum ? counts[i] / sum : 0;
    row.classList.toggle("top", sum > 0 && counts[i] === most);
    row.firstChild.style.width = part * 100 + "%";
    row.lastChild.textContent = `${Math.round(part * 100)} % (${counts[i]})`;
  });
  $("poll-end").hidden = poll.done;
  $("poll-tell").hidden = !poll.done || poll.said || !sum || !canSay().length;
  $("poll-close").hidden = !poll.done;
  showPollTime();
  box.hidden = false;
}
$("poll-end").onclick = endPoll;
$("poll-close").onclick = closePoll;
$("poll-tell").onclick = async () => {
  const now = poll, counts = pollCounts(), sum = now.votes.size;
  const order = now.choices.map((c, i) => [c, counts[i]]).sort((a, b) => b[1] - a[1]);
  $("poll-tell").disabled = true;
  if (await say(`📊 ${now.title} ${order.map(([c, n]) => `${c}: ${Math.round(n / sum * 100)} % (${n})`).join(" | ")}`)) now.said = true;
  $("poll-tell").disabled = false;
  if (poll === now) showPoll();
};

/* ---------- Twitch-Chatmodi ---------- */
const MODES = {
  slow: (on) => on ? { slow_mode: true, slow_mode_wait_time: 30 } : { slow_mode: false },
  followers: (on) => on ? { follower_mode: true, follower_mode_duration: 10 } : { follower_mode: false },
  subs: (on) => ({ subscriber_mode: on }), emote: (on) => ({ emote_mode: on }),
};
for (const b of document.querySelectorAll("[data-mode]")) b.onclick = async () => {
  const r = rooms.twitch, key = b.dataset.mode;
  if (!state.users.twitch || !r?.id) { toast(tr("Dafür bei Twitch anmelden und einen Kanal eintragen."), true); return; }
  try { await api("/api/mod", { platform: "twitch", action: "settings", channel: r.id, settings: MODES[key](!r.modes[key]) }); }
  catch (e) { toast(e.message, true); }
};
function showModes() {
  const modes = rooms.twitch?.modes || {};
  for (const b of document.querySelectorAll("[data-mode]")) {
    b.classList.toggle("on", !!modes[b.dataset.mode]);
    b.setAttribute("aria-pressed", !!modes[b.dataset.mode]);
  }
}

/* ---------- Verbindungen ---------- */
// Haelt eine WebSocket offen und verbindet nach Abbruch neu. stop() beendet endgueltig.
function connect(room, url, onopen, ondata) {
  const platform = room.platform;
  let ws, timer, stopped = false, wait = 1000, last = Date.now();
  const again = () => { clearTimeout(timer); ws.onclose = null; ws.close(); wait = 1000; open(); };
  room.wake = () => { if (!stopped && Date.now() - last > 5000) again(); }; // Internet ist wieder da
  const open = () => {
    setRoom(room, { live: false, text: tr("verbindet") });
    ws = new WebSocket(url);
    last = Date.now();
    ws.onopen = () => onopen(ws);
    ws.onmessage = (e) => { last = Date.now(); wait = 1000; try { ondata(e.data, ws); } catch (err) { console.error(platform, err); } };
    ws.onclose = () => {
      if (stopped) return;
      setRoom(room, { live: false, text: tr("getrennt, verbindet neu") });
      timer = setTimeout(open, wait); wait = Math.min(wait * 2, 30000);
    };
  };
  const beat = setInterval(() => {
    if (ws.readyState !== 1) return;
    if (Date.now() - last > 90000) again(); // stille Verbindung ist tot
    else ws.send(platform === "twitch" ? "PING :x" : '{"event":"pusher:ping","data":{}}');
  }, 30000);
  open();
  return () => { stopped = true; clearTimeout(timer); clearInterval(beat); ws.close(); };
}
function setRoom(room, change) { if (room.closed) return; Object.assign(room, change); header(); }
// 9534, 10.2k, 1.3M
const short = (n) => n < 1e4 ? String(n) : n < 1e6 ? Math.floor(n / 100) / 10 + "k" : Math.floor(n / 1e5) / 10 + "M";
// Zuschauer des gewaehlten Streamers auf einer Plattform. -1: live, aber keine Zahl bekannt, -2: nicht live
function viewsOf(p) {
  const r = rooms[p], active = state.streamers.find((x) => x.id === state.active);
  return r?.live && !gone(p) && active && livesOf(active).includes(p) ? r.views ?? liveNow[state.active]?.[p] ?? -1 : p === "twitch" && r && !(p in (liveNow[state.active] || {})) ? -1 : -2;
}
function header() {
  const used = PLATFORMS.filter((p) => rooms[p]);
  // Strich, Symbol, Status und Zuschauer. Alles Weitere steht im Tooltip.
  const active = state.streamers.find((x) => x.id === state.active), lives = active ? livesOf(active) : [];
  const counts = [];
  const stats = $("stats"); // steht rechts daneben und bleibt
  $("conns").replaceChildren(...used.map((p) => {
    const r = rooms[p], u = state.users[p], down = gone(p), live = !down && r.live && lives.includes(p), views = live ? r.views ?? liveNow[state.active]?.[p] ?? -1 : -1;
    // Immer drei Zeilen, damit alle Plattformen gleich hoch sind
    const third = views >= 0 ? short(views) : down || live || !noStream(p) && !(r.text === tr("offline") && !r.live) ? "–" : r.live ? "chat only" : "no chat";
    const role = !u ? tr("nur lesen") : prefs.stream ? tr("angemeldet") : r.mod === false ? tr("{0}, hier kein Mod", u) : tr("als {0}", u);
    // Ob jemand auf Twitch streamt, verraet Twitch nur angemeldeten Nutzern
    // Bei YouTube und TikTok gibt es ohne Stream auch keinen Chat
    const what = down ? tr("keine Verbindung") : !r.live ? r.text : live ? tr("Live") : noStream(p) ? tr("offline") : tr("verbunden");
    const n = el("div", { class: `conn ${p}${r.live && !down ? "" : " off"}${live ? " onair" : ""}`,
      title: [`${LABEL[p]}: ${r.name}`, down ? tr("keine Verbindung") : !r.live ? r.text : live ? tr("Chat verbunden, streamt gerade") : tr("Chat verbunden"), views >= 0 && tr("{0} Zuschauer", views), role].filter(Boolean).join("\n") },
      logo(p), el("span", {}, what), el("small", {}, third));
    n.setAttribute("role", "img"); n.setAttribute("aria-label", n.title);
    // Kurzfassung fuer die eingeklappte Leiste
    const c = el("div", { class: `count ${p}${live ? " onair" : ""}`, title: n.title }, logo(p), views < 0 && live ? tr("Live") : third);
    c.setAttribute("role", "img"); c.setAttribute("aria-label", n.title);
    counts.push(c);
    return n;
  }), stats);
  $("counts").replaceChildren(...counts, miniStats);
  showDots(); followStream();
  if (COUNTER) showViewers();
}
/* Auswahllisten: nur, was der gewaehlte Streamer hat */
function fill(id, options) {
  const s = $(id), old = s.value;
  s.replaceChildren(...options.map(([value, text]) => el("option", { value }, text)));
  s.value = options.some(([v]) => v === old) ? old : options[0][0];
}
function showLists() {
  const used = PLATFORMS.filter((p) => rooms[p]), write = WRITE.filter((p) => rooms[p]);
  fill("filter", [["", used.length > 2 ? tr("Alle Chats") : tr("Beide Chats")], ...used.map((p) => [p, tr("Nur {0}", LABEL[p])])]);
  $("filter").hidden = used.length < 2;
  fill("video", [["", tr("Ohne Video")], ...write.map((p) => [p, tr("Video von {0}", LABEL[p])])]);
  fill("target", write.length ? [...(write.length > 1 ? [["both", write.length > 2 ? tr("An alle") : tr("An beide")]] : []), ...write.map((p) => [p, tr("An {0}", LABEL[p])])] : [["", tr("Nur mitlesen")]]);
  for (const id of ["text", "send", "emotes"]) $(id).disabled = !write.length;
}

const START = { twitch: startTwitch, kick: startKick, youtube: startYoutube, tiktok: startTiktok };
function openRoom(platform, name) {
  const room = rooms[platform] = { platform, name, id: null, live: false, text: tr("verbindet"), modes: {}, mod: null, stop: null, closed: false };
  START[platform](room);
}
function closeRoom(platform) {
  const room = rooms[platform];
  if (!room) return;
  room.closed = true;
  room.stop?.();
  rooms[platform] = null;
  if (card?.room === room) closeCard();
  if (reply?.room === room) clearReply();
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.room !== room) continue;
    m.node.remove(); byId.delete(m.platform + m.id); messages.splice(i, 1);
  }
}
// Video an oder aus gilt fuer alle Streamer und auch nach einem Neustart. Hat der Streamer die gemerkte Plattform
// nicht, kommt das Video von einer anderen, am liebsten von einer, auf der er gerade live ist.
function pickVideo() {
  const has = WRITE.filter((p) => rooms[p]), live = has.find((p) => liveNow[state.active]?.[p] != null);
  $("video").value = !prefs.video ? "" : has.includes(prefs.video) ? prefs.video : live || has[0] || "";
}
function syncRooms(old, next) {
  const other = old.active !== next.active;
  const watched = $("video").value, changed = PLATFORMS.filter((p) => other || (old.channels[p] || "") !== next.channels[p]);
  for (const p of changed) {
    closeRoom(p);
    if (next.channels[p]) openRoom(p, next.channels[p]);
  }
  if (changed.length) { showLists(); pickVideo(); header(); showIcons(); }
  if (changed.includes(watched) || $("video").value !== watched) showVideo();
  if (other) for (const t in EXTRA) setEmotes(t, [], extra[t].global);
  if (other || !next.channels.twitch) loadEmotes(); // Kanal-Emotes folgen, sobald Twitch die Kanal-ID nennt
  if (other) { // anderer Streamer: nichts vom vorigen stehen lassen
    clearLogs();
    $("search").value = ""; $("text").value = ""; picked.clear(); wanted = "both"; showTarget(); openPicker(false);
    paused = false; unseen = 0; refilter();
    closeHints(); closePoll(); named = null;
    if ($("poll-new").open) $("poll-new").close();
  }
  showModes(); showTarget();
}
/* Streamer wechseln: eigene Liste, weil eine Windows-Auswahlliste keine farbigen Punkte zeigen kann */
let liveNow = {}; // Streamer-ID -> Plattformen, auf denen er gerade live ist, mit Zuschauerzahl (-1: unbekannt, null: nicht live, fehlt: weiss man nicht)
const livesOf = (x) => PLATFORMS.filter((p) => x[p] && (liveNow[x.id]?.[p] != null || (x.id === state.active && (p === "tiktok" || p === "youtube") && rooms[p]?.live)));
const dots = (x) => el("span", { class: "dots" }, ...livesOf(x).map((p) => el("i", { class: "live " + p, title: tr("Live auf {0}", LABEL[p]) })));
function showDots() {
  const now = state.streamers.find((x) => x.id === state.active), b = $("streamer");
  b.hidden = !state.streamers.length;
  if (now) b.replaceChildren(el("span", { class: "who" }, now.name), dots(now));
  for (const row of document.querySelectorAll("#streamer-menu [data-id]")) {
    const x = state.streamers.find((y) => y.id === row.dataset.id);
    if (x) row.replaceChildren(el("span", { class: "who" }, x.name), dots(x));
  }
}
function openMenu(on) {
  const m = $("streamer-menu"), b = $("streamer");
  b.setAttribute("aria-expanded", on);
  m.hidden = !on;
  if (!on) return;
  const row = (id, text, run) => { const n = el("button", { type: "button", class: id === state.active ? "now" : "", onclick: () => { openMenu(false); b.focus(); run(); } }, text); n.setAttribute("role", "menuitem"); if (id) n.dataset.id = id; return n; };
  m.replaceChildren(...state.streamers.map((x) => row(x.id, x.name, () => switchTo(x.id))), row("", tr("Streamer hinzufügen …"), () => { openSetup("channels"); addStreamer(); }));
  showDots();
  const r = b.getBoundingClientRect();
  m.style.left = r.left + "px"; m.style.top = r.bottom + 4 + "px"; m.style.minWidth = r.width + "px"; m.style.maxHeight = innerHeight - r.bottom - 16 + "px";
  (m.querySelector(".now") || m.firstElementChild).focus();
  loadLive();
}
async function switchTo(id) {
  if (id === state.active) return;
  try { applyState(await sendConfig({ streamer: id })); } catch (e) { toast(e.message, true); }
}
$("streamer").onclick = () => openMenu($("streamer-menu").hidden);
$("streamer-menu").onkeydown = (e) => {
  const all = [...$("streamer-menu").children], i = all.indexOf(document.activeElement);
  const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
  if (to !== undefined) { e.preventDefault(); all[(to + all.length) % all.length].focus(); }
  if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); openMenu(false); $("streamer").focus(); }
};
document.addEventListener("pointerdown", (e) => { if (!$("streamer-menu").hidden && !e.target.closest("#streamer-menu, #streamer")) openMenu(false); });
addEventListener("resize", () => openMenu(false));
async function loadLive() {
  try { liveNow = await api("/api/live"); header(); } catch { /* naechster Versuch folgt */ }
}
setInterval(loadLive, 60000);

/* Twitch: IRC ueber WebSocket, anonym lesend */
const unesc = (v) => v.replace(/\\(.)/g, (_, c) => ({ s: " ", ":": ";", r: "", n: " " }[c] ?? c));
function parseIrc(line) {
  const m = /^(?:@(\S+) )?(?::(\S+) )?(\S+)(?: (.*))?$/.exec(line);
  if (!m) return null;
  const tags = {};
  for (const t of (m[1] || "").split(";")) { const i = t.indexOf("="); if (i > 0) tags[t.slice(0, i)] = unesc(t.slice(i + 1)); }
  const rest = m[4] || "", i = rest.startsWith(":") ? 0 : rest.indexOf(" :");
  return { tags, prefix: m[2] || "", cmd: m[3], text: i < 0 ? "" : rest.slice(rest.startsWith(":") ? 1 : i + 2) };
}
function twitchParts(text, emotes) {
  const chars = Array.from(text), spans = []; // Twitch zaehlt Unicode-Zeichen, nicht UTF-16
  for (const e of (emotes || "").split("/")) {
    const [id, pos] = e.split(":");
    for (const r of (pos || "").split(",")) { const [a, b] = r.split("-").map(Number); if (b >= a) spans.push([a, b, id]); }
  }
  spans.sort((x, y) => x[0] - y[0]);
  const out = []; let at = 0;
  for (const [a, b, id] of spans) {
    if (a < at) continue;
    if (a > at) out.push(chars.slice(at, a).join(""));
    const code = chars.slice(a, b + 1).join("");
    out.push(emotePic(EMOTE_URL.twitch({ id }), { alt: code, title: code }));
    at = b + 1;
  }
  out.push(chars.slice(at).join(""));
  return out;
}
// "Cheer100 Party50 hallo": Die Bits stehen schon im Schildchen, darum kommen sie aus dem Text. Nur wenn die Summe stimmt.
function withoutCheers(parts, bits) {
  const cheer = /(^|\s)[a-z]+\d*[a-z]+(\d+)(?=\s|$)/gi;
  const sum = parts.reduce((n, p) => typeof p === "string" ? n + [...p.matchAll(cheer)].reduce((k, x) => k + +x[2], 0) : n, 0);
  return sum === bits ? parts.map((p) => typeof p === "string" ? p.replace(cheer, "$1").replace(/ {2,}/g, " ") : p) : parts;
}
const TWITCH_BADGES = { broadcaster: "Streamer", lead_moderator: "Mod", moderator: "Mod", vip: "VIP", subscriber: "Sub", founder: "Sub" };
function onTwitch(line, ws, room) {
  const m = parseIrc(line);
  if (!m) return;
  const t = m.tags;
  switch (m.cmd) {
    case "PING": ws.send("PONG :" + m.text); break;
    case "RECONNECT": ws.close(); break;
    case "ROOMSTATE":
      if (t["room-id"]) {
        const fresh = room.id !== t["room-id"];
        setRoom(room, { id: t["room-id"], live: true });
        if (fresh) { checkMod(room); loadEmotes(); }
      }
      if (t.slow !== undefined) room.modes.slow = +t.slow > 0;
      if (t["followers-only"] !== undefined) room.modes.followers = +t["followers-only"] >= 0;
      if (t["subs-only"] !== undefined) room.modes.subs = t["subs-only"] === "1";
      if (t["emote-only"] !== undefined) room.modes.emote = t["emote-only"] === "1";
      showModes(); break;
    case "PRIVMSG": {
      let text = m.text, emotes = t.emotes;
      const me = /^\x01ACTION (.*)\x01$/.exec(text); if (me) text = me[1];
      const badges = [...new Set((t.badges || "").split(",").map((b) => TWITCH_BADGES[b.split("/")[0]]).filter(Boolean))];
      if (t["first-msg"] === "1") badges.push(tr("Erste Nachricht"));
      if (t["source-room-id"] && t["source-room-id"] !== t["room-id"]) badges.push("Shared Chat");
      let parts = twitchParts(text, emotes);
      if (+t.bits > 0) { parts = withoutCheers(parts, +t.bits); text = parts.map((p) => p.alt ?? p).join("").trim(); }
      push({ room, id: t.id, userId: t["user-id"], name: t["display-name"] || m.prefix.split("!")[0],
        color: t.color, badges, text, parts, time: +t["tmi-sent-ts"] || Date.now(),
        ...(+t.bits > 0 ? coins(+t.bits, "Bits") : {}),
        to: t["reply-parent-user-login"], quote: t["reply-parent-msg-id"] ? `${t["reply-parent-display-name"]}: ${t["reply-parent-msg-body"]}` : "" });
      break;
    }
    case "USERNOTICE": {
      const kind = t["source-msg-id"] || t["msg-id"] || "";
      // Nach "verschenkt 5 Subs" meldet Twitch noch jeden Beschenkten einzeln. Die stehen im Chat, sind aber kein eigenes Event.
      const gifts = room.gifts ??= new Map(), who = t["user-id"];
      if (kind === "submysterygift") gifts.set(who, { left: +t["msg-param-mass-gift-count"] || 0, until: Date.now() + 60000 });
      const open = kind === "subgift" && gifts.get(who), part = open && open.left > 0 && Date.now() < open.until;
      if (part) open.left--;
      system(room, [t["system-msg"], m.text].filter(Boolean).join(": "), part ? {} : /sub|paidupgrade|payforward/.test(kind) ? subs(+t["msg-param-mass-gift-count"]) : kind === "raid" ? raid(+t["msg-param-viewerCount"]) : {});
      break;
    }
    case "NOTICE": if (/suspend|exist/i.test(m.text)) setRoom(room, { live: false, text: m.text }); break;
    case "CLEARMSG": {
      const x = byId.get("twitch" + t["target-msg-id"]);
      strike(room, (y) => y === x, tr("gelöscht"));
      modlog(room, tr("Nachricht von {0} gelöscht", t.login), null, m.text); break;
    }
    case "CLEARCHAT": {
      const id = t["target-user-id"];
      if (!id) { strike(room, () => true, tr("geleert")); modlog(room, tr("Chat geleert")); break; }
      const d = +t["ban-duration"], what = d ? `Timeout ${length(d / 60)}` : tr("gebannt");
      strike(room, (y) => y.userId === id, what);
      modlog(room, `${m.text}: ${what}`, { room, platform: "twitch", userId: id, name: m.text });
    }
  }
}
function startTwitch(room) {
  room.stop = connect(room, "wss://irc-ws.chat.twitch.tv:443", (ws) => {
    ws.send("CAP REQ :twitch.tv/tags twitch.tv/commands");
    ws.send("NICK justinfan" + (10000 + Math.floor(Math.random() * 80000)));
    ws.send("JOIN #" + room.name);
  }, (data, ws) => { for (const l of data.split("\r\n")) if (l) onTwitch(l, ws, room); });
}
async function checkMod(room) {
  room.mod = null;
  if (room.id && state.users.twitch) {
    try { room.mod = (await api("/api/twitch/ismod?channel=" + room.id)).mod; } catch (e) { toast(e.message, true); }
  }
  header();
}

/* Kick: derselbe Pusher-Kanal wie die Kick-Webseite */
function kickParts(text) {
  return text.split(/(\[emote:\d+:[^\]]*\])/).map((s) => {
    const e = /^\[emote:(\d+):([^\]]*)\]$/.exec(s);
    return e ? emotePic(EMOTE_URL.kick({ id: e[1] }), { alt: e[2], title: e[2] }) : s;
  });
}
const plainKick = (t) => String(t || "").replace(/\[emote:\d+:([^\]]*)\]/g, "$1");
const KICK_BADGES = { broadcaster: "Streamer", moderator: "Mod", vip: "VIP", subscriber: "Sub", founder: "Sub", og: "OG" };
function onKick(raw, ws, info, room) {
  const e = JSON.parse(raw), d = typeof e.data === "string" ? JSON.parse(e.data || "{}") : e.data || {};
  const user = (u) => ({ room, platform: "kick", userId: String(u.id), name: u.username });
  const kind = e.event.split("\\").pop();
  if (/^channel/.test(e.channel) && !/^(pusher|KicksGifted)/.test(kind)) return; // den Rest gibt es schon im Chat
  switch (kind) {
    case "pusher:connection_established":
      // Kicks kommen nicht im Chat an, sondern auf dem Kanal des Streamers
      for (const c of [`chatrooms.${info.room}.v2`, `chatrooms.${info.room}`, `channel_${info.id}`, `channel.${info.id}`]) ws.send(JSON.stringify({ event: "pusher:subscribe", data: { auth: "", channel: c } }));
      break;
    case "pusher_internal:subscription_succeeded": setRoom(room, { live: true }); break;
    case "pusher:error": // Schluessel abgelaufen: Zugang neu holen statt denselben zu wiederholen
      if (d.code >= 4000 && d.code < 4100) { room.stop?.(); room.stop = null; setRoom(room, { live: false, text: tr("holt neuen Zugang") }); setTimeout(() => startKick(room), 15000); }
      break;
    case "pusher:ping": ws.send('{"event":"pusher:pong","data":{}}'); break;
    case "ChatMessageEvent": {
      const s = d.sender || {}, o = d.metadata?.original_message, os = d.metadata?.original_sender;
      push({ ...user(s), id: d.id, color: s.identity?.color, text: plainKick(d.content), parts: kickParts(String(d.content || "")),
        badges: [...new Set([...(s.identity?.badges || []), ...(s.identity?.badges_v2 || [])].map((b) => KICK_BADGES[b.type || b.name]).filter(Boolean))],
        time: Date.parse(d.created_at) || Date.now(), to: d.type === "reply" && os ? os.username : "", quote: d.type === "reply" && os ? `${os.username}: ${plainKick(o?.content)}` : "" });
      break;
    }
    case "MessageDeletedEvent": {
      const x = byId.get("kick" + d.message?.id);
      if (x?.gone) break;
      strike(room, (y) => y === x, tr("gelöscht"));
      modlog(room, x ? tr("Nachricht von {0} gelöscht", x.name) : tr("Nachricht gelöscht"), null, x?.text); break;
    }
    case "UserBannedEvent": {
      const min = d.duration || (Date.parse(d.expires_at) - Date.now()) / 60000;
      const what = d.permanent || !(min > 0) ? tr("gebannt") : `Timeout ${length(Math.max(1, Math.round(min)))}`;
      strike(room, (y) => y.userId === String(d.user.id), what);
      modlog(room, `${d.user.username}: ${what}${d.banned_by?.username ? tr(" durch ") + d.banned_by.username : ""}`, user(d.user)); break;
    }
    case "UserUnbannedEvent": modlog(room, tr("{0} entsperrt{1}", d.user.username, d.unbanned_by?.username ? tr(" durch ") + d.unbanned_by.username : "")); break;
    case "ChatroomClearEvent": strike(room, () => true, tr("geleert")); modlog(room, tr("Chat geleert")); break;
    case "SubscriptionEvent": system(room, tr("{0} hat abonniert{1}", d.username, d.months ? tr(" ({0} Monate)", d.months) : ""), subs()); break;
    case "GiftedSubscriptionsEvent": system(room, tr("{0} verschenkt {1} Subs", d.gifter_username, d.gifted_usernames?.length || ""), subs(d.gifted_usernames?.length)); break;
    case "KicksGifted": {
      const g = d.gift || {}, s = d.sender || {}, amount = +(g.amount ?? d.amount);
      if (!(amount > 0)) break;
      const text = [tr("{0} schickt {1}", s.username || "?", g.name || "Kicks"), d.message || g.message].filter(Boolean).join(": ");
      system(room, plainKick(text), { ...coins(amount, "Kicks"), id: "kicks" + (d.gift_transaction_id || [s.username, amount, d.created_at || Math.round(Date.now() / 3000)].join()) });
      break;
    }
    case "StreamHostEvent": system(room, tr("{0} hostet mit {1} Zuschauern", d.host_username, d.number_viewers), raid(d.number_viewers)); break;
  }
}
async function startKick(room) {
  if (room.closed) return;
  setRoom(room, { id: null, live: false, text: tr("verbindet") });
  try {
    const info = await api("/api/kick/channel?slug=" + encodeURIComponent(room.name));
    if (room.closed) return;
    setRoom(room, { id: info.id });
    if (!rooms.twitch) loadEmotes(); // 7TV kennt auch reine Kick-Kanaele
    room.stop = connect(room, info.socket, () => {}, (data, ws) => onKick(data, ws, info, room));
  } catch (e) {
    setRoom(room, { text: e.message });
    if (!/nicht gefunden|not found/.test(e.message)) setTimeout(() => startKick(room), 20000);
  }
}

/* YouTube und TikTok liest der eigene Server, die Seite fragt nur nach */
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
function onYoutube(e, room) {
  const paid = (e) => e.amount ? { event: "coins", label: "◆ " + e.amount, quiet: true } : e.member ? { event: "sub", label: "★ " + tr("Mitglied"), quiet: true } : {};
  const user = (id, name) => ({ room, platform: "youtube", userId: id, name });
  if (e.type === "msg") push({ ...user(e.user, e.name), id: e.id, color: "", badges: e.badges, time: e.time || Date.now(), ...paid(e),
    text: e.parts.map((p) => p.alt ?? p).join(""), parts: e.parts.map((p) => typeof p === "string" ? p : el("img", { src: p.img, alt: p.alt, title: p.alt })) });
  else if (e.type === "sys") system(room, e.text, paid(e));
  else if (e.type === "del") {
    const x = byId.get("youtube" + e.id);
    if (!x || x.gone) return;
    strike(room, (y) => y === x, tr("gelöscht"));
    modlog(room, tr("Nachricht von {0} gelöscht", x.name), null, x.text);
  } else if (e.type === "ban") {
    // YouTube nennt weder Dauer noch Grund, nur dass alles von dieser Person verschwindet.
    const x = messages.find((m) => m.room === room && m.userId === e.user);
    strike(room, (y) => y.userId === e.user, tr("entfernt"));
    if (x) modlog(room, tr("{0}: gebannt oder Timeout", x.name), user(e.user, x.name));
  }
}
// YouTube und TikTok liefern alle paar Sekunden mehrere Nachrichten auf einmal. Sie kommen gleichmaessig ueber die Zeit
// bis zur naechsten Lieferung herein, sonst steht der Chat erst und rutscht dann blockweise durch.
async function drip(events, room, ms, show) {
  const end = performance.now() + ms, gap = ms / events.length;
  for (const e of events) {
    if (room.closed) return;
    show(e);
    if (!document.hidden && performance.now() + gap < end) await wait(gap); // im Hintergrund bremst der Browser, dann lieber alles sofort
  }
  await wait(Math.max(0, end - performance.now()));
}
async function startYoutube(room) {
  let key = "", fresh = [];
  while (!room.closed) {
    try {
      if (!key) {
        const d = await api("/api/youtube/open?channel=" + encodeURIComponent(room.name));
        if (room.closed) return;
        if (d.offline) { setRoom(room, { id: null, live: false, text: tr("offline") }); await wait(60000); continue; }
        const other = room.id !== d.video;
        key = d.key;
        setRoom(room, { id: d.video, live: true });
        d.events.slice(-40).forEach((e) => onYoutube(e, room));
        if (other && $("video").value === "youtube") showVideo();
      }
      // Schon waehrend die letzten Nachrichten erscheinen, die naechsten holen, sonst entstuende dazwischen eine Pause
      const next = wait(1500).then(() => room.closed ? null : api("/api/youtube/poll", { key }));
      next.catch(() => {}); // kommt gleich unten an
      await drip(fresh, room, 2000, (e) => onYoutube(e, room));
      fresh = [];
      const d = await next;
      if (room.closed) return;
      if (d.offline) { key = ""; setRoom(room, { live: false, text: tr("offline") }); await wait(20000); continue; }
      key = d.key;
      fresh = d.events;
    } catch (e) {
      key = ""; fresh = [];
      setRoom(room, { live: false, text: e.message });
      if (/nicht gefunden|not found/.test(e.message)) return;
      await wait(15000);
    }
  }
}
async function startTiktok(room) {
  const viewer = DOCK ? "dock" + VIEW : "app";
  room.stop = () => { api("/api/tiktok/close", { name: room.name, viewer }).catch(() => {}); };
  const TEXT = { connecting: tr("verbindet"), closed: tr("verbindet"), offline: tr("offline"), blocked: tr("TikTok verlangt gerade eine Sicherheitsprüfung") };
  let since = 0;
  setRoom(room, { id: room.name });
  while (!room.closed) {
    try {
      const d = await api(`/api/tiktok/poll?name=${encodeURIComponent(room.name)}&since=${since}&viewer=${viewer}`);
      if (room.closed) return;
      if (d.state === "closed") { since = 0; await api("/api/tiktok/open", { name: room.name, viewer }); }
      setRoom(room, { live: d.state === "live", text: TEXT[d.state] || "", views: d.views ?? undefined });
      await drip(d.events, room, 1200, (e) => {
        since = e.seq;
        push({ room, id: "", userId: e.name, name: e.name, color: "", badges: [], time: e.time, text: e.parts.map((p) => p.alt ?? p).join(""),
          parts: e.parts.map((p) => typeof p === "string" ? p : el("img", { src: p.img, alt: p.alt, title: p.alt })) });
      });
    } catch { await wait(1200); /* naechster Versuch folgt */ }
  }
}

/* ---------- Video ---------- */
$("video").onchange = () => { savePrefs({ video: $("video").value }); showVideo(); };
$("chatpos").onchange = () => savePrefs({ chat_pos: $("chatpos").value });
const chatBox = document.querySelector(".chat"), vsplit = $("vsplit");
let vdrag = null;
// Die Richtung kommt aus dem Layout, weil schmale Fenster immer untereinander anordnen.
const direction = () => getComputedStyle(chatBox).flexDirection;
const sizeKey = () => direction() === "column" ? "video_h" : "video_w";
// Wechselt der Chat die Seite, schiebt der Browser Chat und Video als Bilder an ihren neuen Platz. Umgebaut und
// umgebrochen wird dabei nur einmal.
let moving = null;
function showLayout() {
  $("chatpos").value = prefs.chat_pos;
  showIcons();
  if (moving) return; // laeuft gleich mit dem neuesten Stand
  const old = chatBox.dataset.pos;
  if (!old || old === prefs.chat_pos || !videoShown || stacked.matches || !moves("video") || document.hidden || !document.startViewTransition) return placeVideo();
  const root = document.documentElement;
  root.classList.add("moving");
  const run = moving = document.startViewTransition(() => { moving = null; placeVideo(); placeSearch(); follow(); });
  run.ready.catch(() => {});
  run.finished.catch(() => {}).then(() => { if (!moving) root.classList.remove("moving"); });
}
function placeVideo() {
  chatBox.dataset.pos = prefs.chat_pos;
  if (!vdrag) { setVideo("video_h", prefs.video_h); setVideo("video_w", prefs.video_w); }
  vsplit.setAttribute("aria-orientation", direction() === "column" ? "horizontal" : "vertical");
}
function setVideo(key, percent) {
  const v = Math.round(Math.max(15, Math.min(85, percent)) * 10) / 10;
  chatBox.style.setProperty(key === "video_h" ? "--vh" : "--vw", v + "%");
  return v;
}
// Unter 400 x 300 spielt Twitch nicht zuverlaessig. Ein kleineres Video rechnet darum innen mit 300 Zeilen und wird verkleinert gezeigt.
function fitFrame() {
  const box = $("player"), f = box.querySelector("iframe");
  if (!f || !box.clientWidth || !box.clientHeight) return;
  // Ganze Pixel und knapp kleiner als der Bereich: Ragt der Player auch nur einen Bruchteil hinaus, startet Twitch nicht.
  const b = box.getBoundingClientRect(), h = Math.floor(Math.min(b.height, b.width * 9 / 16)) - 1, w = Math.floor(h * 16 / 9), zoom = CHROMIUM ? Math.min(1, h / 300) : 1; // WebKit (Mac, Linux) verkleinert nur den Inhalt und laesst daneben alles weiss
  const place = (v) => Math.round(v) / zoom + "px"; // zoom gilt auch fuer die eigenen Masse. scale geht nicht, verkleinerte Player startet Twitch nicht
  Object.assign(f.style, { width: place(w), height: place(h), left: place((b.width - w) / 2), top: place((b.height - h) / 2), zoom });
}
new ResizeObserver(fitFrame).observe($("player"));
// Groesse in Prozent, bei der das Video den Bereich genau fuellt. null: geht in diesem Fenster nicht
function fitVideo() {
  const { width, height } = chatBox.getBoundingClientRect(), v = direction() === "column" ? width * 9 / 16 / height * 100 : height * 16 / 9 / width * 100;
  return v >= 15 && v <= 85 ? v : null;
}
vsplit.onpointerdown = (e) => {
  if (e.button) return;
  e.preventDefault();
  vsplit.setPointerCapture(e.pointerId);
  vdrag = { key: sizeKey(), value: prefs[sizeKey()] };
  vsplit.classList.add("drag"); document.body.classList.add("resizing");
};
vsplit.onpointermove = (e) => {
  if (!vdrag) return;
  const b = chatBox.getBoundingClientRect(), d = direction();
  const part = d === "column" ? (e.clientY - b.top) / b.height : d === "row" ? (e.clientX - b.left) / b.width : (b.right - e.clientX) / b.width;
  const fit = fitVideo();
  vdrag.value = setVideo(vdrag.key, fit && Math.abs(part * 100 - fit) < 2 ? fit : part * 100); // rastet ein, wo nichts uebrig bleibt
};
vsplit.onlostpointercapture = () => {
  if (!vdrag) return;
  const { key, value } = vdrag;
  vdrag = null;
  vsplit.classList.remove("drag"); document.body.classList.remove("resizing");
  if (value !== prefs[key]) savePrefs({ [key]: value });
};
vsplit.ondblclick = () => { const key = sizeKey(); savePrefs({ [key]: setVideo(key, fitVideo() ?? (key === "video_h" ? 42 : 65)) }); };
vsplit.onkeydown = (e) => {
  const d = direction(), grow = { column: "ArrowDown", row: "ArrowRight", "row-reverse": "ArrowLeft" }[d], shrink = { column: "ArrowUp", row: "ArrowLeft", "row-reverse": "ArrowRight" }[d];
  if (e.key !== grow && e.key !== shrink) return;
  e.preventDefault();
  savePrefs({ [sizeKey()]: setVideo(sizeKey(), prefs[sizeKey()] + (e.key === grow ? 3 : -3)) });
};
let videoRun = 0, videoMode = ""; // "load", "play", "seen" (Stream lief schon), "none" (kein Stream), "gone" (keine Verbindung)
// Schiebt den Videobereich von seiner Seite herein oder dorthin hinaus: ueber dem Chat von oben, daneben von links
// oder rechts. Das Video behaelt dabei seine Groesse, und der Chat bricht nur einmal um.
let videoShown = false, videoSlide = null;
function foldVideo(show) {
  if (videoShown === show) return;
  videoShown = show;
  const box = $("player"), hide = (on) => { box.hidden = vsplit.hidden = on; };
  const from = videoSlide ? parseFloat(getComputedStyle(box).getPropertyValue("--off")) || 0 : null;
  const reset = () => { videoSlide = null; chatBox.classList.remove("gliding"); lines.style.width = ""; if (!show) { hide(true); box.replaceChildren(); } };
  videoSlide?.cancel(); videoSlide = null;
  $("chatpos").hidden = !show;
  if (!moves("video") || document.hidden) { hide(!show); reset(); return; }
  hide(!show);
  lines.style.width = "";
  lines.style.width = lines.offsetWidth + "px"; // Breite am Ende
  hide(false);
  chatBox.classList.add("gliding");
  const size = direction() === "column" ? box.offsetHeight + vsplit.offsetHeight : box.offsetWidth + vsplit.offsetWidth;
  const run = videoSlide = soften(box.animate([{ "--off": `${from ?? (show ? size : 0)}px` }, { "--off": `${show ? 0 : size}px` }],
    { duration: 340 * pace, easing: "cubic-bezier(.3, .1, .2, 1)", fill: "forwards" }));
  run.onfinish = () => { if (videoSlide === run) { reset(); run.cancel(); } };
  follow(); // wie in foldHead
}
// Twitch spielt nur von selbst, solange nichts ueber dem Player liegt. Darum bekommt der Reiter zum Einklappen dort einen
// eigenen Streifen (style.css, .twitchvideo). Lag ein Fenster oder Menue darueber, faengt das Video danach neu an.
// Wer im Player selbst auf Pause klickt, hat ihn angeklickt, dann bleibt es bei der Pause.
let videoStopped = false, restarts = []; // hoechstens dreimal in zwei Minuten, falls es immer wieder anhaelt
addEventListener("message", (e) => {
  const f = $("player").querySelector("iframe");
  if (e.origin !== "https://player.twitch.tv" || !f || e.source !== f.contentWindow) return;
  if (e.data?.eventName === "video.pause") videoStopped = document.activeElement !== f;
  else if (e.data?.eventName === "video.play") videoStopped = false;
});
function isFree(f) {
  const r = f.getBoundingClientRect();
  return [0.02, 0.25, 0.5, 0.75, 0.98].every((x) => [0.02, 0.35, 0.65, 0.98].every((y) => document.elementFromPoint(r.left + r.width * x, r.top + r.height * y) === f));
}
setInterval(() => {
  const f = $("player").querySelector("iframe");
  if (videoStopped && f && !document.hidden && $("video").value === "twitch" && !videoSlide && isFree(f)) {
    restarts = restarts.filter((t) => performance.now() - t < 120000);
    videoStopped = false;
    if (restarts.length < 3) { restarts.push(performance.now()); showVideo(); }
  }
}, 1000);
const noStream = (p) => p === "youtube" ? !rooms.youtube?.id : liveNow[state.active]?.[p] === null;
async function showVideo(force) {
  const run = ++videoRun, p = $("video").value, on = !!rooms[p];
  videoStopped = false;
  document.body.classList.toggle("twitchvideo", on && p === "twitch");
  if (on) $("player").replaceChildren(); // sonst raeumt foldVideo auf, sobald es draussen ist
  foldVideo(on);
  videoMode = on ? "load" : "";
  showIcons();
  if (!on) return;
  // Laedt der Player ohne Internet, bleibt er fuer immer auf einer Fehlerseite stehen. Darum erst nachsehen.
  let ok = true;
  try { ok = (await api("/api/online?p=" + p))[p]; } catch { /* dann eben versuchen */ }
  await videoSlide?.finished.catch(() => {}); // der Player laedt erst, wenn alles steht, sonst ruckelt es
  if (run !== videoRun) return;
  if (!ok) { misses[p] = 2; watchOnline(4000); showNoVideo(p, "gone"); header(); return; }
  const ch = p === "youtube" ? rooms.youtube.id : rooms[p].name;
  if (!ch || (noStream(p) && !force)) { showNoVideo(p, "none"); return; }
  const f = el("iframe", { allow: "autoplay; fullscreen", title: "Stream", src: p === "twitch"
    ? `https://player.twitch.tv/?channel=${encodeURIComponent(ch)}&parent=localhost&muted=true`
    : p === "kick" ? `https://player.kick.com/${encodeURIComponent(ch)}?muted=true`
    : `https://www.youtube-nocookie.com/embed/${encodeURIComponent(ch)}?autoplay=1&mute=1` });
  if (p === "youtube") f.referrerPolicy = "strict-origin-when-cross-origin"; // ohne Herkunft verweigert YouTube das Einbetten
  f.className = "wait";
  f.onload = () => { f.className = ""; };
  $("player").append(f);
  fitFrame();
  videoMode = "play";
  followStream();
}
// Beginnt oder endet der Stream, wechselt der Videobereich mit
function followStream() {
  const p = $("video").value, off = noStream(p);
  if (videoMode === "none" && !off) showVideo();
  else if (videoMode === "play" && !off && (p === "youtube" || liveNow[state.active]?.[p] != null)) videoMode = "seen";
  else if (videoMode === "seen" && off) showNoVideo(p, "none");
}
function showNoVideo(p, mode) {
  videoRun++; videoMode = mode;
  const gone = mode === "gone", box = el("div", { class: "offline" });
  box.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true">' + (gone
    ? '<path d="M6 19a27 27 0 0 1 10-6.3M42 19a27 27 0 0 0-19-8M13 27a17 17 0 0 1 8-4.5M35 27a17 17 0 0 0-5-3.6M20 34.5a7 7 0 0 1 8 0M7 6l34 36"/><circle cx="24" cy="39" r="1.5"/>'
    : '<rect x="5" y="13" width="26" height="22" rx="4"/><path d="M31 21l12-6v18l-12-6M7 6l34 36"/>') + "</svg>";
  box.append(el("h2", {}, gone ? tr("Keine Verbindung") : tr("Gerade kein Stream")),
    el("p", {}, gone ? tr("{0} ist gerade nicht erreichbar. Sobald es wieder geht, lädt das Video von selbst.", LABEL[p])
      : tr("Auf {0} läuft gerade nichts. Sobald ein Stream startet, lädt das Video von selbst.", LABEL[p])),
    el("button", { type: "button", class: "primary", onclick: (e) => { e.target.disabled = true; showVideo(true); } }, tr("Neu laden")));
  $("player").replaceChildren(box);
}

/* ---------- Internet da? ---------- */
const misses = {}; // Plattform -> wie oft hintereinander nicht erreichbar, ab 2 gilt sie als weg
const gone = (p) => misses[p] >= 2;
let onlineTimer = 0;
function watchOnline(ms) { clearTimeout(onlineTimer); onlineTimer = setTimeout(checkOnline, ms); }
async function checkOnline() {
  const used = PLATFORMS.filter((p) => rooms[p]);
  try {
    const now = used.length ? await api("/api/online?p=" + used.join()) : {};
    for (const p of used) {
      const was = gone(p);
      misses[p] = now[p] ? 0 : (misses[p] || 0) + 1;
      if (was === gone(p)) continue;
      header();
      if (was) { rooms[p]?.wake?.(); loadLive(); }
      if ($("video").value === p && videoMode) was ? showVideo() : showNoVideo(p, "gone");
    }
  } catch { /* MultiChat startet gerade neu */ }
  watchOnline(used.some((p) => misses[p]) ? 4000 : 20000);
}
watchOnline(20000);
addEventListener("offline", () => watchOnline(0));
addEventListener("online", () => watchOnline(0));

/* ---------- Auslastung in der oberen Leiste ---------- */
let rate = 0, last = null, statsTimer = 0;
const miniStats = el("div", { class: "count stats", hidden: true }); // Kurzfassung fuer die eingeklappte Leiste, steht bei den Zuschauerzahlen
miniStats.setAttribute("role", "img");
// Prozessor: Chip mit Beinchen an allen Seiten. Arbeitsspeicher: Riegel mit Kontakten unten
const STAT_ICONS = ['<rect x="5" y="5" width="10" height="10" rx="1.5"/><rect x="8" y="8" width="4" height="4"/><path d="M8 5V2M12 5V2M8 18v-3M12 18v-3M5 8H2M5 12H2M18 8h-3M18 12h-3"/>',
  '<path d="M2 5h16v3.5a1.5 1.5 0 0 0 0 3V14H2v-2.5a1.5 1.5 0 0 0 0-3z"/><path d="M5.5 8v3M8.5 8v3M11.5 8v3M14.5 8v3M5 14v2.5M8.3 14v2.5M11.7 14v2.5M15 14v2.5"/>'];
function statIcon(i) {
  const n = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  n.setAttribute("viewBox", "0 0 20 20"); n.setAttribute("aria-hidden", "true"); n.innerHTML = STAT_ICONS[i];
  return n;
}
function fillStats([cpu, ram, chat]) {
  const box = $("stats"), rows = [cpu, ram, chat];
  [...box.children].forEach((n, i) => n.replaceChildren(...(STAT_ICONS[i] ? [statIcon(i)] : []), rows[i]));
  miniStats.replaceChildren(statIcon(0), cpu, statIcon(1), ram, el("span", {}, chat));
  box.title = miniStats.title = tr("Auslastung durch MultiChat, Video und Emotes mitgerechnet") + `\n${tr("Prozessor")}: ${cpu}\n${tr("Arbeitsspeicher")}: ${ram}`;
  for (const n of [box, miniStats]) n.setAttribute("aria-label", `${tr("Prozessor")} ${cpu}, ${tr("Arbeitsspeicher")} ${ram}, ${chat}`);
}
async function showStats() {
  clearTimeout(statsTimer);
  const box = $("stats"), on = prefs.stats && !DOCK;
  box.hidden = miniStats.hidden = !on;
  if (!on) { last = null; return; }
  if (!document.hidden) try { // sieht gerade niemand, dann auch nicht messen
    const d = await api("/api/memory"), now = performance.now(), sec = last ? d.at - last.at : 0;
    if (sec > 1) {
      const cpu = Math.max(0, Math.min(100, (d.cpu - last.cpu) / sec / d.cores * 100)), per = (rate - last.rate) / ((now - last.now) / 1000);
      const texts = [`${cpu < 10 ? cpu.toFixed(1) : Math.round(cpu)} %`, d.mb < 1000 ? `${d.mb} MB` : `${(d.mb / 1024).toFixed(1)} GB`, tr("{0} Nachr./s", per < 10 ? per.toFixed(1) : Math.round(per))];
      fillStats(LANG === "de" ? texts.map((t) => t.replace(/(\d)\.(\d)/, "$1,$2")) : texts);
    }
    if (!last || sec > 1) last = { ...d, now, rate };
  } catch { /* naechster Versuch folgt */ }
  else last = null; // nach einer Pause neu anfangen
  clearTimeout(statsTimer);
  statsTimer = setTimeout(showStats, 3000);
}

/* ---------- Arbeitsspeicher begrenzen ---------- */
// Nur mit eingetragener Grenze. Eine harte Grenze kennt der eingebaute Browser nicht, darum wird stufenweise gespart.
let calm = 0, over = 0, trimmed = 0, ramSeen = 0;
async function watchMemory() {
  if (!prefs.ram || DOCK) { calm = over = 0; warnMemory(); return; }
  let mb;
  try { mb = (await api("/api/memory")).mb; } catch { return; }
  if (mb > prefs.ram) {
    calm = 0; over++;
    if (saver < 2) { saver++; follow(); swapEmotes(); }
    // Zu oft aufraeumen wuerde selbst ruckeln, weil der Browser danach alles neu laden muss
    if (Date.now() - trimmed > 120000) { trimmed = Date.now(); api("/api/trim", {}).catch(() => {}); }
  } else {
    over = 0;
    if (saver && mb < prefs.ram * 0.6) { if (++calm >= 30) { calm = 0; saver--; swapEmotes(); } } // zehn Minuten lang viel Luft
    else calm = 0;
  }
  warnMemory(mb);
}
// Erst wenn alles gespart ist und es danach noch eine Minute lang nicht reicht, ist die Grenze wirklich zu niedrig.
function warnMemory(mb = 0) {
  const show = saver > 1 && over > 4 && prefs.ram_ignore !== prefs.ram, box = $("ram-warn");
  if (show) {
    const better = Math.ceil(mb * 1.3 / 100) * 100;
    $("ram-text").textContent = tr("Deine Speichergrenze von {0} MB ist zu niedrig, MultiChat braucht gerade {1} MB. Der Chat könnte dadurch ruckeln.", prefs.ram, mb) + ($("video").value ? " " + tr("Ohne Video braucht es deutlich weniger.") : "");
    $("ram-more").textContent = tr("Auf {0} MB erhöhen", better);
    $("ram-more").onclick = () => setLimit(better);
  }
  if (box.hidden === show) box.hidden = !show;
}
function setLimit(mb) { savePrefs({ ram: mb }); newLimit(); }
function newLimit() { // neue Grenze, neuer Versuch
  if (ramSeen === prefs.ram) return;
  ramSeen = prefs.ram;
  over = calm = saver = 0;
  swapEmotes(); warnMemory();
}
$("ram-hide").onclick = () => { savePrefs({ ram_ignore: true }); prefs.ram_ignore = state.prefs.ram_ignore = prefs.ram; warnMemory(); };
setInterval(watchMemory, 20000);

/* ---------- Einstellungen ---------- */
const form = $("setup-form"), f = form.elements;
// Aus "https://www.twitch.tv/name?x=1" oder "youtube.com/@name/live" wird "name".
function channelName(value, platform) {
  const v = value.trim().replace(/^(https?:\/\/)?(www\.|m\.)?(twitch\.tv|kick\.com|youtube\.com|tiktok\.com)\//i, "").replace(/^(channel|c|user)\//i, "").split(/[/?#]/)[0].replace(/^@/, "");
  return platform === "youtube" && /^UC[\w-]{22}$/.test(v) ? v : v.toLowerCase();
}

function applyState(next) {
  const old = state, wasStream = prefs.stream, hadEmotes = Object.values(EXTRA).map((k) => prefs[k]).join(), marks = marksOf(), muted = JSON.stringify(prefs.muted);
  state = next = dockView(next);
  Object.assign(prefs, next.prefs, DOCK ? dockPrefs : {});
  prefs.anim ??= !lessMotion.matches;
  document.body.classList.toggle("stream", prefs.stream);
  document.body.classList.toggle("linux", state.system === "linux");
  document.body.classList.toggle("darwin", state.system === "darwin");
  document.body.classList.toggle("notray", !state.can_tray);
  document.body.classList.toggle("nofrost", !state.can_frost);
  $("unsafe").hidden = state.safe !== false;
  $("stream").setAttribute("aria-pressed", prefs.stream);
  $("stream").textContent = prefs.stream ? tr("Streaming-Modus: an") : tr("Streaming-Modus: aus");
  if (!$("setup").open) showDesign(prefs);
  else if (wasStream !== prefs.stream) { showPrivate(); showBackup(); previewDesign(); }
  showSide(); showLayout(); showLogTab();
  if (old.users.twitch !== next.users.twitch) if (rooms.twitch) checkMod(rooms.twitch);
  if (!mineTimer) mine = next.emotes;
  syncRooms(old, next); showDots();
  if (JSON.stringify(old.streamers) !== JSON.stringify(next.streamers) || old.users.twitch !== next.users.twitch) loadLive();
  if (hadEmotes !== Object.values(EXTRA).map((k) => prefs[k]).join()) loadEmotes();
  if (muted !== JSON.stringify(prefs.muted) || !old.setup.kick_redirect) showMuted();
  if (prefs.insults) loadInsults();
  newLimit();
  if ($("stats").hidden === prefs.stats) showStats();
  swapEmotes();
  showUpdateButtons(); warnSlow();
  if (marks !== marksOf()) { messages.forEach(markHit); card?.showMute?.(); }
  header(); showLogins(); showNews();
}
function showLogins() {
  for (const p of WRITE) {
    const u = state.users[p], dot = document.querySelector(`[data-tab=${p}] .dot`);
    dot.classList.toggle("on", !!u);
    dot.title = u ? tr("angemeldet") : tr("nicht angemeldet");
    $("login-" + p).replaceChildren(...(u
      ? [el("span", {}, prefs.stream ? tr("Angemeldet (Konto ausgeblendet)") : tr("Angemeldet als {0}", u)), el("button", { type: "button", onclick: async () => { try { applyState(await api("/api/logout", { platform: p })); } catch (e) { alertIn(e.message); } } }, tr("Abmelden"))]
      : [el("span", {}, tr("Nicht angemeldet, nur mitlesen")), el("button", { type: "button", disabled: prefs.stream, onclick: p === "twitch" ? loginTwitch : () => loginWeb(p) }, tr("Bei {0} anmelden", LABEL[p]))]));
  }
}
/* Design: Vorschau sofort, ohne Speichern beim Schliessen zurueck */
const ACCENTS = { Lila: "#a970ff", Blau: "#4aa3ff", Türkis: "#2dd4bf", Grün: "#53fc18", Gelb: "#ffbf47", Orange: "#ff8f4d", Rot: "#ff5c6c", Pink: "#ff6ec7" };
for (const [name, color] of Object.entries(ACCENTS)) {
  const b = el("button", { type: "button", class: "swatch", title: tr(name), onclick: () => { f.accent.value = color; previewDesign(); } });
  b.dataset.color = color; b.style.background = color; b.setAttribute("aria-label", tr(name));
  $("accents").querySelector(".custom").before(b);
}
const design = () => ({ theme: f.theme.value, accent: f.accent.value, name_colors: f.name_colors.checked, zebra: f.zebra.checked,
  anim: f.anim.checked, anim_off: ANIMS.map(([n]) => n).filter((n) => !f["move_" + n].checked).join(), anim_speed: f.anim_speed.value,
  font: +f.font.value, frost: state.system !== "linux" ? +f.frost.value : f.frosted.checked ? prefs.frost || 40 : 0, tint: tintOf(+f.tint.value) });
function previewDesign() {
  const d = design();
  $("glass-sliders").hidden = d.theme !== "glass" || !native;
  for (const n of ["font", "frost", "tint"]) f[n].nextElementSibling.textContent = f[n].value;
  showDesign(d);
  showSwatch(d.accent);
}
function showSwatch(color) { for (const b of document.querySelectorAll(".swatch")) { b.classList.toggle("on", b.dataset.color === color); b.setAttribute("aria-pressed", b.dataset.color === color); } }
// Regler und Farbwaehler melden sich viel oefter, als ein Bild gezeichnet wird. Sonst staut sich alles, und die Vorschau hinkt hinterher.
let previewRun = 0;
document.querySelector("[data-panel=design]").addEventListener("input", (e) => {
  if (e.target === f.accent) return dragAccent();
  cancelAnimationFrame(previewRun);
  previewRun = requestAnimationFrame(previewDesign);
});
// Beim Ziehen im Farbwaehler faerbt sich erst alles ausser dem Chat: Mit seinen vielen Zeilen kostet er am meisten. Er folgt, sobald die Maus kurz ruht.
let accentRun = 0, accentTimer = 0;
const around = () => document.querySelectorAll("#titlebar, header, #foldline, #resizer, #toggle-side, #side, .searchbar, #composer, #vsplit, #setup");
function dragAccent() {
  cancelAnimationFrame(accentRun);
  accentRun = requestAnimationFrame(() => { for (const n of around()) accentOn(n, f.accent.value); showSwatch(f.accent.value); });
  clearTimeout(accentTimer);
  accentTimer = setTimeout(() => { settleAccent(); if ($("setup").open) { look = design(); paintDesign(look); } }, 180);
}
function settleAccent() {
  cancelAnimationFrame(accentRun); cancelAnimationFrame(previewRun); clearTimeout(accentTimer);
  for (const n of around()) { n.style.removeProperty("--accent"); n.style.removeProperty("--on-accent"); }
}
$("setup").addEventListener("close", () => { settleAccent(); showDesign(prefs); });

function showTab(name) {
  $("setup").dataset.tab = name;
  $("shade").classList.toggle("see", name === "design"); // damit man das Design hinter den Einstellungen sieht
  for (const b of document.querySelectorAll("[data-tab]")) b.setAttribute("aria-current", b.dataset.tab === name);
  for (const s of document.querySelectorAll("[data-panel]")) s.hidden = s.dataset.panel !== name;
  document.querySelector(".set-body").scrollTop = 0;
  if (name === "obs") obsCall("/api/obs");
  if (name === "backup") showBackup();
  $("ram-now").textContent = "";
  if (name === "general") api("/api/memory").then((d) => { $("ram-now").textContent = tr("Gerade braucht MultiChat {0} MB, Video und Emotes mitgerechnet.", d.mb); }).catch(() => {});
  if (name === "animation") { showAnimForm(); playDemo(); }
}
for (const b of document.querySelectorAll("[data-tab]")) b.onclick = () => showTab(b.dataset.tab);
/* Tab "Animation": ein Schalter je Animation und eine kleine Vorfuehrung */
$("anim-list").append(...ANIMS.map(([name, title, text]) => el("label", { class: "check" },
  el("input", { type: "checkbox", name: "move_" + name }), el("span", {}, title, el("small", {}, text)))));
let demoTimer = 0;
function playDemo() {
  const list = $("anim-demo").firstElementChild, say = [["twitch", "pixelpia", tr("Hallo zusammen!")], ["kick", "NightOwl77", "GG 🎉"],
    ["youtube", "ben_boardgame", tr("Schöner Stream heute")], ["twitch", "lunaflux", tr("So gleitet der Chat")]];
  clearInterval(demoTimer);
  list.replaceChildren();
  const next = () => {
    const line = say.shift();
    if (!line || !$("setup").open) { clearInterval(demoTimer); return; }
    const row = el("div", { class: "msg " + line[0] }, logo(line[0]), el("b", {}, line[1]), " " + line[2]);
    list.append(row);
    if (moves("messages")) slideUp(list, row.offsetHeight);
  };
  next();
  demoTimer = setInterval(next, 480);
}
$("anim-play").onclick = playDemo;
/* Leistungsprofile: Eine Wahl stellt mehrere Schalter um. Wer davon einen verstellt, landet bei "Benutzerdefiniert" */
const PROFILE_TEXT = {
  high: [tr("Hoch (empfohlen für moderne Geräte)"), tr("Alle Animationen, bewegte Emotes.")],
  medium: [tr("Mittel"), tr("Ein paar leichte Animationen, bewegte Emotes.")],
  low: [tr("Niedrig"), tr("Keine Animationen, Emotes stehen still.")],
  lowest: [tr("Sehr niedrig"), tr("Wie Niedrig, dazu ohne Emotes von 7TV, BetterTTV und FrankerFaceZ.")],
  custom: [tr("Benutzerdefiniert"), tr("Deine eigene Mischung aus Animationen und Emotes. Ein Profil stellt sie in einem Schritt um.")],
};
const showProfileText = () => { $("profile-text").textContent = PROFILE_TEXT[f.profile.value][1]; };
// Schalter im Formular, die zu einem Profil gehoeren: [Feld, Wert im Profil]
function profileFields(name) {
  const p = state.profiles[name], out = [];
  for (const k of ["emote_anim", "anim", "bttv", "ffz", "seventv"]) out.push([f[k], p[k]]);
  if ("anim_off" in p) for (const [n] of ANIMS) out.push([f["move_" + n], !p.anim_off.split(",").includes(n)]);
  return out;
}
f.profile.onchange = () => {
  if (f.profile.value !== "custom") for (const [field, on] of profileFields(f.profile.value)) field.checked = on;
  showProfileText(); previewDesign(); showAnimForm();
};
form.addEventListener("input", (e) => {
  if (e.target === f.profile || f.profile.value === "custom" || profileFields(f.profile.value).every(([field, on]) => field.checked === on)) return;
  f.profile.value = "custom"; showProfileText();
});
function showAnimForm() { $("anim-system").hidden = f.anim.checked || !lessMotion.matches; $("anim-parts").disabled = $("anim-play").disabled = !f.anim.checked; }
document.querySelector("[data-panel=animation]").addEventListener("input", () => { previewDesign(); showAnimForm(); playDemo(); });
/* OBS-Plugin */
function showObs(d) {
  const text = !d.obs ? tr("OBS wurde auf diesem PC nicht gefunden.")
    : !d.fits ? tr("Gefunden: OBS {0}. Das Plugin braucht Version 32 oder neuer.", d.obs)
    : !d.installed ? tr("Gefunden: OBS {0}. Das Plugin ist noch nicht installiert.", d.obs)
    : d.loaded ? tr("Das Plugin ist installiert und läuft gerade in OBS.") : tr("Das Plugin ist installiert. Starte OBS (neu), dann ist das Dock da.");
  $("obs-status").textContent = text;
  $("obs-install").hidden = !d.fits || (d.installed && d.current);
  $("obs-install").textContent = d.installed ? tr("Plugin erneuern") : tr("In OBS installieren");
  $("obs-remove").hidden = !d.installed;
}
const obsCall = async (path, body) => { try { showObs(await api(path, body)); } catch (e) { alertIn(e.message); } };
$("obs-install").onclick = () => obsCall("/api/obs/install", {});
$("obs-remove").onclick = () => obsCall("/api/obs/remove", {});
const PRIVATE = ["words", "people", "twitch_client_id", "kick_client_id", "kick_client_secret", "youtube_client_id", "youtube_client_secret"];
function showPrivate() {
  for (const k of WRITE) { f[k + "_client_id"].value = state.setup[k + "_client_id"] || ""; }
  for (const k of ["kick", "youtube"]) {
    f[k + "_client_secret"].value = "";
    f[k + "_client_secret"].placeholder = state.setup[k + "_has_secret"] ? tr("gespeichert") : "";
  }
  f.words.value = prefs.words; f.people.value = prefs.people;
  // Im Streaming-Modus kommen private Werte gar nicht erst ins Formular.
  for (const k of PRIVATE) {
    f[k].disabled = prefs.stream;
    if (prefs.stream) { f[k].value = ""; f[k].placeholder = tr("ausgeblendet"); }
    else if (!k.endsWith("_secret")) f[k].placeholder = { words: tr("z. B. dein Name"), people: tr("z. B. ein Mod oder Freund") }[k] || "";
  }
  $("stream-note").hidden = !prefs.stream;
}
/* Backup. Das Dateifenster oeffnet der Server, hier steht nur, was dabei herauskam. */
// Verschluesseltes Backup: AES-256-GCM, der Schluessel kommt mit PBKDF2 aus dem Passwort. GCM merkt auch, wenn jemand die
// Datei veraendert hat. Das Passwort bleibt in dieser Seite und wird nirgends gespeichert.
const ROUNDS = 1000000, BACKUP_TAG = new TextEncoder().encode("MultiChat-Backup-2");
const toText = (bytes) => { let s = ""; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s); };
const toBytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
async function backupKey(password, salt, rounds) {
  if (!window.crypto?.subtle) throw new Error(tr("Auf diesem System fehlt die Verschlüsselung."));
  // normalize: ein "ä" sieht je nach System innen anders aus
  const raw = await crypto.subtle.importKey("raw", new TextEncoder().encode(password.normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: rounds }, raw, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function lockBackup(settings, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: BACKUP_TAG }, await backupKey(password, salt, ROUNDS), new TextEncoder().encode(JSON.stringify(settings)));
  return { cipher: "AES-256-GCM", kdf: "PBKDF2-SHA256", rounds: ROUNDS, salt: toText(salt), iv: toText(iv), data: toText(new Uint8Array(data)) };
}
async function unlockBackup(box, password) {
  const key = await backupKey(password, toBytes(box.salt), box.rounds);
  let data;
  try { data = await crypto.subtle.decrypt({ name: "AES-GCM", iv: toBytes(box.iv), additionalData: BACKUP_TAG }, key, toBytes(box.data)); }
  catch { throw new Error(tr("Das Passwort stimmt nicht, oder die Datei ist beschädigt.")); }
  return JSON.parse(new TextDecoder().decode(data));
}
let backupFile = null; // ausgesuchtes, noch verschlossenes Backup
const backupDo = async (run) => {
  const all = document.querySelectorAll("[data-panel=backup] :is(button, input)");
  for (const b of all) b.disabled = true;
  try { await run(); } catch (e) { alertIn(e.message); }
  for (const b of all) b.disabled = prefs.stream;
};
function showBackup() {
  backupFile = null;
  $("backup-found").hidden = $("backup-locked").hidden = true; $("backup-done").textContent = "";
  for (const id of ["backup-pass", "backup-again", "backup-key"]) $(id).value = "";
  for (const b of document.querySelectorAll("[data-panel=backup] :is(button, input)")) b.disabled = prefs.stream;
}
$("setup").addEventListener("close", showBackup); // kein Passwort im Formular stehen lassen
$("backup-save").onclick = () => backupDo(async () => {
  const password = $("backup-pass").value;
  if (password.length < 8) throw new Error(tr("Das Passwort braucht mindestens 8 Zeichen."));
  if (password !== $("backup-again").value) throw new Error(tr("Die beiden Passwörter sind nicht gleich."));
  const { settings } = await api("/api/backup/data", {});
  const d = await api("/api/backup/save", { box: await lockBackup(settings, password) });
  if (d.name) { showBackup(); $("backup-done").textContent = tr("Verschlüsselt gespeichert als {0}", d.name); }
});
function foundBackup(d) {
  $("backup-text").textContent = tr("Backup vom {0} mit {1} Streamern, aus Version {2}. Deine jetzigen Einstellungen und Streamer werden ersetzt, Anmeldungen bleiben.",
    new Date(d.date).toLocaleString(LANG === "de" ? "de-DE" : "en-GB", { dateStyle: "medium", timeStyle: "short" }), d.streamers, d.version);
  $("backup-found").hidden = false;
}
$("backup-open").onclick = () => backupDo(async () => {
  const d = await api("/api/backup/open", {});
  if (!d.date) return;
  showBackup();
  if (d.locked) { backupFile = d; $("backup-locked").hidden = false; } else foundBackup(d);
}).then(() => { if (backupFile) $("backup-key").focus(); });
$("backup-unlock").onclick = () => backupDo(async () => {
  const d = backupFile, settings = await unlockBackup(d.locked, $("backup-key").value), { streamers } = await api("/api/backup/check", { settings });
  showBackup(); foundBackup({ ...d, streamers });
}).then(() => { if (backupFile) $("backup-key").select(); });
// Eingabe in einem der Felder soll nicht die Einstellungen speichern
for (const [id, button] of [["backup-pass", "backup-save"], ["backup-again", "backup-save"], ["backup-key", "backup-unlock"]])
  $(id).addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $(button).click(); } });
$("backup-load").onclick = () => backupDo(async () => {
  const d = await api("/api/backup/load", {});
  applyState(d);
  mine = state.emotes;
  if (d.prefs.lang !== LANG) { location.reload(); return; }
  openSetup("backup"); showDesign(prefs); // Formular neu fuellen, sonst schriebe "Speichern" den alten Stand zurueck
  $("backup-done").textContent = tr("Das Backup ist wiederhergestellt.");
});
$("backup-no").onclick = $("backup-stop").onclick = showBackup;
/* Streamer-Profile: erst "Speichern" uebernimmt sie */
let draft = [];
function showDraft() {
  $("streamer-list").replaceChildren(...draft.map((x, at) => {
    const field = (key, label, hint) => {
      const i = el("input", { value: x[key], placeholder: hint, oninput: () => { x[key] = i.value; } });
      i.dataset.key = key;
      return el("label", { class: key }, el("span", {}, PLATFORMS.includes(key) ? logo(key) : null, label), i);
    };
    const del = el("button", { type: "button", onclick: () => { draft = draft.filter((y) => y !== x); askSave(false); showDraft(); } }, tr("Entfernen"));
    del.setAttribute("aria-label", tr("{0} entfernen", x.name || tr("Neuen Streamer")));
    const move = (by, sign, label) => {
      const b = el("button", { type: "button", class: "move", title: label, disabled: !draft[at + by], onclick: () => moveStreamer(at, by) }, sign);
      b.setAttribute("aria-label", `${x.name || tr("Neuen Streamer")}: ${label}`);
      return b;
    };
    return el("li", { class: x.id && x.id === state.active ? "now" : "" },
      field("name", "Name", tr("z. B. ein Streamer")), el("div", { class: "order" }, move(-1, "↑", tr("Nach oben")), move(1, "↓", tr("Nach unten")), del), ...PLATFORMS.map((p) => field(p, LABEL[p], tr("Name oder Link"))));
  }));
}
// Tauscht mit dem Nachbarn. Die Reihenfolge gilt auch fuer die Liste oben links.
function moveStreamer(at, by) {
  const list = $("streamer-list"), box = document.querySelector(".set-body"), tops = [...list.children].map((n) => n.getBoundingClientRect().top), to = at + by;
  [draft[at], draft[to]] = [draft[to], draft[at]];
  askSave(false); showDraft();
  const rows = list.children, keys = rows[to].querySelectorAll(".move"), key = keys[by < 0 ? 0 : 1];
  box.scrollTop += rows[to].getBoundingClientRect().top - tops[at]; // der verschobene bleibt unter der Maus, so geht es mit weiteren Klicks weiter
  (key.disabled ? keys[by < 0 ? 1 : 0] : key).focus({ preventScroll: true });
  if (moves("lists")) for (const [now, was] of [[to, at], [at, to]]) {
    const gap = tops[was] - rows[now].getBoundingClientRect().top;
    if (gap) rows[now].animate([{ translate: `0 ${gap}px` }, { translate: "0 0" }], { duration: 220 * pace, easing: "cubic-bezier(.2, .7, .3, 1)" });
  }
}
const cleanDraft = () => draft.map((x) => ({ ...x, name: x.name.trim(), ...Object.fromEntries(PLATFORMS.map((p) => [p, channelName(x[p], p)])) }));
function addStreamer() {
  draft.push({ id: "", name: "", twitch: "", kick: "", youtube: "", tiktok: "" });
  askSave(false); showDraft();
  $("streamer-list").lastElementChild.querySelector("input").focus();
}
$("add-streamer").onclick = addStreamer;
function openSetup(tab = "channels") {
  draft = structuredClone(state.streamers); showDraft();
  showPrivate();
  f.lang.value = LANG; f.hover.checked = prefs.hover; f.emote_anim.checked = prefs.emote_anim; f.ram.value = prefs.ram || ""; f.stats.checked = prefs.stats; f.profile.value = prefs.profile || "custom"; showProfileText(); f.mentions.checked = prefs.mentions; f.insults.checked = prefs.insults; f.insults_tr.checked = prefs.insults_tr; f.insults_tr.disabled = !prefs.insults; f.suggest.checked = prefs.suggest; for (const k of Object.values(EXTRA)) f[k].checked = prefs[k]; f.side.checked = !prefs.side_hidden; f.chat_pos.value = prefs.chat_pos; f.side_pos.value = prefs.side_pos; f.on_close.value = prefs.on_close; f.tray.checked = prefs.tray; f.on_close.disabled = !prefs.tray;
  f.theme.value = prefs.theme; f.accent.value = prefs.accent; f.name_colors.checked = prefs.name_colors; f.zebra.checked = prefs.zebra;
  f.anim.checked = prefs.anim;
  for (const [n] of ANIMS) f["move_" + n].checked = !prefs.anim_off.split(",").includes(n);
  f.anim_speed.value = prefs.anim_speed;
  f.font.value = prefs.font; f.frost.value = prefs.frost; f.frosted.checked = prefs.frost > 0; f.tint.min = state.system === "linux" ? 0 : 50; f.tint.value = sliderOf(prefs.tint);
  previewDesign();
  $("redirect").textContent = state.setup.kick_redirect;
  $("redirect-youtube").textContent = state.setup.youtube_redirect;
  showLogins();
  $("version").textContent = `Version ${state.version}`;
  $("setup-msg").textContent = "";
  for (const p of WRITE) document.querySelector(`[data-panel=${p}] details`).open = !state.users[p];
  askSave(false);
  showTab(tab);
  if (!$("setup").open) openDialog($("setup"));
}
async function saveSetup() {
  applyState(await sendConfig({
    lang: f.lang.value, hover: f.hover.checked, emote_anim: f.emote_anim.checked, stats: f.stats.checked, ...(DOCK ? {} : { profile: f.profile.value }), ram: Math.round(+f.ram.value) || 0, mentions: f.mentions.checked, insults: f.insults.checked, insults_tr: f.insults_tr.checked, suggest: f.suggest.checked, ...Object.fromEntries(Object.values(EXTRA).map((k) => [k, f[k].checked])), side_hidden: !f.side.checked, chat_pos: f.chat_pos.value, ...(DOCK ? {} : { side_pos: f.side_pos.value }), on_close: f.on_close.value, tray: f.tray.checked, ...design(),
    streamers: cleanDraft(),
    ...Object.fromEntries(PRIVATE.filter((k) => !f[k].disabled).map((k) => [k, f[k].value])),
  }));
}
$("open-setup").onclick = () => openSetup();
$("stream").onclick = async () => {
  const on = !prefs.stream;
  // Einschalten wirkt sofort, auch falls das Speichern scheitert.
  if (on) applyState({ ...state, prefs: { ...state.prefs, stream: true } });
  try { applyState(await api("/api/config", { stream: on })); } catch (e) { $("setup").open ? alertIn(e.message) : toast(e.message, true); }
};
// Geaendertes Design und Streamer beim Schliessen nicht stillschweigend verwerfen.
function askSave(on) {
  $("ask-save").hidden = !on;
  document.querySelector(".set-foot").hidden = on;
  if (on) $("ask-yes").focus();
}
function closeSetup() {
  if (Object.entries(design()).some(([k, v]) => prefs[k] !== v) || JSON.stringify(cleanDraft().filter((x) => x.name || PLATFORMS.some((p) => x[p]))) !== JSON.stringify(state.streamers)) askSave(true);
  else $("setup").close();
}
$("setup-close").onclick = closeSetup;
f.insults.onchange = () => { f.insults_tr.disabled = !f.insults.checked; };
f.tray.onchange = () => { f.on_close.disabled = !f.tray.checked; };
$("setup").addEventListener("cancel", (e) => { e.preventDefault(); closeSetup(); });
$("ask-no").onclick = () => $("setup").close();
form.addEventListener("input", () => askSave(false));
$("accents").addEventListener("click", () => askSave(false));
form.onsubmit = async (e) => { e.preventDefault(); try { await saveSetup(); $("setup").close(); if (prefs.lang !== LANG) location.reload(); } catch (err) { askSave(false); alertIn(err.message); } };
// Toasts liegen hinter dem Dialog, darum Fehler im Dialog zeigen.
let alertTimer;
function alertIn(text) {
  $("setup-msg").textContent = text;
  clearTimeout(alertTimer);
  alertTimer = setTimeout(() => { $("setup-msg").textContent = ""; }, 8000);
}

async function loginTwitch() {
  try {
    await saveSetup();
    const d = await api("/api/twitch/login", {});
    $("login-twitch").replaceChildren(el("span", {}, `Code: ${d.code}`), el("button", { type: "button", class: "primary", onclick: () => window.open(d.url, "_blank", "noopener") }, tr("Twitch öffnen und bestätigen")));
    const poll = async () => {
      try {
        if ((await api("/api/twitch/poll", {})).done) { applyState(await api("/api/status")); toast(tr("Twitch ist verbunden")); }
        else setTimeout(poll, d.interval * 1000);
      } catch (e) { alertIn(e.message); showLogins(); }
    };
    setTimeout(poll, d.interval * 1000);
  } catch (e) { alertIn(e.message); }
}
async function loginWeb(p) {
  try {
    await saveSetup();
    if (!state.setup[p + "_client_id"] || !state.setup[p + "_has_secret"]) throw new Error(tr("Zuerst {0} Client-ID und Client-Secret eintragen", LABEL[p]));
    $("login-" + p).replaceChildren(el("a", { href: `/${p}/login`, target: "_blank", rel: "noopener" }, tr("{0} öffnen und bestätigen", LABEL[p])));
  } catch (e) { alertIn(e.message); }
}
const refresh = async () => { try { const s = await api("/api/status"); if (state.version && (s.version !== state.version || s.build !== state.build)) location.reload(); if (JSON.stringify(dockView(s)) !== JSON.stringify(state)) applyState(s); } catch { /* naechster Versuch folgt */ } };
window.addEventListener("focus", refresh);
setInterval(refresh, 60000);
// Wartet auf Aenderungen aus dem anderen Fenster (App oder OBS-Dock)
(async () => {
  for (let known = "";;) {
    try {
      const { revision } = await api("/api/changes?since=" + known);
      if (known && revision !== known) await refresh();
      known = revision;
    } catch { known = "-"; await wait(3000); }
  }
})();

/* ---------- Fenster schliessen ---------- */
// Der Server ruft askLeave auf, wenn beim X noch nichts festgelegt ist, und setAway, wenn das Fenster neben der Uhr liegt
function askLeave() {
  if (!$("leave").open) openDialog($("leave"));
  $("leave-tray").focus();
  return true;
}
function setAway(away) { splash(away); if (away) { videoRun++; videoMode = ""; $("player").replaceChildren(); } else if ($("video").value) showVideo(); }
for (const mode of ["tray", "quit"]) $("leave-" + mode).onclick = async () => {
  $("leave").close();
  try { await api("/api/window", { action: "leave", mode }); } catch (e) { toast(e.message, true); }
};
$("leave-cancel").onclick = () => $("leave").close();

/* ---------- Hinweis nach einem Update und Einfuehrung ---------- */
// Der Server weiss, was noch aussteht. Wer es in der App bestaetigt, hat es auch im OBS-Dock erledigt.
function showNews() {
  if (VIEW !== "chat") return;
  const box = $("updated");
  if (state.updated && !box.open) {
    $("updated-text").textContent = state.updated_from ? tr("MultiChat wurde von {0} auf {1} aktualisiert.", state.updated_from, state.version) : tr("MultiChat ist jetzt auf Version {0}.", state.version);
    openDialog(box);
  } else if (!state.updated && box.open) box.close();
  if (state.tour && !$("tour").open) startTour();
  else if (!state.tour && $("tour").open && !tour.again) closeTour();
}
$("updated-ok").onclick = () => $("updated").close();
$("updated").onclose = () => { if (state.updated) { state.updated = false; sendConfig({ seen: true }).then(applyState).catch((e) => toast(e.message, true)); } };

const TOUR = [
  [null, tr("Willkommen bei MultiChat"), tr("Alle Chats deines Streams in einem Fenster. Diese kurze Tour zeigt dir das Wichtigste.")],
  ["streamer", tr("Streamer wechseln"), tr("In den Einstellungen legst du Streamer mit ihren Kanälen an, oben links wechselst du zwischen ihnen. Farbige Punkte zeigen, wo gerade gestreamt wird.")],
  ["filter", tr("Chats auswählen"), tr("Oben kannst du alle Chats zusammen oder nur eine Plattform zeigen. Daneben lässt sich der Stream als Video einblenden.")],
  ["modmode", tr("Mod-Modus"), tr("Schaltet die Werkzeuge zum Moderieren ein und aus. Ist er an, kannst du Nachrichten löschen und Nutzer sperren, wenn du dort Mod bist.")],
  ["composer", tr("Schreiben"), tr("Links wählst du, an welchen Chat deine Nachricht geht. Der Smiley öffnet die Emotes, ein / zeigt alle Befehle.")],
  ["fold", tr("Mehr Platz"), tr("Dieser Griff klappt die obere Leiste weg und wieder auf.")],
  ["open-setup", tr("Einstellungen"), tr("Lesen klappt ohne Anmeldung. Zum Schreiben und Moderieren verbindest du hier deine Konten. Auch Design, Sprache und Schriftgröße findest du hier.")],
];
const tour = { step: 0, steps: [], again: false };
function startTour(again = false) {
  document.body.classList.remove("nohead");
  Object.assign(tour, { step: 0, again, steps: TOUR });
  $("tour-lang").value = LANG;
  openDialog($("tour"));
  showTour();
}
function showTour() {
  const [id, title, text] = tour.steps[tour.step], last = tour.step === tour.steps.length - 1;
  $("tour-title").textContent = title;
  $("tour-text").textContent = text;
  $("tour-lang").hidden = $("tour-profile").hidden = tour.step > 0;
  showTourProfile();
  $("tour-count").textContent = `${tour.step + 1} / ${tour.steps.length}`;
  $("tour-back").hidden = !tour.step;
  $("tour-skip").hidden = last;
  $("tour-next").textContent = last ? tr("Fertig") : tr("Weiter");
  placeTour(id);
  $("tour-next").focus();
}
function placeTour(id = tour.steps[tour.step][0]) {
  if (id && !$(id).offsetWidth) id = null; // ohne Streamer fehlen manche Knoepfe noch, dann steht die Karte in der Mitte
  const spot = $("tour-spot"), card = $("tour-card"), gap = 14;
  const r = id ? $(id).getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
  const pad = id ? 5 : 0;
  spot.classList.toggle("none", !id);
  Object.assign(spot.style, { left: r.left - pad + "px", top: r.top - pad + "px", width: r.width + 2 * pad + "px", height: r.height + 2 * pad + "px" });
  const w = card.offsetWidth, h = card.offsetHeight, below = r.top + r.height + gap;
  const x = r.left + r.width / 2 - w / 2, y = !id ? (innerHeight - h) / 2 : below + h < innerHeight ? below : r.top - gap - h;
  card.style.left = Math.max(10, Math.min(x, innerWidth - w - 10)) + "px";
  card.style.top = Math.max(10, Math.min(y, innerHeight - h - 10)) + "px";
}
function closeTour() { $("tour").close(); showSide(); }
function endTour() {
  const first = !tour.again;
  closeTour();
  if (!first) return;
  state.tour = false;
  // Nichts gewaehlt: das empfohlene Profil. Wuenscht das System wenig Bewegung, bleibt es dabei.
  const pick = prefs.profile ? {} : { profile: lessMotion.matches ? "custom" : "high" };
  sendConfig({ tour: false, ...pick }).then(applyState).catch((e) => toast(e.message, true));
  if (!state.streamers.length) { openSetup(); addStreamer(); }
}
// Erste Frage der Tour. Aendern laesst sich das spaeter im Tab "Allgemein".
$("tour-profile").append(...["high", "medium", "low", "lowest"].map((name) => {
  const b = el("button", { type: "button", onclick: async () => {
    try { applyState(await sendConfig({ profile: name })); } catch (e) { toast(e.message, true); return; }
    document.body.classList.remove("nohead"); // die Tour zeigt auch die obere Leiste
    showDesign(prefs); showTourProfile();
    if (prefs.anim) animate($("tour-card"), "hello");
  } }, el("b", {}, PROFILE_TEXT[name][0]), el("small", {}, PROFILE_TEXT[name][1]));
  b.dataset.profile = name;
  return b;
}));
function showTourProfile() { for (const b of $("tour-profile").querySelectorAll("button")) b.setAttribute("aria-pressed", b.dataset.profile === prefs.profile); }
$("tour-next").onclick = () => { if (tour.step === tour.steps.length - 1) endTour(); else { tour.step++; showTour(); } };
$("tour-back").onclick = () => { tour.step--; showTour(); };
$("tour-skip").onclick = endTour;
$("tour").oncancel = (e) => { e.preventDefault(); endTour(); };
$("tour-lang").onchange = async () => {
  try { await sendConfig({ lang: $("tour-lang").value }); location.reload(); } catch (e) { toast(e.message, true); }
};
$("tour-again").onclick = () => { $("setup-close").click(); if (!$("setup").open) startTour(true); };
addEventListener("resize", () => { if ($("tour").open) placeTour(); });

/* ---------- Updates ---------- */
// Zwei Knoepfe fuer dasselbe: oben im Fenster und in den Einstellungen unter "Updates"
const UPDATES = [$("update"), $("update-here")];
const showUpdate = (text, busy) => { for (const b of UPDATES) { b.textContent = text; b.disabled = !!busy; } $("skip-update").disabled = !!busy; };
// Ignorieren gilt nur fuer die eine Version: Der Knopf oben ist dann weg, bei der naechsten kommt er wieder.
let newer = "";
function showUpdateButtons() {
  const skip = !!newer && prefs.skip_update === newer;
  UPDATES[0].hidden = !newer || skip;
  UPDATES[1].hidden = $("skip-update").hidden = !newer;
  $("skip-update").textContent = skip ? tr("Nicht mehr ignorieren") : tr("Dieses Update ignorieren");
  $("skip-hint").hidden = !skip;
}
$("skip-update").onclick = async () => { await savePrefs({ skip_update: prefs.skip_update === newer ? "" : newer }); showUpdateButtons(); };
async function checkUpdate(manual) {
  if (UPDATES[0].disabled) return; // laedt gerade
  try {
    const { new: v } = await api("/api/update");
    newer = v || ""; showUpdateButtons();
    if (v) showUpdate(tr("Update auf {0}", v));
    if (manual) $("version").textContent = v ? tr("Version {0} ist da.", v) : tr("Version {0} ist aktuell.", state.version);
  } catch (e) { if (manual) alertIn(e.message); }
}
$("check-update").onclick = () => checkUpdate(true);
for (const b of UPDATES) b.onclick = async () => {
  const label = b.textContent;
  const failed = (text) => { $("setup").open ? alertIn(text) : toast(text, true); showUpdate(label); };
  showUpdate(tr("Update wird geladen"), true);
  try {
    const { version } = await api("/api/update", {});
    showUpdate(tr("Wird neu gestartet"), true);
    const end = Date.now() + 60000;
    const wait = async () => {
      try { if ((await api("/api/status")).version === version) { location.reload(); return; } } catch { /* startet noch */ }
      if (Date.now() < end) setTimeout(wait, 1000);
      else failed(tr("Neustart dauert zu lange. Bitte MultiChat selbst neu starten."));
    };
    setTimeout(wait, 1500);
  } catch (e) { failed(e.message); }
};
setInterval(() => checkUpdate(), 6 * 3600 * 1000);

(async () => {
  try {
    const win = DOCK ? {} : await api("/api/window", { action: "init" });
    native = !!win.native; showFull(win.full); windowStyle(win.look);
    $("titlebar").hidden = !native;
    placeCounts();
    showMaximized();
    applyState(await api("/api/status"));
    if (!state.streamers.length && !state.tour && VIEW === "chat") { openSetup(); addStreamer(); }
  } catch (e) { toast(e.message, true); }
  if (STREAM) showSamples(); else checkUpdate();
})();
