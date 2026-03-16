const { app, BrowserWindow, ipcMain } = require("electron");
const { autoUpdater } = require("electron-updater");
const path = require("path");
const log = require("electron-log");

// Setup logging
log.transports.file.resolvePathFn = () => path.join(app.getPath("userData"), "app.log");
autoUpdater.logger = log;
autoUpdater.logger.transports.file.level = "info";

// Jangan auto download — kita kontrol sendiri
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;

let mainWindow;
let userManuallyChecked = false;
let isChecking = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: "#1a1a2e",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      webSecurity: true,
    },
    frame: true,
    titleBarStyle: "default",
  });
  mainWindow.loadFile(path.join(__dirname, "index.html"));
}

function setupAutoUpdater() {
  if (!app.isPackaged) {
    log.info("[UPDATE] Skip — app belum di-package");
    return;
  }

  // ─── Event: sedang mengecek ───────────────────────────────────────────────
  autoUpdater.on("checking-for-update", () => {
    log.info("[UPDATE] Mengecek update...");
    isChecking = true;
    mainWindow?.webContents.send("updater-status", { status: "checking" });
  });

  // ─── Event: sudah versi terbaru ───────────────────────────────────────────
  autoUpdater.on("update-not-available", (info) => {
    log.info("[UPDATE] Sudah versi terbaru:", info.version);
    isChecking = false;
    if (userManuallyChecked) {
      mainWindow?.webContents.send("updater-status", { status: "up-to-date" });
      userManuallyChecked = false;
    }
  });

  // ─── Event: ada update tersedia ───────────────────────────────────────────
  autoUpdater.on("update-available", (info) => {
    log.info("[UPDATE] Update tersedia:", info.version);
    isChecking = false;
    mainWindow?.webContents.send("updater-status", {
      status: "available",
      version: info.version,
      releaseNotes: info.releaseNotes || "",
      releaseName: info.releaseName || `v${info.version}`,
    });
  });

  // ─── Event: progress download ─────────────────────────────────────────────
  autoUpdater.on("download-progress", (progress) => {
    log.info(`[UPDATE] Download: ${Math.round(progress.percent)}%`);
    mainWindow?.webContents.send("updater-status", {
      status: "downloading",
      percent: Math.round(progress.percent),
      transferred: progress.transferred,
      total: progress.total,
    });
  });

  // ─── Event: download selesai ──────────────────────────────────────────────
  autoUpdater.on("update-downloaded", (info) => {
    log.info("[UPDATE] Update siap diinstall:", info.version);
    isChecking = false;
    mainWindow?.webContents.send("updater-status", {
      status: "downloaded",
      version: info.version,
      releaseName: info.releaseName || `v${info.version}`,
      releaseNotes: info.releaseNotes || "",
    });
  });

  // ─── Event: error ─────────────────────────────────────────────────────────
  autoUpdater.on("error", (err) => {
    log.error("[UPDATE] Error:", err.message);
    isChecking = false;

    const isNetworkError =
      err.message.includes("ERR_CONNECTION_REFUSED") ||
      err.message.includes("ERR_INTERNET_DISCONNECTED") ||
      err.message.includes("net::ERR") ||
      err.message.includes("ECONNREFUSED") ||
      err.message.includes("ENOTFOUND");

    const message = isNetworkError
      ? "Tidak bisa terhubung ke server update. Periksa koneksi internet."
      : `Gagal mengecek update: ${err.message}`;

    mainWindow?.webContents.send("updater-status", { status: "error", message });
    userManuallyChecked = false;
  });
}

// ─── IPC: navigasi URL ────────────────────────────────────────────────────────
ipcMain.handle("navigate", async (event, url) => {
  try {
    let normalized = url.trim();
    if (!/^https?:\/\//i.test(normalized)) {
      if (normalized.includes(".") && !normalized.includes(" ")) {
        normalized = "https://" + normalized;
      } else {
        normalized = `https://www.google.com/search?q=${encodeURIComponent(normalized)}`;
      }
    }
    return { success: true, url: normalized };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// ─── IPC: info aplikasi ───────────────────────────────────────────────────────
ipcMain.handle("get-app-info", () => ({
  version: app.getVersion(),
  name: app.getName(),
  platform: process.platform,
  electron: process.versions.electron,
  node: process.versions.node,
}));

// ─── IPC: cek update manual ───────────────────────────────────────────────────
ipcMain.handle("check-update", async () => {
  if (!app.isPackaged) {
    return { error: true, message: "Update tidak tersedia di mode development." };
  }
  if (isChecking) {
    return { error: true, message: "Sedang mengecek update, harap tunggu." };
  }
  try {
    userManuallyChecked = true;
    await autoUpdater.checkForUpdates();
    return { success: true };
  } catch (err) {
    userManuallyChecked = false;
    isChecking = false;
    return { error: true, message: err.message };
  }
});

// ─── IPC: mulai download update ───────────────────────────────────────────────
ipcMain.handle("download-update", async () => {
  try {
    await autoUpdater.downloadUpdate();
    return { success: true };
  } catch (err) {
    return { error: true, message: err.message };
  }
});

// ─── IPC: install update & restart ───────────────────────────────────────────
ipcMain.handle("install-update", () => {
  autoUpdater.quitAndInstall(false, true);
});

// ─── App ready ────────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  createWindow();
  setupAutoUpdater();

  // Cek update otomatis 10 detik setelah app buka
  if (app.isPackaged) {
    setTimeout(() => {
      if (!isChecking) autoUpdater.checkForUpdates();
    }, 10_000);

    // Cek ulang setiap 4 jam
    setInterval(() => {
      if (!isChecking) autoUpdater.checkForUpdates();
    }, 4 * 60 * 60 * 1000);
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});