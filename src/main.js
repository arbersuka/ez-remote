const { app, BrowserWindow, ipcMain, desktopCapturer, screen, dialog, shell, systemPreferences, session } = require('electron')
const path = require('path')
const fs = require('fs')
const crypto = require('crypto')
const input = require('./input')
const files = require('./files')

// Allows running a second instance for local testing: EZ_PROFILE=test npm start
if (process.env.EZ_PROFILE) {
  app.setPath('userData', path.join(app.getPath('appData'), 'ez-remote-' + process.env.EZ_PROFILE))
}

const RENDERER = path.join(__dirname, 'renderer')
let mainWindow = null
let viewerWindow = null
let frameWindow = null
let viewerCreds = null
const sendable = new Map() // path -> temp? (only these paths may be read by the renderer)

// ---------- persistent config (device ID, optional TURN servers) ----------

function loadConfig () {
  const file = path.join(app.getPath('userData'), 'config.json')
  let cfg = {}
  try { cfg = JSON.parse(fs.readFileSync(file, 'utf8')) } catch {}
  if (!/^\d{9}$/.test(cfg.id || '')) {
    cfg.id = String(crypto.randomInt(100000000, 1000000000))
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, JSON.stringify(cfg, null, 2))
  }
  return cfg
}

// ---------- windows ----------

const webPreferences = {
  preload: path.join(__dirname, 'preload.js'),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: false,
  backgroundThrottling: false
}

function createMainWindow () {
  mainWindow = new BrowserWindow({
    width: 440,
    height: 760,
    minWidth: 380,
    minHeight: 560,
    title: 'ez-remote',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    webPreferences
  })
  mainWindow.loadFile(path.join(RENDERER, 'main.html'))
  mainWindow.on('closed', () => {
    mainWindow = null
    app.quit()
  })
}

function openViewer (creds) {
  if (viewerWindow) {
    viewerWindow.focus()
    return false
  }
  viewerCreds = creds
  viewerWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    title: `ez-remote – ${creds.id}`,
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    backgroundColor: '#111111',
    webPreferences
  })
  viewerWindow.loadFile(path.join(RENDERER, 'viewer.html'))
  viewerWindow.on('closed', () => {
    viewerWindow = null
    viewerCreds = null
    mainWindow?.webContents.send('viewer-closed')
  })
  return true
}

// Red border around the screen while someone is connected, so it's always obvious.
function showFrame (on) {
  if (!on) {
    frameWindow?.close()
    frameWindow = null
    return
  }
  if (frameWindow) return
  const { bounds } = screen.getPrimaryDisplay()
  frameWindow = new BrowserWindow({
    ...bounds,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    webPreferences: { contextIsolation: true }
  })
  frameWindow.setAlwaysOnTop(true, 'screen-saver')
  frameWindow.setIgnoreMouseEvents(true)
  frameWindow.loadURL('data:text/html,' + encodeURIComponent(
    '<body style="margin:0;height:100vh;box-sizing:border-box;border:4px solid #e5484d;background:transparent"></body>'
  ))
  frameWindow.on('closed', () => { frameWindow = null })
}

// ---------- IPC ----------

const cfg = () => loadConfig()

ipcMain.handle('info', () => {
  const c = cfg()
  return {
    id: c.id,
    iceServers: Array.isArray(c.iceServers) ? c.iceServers : null,
    platform: process.platform,
    locale: app.getLocale(),
    inputAvailable: input.available(),
    version: app.getVersion()
  }
})

// macOS only: is this app allowed to record the screen and control mouse/keyboard?
function macPermissions () {
  if (process.platform !== 'darwin') return { screen: true, accessibility: true }
  return {
    screen: systemPreferences.getMediaAccessStatus('screen') === 'granted',
    accessibility: systemPreferences.isTrustedAccessibilityClient(false)
  }
}

const MAC_SETTINGS = {
  screen: 'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture',
  accessibility: 'x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility'
}

ipcMain.handle('permissions', () => macPermissions())

// Registers the app in the macOS permission list (shows the system prompt) and opens the right settings page.
ipcMain.handle('request-permission', async (e, kind) => {
  if (process.platform !== 'darwin' || !MAC_SETTINGS[kind]) return macPermissions()
  if (kind === 'screen') {
    await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } }).catch(() => {})
  } else {
    systemPreferences.isTrustedAccessibilityClient(true)
  }
  await shell.openExternal(MAC_SETTINGS[kind])
  return macPermissions()
})

ipcMain.on('relaunch', () => {
  app.relaunch()
  app.exit(0)
})

ipcMain.handle('screen-source', async () => {
  if (!macPermissions().screen) {
    const err = new Error('screen-permission')
    throw err
  }
  const primary = screen.getPrimaryDisplay()
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } })
  const source = sources.find(s => s.display_id === String(primary.id)) || sources[0]
  if (!source) throw new Error('no screen source')
  return {
    id: source.id,
    width: Math.round(primary.size.width * primary.scaleFactor),
    height: Math.round(primary.size.height * primary.scaleFactor)
  }
})

ipcMain.on('input', (e, evt) => {
  if (e.sender === mainWindow?.webContents) input.handle(evt)
})

ipcMain.on('session', (e, active) => {
  showFrame(!!active)
  if (!active) input.releaseAll()
  if (active && mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.flashFrame(true)
  }
})

ipcMain.handle('open-viewer', (e, creds) => openViewer({ id: String(creds.id), pw: String(creds.pw) }))
ipcMain.handle('viewer-creds', e => (e.sender === viewerWindow?.webContents ? viewerCreds : null))
ipcMain.on('viewer-title', (e, title) => {
  if (e.sender === viewerWindow?.webContents) viewerWindow.setTitle(String(title))
})
ipcMain.on('viewer-fullscreen', e => {
  if (e.sender === viewerWindow?.webContents) viewerWindow.setFullScreen(!viewerWindow.isFullScreen())
})

// --- files ---

async function prepareAll (paths) {
  const out = []
  for (const p of paths) {
    try {
      const f = await files.prepare(p)
      sendable.set(f.path, f.temp)
      out.push({ path: f.path, name: f.name, size: f.size })
    } catch (err) {
      console.error('[files] prepare failed', p, err.message)
    }
  }
  return out
}

ipcMain.handle('pick-files', async e => {
  const win = BrowserWindow.fromWebContents(e.sender)
  const res = await dialog.showOpenDialog(win, { properties: ['openFile', 'multiSelections'] })
  return res.canceled ? [] : prepareAll(res.filePaths)
})
ipcMain.handle('prepare-paths', (e, paths) => prepareAll(paths.filter(p => typeof p === 'string' && p)))
ipcMain.handle('read-chunk', (e, p, offset, length) => {
  if (!sendable.has(p)) throw new Error('not allowed')
  return files.readChunk(p, offset, Math.min(length, 1024 * 1024))
})
ipcMain.handle('finish-read', async (e, p) => {
  if (!sendable.has(p)) return
  const temp = sendable.get(p)
  sendable.delete(p)
  await files.finishRead(p, temp)
})
ipcMain.handle('recv-open', (e, id, name) => files.openWrite(String(id), name))
ipcMain.handle('recv-write', (e, id, data) => files.write(String(id), data))
ipcMain.handle('recv-close', (e, id, keep) => files.closeWrite(String(id), !!keep))
ipcMain.on('show-file', (e, p) => shell.showItemInFolder(String(p)))

// ---------- app lifecycle ----------

app.whenReady().then(() => {
  loadConfig()
  if (!input.available()) console.error('[input] robotjs not available:', input.loadError()?.message)
  // Answers getDisplayMedia() (fallback capture path) with the primary screen, no picker.
  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    const primary = screen.getPrimaryDisplay()
    desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } })
      .then(sources => {
        const source = sources.find(s => s.display_id === String(primary.id)) || sources[0]
        callback(source ? { video: source } : {})
      })
      .catch(() => callback({}))
  }, { useSystemPicker: false })
  createMainWindow()
})

app.on('window-all-closed', () => app.quit())
