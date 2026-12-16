const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('studio', {
  audio: (id, data) => ipcRenderer.send('live:audio', id, data),
  rack: fn => {
    ipcRenderer.on('live:rack', (_, msg) => fn(msg));
  },
  ready: (id, error) => ipcRenderer.send('live:ready', id, error),
  onState: fn => {
    ipcRenderer.on('live:state', (_, s) => fn(s));
  },
  frame: (id, n, bytes, panel) => ipcRenderer.send('live:frame', id, n, bytes, panel),
  control: (op, args = {}) => ipcRenderer.invoke('live:control', op, args),
});

contextBridge.exposeInMainWorld('desktopPlayer', {
  fm1Engine: () => ipcRenderer.invoke('studio:fm1-engine'),
  fm1Load: id => ipcRenderer.invoke('studio:fm1-load', id),
  fm1Save: (id, data) => ipcRenderer.invoke('studio:fm1-save', id, data),
});
