import { joinRoom } from 'trystero'

export const APP_ID = 'ez-remote/v1'
const ez = window.ez

// ---------- i18n ----------

const STRINGS = {
  en: {
    tabShare: 'Share this PC',
    tabControl: 'Control another PC',
    yourId: 'Your ID',
    password: 'One-time password',
    copy: 'Copy',
    copied: 'Copied',
    newPassword: 'New password',
    statusStarting: 'Starting…',
    statusReady: 'Ready – share ID and password',
    statusConnected: 'Someone is controlling this PC',
    disconnect: 'Disconnect',
    sendFile: 'Send file',
    partnerId: 'Partner ID',
    connect: 'Connect',
    invalidId: 'The ID has 9 digits.',
    ownId: 'That is your own ID.',
    missingPw: 'Please enter the password.',
    viewerOpen: 'A connection window is already open.',
    connecting: 'Connecting…',
    offline: 'Device is offline or the password is wrong.',
    busy: 'This device is already in a session.',
    ended: 'The connection was closed.',
    retry: 'Try again',
    close: 'Close',
    fullscreen: 'Full screen',
    dropHint: 'Drop files here to send them',
    inputMissing: 'Remote control of mouse/keyboard is unavailable on this system.',
    offer: '{name} ({size}) – accept?',
    accept: 'Accept',
    decline: 'Decline',
    waiting: 'Waiting for partner…',
    declined: 'Declined',
    cancelled: 'Cancelled',
    done: 'Done',
    show: 'Show',
    cancel: 'Cancel',
    preparing: 'Preparing…',
    errScreenPermissionHost: 'Someone tried to connect, but macOS blocked screen sharing. Allow "Screen Recording" below, restart ez-remote and let them try again (the password stays the same).',
    errScreenFailedHost: 'Screen sharing could not start ({detail}). The password stays the same – try again.',
    errScreenPermission: 'The other computer (Mac) has not allowed screen recording yet. Ask them to click "Allow" next to "Screen Recording" in ez-remote, restart the app, then connect again.',
    errScreenFailed: 'The other computer could not share its screen. Please try again.',
    viewOnly: 'View only – the partner has not allowed mouse/keyboard control yet (macOS: Accessibility).',
    permIntro: 'To be controlled from another PC, macOS needs two permissions:',
    permScreen: 'Screen Recording',
    permAccess: 'Accessibility (mouse & keyboard)',
    permAllow: 'Allow…',
    permRestartHint: 'After allowing, restart ez-remote:',
    permRestart: 'Restart',
    hint: 'Only give these to people you trust. A new password is created after every session.'
  },
  de: {
    tabShare: 'Diesen PC freigeben',
    tabControl: 'Anderen PC steuern',
    yourId: 'Deine ID',
    password: 'Einmal-Passwort',
    copy: 'Kopieren',
    copied: 'Kopiert',
    newPassword: 'Neues Passwort',
    statusStarting: 'Startet…',
    statusReady: 'Bereit – ID und Passwort weitergeben',
    statusConnected: 'Jemand steuert diesen PC',
    disconnect: 'Trennen',
    sendFile: 'Datei senden',
    partnerId: 'Partner-ID',
    connect: 'Verbinden',
    invalidId: 'Die ID hat 9 Ziffern.',
    ownId: 'Das ist deine eigene ID.',
    missingPw: 'Bitte das Passwort eingeben.',
    viewerOpen: 'Ein Verbindungsfenster ist bereits offen.',
    connecting: 'Verbinde…',
    offline: 'Gerät ist offline oder das Passwort ist falsch.',
    busy: 'Dieses Gerät ist bereits in einer Sitzung.',
    ended: 'Die Verbindung wurde beendet.',
    retry: 'Erneut versuchen',
    close: 'Schließen',
    fullscreen: 'Vollbild',
    dropHint: 'Dateien hier ablegen, um sie zu senden',
    inputMissing: 'Maus-/Tastatursteuerung ist auf diesem System nicht verfügbar.',
    offer: '{name} ({size}) – annehmen?',
    accept: 'Annehmen',
    decline: 'Ablehnen',
    waiting: 'Warte auf Partner…',
    declined: 'Abgelehnt',
    cancelled: 'Abgebrochen',
    done: 'Fertig',
    show: 'Anzeigen',
    cancel: 'Abbrechen',
    preparing: 'Wird vorbereitet…',
    errScreenPermissionHost: 'Jemand wollte sich verbinden, aber macOS hat die Bildschirmfreigabe blockiert. Unten „Bildschirmaufnahme“ erlauben, ez-remote neu starten und es erneut versuchen lassen (das Passwort bleibt gleich).',
    errScreenFailedHost: 'Die Bildschirmfreigabe konnte nicht starten ({detail}). Das Passwort bleibt gleich – bitte erneut versuchen.',
    errScreenPermission: 'Der andere Computer (Mac) hat die Bildschirmaufnahme noch nicht erlaubt. Bitte dort in ez-remote bei „Bildschirmaufnahme“ auf „Erlauben“ klicken, die App neu starten und dann erneut verbinden.',
    errScreenFailed: 'Der andere Computer konnte seinen Bildschirm nicht freigeben. Bitte erneut versuchen.',
    viewOnly: 'Nur ansehen – der Partner hat die Steuerung per Maus/Tastatur noch nicht erlaubt (macOS: Bedienungshilfen).',
    permIntro: 'Damit dieser Mac von einem anderen PC gesteuert werden kann, braucht macOS zwei Berechtigungen:',
    permScreen: 'Bildschirmaufnahme',
    permAccess: 'Bedienungshilfen (Maus & Tastatur)',
    permAllow: 'Erlauben…',
    permRestartHint: 'Nach dem Erlauben ez-remote neu starten:',
    permRestart: 'Neu starten',
    hint: 'Gib diese Daten nur Personen, denen du vertraust. Nach jeder Sitzung gibt es ein neues Passwort.'
  }
}

let lang = 'en'
export function setLocale (locale) {
  lang = String(locale || '').toLowerCase().startsWith('de') ? 'de' : 'en'
  document.documentElement.lang = lang
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t) })
}
export function t (key, vars = {}) {
  const s = STRINGS[lang][key] ?? STRINGS.en[key] ?? key
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '')
}

// ---------- helpers ----------

const PW_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function newPassword () {
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  const chars = [...bytes].map(b => PW_ALPHABET[b % PW_ALPHABET.length]).join('')
  return chars.slice(0, 4) + '-' + chars.slice(4)
}
export const normalizePassword = pw => String(pw).toUpperCase().replace(/[^A-Z0-9]/g, '')
export const normalizeId = id => String(id).replace(/\D/g, '')
export const formatId = id => String(id).replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3')

export function formatSize (n) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let i = 0
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++ }
  return `${n.toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

// One room per host ID. The password encrypts the whole handshake, so only peers
// who know the current one-time password can ever connect.
export function openRoom (hostId, password, iceServers) {
  const config = { appId: APP_ID, password: normalizePassword(password), identity: 'none' }
  if (iceServers?.length) config.turnConfig = iceServers
  const room = joinRoom(config, 'host-' + hostId)
  return {
    room,
    ctl: room.makeAction('ctl'), // JSON control messages
    inp: room.makeAction('in'), // mouse/keyboard events (controller -> host)
    dat: room.makeAction('fdat') // file chunks
  }
}

// ---------- file transfer (works in both directions) ----------

const CHUNK = 256 * 1024

export class Transfers {
  constructor ({ ctl, dat, getPeer, list }) {
    this.ctl = ctl
    this.dat = dat
    this.getPeer = getPeer
    this.list = list
    this.out = new Map()
    this.in = new Map()
    dat.onMessage((data, { peerId, metadata }) => {
      if (peerId !== this.getPeer()) return
      const rx = this.in.get(metadata?.id)
      if (!rx || rx.state !== 'receiving') return
      rx.queue = rx.queue.then(async () => {
        if (rx.state !== 'receiving') return
        await ez.recvWrite(rx.id, data)
        rx.received += data.byteLength
        this.progress(rx.id, rx.received / rx.size)
      }).catch(() => this.cancel(rx.id, true))
    })
  }

  // Handles 'f*' control messages; returns true if consumed.
  handleCtl (msg) {
    switch (msg?.t) {
      case 'fofr': this.offered(msg); return true
      case 'fans': this.answered(msg); return true
      case 'fend': this.ended(msg); return true
      case 'fcan': this.cancel(msg.id, false); return true
    }
    return false
  }

  async sendPaths (prepared) {
    const peer = this.getPeer()
    if (!peer) return
    for (const f of prepared) {
      const id = crypto.randomUUID()
      this.out.set(id, { id, ...f, state: 'waiting' })
      this.row(id, f.name, f.size, '↑')
      this.status(id, t('waiting'), [{ label: t('cancel'), fn: () => this.cancel(id, true) }])
      this.ctl.send({ t: 'fofr', id, name: f.name, size: f.size }, { target: peer })
    }
  }

  async answered ({ id, ok }) {
    const tx = this.out.get(id)
    if (!tx || tx.state !== 'waiting') return
    if (!ok) {
      tx.state = 'declined'
      this.status(id, t('declined'))
      ez.finishRead(tx.path)
      this.out.delete(id)
      return
    }
    tx.state = 'sending'
    this.status(id, '', [{ label: t('cancel'), fn: () => this.cancel(id, true) }])
    try {
      let offset = 0
      while (offset < tx.size || (tx.size === 0 && offset === 0)) {
        if (tx.state !== 'sending') return
        const chunk = await ez.readChunk(tx.path, offset, CHUNK)
        if (!chunk.byteLength) break
        await this.dat.send(chunk, { target: this.getPeer(), metadata: { id } })
        offset += chunk.byteLength
        this.progress(id, tx.size ? offset / tx.size : 1)
      }
      if (tx.state !== 'sending') return
      this.ctl.send({ t: 'fend', id }, { target: this.getPeer() })
      tx.state = 'done'
      this.status(id, t('done'))
    } catch {
      if (tx.state === 'sending') this.cancel(id, true)
    } finally {
      if (tx.state === 'done') {
        ez.finishRead(tx.path)
        this.out.delete(id)
      }
    }
  }

  offered ({ id, name, size }) {
    if (typeof id !== 'string' || this.in.has(id)) return
    const rx = { id, name: String(name), size: Number(size) || 0, received: 0, state: 'asking', queue: Promise.resolve() }
    this.in.set(id, rx)
    this.row(id, rx.name, rx.size, '↓')
    this.status(id, t('offer', { name: rx.name, size: formatSize(rx.size) }), [
      {
        label: t('accept'),
        primary: true,
        fn: async () => {
          if (rx.state !== 'asking') return
          rx.state = 'receiving'
          try {
            rx.path = await ez.recvOpen(id, rx.name)
          } catch {
            return this.cancel(id, true)
          }
          this.status(id, '', [{ label: t('cancel'), fn: () => this.cancel(id, true) }])
          this.ctl.send({ t: 'fans', id, ok: true }, { target: this.getPeer() })
        }
      },
      {
        label: t('decline'),
        fn: () => {
          rx.state = 'declined'
          this.in.delete(id)
          this.status(id, t('declined'))
          this.ctl.send({ t: 'fans', id, ok: false }, { target: this.getPeer() })
        }
      }
    ])
  }

  ended ({ id }) {
    const rx = this.in.get(id)
    if (!rx || rx.state !== 'receiving') return
    rx.queue = rx.queue.then(async () => {
      if (rx.state !== 'receiving') return
      rx.state = 'done'
      this.in.delete(id)
      const p = await ez.recvClose(id, true)
      this.progress(id, 1)
      this.status(id, t('done'), p ? [{ label: t('show'), fn: () => ez.showFile(p) }] : [])
    })
  }

  // local=true: we cancelled and must tell the peer.
  cancel (id, local) {
    const tx = this.out.get(id)
    if (tx && !['done', 'cancelled'].includes(tx.state)) {
      tx.state = 'cancelled'
      this.out.delete(id)
      ez.finishRead(tx.path)
      this.status(id, t('cancelled'))
    }
    const rx = this.in.get(id)
    if (rx && !['done', 'cancelled'].includes(rx.state)) {
      const wasReceiving = rx.state === 'receiving'
      rx.state = 'cancelled'
      this.in.delete(id)
      if (wasReceiving) rx.queue.then(() => ez.recvClose(id, false))
      this.status(id, t('cancelled'))
    }
    if (local && this.getPeer()) this.ctl.send({ t: 'fcan', id }, { target: this.getPeer() }).catch(() => {})
  }

  cancelAll () {
    for (const id of [...this.out.keys(), ...this.in.keys()]) this.cancel(id, false)
  }

  // ---- UI ----
  row (id, name, size, dir) {
    const el = document.createElement('div')
    el.className = 'transfer'
    el.dataset.id = id
    el.innerHTML = '<div class="t-head"><span class="t-name"></span><span class="t-size"></span></div>' +
      '<progress max="1" value="0"></progress><div class="t-foot"><span class="t-status"></span><span class="t-actions"></span></div>'
    el.querySelector('.t-name').textContent = `${dir} ${name}`
    el.querySelector('.t-size').textContent = formatSize(size)
    this.list.prepend(el)
    this.list.hidden = false
  }

  el (id) { return this.list.querySelector(`.transfer[data-id="${CSS.escape(id)}"]`) }

  progress (id, v) {
    const p = this.el(id)?.querySelector('progress')
    if (p) p.value = v
  }

  status (id, text, actions = []) {
    const el = this.el(id)
    if (!el) return
    el.querySelector('.t-status').textContent = text
    const box = el.querySelector('.t-actions')
    box.replaceChildren(...actions.map(a => {
      const b = document.createElement('button')
      b.textContent = a.label
      b.className = a.primary ? 'small primary' : 'small'
      b.onclick = a.fn
      return b
    }))
    if (!actions.length && ['done', 'declined', 'cancelled'].some(k => text === t(k))) {
      setTimeout(() => { if (!el.querySelector('.t-actions button')) el.remove() }, 15000)
    }
  }
}

// Drag & drop files/folders anywhere onto the window.
export function enableDrop (target, onPaths) {
  target.addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dragging') })
  target.addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('dragging') })
  target.addEventListener('drop', async e => {
    e.preventDefault()
    document.body.classList.remove('dragging')
    const paths = [...e.dataTransfer.files].map(f => ez.pathForFile(f)).filter(Boolean)
    if (paths.length) onPaths(await ez.preparePaths(paths))
  })
}
