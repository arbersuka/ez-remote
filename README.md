# ez-remote

Dead simple, open-source remote desktop. No account, no server, no subscription.

<img src="docs/screenshot.png" width="320" alt="ez-remote main window">

- **Share your PC:** open the app, tell the other person your **ID** and **one-time password**.
- **Control a PC:** enter their ID and password, click **Connect**.
- **Send files** in both directions (drag & drop or the *Send file* button).

That's it. No voice, no chat, no multi-session – on purpose.

## Download

Get the installer for your system from the [Releases](../../releases) page:

| System | File |
|---|---|
| Windows 10/11 | `ez-remote-Setup-x.y.z.exe` |
| macOS 12+ | `ez-remote-x.y.z.dmg` |
| Linux | `ez-remote-x.y.z.AppImage` or `.deb` |

> The builds are not code-signed yet. Windows SmartScreen may show "Windows protected your PC" → *More info* → *Run anyway*. On macOS right-click the app → *Open* the first time.

### macOS permissions
To be controlled, macOS needs two permissions (System Settings → Privacy & Security):
**Screen Recording** and **Accessibility** for *ez-remote*. The app asks for them on the first connection.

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
