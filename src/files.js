// File system side of file transfer: reading outgoing files in chunks,
// zipping folders, and writing incoming files to the Downloads folder.

const fs = require('fs')
const fsp = require('fs/promises')
const os = require('os')
const path = require('path')
const { app } = require('electron')

const readHandles = new Map() // path -> FileHandle
const writeHandles = new Map() // transfer id -> { handle, path }

async function describe (p) {
  const st = await fsp.stat(p)
  return { path: p, name: path.basename(p), size: st.size, isDir: st.isDirectory() }
}

function zipFolder (dir) {
  const { ZipArchive } = require('archiver')
  const out = path.join(os.tmpdir(), `ez-remote-${Date.now()}-${path.basename(dir)}.zip`)
  return new Promise((resolve, reject) => {
    const stream = fs.createWriteStream(out)
    const archive = new ZipArchive({ zlib: { level: 6 } })
    stream.on('close', () => resolve(out))
    archive.on('error', reject)
    archive.pipe(stream)
    archive.directory(dir, path.basename(dir))
    archive.finalize()
  })
}

// Returns a sendable file (folders become a temporary .zip).
async function prepare (p) {
  const info = await describe(p)
  if (!info.isDir) return { ...info, temp: false }
  const zip = await zipFolder(p)
  const st = await fsp.stat(zip)
  return { path: zip, name: info.name + '.zip', size: st.size, isDir: false, temp: true }
}

async function readChunk (p, offset, length) {
  let h = readHandles.get(p)
  if (!h) {
    h = await fsp.open(p, 'r')
    readHandles.set(p, h)
  }
  const buf = Buffer.alloc(length)
  const { bytesRead } = await h.read(buf, 0, length, offset)
  return new Uint8Array(buf.buffer, buf.byteOffset, bytesRead)
}

async function finishRead (p, temp) {
  const h = readHandles.get(p)
  readHandles.delete(p)
  if (h) await h.close().catch(() => {})
  if (temp) await fsp.rm(p, { force: true }).catch(() => {})
}

// Avoids overwriting: "report.pdf" -> "report (1).pdf"
async function uniquePath (dir, name) {
  const safe = path.basename(String(name)).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 200) || 'file'
  const ext = path.extname(safe)
  const base = safe.slice(0, safe.length - ext.length)
  for (let i = 0; ; i++) {
    const candidate = path.join(dir, i === 0 ? safe : `${base} (${i})${ext}`)
    try { await fsp.access(candidate) } catch { return candidate }
  }
}

async function openWrite (id, name) {
  const target = await uniquePath(app.getPath('downloads'), name)
  const handle = await fsp.open(target, 'wx')
  writeHandles.set(id, { handle, path: target })
  return target
}

async function write (id, data) {
  const w = writeHandles.get(id)
  if (!w) throw new Error('unknown transfer')
  await w.handle.write(Buffer.from(data))
}

async function closeWrite (id, keep) {
  const w = writeHandles.get(id)
  writeHandles.delete(id)
  if (!w) return null
  await w.handle.close().catch(() => {})
  if (!keep) {
    await fsp.rm(w.path, { force: true }).catch(() => {})
    return null
  }
  return w.path
}

module.exports = { describe, prepare, readChunk, finishRead, openWrite, write, closeWrite }
