const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("docfinderDesktop", {
  isDesktop: true,
  pickDirectory: () => ipcRenderer.invoke("docfinder:pick-directory"),
  scanDirectory: (dirPath) => ipcRenderer.invoke("docfinder:scan-directory", dirPath),
  revealInFolder: (filePath) => ipcRenderer.invoke("docfinder:reveal-in-folder", filePath),
  openPath: (filePath) => ipcRenderer.invoke("docfinder:open-path", filePath),
  getPlatform: () => ipcRenderer.invoke("docfinder:get-platform"),
  onFocusSearch: (cb) => {
    const handler = () => cb();
    ipcRenderer.on("docfinder:focus-search", handler);
    return () => ipcRenderer.removeListener("docfinder:focus-search", handler);
  }
});
