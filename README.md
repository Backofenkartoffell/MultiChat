**English** · [Deutsch](README.de.md)

<img src="docs/logo.svg" alt="MultiChat logo" width="96">

# MultiChat

Shows a streamer's chats from Twitch, Kick, YouTube and TikTok in one window. You can also moderate Twitch, Kick and YouTube. Switch between several streamers with one click. For Windows, in English and German.

| | Read | Write | Moderate | Video |
|---|---|---|---|---|
| Twitch, Kick | yes | yes | yes | yes |
| YouTube | yes | yes, complicated setup | delete, timeout, ban | yes |
| TikTok | yes, unofficial | no | no | no |

**The chat works without signing in.** Entering a channel is enough to read along. Sending messages and moderating only work once you sign in to that platform.

## Preview

Click a line to see the feature.

<details name="preview" open>
<summary><b>Chat and moderation</b></summary>

All chats run in one window. Delete, timeout and ban work right on the message.

![Chats from four platforms in one window, a spammer gets a timeout](docs/chat.gif)

</details>

<details name="preview">
<summary><b>Switch streamers</b></summary>

One profile per streamer, dots show who is live where. One click hides or shows the mod tools.

![Switching from one streamer to the next at the top, then the mod tools are hidden and shown again](docs/streamer.gif)

</details>

<details name="preview">
<summary><b>Emotes</b></summary>

Emotes from Twitch, Kick and BetterTTV, with favorites. A Kick emote only goes to Kick.

![A Kick emote is added to the favorites and to the message, which then only goes to Kick](docs/emotes.gif)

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
<summary><b>Dock in OBS</b></summary>

MultiChat right inside OBS Studio, with its own streamer and its own mod view. The top bar folds away.

![The narrow dock: chat with a highlighted user, the top bar folds away and comes back](docs/obs-dock.gif)

</details>

<details name="preview">
<summary><b>Streaming mode</b></summary>

Accounts, credentials and deleted messages disappear, so nothing shows up on stream.

![Streaming mode hides private details](docs/streaming-modus.gif)

</details>

<sub>All names, messages, emotes and the desktop behind the glass are made up.</sub>

## Install

### Windows

1. [Download MultiChat-Setup.exe](https://github.com/Backofenkartoffell/MultiChat/releases/latest/download/MultiChat-Setup.exe) and run it.
2. MultiChat is added to the Start menu and the desktop and opens in its own window. On the first start, a short tour you can skip shows the essentials. Only signing in to Twitch, Kick and YouTube uses your browser, once.

The EXE is not signed. If Windows shows “Windows protected your PC”, continue with “More info” and “Run anyway”.

**Updates:** When a new version is out, an “Update to …” button appears at the top. One click downloads it, verifies the checksum and restarts MultiChat. Your settings and sign-ins are kept.

**Uninstall:** Windows Settings, Apps, MultiChat, Uninstall.

### Linux

![MultiChat on Linux with rounded corners and window buttons arranged by the desktop](docs/linux.png)

Take the right file from the [downloads](https://github.com/Backofenkartoffell/MultiChat/releases/latest):

| System | File | Install |
|---|---|---|
| Ubuntu 22.04 or newer, Debian 13, Mint, elementary OS, Pop!_OS | `multichat_…_all.deb` | double-click or `sudo apt install ./multichat_*_all.deb` |
| Fedora | `multichat-….noarch.rpm` | `sudo dnf install ./multichat-*.rpm` |
| openSUSE Tumbleweed | `multichat-….noarch.rpm` | `sudo zypper install --allow-unsigned-rpm ./multichat-*.rpm` |
| Arch, Manjaro and others | `MultiChat-…-linux.tar.gz` | unpack, run `./install.sh`. If something is missing, it tells you the command. |

- **Updates** work like on Windows, with the button in the app. With .deb and .rpm the system asks for your password, with .tar.gz it doesn't.
- **Look:** Your desktop decides on which side the window buttons are and in which order. Frosted glass works where the desktop offers it (Pantheon, KDE), transparency almost everywhere.
- **Icon next to the clock:** KDE, Cinnamon and XFCE show it, GNOME only with the “AppIndicator” extension. Without the icon, the X quits the app.
- **The OBS dock is Windows only for now.** If there is demand, it can be built for Linux too, [just write](https://github.com/Backofenkartoffell/MultiChat/issues).
- Old computers: the chat needs hardly any power. Video, animated emotes and above all TikTok need much more.

### macOS

There is no Mac version yet. If there is demand, it can be built: [let me know here](https://github.com/Backofenkartoffell/MultiChat/issues), ideally also whether you would help test it on your Mac.

## Set up

**Just reading:** In the settings under “Streamers”, create a profile and enter the channels. Leave platforms the streamer doesn't use empty. That's it, you don't need to sign in. It works with any channel, not just your own.

**Chatting:** Sign in to the platform once. You don't have to be a mod.

- **Twitch:** Create an app at https://dev.twitch.tv/console/apps/create (redirect URL `http://localhost`, category Chat Bot, client type Public). Enter the client ID and click “Sign in to Twitch”.
- **Kick:** Create an app at https://kick.com/settings/developer (redirect URL `http://localhost:8765/kick/callback`). Permissions: read user, read channel, write to chat, ban, moderate chat messages. Enter the client ID and secret and click “Sign in to Kick”.

Twitch and Kick require two-factor authentication on your account.

**Moderating:** Only for deleting messages, timeouts and bans does the streamer need to have made you a mod, on Twitch and Kick with `/mod yourname` in the chat, on YouTube in YouTube Studio. In your own channel you don't need that.

<details>
<summary><b>Set up YouTube for writing and moderating (complicated, optional)</b></summary>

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

## Use

- **Hover over a message:** reply, delete, 10 minute timeout, ban (a second click confirms).
- **Click a name:** recent messages, other timeouts, reason, warn (Twitch only), unban.
- **Switch streamers:** Choose whose chat you see at the top left. Colored dots show on which platforms someone is live right now (on TikTok only for the selected streamer). Add more profiles in the settings under “Streamers”. The chat starts over when you switch.
- **Status at the top:** Shows for each platform whether the streamer is live and how many are watching. If they are offline but the chat is connected, it says “chat only”. For Twitch you need to be signed in. Hover over it to see channel and account.
- **Search:** The field at the very top of the chat filters by name or message.
- **Emotes:** BetterTTV emotes appear in the chat as images. The smiley next to “Send” opens the picker, sorted into favorites, Twitch, Kick, BetterTTV and emojis. The star on an emote or a right-click makes it a favorite, and recently used ones are at the top of each page. A message with a Kick emote only goes to Kick, one with a Twitch emote only to Twitch. BetterTTV can be turned off in the settings under “Display”.
- **Mod on / Mod off:** The button next to the settings shows or hides all mod tools, for example when you just want to watch.
- **Mod log on the right:** actions by all mods. “Undo” reverses a ban or timeout.
- **Video:** Turn it on at the top and choose whether the chat sits below, right or left of it. Drag the line between video and chat, double-click to reset it. Without internet or without a running stream it says so there, and the video loads on its own as soon as it works again.
- **Design:** The settings offer the color schemes dark, light, OLED black and glass, a custom accent color, colored chat names on or off, and alternating message backgrounds. With the glass scheme the window is transparent, with sliders for frosting and tint.
- **Language:** English or German, in the settings under “Display”. New installations start in English.
- **OBS (Windows):** In the settings under “OBS” you install MultiChat as a dock in OBS Studio 32 or newer, with the same sign-ins, streamers and design as the app. The dock remembers on its own which streamer it shows and whether mod mode is on. More at [MultiChat for OBS](https://github.com/Backofenkartoffell/MultiChat-OBS).
- **Highlight:** In the settings under “Display”, enter users or words whose messages are marked in the chat.
- **Font size:** In the settings under “Display” you choose how big the chat is. Emotes and logos scale with it.
- **Top bar:** The small handle in the middle hides it and brings it back. The mod button stays within reach.
- **Full screen:** Use the button next to “Minimize” or F11. Esc ends it.
- **Icon next to the clock:** The first time you close the window, MultiChat asks whether to keep running in the background or quit. Click the icon to open the window, right-click it for open, update and close. You can change both in the settings under “Display”.
- **Sidebar:** Drag its edge towards the chat to resize it, double-click to reset it. The button at the far top right hides it. Clicking a name shows it again while the profile is open.
- **Streaming mode:** The button at the top of the settings hides account names, client IDs, the secret, highlighted users and words and the text of deleted messages. Signing in is locked meanwhile, because the sign-in pages show account data. Channel names, chat and mod actions stay visible.
- **The chat pauses** while the mouse is over it, so you hit the right message. You can turn this off in the settings.

## Good to know

- Slow mode, followers only and so on can only be changed for Twitch. Kick does not offer this to apps.
- MultiChat reads the Kick chat through the same unofficial access as the Kick website. If Kick changes it, reading may stop working.
- MultiChat only runs on your PC. Channels, settings and sign-ins are stored fully encrypted in `daten.json` in the program folder, tied to your Windows account. On Linux they are in the keyring of your desktop. If there is none, MultiChat says so in the settings. Still, don't share this file.
- MultiChat reads YouTube through the same request as the YouTube website, and writes and moderates through the official API. Only bans made through MultiChat can be undone there.
- TikTok has no API for its live chat. MultiChat opens the live page silently and invisibly in the background, without signing in, and only reads. This is unofficial, takes some performance and may stop working.
- The app only talks to the platforms you enter (for Kick including its chat service Pusher), BetterTTV for the emotes, and GitHub for updates.
- BetterTTV only has channel emotes for Twitch channels. MultiChat also shows them in the same streamer's Kick chat.

## Build it yourself

Needs Python 3 on Windows. `start.bat` runs it straight from the source, `bauen.ps1` builds the setup file:

```powershell
python -m pip install pyinstaller pywebview
powershell -ExecutionPolicy Bypass -File bauen.ps1
```

The texts in the code are German, the English version is in `web/en.json`.

On Linux, `python3 linux/pakete.py` builds the .deb and .tar.gz (works on Windows too), `linux/multichat.spec` describes the .rpm. `linux/bauen.sh` builds a Flatpak for your own use.

For an update: raise `VERSION` in `version.py`, build, and upload the files as a release with a matching tag (e.g. `v1.0.1`).

MultiChat is a private project and is not affiliated with Twitch, Kick, YouTube, TikTok or BetterTTV.
