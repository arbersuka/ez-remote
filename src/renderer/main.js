// Main window: share this PC (host) + connect to another PC.
import { openRoom, newPassword, normalizeId, normalizePassword, formatId, setLocale, t, Transfers, enableDrop } from './common.js'

const ez = window.ez
const $ = id => document.getElementById(id)

let info = null
let password = ''
let conn = null // { room, ctl, inp, dat }
let session = null // { peer, stream }
let transfers = null

function setStatus (key, cls) {
  $('statusText').textContent = t(key)
  $('status').className = 'status ' + (cls || '')
}

async function startHosting () {
  password = newPassword()
  $('myPw').textContent = password
  setStatus('statusStarting')
  conn = openRoom(info.id, password, info.iceServers)
  const { room, ctl, inp, dat } = conn

  transfers = new Transfers({ ctl, dat, getPeer: () => session?.peer, list: $('transfers') })

  // A session starts when the controller says 'join' (not on raw peer join): by then both
  // sides have finished setting up the connection, so our replies can't get lost.
  room.onPeerLeave(({ peerId }) => {
    if (session?.peer === peerId) endSession()
  })
  ctl.onMessage((msg, { peerId }) => {
    if (msg?.t === 'join') {
      if (!session) startSession(peerId)
      else if (session.peer !== peerId) ctl.send({ t: 'busy' }, { target: peerId }).catch(() => {})
      return
    }
    if (peerId !== session?.peer) return
    if (msg?.t === 'bye') return endSession()
    transfers.handleCtl(msg)
  })
  inp.onMessage((evt, { peerId }) => {
    if (peerId === session?.peer) ez.input(evt)
  })

  room.ready?.then(() => { if (!session && conn?.room === room) setStatus('statusReady', 'ok') })
    .catch(() => {})
  setTimeout(() => { if (!session && conn?.room === room) setStatus('statusReady', 'ok') }, 1500)
}

async function startSession (peerId) {
  session = { peer: peerId, stream: null }
  showHostError('')
  let stage = 'source'
  try {
    const src = await ez.screenSource()
    stage = 'capture'
    const stream = await captureScreen(src)
    if (session?.peer !== peerId) return stream.getTracks().forEach(tr => tr.stop())
    stream.getVideoTracks().forEach(tr => { tr.contentHint = 'detail' })
    session.stream = stream
    // Only now is someone really connected: show it.
    setStatus('statusConnected', 'live')
    $('session').hidden = false
    $('rotate').disabled = true
    ez.setSession(true)
    stage = 'send'
    const perms = await ez.permissions()
    await conn.room.addStream(stream, { target: peerId })
    await conn.ctl.send({ t: 'hello', role: 'host', input: info.inputAvailable && perms.accessibility }, { target: peerId })
  } catch (err) {
    console.error('screen share failed', stage, err)
    const msg = String(err?.message || err)
    const permission = msg.includes('screen-permission') ||
      (info.platform === 'darwin' && stage === 'capture' && /NotAllowed|Permission/i.test(String(err?.name) + msg))
    failSession(peerId, permission ? 'screen-permission' : 'screen-failed', `${stage}: ${err?.name || ''} ${msg}`.trim())
  }
}

// Two ways to capture the screen: the classic desktop source and, if that fails
// (seen on some macOS versions), getDisplayMedia answered by the main process.
async function captureScreen (src) {
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        mandatory: {
          chromeMediaSource: 'desktop',
          chromeMediaSourceId: src.id,
          maxWidth: Math.min(src.width, 2560),
          maxHeight: Math.min(src.height, 1600),
          maxFrameRate: 30
        }
      }
    })
  } catch (first) {
    console.warn('getUserMedia(desktop) failed, trying getDisplayMedia', first)
    try {
      return await navigator.mediaDevices.getDisplayMedia({ audio: false, video: { frameRate: 30 } })
    } catch (second) {
      second.message = `${first.name}: ${first.message} / ${second.name}: ${second.message}`
      throw second
    }
  }
}

// Screen sharing could not start: tell the controller why, keep the password (nobody got access).
async function failSession (peerId, code, detail) {
  const s = session
  if (s?.peer !== peerId) return
  session = null
  s.stream?.getTracks().forEach(tr => tr.stop())
  ez.setSession(false)
  $('session').hidden = true
  $('rotate').disabled = false
  setStatus('statusReady', 'ok')
  showHostError(code === 'screen-permission' ? t('errScreenPermissionHost') : t('errScreenFailedHost', { detail }))
  refreshPermissions()
  await conn?.ctl.send({ t: 'error', code }, { target: peerId }).catch(() => {})
}

function showHostError (text) {
  $('hostError').textContent = text
  $('hostError').hidden = !text
}

// macOS: show what's missing to be controlled, with buttons that open the right settings page.
async function refreshPermissions () {
  if (info?.platform !== 'darwin') return
  const p = await ez.permissions()
  $('permScreen').hidden = p.screen
  $('permAccess').hidden = p.accessibility
  $('permBox').hidden = p.screen && p.accessibility
  if (p.screen && $('hostError').textContent === t('errScreenPermissionHost')) showHostError('')
}

async function endSession () {
  if (!session && !conn) return
  const old = conn
  const s = session
  session = null
  conn = null
  transfers?.cancelAll()
  s?.stream?.getTracks().forEach(tr => tr.stop())
  ez.setSession(false)
  $('session').hidden = true
  $('rotate').disabled = false
  if (s) await old?.ctl.send({ t: 'bye' }, { target: s.peer }).catch(() => {})
  await old?.room.leave().catch(() => {})
  // Fresh password after every session (and on manual rotate).
  await startHosting()
}

function copy (text, btn) {
  navigator.clipboard.writeText(text)
  btn.textContent = t('copied')
  setTimeout(() => { btn.textContent = t('copy') }, 1200)
}

async function init () {
  info = await ez.info()
  setLocale(info.locale)
  $('myId').textContent = formatId(info.id)
  $('inputWarn').hidden = info.inputAvailable

  $('copyId').onclick = e => copy(info.id, e.target)
  $('copyPw').onclick = e => copy(password, e.target)
  $('rotate').onclick = () => { if (!session) endSession() }
  $('hostDisconnect').onclick = () => endSession()
  $('hostSend').onclick = async () => transfers?.sendPaths(await ez.pickFiles())
  $('permScreenBtn').onclick = async () => { await ez.requestPermission('screen'); refreshPermissions() }
  $('permAccessBtn').onclick = async () => { await ez.requestPermission('accessibility'); refreshPermissions() }
  $('permRestart').onclick = () => ez.relaunch()
  window.addEventListener('focus', refreshPermissions)
  refreshPermissions()
  enableDrop(document.body, prepared => { if (session) transfers.sendPaths(prepared) })

  $('partnerId').addEventListener('input', e => {
    const d = normalizeId(e.target.value).slice(0, 9)
    e.target.value = d.replace(/(\d{3})(?=\d)/g, '$1 ')
  })

  $('connectForm').onsubmit = async e => {
    e.preventDefault()
    const id = normalizeId($('partnerId').value)
    const pw = normalizePassword($('partnerPw').value)
    const err = msg => { $('connectError').textContent = msg; $('connectError').hidden = !msg }
    if (id.length !== 9) return err(t('invalidId'))
    if (id === info.id) return err(t('ownId'))
    if (!pw) return err(t('missingPw'))
    err('')
    const opened = await ez.openViewer({ id, pw })
    if (!opened) err(t('viewerOpen'))
  }

  // Small hook for automated end-to-end tests (see README "Testing").
  window.__ezTest = { sendPaths: async paths => transfers?.sendPaths(await ez.preparePaths(paths)) }

  await startHosting()
}

init()
