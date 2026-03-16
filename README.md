# MyBrowser — Electron + Auto-Update System

Browser desktop berbasis Electron Forge dengan sistem update otomatis.

---

## 📁 Struktur Repo

```
my-browser/               ← Electron app
├── src/
│   ├── main.js           ← Main process (Node.js, akses OS)
│   ├── preload.js        ← Jembatan aman main ↔ renderer
│   ├── index.html        ← UI browser
│   └── renderer.js       ← Renderer process (DOM, UI logic)
├── scripts/
│   └── build-and-release.js  ← Script build & generate update files
├── forge.config.js       ← Konfigurasi Electron Forge + maker
└── package.json          ← Versi app ada di sini!

update-server/            ← Backend API (Express.js)
├── server.js             ← Server utama
└── releases/
    ├── RELEASES.json     ← Database semua versi (di-generate script)
    └── *.exe / *.msi     ← File installer (dikopy script)
```

---

## 🚀 Cara Menjalankan

### 1. Jalankan Electron App (development)
```bash
cd my-browser
npm install
npm start
```

### 2. Jalankan Update Server
```bash
cd update-server
npm install
npm start
# Server berjalan di http://localhost:4000
```

### 3. Build Installer
```bash
cd my-browser
npm run make                    # build semua (Squirrel + Wix)
npm run make:squirrel           # hanya Squirrel (.exe)
npm run make:wix                # hanya Wix (.msi)
```

### 4. Build + Generate Update Files (satu perintah)
```bash
cd my-browser
node scripts/build-and-release.js

# Dengan release notes:
node scripts/build-and-release.js --notes "Fix bug navigasi, tambah fitur X"

# Hanya update RELEASES.json tanpa rebuild:
node scripts/build-and-release.js --skip-build
```

---

## 🔄 Alur Kerja Update System

```
Developer merilis versi baru
         │
         ▼
  Ubah version di package.json
  (misal: 1.0.0 → 1.1.0)
         │
         ▼
  Jalankan build script:
  node scripts/build-and-release.js --notes "Changelog..."
         │
         ├─→ [BUILD] electron-forge make
         │         → MyBrowserSetup-1.1.0.exe  (Squirrel)
         │         → MyBrowser-1.1.0.msi       (Wix)
         │
         ├─→ [COPY] file ke update-server/releases/
         │
         └─→ [UPDATE] RELEASES.json
                   → { latest: "1.1.0", releases: [...] }
         │
         ▼
  Jalankan update server:
  cd update-server && npm start
         │
         ▼
  User membuka app lama (v1.0.0)
         │
         ▼
  App cek: GET http://localhost:4000/api/version
         │
         ▼
  Server reply: { version: "1.1.0", hasUpdate: true, downloadUrl: "..." }
         │
         ▼
  App tampilkan notif 🔴 di version badge
         │
         ▼
  User klik badge → modal update → klik Download
         │
         ▼
  Browser system terbuka → user download installer baru
```

---

## 🔌 API Endpoints

| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | `/api/version` | Info versi terbaru |
| GET | `/api/versions` | Semua riwayat versi |
| GET | `/api/download/:file` | Download file installer |
| GET | `/update/squirrel` | Squirrel auto-update endpoint |
| GET | `/health` | Health check server |

### Contoh Response `/api/version`:
```json
{
  "version": "1.2.0",
  "releaseDate": "2025-01-15T00:00:00.000Z",
  "releaseNotes": "- Fix bug\n- Tambah fitur X",
  "downloadUrl": "http://localhost:4000/api/download/MyBrowserSetup-1.2.0.exe"
}
```

---

## 📦 Tentang Format Installer

| Format | Maker | Kegunaan |
|--------|-------|----------|
| `.exe` (Squirrel) | `@electron-forge/maker-squirrel` | Installer Windows ringan, support silent install & auto-update |
| `.msi` (Wix) | `@electron-forge/maker-wix` | Installer enterprise, cocok untuk deploy via Group Policy |
| `.zip` | `@electron-forge/maker-zip` | Distribusi portable, tidak perlu install |

> **Catatan:** Wix membutuhkan [WiX Toolset v3](https://wixtoolset.org/releases/) terinstall di sistem.

---

## 🔢 Versi App

Versi app dibaca dari `package.json`:
```json
{
  "version": "1.0.0"
}
```
Di dalam app, versi ditampilkan via `app.getVersion()` → muncul di toolbar kanan atas.
Untuk rilis baru, cukup ubah `version` di `package.json` lalu jalankan build script.
