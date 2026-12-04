const { contextBridge, ipcRenderer, webUtils } = require('electron')

contextBridge.exposeInMainWorld('ez', {
  info: () => ipcRenderer.invoke('info'),
  screenSource: () => ipcRenderer.invoke('screen-source'),
  permissions: () => ipcRenderer.invoke('permissions'),
  requestPermission: kind => ipcRenderer.invoke('request-permission', kind),
  relaunch: () => ipcRenderer.send('relaunch'),
  input: evt => ipcRenderer.send('input', evt),
  setSession: active => ipcRenderer.send('session', active),
  openViewer: creds => ipcRenderer.invoke('open-viewer', creds),
  viewerCreds: () => ipcRenderer.invoke('viewer-creds'),
  setTitle: title => ipcRenderer.send('viewer-title', title),
  toggleFullscreen: () => ipcRenderer.send('viewer-fullscreen'),
  onViewerClosed: fn => ipcRenderer.on('viewer-closed', () => fn()),

  pickFiles: () => ipcRenderer.invoke('pick-files'),
  pathForFile: file => webUtils.getPathForFile(file),
  preparePaths: paths => ipcRenderer.invoke('prepare-paths', paths),
  readChunk: (path, offset, length) => ipcRenderer.invoke('read-chunk', path, offset, length),
  finishRead: path => ipcRenderer.invoke('finish-read', path),
  recvOpen: (id, name) => ipcRenderer.invoke('recv-open', id, name),
  recvWrite: (id, data) => ipcRenderer.invoke('recv-write', id, data),
  recvClose: (id, keep) => ipcRenderer.invoke('recv-close', id, keep),
  showFile: path => ipcRenderer.send('show-file', path)
})
