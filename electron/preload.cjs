const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  isElectron: true,
  windowAction: action => ipcRenderer.send('window:action', action),
  getUsername: () => ipcRenderer.invoke('system:username'),
  tmdbStatus: () => ipcRenderer.invoke('tmdb:status'),
  tmdbCatalog: () => ipcRenderer.invoke('tmdb:catalog'),
  tmdbSearch: query => ipcRenderer.invoke('tmdb:search', query),
  tmdbStudio: studioId => ipcRenderer.invoke('tmdb:studio', studioId),
  tmdbDetails: (tmdbId, mediaType) => ipcRenderer.invoke('tmdb:details', { tmdbId, mediaType }),
  tmdbSeason: (tmdbId, seasonNumber) => ipcRenderer.invoke('tmdb:season', { tmdbId, seasonNumber }),
  nartyaResolve: tmdbId => ipcRenderer.invoke('nartya:resolve', { tmdbId }),
  onMaximized: callback => {
    const listener = (_, value) => callback(value);
    ipcRenderer.on('window:maximized', listener);
    return () => ipcRenderer.removeListener('window:maximized', listener);
  },
});
