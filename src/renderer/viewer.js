// Viewer window: shows the remote screen and forwards mouse/keyboard to it.
import { openRoom, setLocale, t, formatId, Transfers, enableDrop } from './common.js'

const ez = window.ez
const $ = id => document.getElementById(id)
const video = $('screen')
const CONNECT_TIMEOUT = 30000

let conn = null
let host = null // host peerId
let transfers = null
let timer = null
let finished = false
let creds = null
let info = null

function overlay (textKey, { spinner = false, actions = false } = {}) {
  $('overlay').hidden = !textKey
  if (!textKey) return
  $('overlayText').textContent = t(textKey)
  $('spinner').hidden = !spinner
  $('overlayActions').hidden = !actions
}

function send (evt) {
  if (host) conn.inp.send(evt, { target: host }).catch(() => {})
}

async function connect () {
  finished = false
  host = null
  overlay('connecting', { spinner: true })
  conn = openRoom(creds.id, creds.pw, info.iceServers)
  const { room, ctl } = conn
  transfers = new Transfers({ ctl, dat: conn.dat, getPeer: () => host, list: $('transfers') })

  ctl.onMessage((msg, { peerId }) => {
    if (msg?.t === 'hello' && msg.role === 'host' && !host) {
      host = peerId
      clearTimeout(timer)
      $('sendFile').disabled = false
      $('viewOnly').hidden = msg.input !== false
      return
    }
    if (msg?.t === 'busy' && !host) return fail('busy')
    if (msg?.t === 'error' && (!host || peerId === host)) {
      return fail(msg.code === 'screen-permission' ? 'errScreenPermission' : 'errScreenFailed')
    }
    if (peerId !== host) return
    if (msg?.t === 'bye') return fail('ended')
    transfers.handleCtl(msg)
  })
  room.onPeerStream((stream, { peerId }) => {
    if (host && peerId !== host) return
    video.srcObject = stream
    overlay(null)
    video.focus()
  })
  room.onPeerLeave(({ peerId }) => { if (peerId === host) fail('ended') })

  // Ask the host to start the session; repeat until it answers (a first message can get lost
  // if it's sent while the other side is still finishing the connection).
  const askJoin = peerId => ctl.send({ t: 'join' }, { target: peerId }).catch(() => {})
  room.onPeerJoin(({ peerId }) => {
    askJoin(peerId)
    const again = setInterval(() => {
      if (host || finished || conn?.room !== room || !room.getPeers()[peerId]) return clearInterval(again)
      askJoin(peerId)
    }, 2000)
  })

  timer = setTimeout(() => { if (!host) fail('offline') }, CONNECT_TIMEOUT)
}

async function fail (key) {
  if (finished) return
  finished = true
  clearTimeout(timer)
  transfers?.cancelAll()
  host = null
  $('sendFile').disabled = true
  video.srcObject = null
  overlay(key, { actions: true })
  const old = conn
  conn = null
  await old?.room.leave().catch(() => {})
}

async function disconnect () {
  if (host) await conn.ctl.send({ t: 'bye' }, { target: host }).catch(() => {})
  await fail('ended')
  window.close()
}

// ---------- input capture ----------

// Maps a mouse event to 0..1 coordinates inside the actual video picture (object-fit: contain).
function norm (e) {
  const r = video.getBoundingClientRect()
  const vw = video.videoWidth
  const vh = video.videoHeight
  if (!vw || !vh) return null
  const scale = Math.min(r.width / vw, r.height / vh)
  const w = vw * scale
  const h = vh * scale
  const x = (e.clientX - r.left - (r.width - w) / 2) / w
  const y = (e.clientY - r.top - (r.height - h) / 2) / h
  if (x < 0 || y < 0 || x > 1 || y > 1) return null
  return { x, y }
}

let pendingMove = null
function flushMove () {
  if (pendingMove) send({ t: 'move', ...pendingMove })
  pendingMove = null
}

video.addEventListener('mousemove', e => {
  const p = norm(e)
  if (!p) return
  if (!pendingMove) requestAnimationFrame(flushMove)
  pendingMove = p
})
video.addEventListener('mousedown', e => {
  const p = norm(e)
  if (!p) return
  e.preventDefault()
  video.focus()
  pendingMove = null
  send({ t: 'move', ...p })
  send({ t: 'down', b: e.button })
  held.add(e.button)
})
// Released anywhere (even outside the picture) so buttons never get stuck on the remote side.
const held = new Set()
window.addEventListener('mouseup', e => {
  if (!held.delete(e.button)) return
  const p = norm(e)
  if (p) send({ t: 'move', ...p })
  send({ t: 'up', b: e.button })
})
video.addEventListener('contextmenu', e => e.preventDefault())
video.addEventListener('wheel', e => {
  e.preventDefault()
  const k = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 800 : 1
  send({ t: 'wheel', dx: e.deltaX * k, dy: e.deltaY * k })
}, { passive: false })

function onKey (e) {
  if (!host || document.activeElement !== video) return
  e.preventDefault()
  send({
    t: 'key',
    key: e.key,
    code: e.code,
    mods: { ctrl: e.ctrlKey, alt: e.altKey, shift: e.shiftKey, meta: e.metaKey, altGraph: e.getModifierState('AltGraph') }
  })
}
window.addEventListener('keydown', onKey)

// ---------- init ----------

async function init () {
  info = await ez.info()
  setLocale(info.locale)
  creds = await ez.viewerCreds()
  if (!creds) return window.close()
  $('peerLabel').textContent = formatId(creds.id)
  ez.setTitle(`ez-remote – ${formatId(creds.id)}`)

  $('disconnect').onclick = disconnect
  $('closeBtn').onclick = () => window.close()
  $('retry').onclick = () => connect()
  $('fullscreen').onclick = () => { ez.toggleFullscreen(); video.focus() }
  $('sendFile').onclick = async () => { transfers?.sendPaths(await ez.pickFiles()); video.focus() }
  enableDrop(document.body, prepared => { if (host) transfers.sendPaths(prepared) })
  window.addEventListener('beforeunload', () => {
    if (host) conn?.ctl.send({ t: 'bye' }, { target: host }).catch(() => {})
    conn?.room.leave()
  })

  // Small hook for automated end-to-end tests (see README "Testing").
  window.__ezTest = { sendPaths: async paths => transfers?.sendPaths(await ez.preparePaths(paths)) }

  connect()
}

init()
