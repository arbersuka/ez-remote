// Replays mouse/keyboard events received from the controlling peer on this machine.
// Events use normalized coordinates (0..1) so screen resolution doesn't matter.

let robot = null
let loadError = null
try {
  robot = require('@jitsi/robotjs')
  robot.setMouseDelay(0)
  robot.setKeyboardDelay(0)
} catch (err) {
  loadError = err
}

const BUTTONS = { 0: 'left', 1: 'middle', 2: 'right' }

// KeyboardEvent.key -> robotjs key name (non-printable keys)
const SPECIAL = {
  Backspace: 'backspace', Delete: 'delete', Enter: 'enter', Tab: 'tab', Escape: 'escape',
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  Home: 'home', End: 'end', PageUp: 'pageup', PageDown: 'pagedown', Insert: 'insert',
  ' ': 'space', PrintScreen: 'printscreen', Meta: 'command', OS: 'command',
  AudioVolumeUp: 'audio_vol_up', AudioVolumeDown: 'audio_vol_down', AudioVolumeMute: 'audio_mute'
}
for (let i = 1; i <= 12; i++) SPECIAL['F' + i] = 'f' + i

const clamp = v => Math.min(1, Math.max(0, Number(v) || 0))

function modifiers (m = {}) {
  const out = []
  if (m.ctrl) out.push('control')
  if (m.alt) out.push('alt')
  if (m.shift) out.push('shift')
  if (m.meta) out.push('command')
  return out
}

// Layout-independent key for shortcuts like Ctrl+C: use the physical key code when it's a letter/digit.
function shortcutKey (key, code) {
  if (/^Key[A-Z]$/.test(code)) return code.slice(3).toLowerCase()
  if (/^Digit[0-9]$/.test(code)) return code.slice(5)
  return key.toLowerCase()
}

const pressed = new Set()
const wheelRest = { x: 0, y: 0 }

function handle (evt) {
  if (!robot || !evt || typeof evt !== 'object') return
  try {
    switch (evt.t) {
      case 'move': {
        const { width, height } = robot.getScreenSize()
        robot.moveMouse(Math.round(clamp(evt.x) * (width - 1)), Math.round(clamp(evt.y) * (height - 1)))
        break
      }
      case 'down':
      case 'up': {
        const button = BUTTONS[evt.b] || 'left'
        if (evt.t === 'down') pressed.add(button); else pressed.delete(button)
        robot.mouseToggle(evt.t, button)
        break
      }
      case 'wheel': {
        // evt.dx/dy are pixels, browser convention (positive = down/right, ~100 per wheel notch).
        // robotjs: positive y = up; units differ per OS (Windows: 120 per notch, macOS: pixels, X11: notches).
        const dx = Math.max(-2000, Math.min(2000, Number(evt.dx) || 0))
        const dy = Math.max(-2000, Math.min(2000, Number(evt.dy) || 0))
        if (process.platform === 'win32') {
          robot.scrollMouse(Math.round(dx * 1.2), Math.round(-dy * 1.2))
        } else if (process.platform === 'darwin') {
          robot.scrollMouse(Math.round(dx), Math.round(-dy))
        } else {
          wheelRest.x += dx / 100
          wheelRest.y += dy / 100
          const nx = Math.trunc(wheelRest.x)
          const ny = Math.trunc(wheelRest.y)
          wheelRest.x -= nx
          wheelRest.y -= ny
          if (nx || ny) robot.scrollMouse(nx, -ny)
        }
        break
      }
      case 'key': {
        const key = String(evt.key || '')
        const mods = evt.mods || {}
        if (['Control', 'Shift', 'Alt', 'AltGraph', 'CapsLock', 'NumLock', 'Dead', 'Unidentified'].includes(key)) return
        if (key.length === 1 || [...key].length === 1) {
          const shortcut = (mods.ctrl || mods.alt || mods.meta) && !mods.altGraph
          if (shortcut) robot.keyTap(shortcutKey(key, String(evt.code || '')), modifiers(mods))
          else robot.typeString(key)
          return
        }
        const name = SPECIAL[key]
        if (name) robot.keyTap(name, modifiers(mods))
        break
      }
    }
  } catch (err) {
    console.error('[input]', err.message)
  }
}

// Release any mouse buttons still held when a session ends.
function releaseAll () {
  if (!robot) return
  for (const b of pressed) {
    try { robot.mouseToggle('up', b) } catch {}
  }
  pressed.clear()
}

module.exports = { handle, releaseAll, available: () => !!robot, loadError: () => loadError }
