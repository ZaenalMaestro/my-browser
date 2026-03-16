// ─── Renderer Process ────────────────────────────────────────────────────────

const webview      = document.getElementById("browser");
const urlBar       = document.getElementById("url-bar");
const btnBack      = document.getElementById("btn-back");
const btnForward   = document.getElementById("btn-forward");
const btnReload    = document.getElementById("btn-reload");
const btnHome      = document.getElementById("btn-home");
const versionBadge = document.getElementById("version-badge");
const versionText  = document.getElementById("version-text");
const updateDot    = document.getElementById("update-dot");
const statusText   = document.getElementById("status-text");
const loadingBar   = document.getElementById("loading-bar");
const secureIcon   = document.getElementById("secure-icon");
const electronInfo = document.getElementById("electron-info");

// Modal
const modalOverlay  = document.getElementById("modal-overlay");
const modalTitle    = document.getElementById("modal-title");
const modalDesc     = document.getElementById("modal-desc");
const modalCurrent  = document.getElementById("modal-current");
const modalLatest   = document.getElementById("modal-latest");
const latestRow     = document.getElementById("latest-row");
const modalNotes    = document.getElementById("modal-notes");
const modalClose    = document.getElementById("modal-close");
const modalDownload = document.getElementById("modal-download");

// State update
// idle | checking | up-to-date | available | downloading | downloaded | error
let updateState = "idle";
let latestVersion = null;

// ─── Init ────────────────────────────────────────────────────────────────────
async function initAppInfo() {
  const info = await window.electronAPI.getAppInfo();
  versionText.textContent  = `v${info.version}`;
  electronInfo.textContent = `Electron ${info.electron} | Node ${info.node} | ${info.platform}`;
  setupUpdaterListener();
}

// ─── Listener status dari electron-updater ────────────────────────────────────
function setupUpdaterListener() {
  window.electronAPI.onUpdaterStatus((data) => {
    updateState = data.status;

    switch (data.status) {

      // Sedang mengecek
      case "checking":
        updateDot.className = "dot checking";
        break;

      // Sudah versi terbaru
      case "up-to-date":
        updateDot.className         = "dot";
        modalTitle.textContent      = "✅ Sudah Versi Terbaru";
        modalDesc.textContent       = "Aplikasi kamu sudah menggunakan versi terbaru.";
        latestRow.style.display     = "none";
        modalNotes.style.display    = "none";
        modalDownload.style.display = "none";
        break;

      // Ada update tersedia — tanya user mau download tidak
      case "available":
        latestVersion = data.version;
        updateDot.className     = "dot checking";
        versionBadge.title      = `Update v${data.version} tersedia!`;
        modalTitle.textContent  = `🆕 Update v${data.version} Tersedia`;
        modalDesc.textContent   = "Versi baru ditemukan. Mau download sekarang?";
        modalLatest.textContent = `v${data.version}`;
        latestRow.style.display = "flex";

        if (data.releaseNotes) {
          modalNotes.style.display = "block";
          modalNotes.textContent   = data.releaseNotes;
        }

        modalDownload.style.display = "inline-block";
        modalDownload.disabled      = false;
        modalDownload.textContent   = "⬇ Download Update";
        modalClose.disabled         = false;
        modalOverlay.classList.add("show");
        break;

      // Sedang download — tampilkan progress
      case "downloading":
        updateDot.className    = "dot checking";
        modalTitle.textContent = `⬇ Mengunduh Update... ${data.percent ?? 0}%`;
        modalDesc.textContent  = "Harap tunggu, sedang mengunduh update.";
        modalDownload.disabled = true;
        modalDownload.textContent = `⬇ ${data.percent ?? 0}%`;
        break;

      // Download selesai — siap install
      case "downloaded":
        updateDot.className         = "dot update";
        versionBadge.title          = `Update v${data.version} siap diinstall`;
        showToast(`🚀 Update v${data.version} siap! Klik versi untuk install.`);

        // Update modal kalau sedang terbuka
        if (modalOverlay.classList.contains("show")) {
          showInstallPrompt(data.releaseName, data.releaseNotes);
        }
        break;

      // Error
      case "error":
        updateDot.className         = "dot";
        modalTitle.textContent      = "❌ Gagal Cek Update";
        modalDesc.textContent       = data.message || "Gagal mengecek update. Coba lagi nanti.";
        latestRow.style.display     = "none";
        modalNotes.style.display    = "none";
        modalDownload.style.display = "none";
        break;
    }
  });
}

// ─── Navigasi ────────────────────────────────────────────────────────────────
async function navigate(input) {
  const raw    = input || urlBar.value;
  const result = await window.electronAPI.navigate(raw);
  if (result.success) {
    webview.src  = result.url;
    urlBar.value = result.url;
  }
}

urlBar.addEventListener("keydown", (e) => {
  if (e.key === "Enter") navigate();
});

btnBack.addEventListener("click",    () => webview.goBack());
btnForward.addEventListener("click", () => webview.goForward());
btnReload.addEventListener("click",  () => webview.reload());
btnHome.addEventListener("click", () => {
  webview.src  = "https://www.google.com";
  urlBar.value = "https://www.google.com";
});

// ─── Webview events ──────────────────────────────────────────────────────────
webview.addEventListener("did-start-loading", () => {
  loadingBar.classList.add("active");
  statusText.textContent = "Memuat...";
  btnReload.textContent  = "✕";
  btnReload.onclick      = () => webview.stop();
});

webview.addEventListener("did-stop-loading", () => {
  loadingBar.classList.remove("active");
  btnReload.textContent = "↻";
  btnReload.onclick     = () => webview.reload();
  updateNavButtons();
});

webview.addEventListener("did-navigate", (e) => {
  urlBar.value           = e.url;
  statusText.textContent = `Dimuat: ${e.url}`;
  secureIcon.textContent = e.url.startsWith("https://") ? "🔒" : "⚠️";
  updateNavButtons();
});

webview.addEventListener("did-navigate-in-page", (e) => {
  if (e.isMainFrame) {
    urlBar.value = e.url;
    updateNavButtons();
  }
});

webview.addEventListener("page-title-updated", (e) => {
  document.title = `${e.title} — MyBrowser`;
});

webview.addEventListener("did-fail-load", (e) => {
  if (e.errorCode !== -3) {
    statusText.textContent = `Gagal: ${e.errorDescription}`;
  }
});

function updateNavButtons() {
  btnBack.disabled    = !webview.canGoBack();
  btnForward.disabled = !webview.canGoForward();
}

// ─── Buka modal update ────────────────────────────────────────────────────────
versionBadge.addEventListener("click", openUpdateModal);

async function openUpdateModal() {
  const info = await window.electronAPI.getAppInfo();
  modalCurrent.textContent = `v${info.version}`;

  // Kalau update sudah didownload — langsung tampilkan prompt install
  if (updateState === "downloaded") {
    showInstallPrompt();
    modalOverlay.classList.add("show");
    return;
  }

  // Kalau sedang download — tampilkan progress
  if (updateState === "downloading") {
    modalTitle.textContent      = "⬇ Mengunduh Update...";
    modalDesc.textContent       = "Update sedang diunduh di background. Tunggu sebentar.";
    latestRow.style.display     = "none";
    modalNotes.style.display    = "none";
    modalDownload.style.display = "none";
    modalClose.disabled         = false;
    modalOverlay.classList.add("show");
    return;
  }

  // Default: trigger cek update
  modalTitle.textContent      = "🔍 Memeriksa Update...";
  modalDesc.textContent       = "Menghubungi server update...";
  latestRow.style.display     = "none";
  modalNotes.style.display    = "none";
  modalDownload.style.display = "none";
  modalClose.disabled         = false;
  modalOverlay.classList.add("show");

  const result = await window.electronAPI.checkUpdate();

  if (result?.error) {
    modalTitle.textContent = "ℹ️ Info";
    modalDesc.textContent  = result.message;
  }
}

// ─── Tampilkan prompt install ─────────────────────────────────────────────────
function showInstallPrompt(releaseName, releaseNotes) {
  modalTitle.textContent      = "🚀 Update Siap Diinstall!";
  modalDesc.textContent       = "Update sudah diunduh. Install sekarang? App akan restart otomatis.";
  latestRow.style.display     = "none";
  modalDownload.style.display = "inline-block";
  modalDownload.disabled      = false;
  modalDownload.textContent   = "🔄 Install & Restart";
  modalClose.disabled         = false;

  if (releaseNotes) {
    modalNotes.style.display = "block";
    modalNotes.textContent   = releaseNotes;
  }
}

// ─── Tombol download update ───────────────────────────────────────────────────
modalDownload.addEventListener("click", async () => {

  // Kalau update sudah didownload → langsung install
  if (updateState === "downloaded") {
    modalDownload.disabled    = true;
    modalDownload.textContent = "⏳ Memulai install...";
    modalClose.disabled       = true;
    modalTitle.textContent    = "⏳ Menginstall...";
    modalDesc.textContent     = "Sedang apply update. App akan restart sebentar lagi...";
    await window.electronAPI.installUpdate();
    return;
  }

  // Kalau update tersedia → mulai download
  if (updateState === "available") {
    modalDownload.disabled    = true;
    modalDownload.textContent = "⬇ 0%";
    modalTitle.textContent    = "⬇ Mengunduh Update...";
    modalDesc.textContent     = "Harap tunggu, sedang mengunduh update.";
    const result = await window.electronAPI.downloadUpdate();
    if (result?.error) {
      modalTitle.textContent = "❌ Gagal Download";
      modalDesc.textContent  = result.message;
      modalDownload.disabled = false;
      modalDownload.textContent = "⬇ Coba Lagi";
    }
  }
});

// ─── Tutup modal ──────────────────────────────────────────────────────────────
modalClose.addEventListener("click", () => {
  modalOverlay.classList.remove("show");
});

modalOverlay.addEventListener("click", (e) => {
  if (e.target === modalOverlay) modalOverlay.classList.remove("show");
});

// ─── Toast notification ───────────────────────────────────────────────────────
function showToast(message, duration = 5000) {
  document.querySelector(".toast")?.remove();

  const toast = document.createElement("div");
  toast.className   = "toast";
  toast.textContent = message;
  toast.style.cssText = `
    position: fixed;
    bottom: 40px;
    left: 50%;
    transform: translateX(-50%);
    background: #2a2a55;
    color: #e8e8ff;
    border: 1px solid #6c63ff44;
    padding: 10px 20px;
    border-radius: 20px;
    font-size: 13px;
    z-index: 9999;
    cursor: pointer;
    animation: fadeIn 0.3s ease;
  `;

  toast.addEventListener("click", () => {
    toast.remove();
    showInstallPrompt();
    modalOverlay.classList.add("show");
  });

  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), duration);
}

// ─── Start ────────────────────────────────────────────────────────────────────
initAppInfo();