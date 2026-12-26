**English** · [Deutsch](README.de.md)

<img src="docs/logo.svg" alt="MultiChat logo" width="96">

# MultiChat

**Twitch, Kick, YouTube and TikTok in one chat window.** Read, chat and moderate without jumping between tabs. For Windows and Linux.

### [Download for Windows](https://github.com/Backofenkartoffell/MultiChat/releases/latest/download/MultiChat-Setup.exe) · [Download for Linux](#linux) · [Tools for OBS](https://github.com/Backofenkartoffell/MultiChat-OBS-Tools)

**Getting started:** Install, enter a channel, done. **You don't need to sign in to read along.**

| | Read | Write | Moderate | Video |
|---|:---:|:---:|:---:|:---:|
| **Twitch, Kick** | ✅ | ✅ | ✅ | ✅ |
| **YouTube** | ✅ | ✅ complicated setup | ✅ | ✅ |
| **TikTok** | ✅ unofficial | – | – | – |

## Preview

Click a line to see the feature.

<details name="preview" open>
<summary><b>Chat and moderation</b></summary>

All chats run in one window. Delete, timeout and ban work right on the message, with a quick “Sure?” first. Subs, bits and Kicks stand out in color.

![Chats from four platforms in one window, a spammer gets a timeout, then subs and bits show up in color in chat and under Events](docs/chat.gif)

</details>

<details name="preview">
<summary><b>Switch streamers</b></summary>

One profile per streamer, dots show who is live where. One click hides or shows the mod tools.

![Switching from one streamer to the next at the top, then the mod tools are hidden and shown again](docs/streamer.gif)

</details>

<details name="preview">
<summary><b>Emotes</b></summary>

Emotes from Twitch, Kick, BetterTTV, FrankerFaceZ and 7TV, with favorites. A Kick emote only goes to Kick.

![A Kick emote is added to the favorites and to the message, which then only goes to Kick](docs/emotes.gif)

</details>

<details name="preview">
<summary><b>Suggestions and commands</b></summary>

Emotes, names and commands show up while you type. Tab inserts them, Enter still sends your message.

![While typing, matching emotes appear above the text field, then a spammer gets a timeout with the /timeout command](docs/typing.gif)

</details>

<details name="preview">
<summary><b>Polls</b></summary>

`/poll` starts a poll. Viewers type a number in chat, and MultiChat counts the votes from all platforms together.

![A poll is created, the votes from four platforms fill the bars, then the result is posted in chat](docs/poll.gif)

</details>

<details name="preview">
<summary><b>Replies and insults</b></summary>

Replies to you and @mentions stand out. For mods, MultiChat can also mark insults in over 30 languages and show what they mean. Nothing is censored in chat, the asterisks are only in this picture.

![A reply and a mention are framed in purple, three insults in different languages are marked in red, then the two switches in the settings](docs/highlights.gif)

</details>

<details name="preview">
<summary><b>Video</b></summary>

Watch the stream alongside, drag the size, place the chat below, right or left.

![The line between video and chat is dragged, the chat changes sides](docs/video.gif)

</details>

<details name="preview">
<summary><b>Design</b></summary>

Color schemes, accent colors and transparent glass with adjustable frosting.

![Switching between dark, light, OLED black and glass, then the frosted glass gets blurrier step by step](docs/design.gif)

</details>

<details name="preview">
<summary><b>Animations</b></summary>

Messages, bars, lists and windows glide smoothly. Every animation has its own switch, plus one for all of them.

![Messages glide into the chat, the top bar and sidebar slide in and out, the settings grow out of their button](docs/animation.gif)

</details>

<details name="preview">
<summary><b>Docks in OBS</b></summary>

MultiChat right inside OBS Studio, with its own streamer, design and mod view. Events and the mod log each have a dock of their own. Chat and viewer count can also be shown on stream as sources, and the “Multichat Dockmanager” switches between dock layouts, for example for streaming and recording.

![OBS Studio with three MultiChat docks on the right: events with subs, bits, Kicks and a raid, the mod log below, and the chat](docs/obs-docks.png)

The top bar folds away, the viewer counts stay visible.

![OBS Studio with the theme MultiChat Dark: the menu Multichat Dockmanager is open, the scene shows the chat and the viewer count](docs/obs-tools.png)

![The narrow dock: chat with a highlighted user, the top bar folds away and comes back](docs/obs-dock.gif)

</details>

<details name="preview">
<summary><b>Backup</b></summary>

Save all settings to a file encrypted with your password, and restore them on another computer. Sign-ins are not included.

![The Backup tab in the settings with fields for the password and buttons to save and to open a backup](docs/backup.png)

</details>

<details name="preview">
<summary><b>Usage and memory limit</b> · new</summary>

Four performance profiles from “Very low” to “High” set animations and emotes to match your computer in one step. If you like, the top bar shows how much CPU and memory MultiChat uses and how many messages come in. You can set a memory limit and stop animated emotes. The new “Both” tab shows the mod log and events together.

![The usage next to the platforms at the top, the mod log and events in one list on the right](docs/usage.png)

</details>

<details name="preview">
<summary><b>Streaming mode</b></summary>

Accounts, credentials and deleted messages disappear, so nothing shows up on stream.

![Streaming mode hides private details](docs/streaming-modus.gif)

</details>

<sub>All names, messages, emotes and the desktop behind the glass are made up.</sub>

## Install

### Windows

Download [MultiChat-Setup.exe](https://github.com/Backofenkartoffell/MultiChat/releases/latest/download/MultiChat-Setup.exe) and run it. The file is not signed. If Windows warns you about it, continue with “More info” and “Run anyway”.

### Linux

Get the right file from the [downloads](https://github.com/Backofenkartoffell/MultiChat/releases/latest).

| System | File | Install |
|---|---|---|
| Ubuntu 22.04 or newer, Debian 13, Mint, elementary OS, Pop!_OS | `multichat_…_all.deb` | double-click or `sudo apt install ./multichat_*_all.deb` |
| Fedora | `multichat-….noarch.rpm` | `sudo dnf install ./multichat-*.rpm` |
| openSUSE Tumbleweed | `multichat-….noarch.rpm` | `sudo zypper install --allow-unsigned-rpm ./multichat-*.rpm` |
| Arch, Manjaro and others | `MultiChat-…-linux.tar.gz` | unpack, run `./install.sh`. If something is missing, it tells you the command. |

<details>
<summary><b>More about Linux</b></summary>

![MultiChat on Linux with rounded corners and window buttons arranged by the desktop](docs/linux.png)

- **Window buttons:** Your desktop decides on which side they are and in which order.
- **Glass theme:** Transparency works almost everywhere, frosted glass only where the desktop offers it (Pantheon, KDE).
- **Icon next to the clock:** KDE, Cinnamon and XFCE show it, GNOME only with the “AppIndicator” extension. Without the icon, the X quits the app.
- **Old computers:** The chat needs hardly any power. Video, animated emotes (above all from 7TV) and TikTok need much more. Emotes can be turned off under “Chat”.
- **OBS dock:** Windows only for now. If there is demand, it can be built for Linux too, [just write](https://github.com/Backofenkartoffell/MultiChat/issues).

</details>

### macOS

Not available yet, but in the works: a first version is being tested.

### Updates

When a new version is out, an “Update to …” button appears at the top. One click is enough, your settings and sign-ins are kept. Under “Updates” in the settings you can also update directly or ignore a version. With .deb and .rpm the system asks for your password.

## Set up

| You want to | What you need |
|---|---|
| **read** | just the channel name, entered in the settings under “Streamers” |
| **chat** | to sign in to the platform once |
| **moderate** | to be signed in, and the streamer must have made you a mod. Not needed in your own channel. |

To sign in, you create a free “app” on the platform once:

<details>
<summary><b>Twitch</b></summary>

Create an app at https://dev.twitch.tv/console/apps/create (redirect URL `http://localhost`, category Chat Bot, client type Public). Enter the client ID and click “Sign in to Twitch”.

Twitch requires two-factor authentication on your account for this.

</details>

<details>
<summary><b>Kick</b></summary>

Create an app at https://kick.com/settings/developer (redirect URL `http://localhost:8765/kick/callback`). Permissions: read user, read channel, write to chat, ban, moderate chat messages. Enter the client ID and secret and click “Sign in to Kick”.

Kick requires two-factor authentication on your account for this.

</details>

<details>
<summary><b>YouTube</b> (complicated, only for writing and moderating)</summary>

The setup is cumbersome because Google requires your own project for it. You don't need it for reading. You need a free Google project once:

1. [Create a Google project](https://console.cloud.google.com/projectcreate).
2. [Enable the YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com).
3. [Set up the consent screen](https://console.cloud.google.com/auth/overview): pick any name, your email address, audience **External**. You can skip the scopes.
4. [Create an OAuth client ID](https://console.cloud.google.com/auth/clients/create), **not an API key**: that can only read. If Google asks “What data will you be accessing?”, choose **User data**.
5. Application type **Web application**. Under “Authorized redirect URIs”, enter exactly `http://localhost:8765/youtube/callback`. Leave “Authorized JavaScript origins” empty.
6. Enter the client ID and client secret in MultiChat under Settings, YouTube. Never share the secret.
7. In the Google console, under [Audience](https://console.cloud.google.com/auth/audience), click **Publish app**. Otherwise your sign-in expires every week.
8. Click “Sign in to YouTube” in MultiChat. Google warns about an unverified app. That is your own app: **Advanced**, then continue.

**Daily limit:** Google allows 10,000 points per day. A ban or timeout costs 200, a message 20, so that is about 50 bans at most. On very busy days you can hit the limit, and writing and moderating only work again the next day. For more, you have to [apply to Google and pass an audit](https://developers.google.com/youtube/data/guides/quota_and_compliance_audits). Reading always keeps working.

</details>

## What MultiChat can do

**Chat**
- Several streamers as profiles, switched with one click at the top left. Colored dots show who is live where.
- Live status and viewer count for each platform
- Emotes from Twitch, Kick, BetterTTV, FrankerFaceZ and 7TV, with favorites
- Suggestions while typing: emotes, names after @ and commands after /
- Arrow up in the text field brings back what you sent before, as in a terminal
- Replies to you and @mentions stand out
- Subs, gifted subs, bits and Kicks in color in the chat and collected under “Events”, along with raids
- Search by name or message, highlight users and words, hide individual people

**Moderation**
- Hover over a message: reply, delete, timeout, ban. MultiChat asks once before doing it.
- Click a name: recent messages, highlight, hide, warn (Twitch only), unban and more
- Optional: mark insults in over 30 languages, with their meaning. Nothing is censored, only mods see it.
- Log with the actions of all mods, on its own or together with the events, “Undo” reverses a ban
- Commands like `/ban`, `/timeout`, `/slow` or `/announce`. `/poll` starts a poll that counts the votes from all chats.
- “Mod off” hides all tools when you just want to watch

**View**
- Video next to or above the chat, freely resizable
- Themes dark, light, OLED black and glass, your own accent color, font size
- Full screen with F11, top bar and sidebar fold away
- Sidebar on the right, left, top or bottom, just drag it there by its arrow
- Animations, switchable one by one or all together
- English and German
- Encrypted backup of all settings to a file, without sign-ins
- Performance profiles from “Very low” to “High” for weak and fast computers, or your own mix
- Usage display and memory limit, both optional

**For streamers**
- **Streaming mode** hides accounts, credentials and deleted messages in case the window is visible on stream
- **OBS docks** (Windows, OBS 32 or newer): chat, events and mod log right inside OBS, plus the chat as a source for your stream, a manager for dock layouts and three OBS themes, installed in the settings under “OBS” or [on its own](https://github.com/Backofenkartoffell/MultiChat-OBS-Tools)

<details>
<summary><b>Tips</b></summary>

- **The chat pauses** while the mouse is over it, so you hit the right message. You can turn this off under “Chat”.
- **Emotes:** The smiley next to “Send” opens the picker. The star or a right-click makes an emote a favorite. A message with a Kick emote only goes to Kick, one with a Twitch emote only to Twitch.
- **Resizing:** Drag the lines between chat, video and sidebar, double-click to reset them.
- **“chat only”:** The streamer is offline, but the chat is connected. MultiChat only sees whether someone is live on Twitch if you are signed in there.
- **Icon next to the clock:** The first time you close the window, MultiChat asks whether to keep running in the background. You can change this under “General”.
- **OBS dock:** Sign-ins and streamers are the same as in the app. It remembers its own design, which streamer it shows and whether mod mode is on. There are separate docks for the mod log and for events. If one won't snap into place, untick “Lock Docks” in the “Docks” menu of OBS.

</details>

## About this project

I moderate a multistream and got tired of jumping between four chats. That's how MultiChat started.

I don't know much about coding: AI (Claude) wrote about 98% of the code. The ideas and most of the design are mine, and I try out new versions myself. Every week I try to find bugs and add new ideas.

The code is open, so you can read all of it. Something broken or missing? [Let me know](https://github.com/Backofenkartoffell/MultiChat/issues).

## Privacy

- MultiChat only runs on your computer. There is no server and no tracking.
- Sign-ins and settings are stored encrypted on your side: tied to your user account on Windows, in the keyring on Linux. If there is no keyring on Linux, MultiChat says so in the settings.
- It only connects to the platforms you enter (for Kick including its chat service Pusher), to BetterTTV, FrankerFaceZ and 7TV for emotes and to GitHub for updates.

<details>
<summary><b>Known limits</b></summary>

- **Kick:** MultiChat reads the chat through the same unofficial access as the Kick website. If Kick changes it, reading may stop working.
- **Chat modes** like slow mode or followers only can only be changed for Twitch, Kick does not offer this.
- **Polls:** Twitch and YouTube only let the streamer start real polls, Kick has no interface for it. So MultiChat counts numbers typed in chat. If you are signed in as the streamer yourself, you can also start a real Twitch poll.
- **YouTube:** Only bans made through MultiChat can be undone.
- **TikTok** has no API for this. MultiChat opens the live page invisibly in the background, without signing in. This takes performance and may stop working.
- **Animations:** If your system is set to reduced motion, they are off until you turn them on.
- **BetterTTV and FrankerFaceZ** only have channel emotes for Twitch. MultiChat also shows them in the same streamer's Kick chat.

</details>

<details>
<summary><b>Build it yourself</b></summary>

**Windows:** Needs Python 3. `start.bat` runs it straight from the source, `bauen.ps1` builds the setup file. For the OBS plugin, the repo [MultiChat-OBS-Tools](https://github.com/Backofenkartoffell/MultiChat-OBS-Tools) has to be next to it, already built.

```powershell
python -m pip install pyinstaller pywebview
powershell -ExecutionPolicy Bypass -File bauen.ps1
```

**Linux:** `python3 linux/pakete.py` builds .deb and .tar.gz, `linux/multichat.spec` the .rpm, `linux/bauen.sh` a Flatpak for your own use.

**New version:** Raise `VERSION` in `version.py`, build, and upload the files as a release with a matching tag, for example `v1.0.1`. The texts in the code are German, the English ones are in `web/en.json`.

</details>

---

Questions, bugs or ideas? [Write here](https://github.com/Backofenkartoffell/MultiChat/issues).

<sub>MultiChat is a private project and is not affiliated with Twitch, Kick, YouTube, TikTok, BetterTTV, FrankerFaceZ or 7TV.</sub>
