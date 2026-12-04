<img src="build/icon.png" width="96" alt="ez-remote icon">

# ez-remote

Dead simple, open-source remote desktop. No account, no server, no subscription.

<img src="docs/screenshot.png" width="320" alt="ez-remote main window">

- **Share your PC:** open the app, tell the other person your **ID** and **one-time password**.
- **Control a PC:** enter their ID and password, click **Connect**.
- **Send files** in both directions.

That's it. No voice, no chat, no multi-session – on purpose.
**Both people need the app installed.**

🇩🇪 [Kurzanleitung auf Deutsch](#kurzanleitung-deutsch)

---

## User guide

### 1. Install

Open the **[latest release](https://github.com/arbersuka/ez-remote/releases/latest)** and download the file for your system (under *Assets*).

<details open>
<summary><b>Windows 10 / 11</b> – the <code>.exe</code> file</summary>

1. Double-click the downloaded `.exe`. It installs itself and starts – no questions asked.
2. If Windows shows **"Windows protected your PC"**: click **More info** → **Run anyway**.
   (This appears because the app is new and not yet code-signed. It's safe.)
3. Later you'll find *ez-remote* in the Start menu.
</details>

<details>
<summary><b>macOS</b> – the <code>.dmg</code> file</summary>

1. Open the `.dmg` and drag **ez-remote** into **Applications**.
2. Open ez-remote from Applications. If macOS says it **can't be opened** / **can't be verified**:
   open **System Settings → Privacy & Security**, scroll down and click **Open Anyway** next to ez-remote.
3. If it still refuses (message *"is damaged"*), run this once in Terminal, then open the app again:
   ```bash
   xattr -dr com.apple.quarantine /Applications/ez-remote.app
   ```
4. **Only if you want to be controlled** – macOS asks for two permissions the first time someone connects.
   Allow both in **System Settings → Privacy & Security**, then restart ez-remote:
   - **Screen Recording** (or *Screen & System Audio Recording*) → turn on *ez-remote*
   - **Accessibility** → turn on *ez-remote* (needed for mouse & keyboard)
</details>

<details>
<summary><b>Linux</b> – the <code>.AppImage</code> or <code>.deb</code> file</summary>

- **AppImage** (any distro): right-click → *Properties* → *Allow executing as program*, then double-click.
  Or in a terminal: `chmod +x ez-remote-*.AppImage && ./ez-remote-*.AppImage`
- **.deb** (Ubuntu, Debian, Mint): `sudo apt install ./ez-remote_*.deb`

Being controlled works best on an **X11 session** ("Ubuntu on Xorg" at the login screen). On Wayland, screen sharing asks via a system dialog and mouse/keyboard control may not work.
</details>

### 2. Get help – let someone control your PC

1. Open **ez-remote**.
2. Under **Share this PC** you see **Your ID** (9 digits) and a **One-time password**.
   Wait until the dot is **green** ("Ready").
3. Tell both to the person helping you (phone, chat, …) – the **Copy** buttons help.
4. When they connect, a **red frame** appears around your screen. Now they can see your screen and use your mouse and keyboard.
5. To end it at any time: click **Disconnect** in ez-remote (or simply close the app).

After every session a **new password** is created, so the old one can't be used again.
Only give ID and password to people you trust – they get full control of your PC while connected.

### 3. Help someone – control another PC

1. Open **ez-remote**.
2. Under **Control another PC** enter their **Partner ID** and **One-time password**, click **Connect**.
3. A new window shows their screen after a few seconds. Click into it and use mouse and keyboard as usual.
   - **Full screen** button: bigger view.
   - **Disconnect** button (or close the window): end the session.

If you see *"Device is offline or the password is wrong"*: check that the other person has ez-remote **open** and the dot is **green**, and that ID and password are typed correctly (upper/lower case and the dash don't matter).

### 4. Send files

Works in both directions while connected:

- **Drag & drop** files or folders onto the ez-remote window, or click **Send file**.
- The other side sees *"… – accept?"* and clicks **Accept**.
- Received files land in your **Downloads** folder (click **Show** to open it). Folders are sent as a `.zip`.

### Troubleshooting

| Problem | Fix |
|---|---|
| Status stays at "Starting…" | Check your internet connection; restart the app. |
| "Offline or password wrong" although everything is right | Some company or mobile networks block direct connections. Try another network (e.g. phone hotspot) or [add a TURN server](#optional-own-turn-server). |
| Mac: black screen / no control | Allow *Screen Recording* and *Accessibility* (see install steps above), then restart ez-remote. |
| Windows: can't click "Yes" on admin (UAC) prompts | Not supported – the person at the PC has to click it. |
| Win key / Alt+Tab do something on my own PC | These shortcuts are caught by your own system and are not sent. |

---

## Kurzanleitung (Deutsch)

1. **Installieren:** Unter **[Releases](https://github.com/arbersuka/ez-remote/releases/latest)** die Datei für dein System laden – Windows `.exe`, Mac `.dmg`, Linux `.AppImage`/`.deb`.
   - Windows zeigt evtl. *„Der Computer wurde durch Windows geschützt“* → **Weitere Informationen** → **Trotzdem ausführen**.
   - Mac: App in *Programme* ziehen. Falls sie nicht startet: **Systemeinstellungen → Datenschutz & Sicherheit → Trotzdem öffnen**. Wer gesteuert werden will, erlaubt dort zusätzlich **Bildschirmaufnahme** und **Bedienungshilfen** für ez-remote.
2. **Hilfe bekommen:** App öffnen, warten bis der Punkt **grün** ist, dann **ID** und **Einmal-Passwort** an die helfende Person geben. Während der Sitzung ist ein **roter Rahmen** um den Bildschirm. Beenden mit **Trennen**.
3. **Jemandem helfen:** App öffnen, unter *Anderen PC steuern* **Partner-ID** und **Passwort** eingeben → **Verbinden**.
4. **Dateien senden:** Während der Verbindung Datei aufs Fenster ziehen oder **Datei senden** klicken. Die Gegenseite klickt **Annehmen**, die Datei landet im **Downloads**-Ordner.

Die App ist auf Deutsch, wenn dein System auf Deutsch eingestellt ist.

---

## How it works

```
 Controller                                Host (shared PC)
     │  1. both join a room "host-<ID>"         │
     │     via public Nostr relays (signaling)  │
     │     – handshake encrypted with password  │
     │◄────────────── 2. direct WebRTC ─────────►│
     │      screen video  ◄──                    │
     │      mouse/keys    ──►                    │
     │      files         ◄─►                    │
```

- Built with [Electron](https://www.electronjs.org/) and [Trystero](https://github.com/dmotz/trystero) (serverless WebRTC).
- **There is no ez-remote server.** Public relays are only used for a few seconds to let the two computers find each other. All screen, input and file data goes **directly** between both PCs, end-to-end encrypted by WebRTC (DTLS/SRTP).
- The one-time password encrypts the connection handshake (PBKDF2 + AES-GCM). Without the current password, nobody can even start a connection.
- A **new password** is generated after every session and every app start.
- Only **one session** at a time. While connected, a red frame is shown around the screen and the session can be ended with one click.
- Mouse/keyboard are injected with [`@jitsi/robotjs`](https://github.com/jitsi/robotjs).

### Limits
- Only the primary monitor is shared.
- Windows UAC prompts and the login screen can't be controlled (the app runs as a normal user program).
- Linux: works on X11. On Wayland, screen sharing goes through the system picker and remote input may not work.
- About 10–20 % of networks (strict corporate firewalls, some mobile carriers with CGNAT) block direct connections. For those you can add your own TURN server, see below.

### Optional: own TURN server
Create or edit `config.json` in the app's data folder
(Windows `%APPDATA%\ez-remote`, macOS `~/Library/Application Support/ez-remote`, Linux `~/.config/ez-remote`):

```json
{
  "id": "123456789",
  "iceServers": [
    { "urls": "turn:turn.example.com:3478", "username": "user", "credential": "secret" }
  ]
}
```
Both sides need it to benefit (at least one side is enough in most cases).

## Development

```bash
npm install
npm start
```

Run a second instance with its own ID on the same machine (for testing):

```bash
EZ_PROFILE=test npm start          # macOS/Linux
$env:EZ_PROFILE="test"; npm start  # Windows PowerShell
```

Build installers for your current OS: `npm run dist` (output in `dist/`).

### Releasing
Bump `version` in `package.json`, then:

```bash
git tag v0.1.0 && git push --tags
```

GitHub Actions builds Windows, macOS and Linux installers and attaches them to a draft release.

### Project layout
```
src/main.js            Electron main process: windows, IPC, red session frame
src/input.js           replays remote mouse/keyboard (robotjs)
src/files.js           reading/writing/zipping files for transfers
src/preload.js         safe bridge between UI and main process
src/renderer/common.js connection (Trystero), i18n, file transfer protocol
src/renderer/main.*    main window: share this PC + connect form
src/renderer/viewer.*  remote screen window
```

### Testing
`window.__ezTest.sendPaths([...])` in either window sends files without the file dialog,
which is handy for automated end-to-end tests via `--remote-debugging-port`.

## License
[MIT](LICENSE)
