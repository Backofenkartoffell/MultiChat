[English](README.md) · **Deutsch**

<img src="docs/logo.svg" alt="MultiChat-Logo" width="96">

# MultiChat

**Twitch, Kick, YouTube und TikTok in einem Chatfenster.** Mitlesen, mitschreiben und moderieren, ohne zwischen Tabs zu springen. Für Windows und Linux.

### [Download für Windows herunterladen](https://github.com/Backofenkartoffell/MultiChat/releases/latest/download/MultiChat-Setup.exe) · [Download für Linux](#linux) · [Werkzeuge für OBS](https://github.com/Backofenkartoffell/MultiChat-OBS-Tools)

**So geht's los:** Installieren, Kanal eintragen, fertig. **Zum Mitlesen brauchst du keine Anmeldung.**

| | Mitlesen | Schreiben | Moderieren | Video |
|---|:---:|:---:|:---:|:---:|
| **Twitch, Kick** | ✅ | ✅ | ✅ | ✅ |
| **YouTube** | ✅ | ✅ Einrichtung aufwendig | ✅ | ✅ |
| **TikTok** | ✅ inoffiziell | – | – | – |

## Vorschau

Ein Klick auf eine Zeile zeigt die Funktion.

<details name="vorschau" open>
<summary><b>Chat und Moderation</b></summary>

Alle Chats laufen in einem Fenster. Löschen, Timeout und Bann gehen direkt an der Nachricht, mit einer kurzen Rückfrage. Subs, Bits und Kicks fallen farbig auf.

![Chats von vier Plattformen in einem Fenster, ein Spammer bekommt einen Timeout, dann erscheinen Subs und Bits farbig im Chat und unter Events](docs/de/chat.gif)

</details>

<details name="vorschau">
<summary><b>Streamer wechseln</b></summary>

Ein Profil je Streamer, Punkte zeigen, wer wo live ist. Die Mod-Werkzeuge lassen sich mit einem Klick aus- und einblenden.

![Oben wird von einem Streamer zum nächsten gewechselt, dann werden die Mod-Werkzeuge aus- und wieder eingeblendet](docs/de/streamer.gif)

</details>

<details name="vorschau">
<summary><b>Emotes</b></summary>

Emotes von Twitch, Kick, BetterTTV, FrankerFaceZ und 7TV, mit Favoriten. Ein Kick-Emote geht nur an Kick.

![In der Emote-Auswahl wird ein Kick-Emote zum Favoriten und in die Nachricht gesetzt, die dann nur an Kick geht](docs/de/emotes.gif)

</details>

<details name="vorschau">
<summary><b>Vorschläge und Befehle</b></summary>

Beim Tippen erscheinen passende Emotes, Namen und Befehle. Tab fügt sie ein, Enter sendet weiter deine Nachricht.

![Beim Tippen erscheinen passende Emotes über dem Textfeld, dann bekommt ein Spammer mit dem Befehl /timeout einen Timeout](docs/de/typing.gif)

</details>

<details name="vorschau">
<summary><b>Umfragen</b></summary>

`/poll` startet eine Umfrage. Zuschauer schreiben eine Nummer in den Chat, und MultiChat zählt die Stimmen aller Plattformen zusammen.

![Eine Umfrage wird angelegt, die Stimmen von vier Plattformen füllen die Balken, dann steht das Ergebnis im Chat](docs/de/poll.gif)

</details>

<details name="vorschau">
<summary><b>Antworten und Beleidigungen</b></summary>

Antworten an dich und @Erwähnungen fallen auf. Für Mods kann MultiChat außerdem Beleidigungen in über 30 Sprachen markieren und zeigen, was sie bedeuten. Im Chat wird nichts zensiert, die Sternchen gibt es nur in diesem Bild.

![Eine Antwort und eine Erwähnung sind lila umrahmt, drei Beleidigungen in verschiedenen Sprachen rot markiert, dann die zwei Schalter in den Einstellungen](docs/de/highlights.gif)

</details>

<details name="vorschau">
<summary><b>Video</b></summary>

Den Stream dazu ansehen, die Größe ziehen, den Chat unten, rechts oder links zeigen.

![Die Linie zwischen Video und Chat wird gezogen, der Chat wechselt die Seite](docs/de/video.gif)

</details>

<details name="vorschau">
<summary><b>Design</b></summary>

Farbschemas, Akzentfarben und durchsichtiges Glas mit stufenlosem Milchglas.

![Wechsel zwischen Dunkel, Hell, OLED-Schwarz und Glas, dann wird das Milchglas stufenlos unschärfer](docs/de/design.gif)

</details>

<details name="vorschau">
<summary><b>Animationen</b></summary>

Nachrichten, Leisten, Listen und Fenster gleiten weich. Jede Animation hat ihren eigenen Schalter, dazu gibt es einen für alle.

![Nachrichten gleiten in den Chat, die obere Leiste und die Seitenleiste fahren ein und aus, die Einstellungen wachsen aus ihrem Knopf](docs/de/animation.gif)

</details>

<details name="vorschau">
<summary><b>Docks in OBS</b></summary>

MultiChat direkt in OBS Studio, mit eigenem Streamer, eigenem Design und eigener Mod-Ansicht. Für Events und das Mod-Protokoll gibt es je ein eigenes Dock. Chat und Zuschauerzahl lassen sich auch als Quellen im Stream einblenden, und der „Multichat Dockmanager“ wechselt zwischen Dock-Layouts, etwa für Stream und Aufnahme.

![OBS Studio mit drei MultiChat-Docks rechts: Events mit Subs, Bits, Kicks und einem Raid, darunter das Mod-Protokoll, daneben der Chat](docs/de/obs-docks.png)

Die obere Leiste lässt sich wegklappen, die Zuschauerzahlen bleiben sichtbar.

![OBS Studio im Design MultiChat Dark: Das Menü Multichat Dockmanager ist offen, die Szene zeigt Chat und Zuschauerzahl](docs/de/obs-tools.png)

![Das schmale Dock: Chat mit hervorgehobenem Nutzer, die obere Leiste wird weg- und wieder aufgeklappt](docs/de/obs-dock.gif)

</details>

<details name="vorschau">
<summary><b>Backup</b></summary>

Alle Einstellungen in eine Datei sichern, verschlüsselt mit deinem Passwort, und auf einem anderen Rechner wiederherstellen. Anmeldungen sind nicht dabei.

![Der Tab Backup in den Einstellungen mit Feldern für das Passwort und Knöpfen zum Speichern und zum Öffnen eines Backups](docs/de/backup.png)

</details>

<details name="vorschau">
<summary><b>Auslastung und RAM-Grenze</b> · neu</summary>

Vier Leistungsprofile von „Sehr niedrig“ bis „Hoch“ stellen Animationen und Emotes in einem Schritt passend zu deinem Rechner ein. Auf Wunsch steht oben, wie viel Prozessor und Arbeitsspeicher MultiChat braucht und wie viele Nachrichten kommen. Du kannst eine Grenze für den Arbeitsspeicher setzen und bewegte Emotes anhalten. Der neue Reiter „Beides“ zeigt Mod-Protokoll und Events zusammen.

![Oben neben den Plattformen die Auslastung, rechts Mod-Protokoll und Events in einer Liste](docs/de/usage.png)

</details>

<details name="vorschau">
<summary><b>Streaming-Modus</b></summary>

Konten, Zugangsdaten und gelöschte Texte verschwinden, damit im Stream nichts zu sehen ist.

![Der Streaming-Modus blendet private Angaben aus](docs/de/streaming-modus.gif)

</details>

<sub>Alle Namen, Nachrichten, Emotes und der Desktop hinter dem Glas sind erfunden.</sub>

## Installieren

### Windows

[MultiChat-Setup.exe](https://github.com/Backofenkartoffell/MultiChat/releases/latest/download/MultiChat-Setup.exe) herunterladen und starten. Die Datei ist nicht signiert. Warnt Windows davor, geht es über „Weitere Informationen“ und „Trotzdem ausführen“ weiter.

### Linux

Die passende Datei gibt es bei den [Downloads](https://github.com/Backofenkartoffell/MultiChat/releases/latest).

| System | Datei | Installieren |
|---|---|---|
| Ubuntu 22.04 oder neuer, Debian 13, Mint, elementary OS, Pop!_OS | `multichat_…_all.deb` | doppelklicken oder `sudo apt install ./multichat_*_all.deb` |
| Fedora | `multichat-….noarch.rpm` | `sudo dnf install ./multichat-*.rpm` |
| openSUSE Tumbleweed | `multichat-….noarch.rpm` | `sudo zypper install --allow-unsigned-rpm ./multichat-*.rpm` |
| Arch, Manjaro und andere | `MultiChat-…-linux.tar.gz` | entpacken, `./install.sh` starten. Fehlt etwas, nennt es den passenden Befehl. |

<details>
<summary><b>Mehr zu Linux</b></summary>

![MultiChat unter Linux mit runden Ecken und Fensterknöpfen nach Vorgabe des Desktops](docs/de/linux.png)

- **Fensterknöpfe:** Seite und Reihenfolge gibt dein Desktop vor.
- **Glas-Design:** Durchsichtig geht fast überall, Milchglas nur, wo der Desktop es anbietet (Pantheon, KDE).
- **Symbol neben der Uhr:** KDE, Cinnamon und XFCE zeigen es, GNOME nur mit der Erweiterung „AppIndicator“. Ohne Symbol beendet das X die App.
- **Alte Rechner:** Der Chat braucht kaum Leistung. Video, bewegte Emotes (vor allem von 7TV) und TikTok kosten deutlich mehr, die Emotes lassen sich unter „Chat“ abschalten.
- **OBS-Dock:** gibt es bisher nur für Windows. Bei Nachfrage kann es auch für Linux gebaut werden, [schreib einfach](https://github.com/Backofenkartoffell/MultiChat/issues).

</details>

### macOS

Gibt es noch nicht, ist aber in Arbeit: Eine erste Version wird gerade getestet.

### Updates

Gibt es eine neue Version, erscheint oben der Knopf „Update auf …“. Ein Klick genügt, Einstellungen und Anmeldungen bleiben erhalten. Bei .deb und .rpm fragt das System nach deinem Passwort. Unter „Updates“ in den Einstellungen kannst du auch direkt aktualisieren oder eine Version ignorieren.

## Einrichten

| Du möchtest | Das brauchst du |
|---|---|
| **mitlesen** | nur den Kanalnamen, einzutragen in den Einstellungen unter „Streamer“ |
| **mitschreiben** | eine einmalige Anmeldung bei der Plattform |
| **moderieren** | die Anmeldung, und der Streamer muss dich zum Mod gemacht haben. Im eigenen Kanal nicht nötig. |

Für die Anmeldung legst du dir bei der Plattform einmalig eine kostenlose „App“ an:

<details>
<summary><b>Twitch</b></summary>

Auf https://dev.twitch.tv/console/apps/create eine App anlegen (Redirect-URL `http://localhost`, Kategorie Chat Bot, Client-Typ Öffentlich). Client-ID eintragen und auf „Bei Twitch anmelden“ klicken.

Twitch verlangt dafür Zwei-Faktor-Anmeldung in deinem Konto.

</details>

<details>
<summary><b>Kick</b></summary>

Auf https://kick.com/settings/developer eine App anlegen (Redirect-URL `http://localhost:8765/kick/callback`). Rechte: Nutzer lesen, Kanal lesen, Chat schreiben, Bannen, Nachrichten moderieren. Client-ID und Secret eintragen und auf „Bei Kick anmelden“ klicken.

Kick verlangt dafür Zwei-Faktor-Anmeldung in deinem Konto.

</details>

<details>
<summary><b>YouTube</b> (aufwendig, nur zum Schreiben und Moderieren)</summary>

Die Einrichtung ist umständlich, weil Google dafür ein eigenes Projekt verlangt. Zum Mitlesen ist sie nicht nötig. Du brauchst einmalig ein kostenloses Google-Projekt:

1. [Google-Projekt anlegen](https://console.cloud.google.com/projectcreate).
2. [YouTube Data API v3 aktivieren](https://console.cloud.google.com/apis/library/youtube.googleapis.com).
3. [Zustimmungsbildschirm einrichten](https://console.cloud.google.com/auth/overview): Name frei wählen, deine E-Mail-Adresse, Zielgruppe **Extern**. Bereiche (Scopes) kannst du überspringen.
4. [OAuth-Client-ID erstellen](https://console.cloud.google.com/auth/clients/create), **keinen API-Schlüssel**: Mit dem kann man nur lesen. Fragt Google „Auf welche Daten greifen Sie zu?“, nimm **Nutzerdaten**.
5. Anwendungstyp **Webanwendung**. Bei „Autorisierte Weiterleitungs-URIs“ genau `http://localhost:8765/youtube/callback` eintragen. „Autorisierte JavaScript-Quellen“ bleibt leer.
6. Client-ID und Client-Secret in MultiChat unter Einstellungen, YouTube eintragen. Das Secret nie weitergeben.
7. In der Google-Konsole unter [Zielgruppe](https://console.cloud.google.com/auth/audience) auf **App veröffentlichen** klicken. Sonst läuft deine Anmeldung jede Woche ab.
8. In MultiChat auf „Bei YouTube anmelden“ klicken. Google warnt vor einer nicht überprüften App. Das ist deine eigene: **Erweitert**, dann weiter.

**Tageslimit:** Google erlaubt 10.000 Punkte am Tag. Ein Bann oder Timeout kostet 200, eine Nachricht 20, das sind also höchstens etwa 50 Banns. Bei sehr viel Betrieb kann das Limit erreicht werden, dann geht Schreiben und Moderieren erst am nächsten Tag wieder. Mehr musst du bei Google [beantragen und prüfen lassen](https://developers.google.com/youtube/data/guides/quota_and_compliance_audits). Mitlesen geht immer weiter.

</details>

## Das kann MultiChat

**Chat**
- Mehrere Streamer als Profile, oben links mit einem Klick gewechselt. Farbige Punkte zeigen, wer wo live ist.
- Live-Status und Zuschauerzahl je Plattform
- Emotes von Twitch, Kick, BetterTTV, FrankerFaceZ und 7TV mit Favoriten
- Vorschläge beim Tippen: Emotes, Namen nach @ und Befehle nach /
- Pfeil nach oben im Textfeld holt deine letzten Nachrichten zurück, wie in einem Terminal
- Antworten an dich und @Erwähnungen fallen auf
- Subs, verschenkte Subs, Bits und Kicks farbig im Chat und gesammelt unter „Events“, dort auch Raids
- Suche nach Name oder Nachricht, Nutzer und Wörter farbig hervorheben, einzelne Leute ausblenden

**Moderation**
- Maus über eine Nachricht: Antworten, Löschen, Timeout, Bannen. Vor dem Ausführen fragt MultiChat einmal nach.
- Klick auf einen Namen: letzte Nachrichten, Hervorheben, Ausblenden, Verwarnen (nur Twitch), Entsperren und mehr
- Auf Wunsch: Beleidigungen in über 30 Sprachen markieren, mit Bedeutung. Nichts wird zensiert, nur Mods sehen es.
- Protokoll mit den Aktionen aller Mods, einzeln oder zusammen mit den Events, „Aufheben“ nimmt einen Bann zurück
- Befehle wie `/ban`, `/timeout`, `/slow` oder `/announce`. `/poll` startet eine Umfrage, die Stimmen aus allen Chats zählt.
- „Mod aus“ blendet alle Werkzeuge aus, wenn du nur zuschauen willst

**Ansicht**
- Video neben oder über dem Chat, Größe frei ziehbar
- Farbschemas Dunkel, Hell, OLED-Schwarz und Glas, eigene Akzentfarbe, Schriftgröße
- Vollbild mit F11, obere Leiste und Seitenleiste einklappbar
- Seitenleiste rechts, links, oben oder unten, einfach am Pfeil dorthin ziehen
- Animationen, einzeln oder alle zusammen abschaltbar
- Deutsch und Englisch
- Verschlüsseltes Backup aller Einstellungen in eine Datei, ohne Anmeldungen
- Leistungsprofile von „Sehr niedrig“ bis „Hoch“ für schwache und schnelle Rechner, oder deine eigene Mischung
- Anzeige der Auslastung und Grenze für den Arbeitsspeicher, beides auf Wunsch

**Für Streamer**
- **Streaming-Modus** blendet Konten, Zugangsdaten und gelöschte Nachrichten aus, falls das Fenster im Stream zu sehen ist
- **OBS-Docks** (Windows, OBS 32 oder neuer): Chat, Events und Mod-Protokoll direkt in OBS, dazu der Chat als Quelle für den Stream, ein Manager für Dock-Layouts und drei Designs für OBS, zu installieren in den Einstellungen unter „OBS“ oder [einzeln](https://github.com/Backofenkartoffell/MultiChat-OBS-Tools)

<details>
<summary><b>Tipps zur Bedienung</b></summary>

- **Chat hält an:** Solange die Maus über dem Chat ist, steht er still, damit du die richtige Nachricht triffst. Abschaltbar unter „Chat“.
- **Emotes:** Der Smiley neben „Senden“ öffnet die Auswahl. Stern oder Rechtsklick macht ein Emote zum Favoriten. Eine Nachricht mit einem Kick-Emote geht nur an Kick, eine mit einem Twitch-Emote nur an Twitch.
- **Größen ziehen:** Die Linien zwischen Chat, Video und Seitenleiste lassen sich ziehen, ein Doppelklick setzt sie zurück.
- **„chat only“:** Der Streamer ist offline, der Chat aber verbunden. Ob jemand auf Twitch live ist, sieht MultiChat nur, wenn du dort angemeldet bist.
- **Symbol neben der Uhr:** Beim ersten Schließen fragt MultiChat, ob es im Hintergrund weiterlaufen soll. Ändern kannst du das unter „Allgemein“.
- **OBS-Dock:** Anmeldungen und Streamer sind dieselben wie in der App. Design, gezeigten Streamer und Mod-Modus merkt es sich selbst. Eigene Docks gibt es für das Mod-Protokoll und für Events. Rastet eins nicht ein, nimm in OBS im Menü „Docks“ den Haken bei „Docks sperren“ weg.

</details>

## Über das Projekt

Ich moderiere einen Multistream und wollte nicht ständig zwischen vier Chats wechseln. So ist MultiChat entstanden.

Ich kann selbst nur wenig programmieren: Rund 98 % des Codes hat KI geschrieben (Claude). Die Ideen und der größte Teil des Designs kommen von mir, und ich probiere neue Versionen selbst aus. Jede Woche versuche ich, Fehler zu finden und neue Ideen einzubauen.

Der Code ist offen, du kannst alles nachlesen. Etwas funktioniert nicht oder fehlt? [Schreib mir](https://github.com/Backofenkartoffell/MultiChat/issues).

## Datenschutz

- MultiChat läuft nur auf deinem Rechner. Es gibt keinen Server und keine Statistik.
- Anmeldungen und Einstellungen liegen verschlüsselt bei dir: unter Windows an dein Benutzerkonto gebunden, unter Linux im Schlüsselbund. Gibt es unter Linux keinen, sagt MultiChat das in den Einstellungen.
- Verbindungen gehen nur zu den Plattformen, die du einträgst (bei Kick samt dessen Chat-Dienst Pusher), zu BetterTTV, FrankerFaceZ und 7TV für Emotes und zu GitHub für Updates.

<details>
<summary><b>Bekannte Grenzen</b></summary>

- **Kick:** Den Chat liest MultiChat über denselben inoffiziellen Zugang wie die Kick-Webseite. Ändert Kick daran etwas, kann das Mitlesen ausfallen.
- **Chatmodi** wie Slow-Mode oder Nur-Follower lassen sich nur für Twitch umschalten, Kick bietet das nicht an.
- **Umfragen:** Echte Umfragen darf bei Twitch und YouTube nur der Streamer starten, Kick hat dafür keine Schnittstelle. MultiChat zählt deshalb Nummern im Chat. Wer selbst als Streamer angemeldet ist, kann auch eine echte Twitch-Umfrage starten.
- **YouTube:** Aufheben lassen sich nur Banns, die über MultiChat kamen.
- **TikTok** bietet keine Schnittstelle an. MultiChat öffnet die Live-Seite unsichtbar im Hintergrund, ohne Anmeldung. Das braucht Leistung und kann ausfallen.
- **Animationen:** Steht dein System auf weniger Bewegung, sind sie aus, bis du sie einschaltest.
- **BetterTTV und FrankerFaceZ** haben Kanal-Emotes nur für Twitch. MultiChat zeigt sie auch im Kick-Chat desselben Streamers.

</details>

<details>
<summary><b>Selbst bauen</b></summary>

**Windows:** Braucht Python 3. `start.bat` startet direkt aus dem Quellcode, `bauen.ps1` baut die Setup-Datei. Für das OBS-Plugin muss das Repo [MultiChat-OBS-Tools](https://github.com/Backofenkartoffell/MultiChat-OBS-Tools) gebaut daneben liegen.

```powershell
python -m pip install pyinstaller pywebview
powershell -ExecutionPolicy Bypass -File bauen.ps1
```

**Linux:** `python3 linux/pakete.py` baut .deb und .tar.gz, `linux/multichat.spec` das .rpm, `linux/bauen.sh` ein Flatpak für den eigenen Gebrauch.

**Neue Version:** `VERSION` in `version.py` erhöhen, bauen und die Dateien als Release mit passendem Tag hochladen, zum Beispiel `v1.0.1`. Die englischen Texte stehen in `web/en.json`.

</details>

---

Fragen, Fehler oder Wünsche? [Schreib hier](https://github.com/Backofenkartoffell/MultiChat/issues).

<sub>MultiChat ist ein privates Projekt und gehört nicht zu Twitch, Kick, YouTube, TikTok, BetterTTV, FrankerFaceZ oder 7TV.</sub>
