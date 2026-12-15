'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('gameForgeDesktop', Object.freeze({
  openInGimp(pngDataUrl) {
    return ipcRenderer.invoke('gameforge:open-in-gimp', pngDataUrl);
  }
}));
