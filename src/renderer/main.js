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

  room.onPeerJoin(({ peerId }) => {
    if (session) {
      ctl.send({ t: 'busy' }, { target: peerId }).catch(() => {})
      return
    }
    startSession(peerId)
  })
  room.onPeerLeave(({ peerId }) => {
    if (session?.peer === peerId) endSession()
  })
  ctl.onMessage((msg, { peerId }) => {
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
  setStatus('statusConnected', 'live')
  $('session').hidden = false
  $('rotate').disabled = true
  ez.setSession(true)
  try {
    const src = await ez.screenSource()
    const stream = await navigator.mediaDevices.getUserMedia({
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
    if (session?.peer !== peerId) return stream.getTracks().forEach(tr => tr.stop())
    stream.getVideoTracks().forEach(tr => { tr.contentHint = 'detail' })
    session.stream = stream
    await conn.room.addStream(stream, { target: peerId })
    await conn.ctl.send({ t: 'hello', role: 'host', input: info.inputAvailable }, { target: peerId })
  } catch (err) {
    console.error('screen share failed', err)
    endSession()
  }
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
