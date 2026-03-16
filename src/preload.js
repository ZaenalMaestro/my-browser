const { contextBridge, ipcRenderer } = require("electron");
 
contextBridge.exposeInMainWorld("electronAPI", {
  // ── Navigasi ──────────────────────────────────────────────────────────────
  navigate: (url) => ipcRenderer.invoke("navigate", url),
 
  // ── Info Aplikasi ─────────────────────────────────────────────────────────
  getAppInfo: () => ipcRenderer.invoke("get-app-info"),
 
  // ── Update: cek update manual ─────────────────────────────────────────────
  checkUpdate: () => ipcRenderer.invoke("check-update"),
 
  // ── Update: mulai download setelah user konfirmasi ────────────────────────
  downloadUpdate: () => ipcRenderer.invoke("download-update"),
 
  // ── Update: install setelah download selesai ──────────────────────────────
  installUpdate: () => ipcRenderer.invoke("install-update"),
 
  // ── Update: terima status dari main process ───────────────────────────────
  // status: "checking" | "up-to-date" | "available" | "downloading" | "downloaded" | "error"
  onUpdaterStatus: (callback) => {
    ipcRenderer.removeAllListeners("updater-status");
    ipcRenderer.on("updater-status", (_event, data) => callback(data));
  },
});
 