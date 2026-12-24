[English](README.md) · **Deutsch**

<img src="docs/logo.svg" alt="MultiChat-Logo" width="96">

# MultiChat

Zeigt die Chats eines Streamers von Twitch, Kick, YouTube und TikTok in einem Fenster. Twitch, Kick und YouTube kannst du auch moderieren. Zwischen mehreren Streamern wechselst du mit einem Klick.

| | Mitlesen | Schreiben | Moderieren | Video |
|---|---|---|---|---|
| Twitch, Kick | ja | ja | ja | ja |
| YouTube | ja | ja, Einrichtung aufwendig | löschen, Timeout, Bann | ja |
| TikTok | ja, inoffiziell | nein | nein | nein |

**Der Chat läuft ohne Anmeldung.** Kanal eintragen reicht zum Mitlesen. Nachrichten senden und moderieren geht erst, wenn du dich bei der jeweiligen Plattform anmeldest.

## Vorschau

Ein Klick auf eine Zeile zeigt die Funktion.

<details name="vorschau" open>
<summary><b>Chat und Moderation</b></summary>

Alle Chats laufen in einem Fenster. Löschen, Timeout und Bann gehen direkt an der Nachricht.

![Chats von vier Plattformen in einem Fenster, ein Spammer bekommt einen Timeout](docs/de/chat.gif)

</details>

<details name="vorschau">
<summary><b>Streamer wechseln</b></summary>

Ein Profil je Streamer, Punkte zeigen, wer wo live ist. Die Mod-Werkzeuge lassen sich mit einem Klick aus- und einblenden.

![Oben wird von einem Streamer zum nächsten gewechselt, dann werden die Mod-Werkzeuge aus- und wieder eingeblendet](docs/de/streamer.gif)

</details>

<details name="vorschau">
<summary><b>Emotes</b></summary>

Emotes von Twitch, Kick und BetterTTV, mit Favoriten. Ein Kick-Emote geht nur an Kick.

![In der Emote-Auswahl wird ein Kick-Emote zum Favoriten und in die Nachricht gesetzt, die dann nur an Kick geht](docs/de/emotes.gif)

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
<summary><b>Dock in OBS</b></summary>

MultiChat direkt in OBS Studio, mit eigenem Streamer und eigener Mod-Ansicht. Die obere Leiste lässt sich wegklappen.

![Das schmale Dock: Chat mit hervorgehobenem Nutzer, die obere Leiste wird weg- und wieder aufgeklappt](docs/de/obs-dock.gif)

</details>

<details name="vorschau">
<summary><b>Streaming-Modus</b></summary>

Konten, Zugangsdaten und gelöschte Texte verschwinden, damit im Stream nichts zu sehen ist.

![Der Streaming-Modus blendet private Angaben aus](docs/de/streaming-modus.gif)

</details>

<sub>Alle Namen, Nachrichten, Emotes und der Desktop hinter dem Glas sind erfunden.</sub>

## Installieren

### Windows

1. [MultiChat-Setup.exe herunterladen](https://github.com/Backofenkartoffell/MultiChat/releases/latest/download/MultiChat-Setup.exe) und starten.
2. MultiChat landet im Startmenü und auf dem Desktop und öffnet sich in einem eigenen Fenster. Beim ersten Start zeigt eine kurze, überspringbare Tour das Wichtigste. Nur die Anmeldung bei Twitch, Kick und YouTube läuft einmalig über deinen Browser.

Die EXE ist nicht signiert. Zeigt Windows „Der Computer wurde durch Windows geschützt“, geht es über „Weitere Informationen“ und „Trotzdem ausführen“ weiter.

**Updates:** Gibt es eine neue Version, erscheint oben der Knopf „Update auf …“. Ein Klick lädt sie, prüft die Prüfsumme und startet MultiChat neu. Einstellungen und Anmeldung bleiben erhalten.

**Entfernen:** Windows-Einstellungen, Apps, MultiChat, Deinstallieren.

### Linux

![MultiChat unter Linux mit runden Ecken und Fensterknöpfen nach Vorgabe des Desktops](docs/de/linux.png)

Bei den [Downloads](https://github.com/Backofenkartoffell/MultiChat/releases/latest) die passende Datei nehmen:

| System | Datei | Installieren |
|---|---|---|
| Ubuntu 22.04 oder neuer, Debian 13, Mint, elementary OS, Pop!_OS | `multichat_…_all.deb` | doppelklicken oder `sudo apt install ./multichat_*_all.deb` |
| Fedora | `multichat-….noarch.rpm` | `sudo dnf install ./multichat-*.rpm` |
| openSUSE Tumbleweed | `multichat-….noarch.rpm` | `sudo zypper install --allow-unsigned-rpm ./multichat-*.rpm` |
| Arch, Manjaro und andere | `MultiChat-…-linux.tar.gz` | entpacken, `./install.sh` starten. Fehlt etwas, nennt es den passenden Befehl. |

- **Updates** gehen wie unter Windows über den Knopf in der App. Bei .deb und .rpm fragt das System nach deinem Passwort, bei .tar.gz nicht.
- **Aussehen:** Seite und Reihenfolge der Fensterknöpfe gibt dein Desktop vor. Milchglas gibt es, wo der Desktop es anbietet (Pantheon, KDE), Durchsichtigkeit fast überall.
- **Symbol neben der Uhr:** KDE, Cinnamon und XFCE zeigen es, GNOME nur mit der Erweiterung „AppIndicator“. Ohne Symbol beendet das X die App.
- **Das OBS-Dock gibt es bisher nur für Windows.** Bei Nachfrage kann es auch für Linux gebaut werden, [schreib einfach](https://github.com/Backofenkartoffell/MultiChat/issues).
- Alte Rechner: Der Chat braucht kaum Leistung. Video, bewegte Emotes und vor allem TikTok kosten deutlich mehr.

### macOS

Eine Mac-Version gibt es noch nicht. Wenn Nachfrage besteht, kann sie gebaut werden: [Sag hier Bescheid](https://github.com/Backofenkartoffell/MultiChat/issues), am besten gleich dazu, ob du sie auf deinem Mac mittesten würdest.

## Einrichten

**Nur mitlesen:** In den Einstellungen unter „Streamer“ ein Profil anlegen und die Kanäle eintragen. Plattformen, die der Streamer nicht nutzt, lässt du leer. Fertig, eine Anmeldung brauchst du nicht. Das geht bei jedem Kanal, nicht nur bei deinem eigenen.

**Mitschreiben:** Dafür meldest du dich einmalig bei der Plattform an. Mod musst du nicht sein.

- **Twitch:** Auf https://dev.twitch.tv/console/apps/create eine App anlegen (Redirect-URL `http://localhost`, Kategorie Chat Bot, Client-Typ Öffentlich). Client-ID eintragen und auf „Bei Twitch anmelden“ klicken.
- **Kick:** Auf https://kick.com/settings/developer eine App anlegen (Redirect-URL `http://localhost:8765/kick/callback`). Rechte: Nutzer lesen, Kanal lesen, Chat schreiben, Bannen, Nachrichten moderieren. Client-ID und Secret eintragen und auf „Bei Kick anmelden“ klicken.

Twitch und Kick verlangen Zwei-Faktor-Anmeldung in deinem Konto.

**Moderieren:** Nur zum Löschen, für Timeouts und Banns muss der Streamer dich zum Mod gemacht haben, bei Twitch und Kick mit `/mod deinname` im Chat, bei YouTube in YouTube Studio. Im eigenen Kanal brauchst du das nicht.

<details>
<summary><b>YouTube zum Schreiben und Moderieren einrichten (aufwendig, freiwillig)</b></summary>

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

## Bedienen

- **Maus über eine Nachricht:** Antworten, Löschen, 10 Minuten Timeout, Bannen (zweiter Klick bestätigt).
- **Klick auf einen Namen:** letzte Nachrichten, andere Timeouts, Grund, Verwarnen (nur Twitch), Entsperren.
- **Streamer wechseln:** Oben links wählst du, wessen Chat du siehst. Farbige Punkte zeigen, auf welchen Plattformen jemand gerade live ist (bei TikTok nur für den gewählten Streamer). Weitere Profile legst du in den Einstellungen unter „Streamer“ an. Beim Wechsel beginnt der Chat neu.
- **Status oben:** Zeigt je Plattform, ob der Streamer live ist und wie viele zusehen. Ist er offline, aber der Chat verbunden, steht dort „chat only“. Für Twitch musst du dazu angemeldet sein. Kanal und Konto stehen im Hinweis, wenn du mit der Maus darauf zeigst.
- **Suchen:** Das Feld ganz oben im Chat filtert nach Name oder Nachricht.
- **Emotes:** Emotes von BetterTTV erscheinen im Chat als Bild. Der Smiley neben „Senden“ öffnet die Auswahl, sortiert nach Favoriten, Twitch, Kick, BetterTTV und Emojis. Der Stern an einem Emote oder ein Rechtsklick macht es zum Favoriten, die zuletzt verwendeten stehen auf jeder Seite oben. Eine Nachricht mit einem Kick-Emote geht nur an Kick, eine mit einem Twitch-Emote nur an Twitch. BetterTTV ist abschaltbar in den Einstellungen unter „Anzeige“.
- **Mod an / Mod aus:** Der Knopf neben den Einstellungen blendet alle Mod-Werkzeuge ein oder aus, zum Beispiel wenn du nur zuschauen willst.
- **Mod-Protokoll rechts:** Aktionen aller Mods. „Aufheben“ nimmt einen Bann oder Timeout zurück.
- **Video:** Oben einschalten und wählen, ob der Chat unten, rechts oder links davon steht. Die Linie zwischen Video und Chat lässt sich ziehen, Doppelklick setzt sie zurück. Ohne Internet oder ohne laufenden Stream steht das dort, und das Video lädt von selbst, sobald es wieder geht.
- **Design:** In den Einstellungen gibt es die Farbschemas Dunkel, Hell, OLED-Schwarz und Glas, eine freie Akzentfarbe, farbige Chatnamen an oder aus und abwechselnd hinterlegte Nachrichten. Beim Farbschema Glas ist das Fenster durchsichtig, mit Reglern für Milchglas und Tönung.
- **Sprache:** Englisch oder Deutsch, umschaltbar in den Einstellungen unter „Display“ beziehungsweise „Anzeige“. Neue Installationen starten auf Englisch.
- **OBS (Windows):** In den Einstellungen unter „OBS“ installierst du MultiChat als Dock in OBS Studio 32 oder neuer, mit denselben Anmeldungen, Streamern und Designs wie in der App. Welchen Streamer es zeigt und ob Mod an ist, merkt sich das Dock selbst. Mehr dazu bei [MultiChat für OBS](https://github.com/Backofenkartoffell/MultiChat-OBS).
- **Hervorheben:** In den Einstellungen unter „Anzeige“ trägst du Nutzer oder Wörter ein, deren Nachrichten im Chat markiert werden.
- **Schriftgröße:** In den Einstellungen unter „Anzeige“ stellst du ein, wie groß der Chat ist. Emotes und Logos wachsen mit.
- **Obere Leiste:** Der kleine Griff in der Mitte klappt sie weg und wieder auf. Der Mod-Knopf bleibt dabei erreichbar.
- **Vollbild:** Mit dem Knopf neben „Minimieren“ oder F11. Esc beendet es.
- **Symbol neben der Uhr:** Beim ersten Schließen fragt MultiChat, ob es im Hintergrund weiterlaufen oder ganz beendet werden soll. Ein Klick auf das Symbol öffnet das Fenster, ein Rechtsklick zeigt Öffnen, Update und Schließen. Beides änderst du in den Einstellungen unter „Anzeige“.
- **Seitenleiste:** Am Rand zum Chat ziehen ändert die Größe, Doppelklick setzt sie zurück. Der Knopf ganz rechts oben blendet sie aus. Ein Klick auf einen Namen zeigt sie wieder, solange das Profil offen ist.
- **Streaming-Modus:** Der Knopf oben in den Einstellungen blendet Kontonamen, Client-IDs, Secret, hervorgehobene Nutzer und Wörter und den Text gelöschter Nachrichten aus. Anmelden ist dann gesperrt, weil die Anmeldeseiten Kontodaten zeigen. Kanalnamen, Chat und Mod-Aktionen bleiben sichtbar.
- **Der Chat hält an,** solange die Maus darüber ist, damit du die richtige Nachricht triffst. Abschaltbar in den Einstellungen.

## Gut zu wissen

- Slow-Mode, Nur-Follower und so weiter lassen sich nur für Twitch umschalten. Kick bietet das für Programme nicht an.
- Den Kick-Chat liest MultiChat über denselben inoffiziellen Zugang wie die Kick-Webseite. Ändert Kick daran etwas, kann das Mitlesen ausfallen.
- MultiChat läuft nur auf deinem PC. Kanäle, Einstellungen und Anmeldungen liegen komplett verschlüsselt in `daten.json` im Programmordner, gebunden an dein Windows-Konto. Unter Linux liegen sie im Schlüsselbund deines Desktops. Gibt es keinen, sagt MultiChat das in den Einstellungen. Gib diese Datei trotzdem nicht weiter.
- YouTube liest MultiChat über dieselbe Abfrage wie die YouTube-Webseite, geschrieben und moderiert wird über die offizielle Schnittstelle. Aufheben lassen sich dort nur Banns, die über MultiChat kamen.
- TikTok bietet für den Live-Chat keine Schnittstelle an. MultiChat öffnet dafür die Live-Seite stumm und unsichtbar im Hintergrund, ohne Anmeldung, und liest nur mit. Das ist inoffiziell, braucht etwas Leistung und kann ausfallen.
- Die App spricht nur mit den Plattformen, die du einträgst (bei Kick samt dessen Chat-Dienst Pusher), BetterTTV für die Emotes und für Updates mit GitHub.
- Kanal-Emotes gibt es bei BetterTTV nur für Twitch-Kanäle. MultiChat zeigt sie auch im Kick-Chat desselben Streamers.

## Selbst bauen

Braucht Python 3 auf Windows. `start.bat` startet direkt aus dem Quellcode, `bauen.ps1` baut die Setup-Datei:

```powershell
python -m pip install pyinstaller pywebview
powershell -ExecutionPolicy Bypass -File bauen.ps1
```

Unter Linux startet `python3 linux/pakete.py` den Bau von .deb und .tar.gz (geht auch unter Windows), `linux/multichat.spec` beschreibt das .rpm. `linux/bauen.sh` baut ein Flatpak für den eigenen Gebrauch.

Für ein Update: `VERSION` in `version.py` erhöhen, bauen und die Dateien als Release mit passendem Tag (z. B. `v1.0.1`) hochladen.

MultiChat ist ein privates Projekt und gehört nicht zu Twitch, Kick, YouTube, TikTok oder BetterTTV.
