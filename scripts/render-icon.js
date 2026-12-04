// Renders build/icon.svg to build/icon.png (1024x1024) using Electron itself.
// Run: npx electron scripts/render-icon.js
const { app, BrowserWindow } = require('electron')
const fs = require('fs')
const path = require('path')

app.disableHardwareAcceleration()
app.whenReady().then(async () => {
  const svg = fs.readFileSync(path.join(__dirname, '..', 'build', 'icon.svg'), 'utf8')
  const win = new BrowserWindow({ width: 1024, height: 1024, show: false, transparent: true, frame: false,
    webPreferences: { offscreen: true, zoomFactor: 1 } })
  await win.loadURL('data:text/html,' + encodeURIComponent(
    `<html><body style="margin:0;background:transparent">${svg}</body></html>`))
  await new Promise(r => setTimeout(r, 500))
  const img = await win.webContents.capturePage({ x: 0, y: 0, width: 1024, height: 1024 })
  const out = img.resize({ width: 1024, height: 1024 })
  fs.writeFileSync(path.join(__dirname, '..', 'build', 'icon.png'), out.toPNG())
  fs.writeFileSync(path.join(__dirname, '..', 'src', 'icon.png'), out.resize({ width: 256, height: 256 }).toPNG())
  console.log('icon written', out.getSize())
  app.quit()
})
