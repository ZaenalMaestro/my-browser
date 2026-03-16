#!/usr/bin/env node
/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║              BUILD & RELEASE SCRIPT — MyBrowser                        ║
 * ║                                                                          ║
 * ║  Script ini melakukan 5 langkah secara otomatis:                        ║
 * ║                                                                          ║
 * ║  1. BACA versi dari package.json                                        ║
 * ║  2. BUILD installer (.exe Squirrel + .msi Wix) via Electron Forge      ║
 * ║  3. COPY file hasil build ke folder update-server/releases/             ║
 * ║  4. UPDATE file RELEASES.json dengan info versi baru                   ║
 * ║  5. TAMPILKAN ringkasan hasil build                                     ║
 * ║                                                                          ║
 * ║  Cara pakai:                                                             ║
 * ║    node scripts/build-and-release.js                                    ║
 * ║    node scripts/build-and-release.js --skip-build   (hanya update json) ║
 * ║    node scripts/build-and-release.js --notes "Fix bug X"               ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

const { execSync } = require("child_process");
const fs   = require("fs");
const path = require("path");

// ─── Parse argumen CLI ────────────────────────────────────────────────────────
const args        = process.argv.slice(2);
const skipBuild   = args.includes("--skip-build");
const notesIndex  = args.indexOf("--notes");
const releaseNotes = notesIndex !== -1 ? args[notesIndex + 1] : null;

// ─── Path penting ─────────────────────────────────────────────────────────────
const ROOT         = path.join(__dirname, "..");           // /my-browser/
const OUT_DIR      = path.join(ROOT, "out", "make");       // hasil build Electron Forge
const RELEASES_DIR = path.join(ROOT, "..", "update-server", "releases");
const RELEASES_JSON= path.join(RELEASES_DIR, "RELEASES.json");
const PKG_PATH     = path.join(ROOT, "package.json");

// ─── Warna terminal ───────────────────────────────────────────────────────────
const C = {
  reset:  "\x1b[0m",
  bold:   "\x1b[1m",
  green:  "\x1b[32m",
  yellow: "\x1b[33m",
  blue:   "\x1b[34m",
  cyan:   "\x1b[36m",
  red:    "\x1b[31m",
  dim:    "\x1b[2m",
};

function log(icon, color, msg) {
  console.log(`${color}${C.bold}${icon}${C.reset}${color} ${msg}${C.reset}`);
}

// ─── LANGKAH 1: Baca versi dari package.json ──────────────────────────────────
log("📦", C.cyan, "=".repeat(60));
log("🚀", C.cyan, "BUILD & RELEASE SCRIPT — MyBrowser");
log("📦", C.cyan, "=".repeat(60));
console.log();

const pkg     = JSON.parse(fs.readFileSync(PKG_PATH, "utf8"));
const version = pkg.version;

log("📌", C.blue, `Versi yang akan di-build: ${C.bold}${version}`);

// Pastikan folder releases ada
if (!fs.existsSync(RELEASES_DIR)) {
  fs.mkdirSync(RELEASES_DIR, { recursive: true });
  log("📁", C.dim, `Membuat folder: ${RELEASES_DIR}`);
}

// ─── LANGKAH 2: BUILD ─────────────────────────────────────────────────────────
// Electron Forge akan:
//   - Bundle semua source code dengan webpack/asar
//   - Buat installer .exe (Squirrel) dan .msi (Wix)
//   - Output ke folder out/make/

if (skipBuild) {
  log("⏭️ ", C.yellow, "Skip build (--skip-build flag aktif)");
} else {
  log("🔨", C.yellow, "Menjalankan electron-forge make...");
  log("", C.dim, "  Ini bisa memakan waktu 2-5 menit...\n");

  try {
    execSync("npm run make", {
      cwd:   ROOT,
      stdio: "inherit",   // tampilkan output langsung di terminal
    });
    log("✅", C.green, "Build selesai!");
  } catch (err) {
    log("❌", C.red, "Build GAGAL!");
    console.error(err.message);
    process.exit(1);
  }
}

// ─── LANGKAH 3: TEMUKAN & COPY file hasil build ───────────────────────────────
// Electron Forge meletakkan hasil di struktur seperti:
//   out/make/squirrel.windows/x64/MyBrowserSetup.exe
//   out/make/wix/x64/MyBrowser.msi
//   out/make/zip/win32/x64/MyBrowser-win32-x64-1.0.0.zip

log("\n🔍", C.blue, "Mencari file build...");

// Fungsi rekursif cari file berdasarkan ekstensi
function findFiles(dir, extensions) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const item of fs.readdirSync(dir)) {
    const full = path.join(dir, item);
    if (fs.statSync(full).isDirectory()) {
      results.push(...findFiles(full, extensions));
    } else if (extensions.some((ext) => item.toLowerCase().endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

const foundFiles = findFiles(OUT_DIR, [".exe", ".msi", ".zip", "RELEASES"]);

if (foundFiles.length === 0 && !skipBuild) {
  log("⚠️ ", C.yellow, `Tidak ada file ditemukan di ${OUT_DIR}`);
  log("", C.dim, "  Pastikan build berhasil terlebih dahulu");
}

// Copy file ke releases dir dan catat nama file
const copiedFiles = {};

for (const filePath of foundFiles) {
  const filename = path.basename(filePath);

  // Tentukan tipe file
  let type = null;
  if (filename.endsWith(".exe"))       type = "squirrel";
  else if (filename.endsWith(".msi"))  type = "msi";
  else if (filename.endsWith(".zip"))  type = "zip";
  else if (filename === "RELEASES")    type = "squirrelReleases";

  if (!type) continue;

  const dest = path.join(RELEASES_DIR, filename);

  // Untuk file RELEASES Squirrel, rename agar unik per versi
  const finalName = type === "squirrelReleases"
    ? `RELEASES-${version}`
    : filename;
  const finalDest = path.join(RELEASES_DIR, finalName);

  try {
    fs.copyFileSync(filePath, finalDest);
    copiedFiles[type] = finalName;
    const size = (fs.statSync(finalDest).size / 1024 / 1024).toFixed(2);
    log("  📄", C.green, `${finalName} (${size} MB)`);
  } catch (err) {
    log("  ⚠️ ", C.yellow, `Gagal copy ${filename}: ${err.message}`);
  }
}

// ─── LANGKAH 4: UPDATE RELEASES.json ─────────────────────────────────────────
// RELEASES.json adalah "database" semua versi yang pernah dirilis.
// Format ini dibaca oleh update-server untuk melayani request cek update.
//
// Struktur:
// {
//   "latest": "1.2.0",           ← versi terbaru (dibaca Electron app)
//   "releases": [                ← array semua versi (history)
//     {
//       "version": "1.2.0",
//       "releaseDate": "...",
//       "releaseNotes": "...",
//       "files": {               ← nama file installer per tipe
//         "squirrel": "MyBrowserSetup-1.2.0.exe",
//         "msi": "MyBrowser-1.2.0.msi"
//       }
//     }
//   ]
// }

log("\n📝", C.blue, "Update RELEASES.json...");

// Baca RELEASES.json yang ada (atau buat baru)
let releasesData = { latest: "0.0.0", releases: [] };
if (fs.existsSync(RELEASES_JSON)) {
  try {
    releasesData = JSON.parse(fs.readFileSync(RELEASES_JSON, "utf8"));
  } catch {
    log("⚠️ ", C.yellow, "RELEASES.json rusak, membuat ulang...");
  }
}

// Cek apakah versi ini sudah ada di history
const existingIndex = releasesData.releases.findIndex((r) => r.version === version);

// Data release baru
const newRelease = {
  version,
  releaseDate:  new Date().toISOString(),
  releaseNotes: releaseNotes || `Release v${version}`,
  files:        copiedFiles,
};

if (existingIndex >= 0) {
  // Update entri yang sudah ada
  releasesData.releases[existingIndex] = newRelease;
  log("🔄", C.yellow, `Update entri v${version} yang sudah ada`);
} else {
  // Tambah entri baru di awal array
  releasesData.releases.unshift(newRelease);
  log("➕", C.green, `Tambah entri baru v${version}`);
}

// Set sebagai latest jika lebih baru dari yang ada
if (compareVersions(version, releasesData.latest) >= 0) {
  releasesData.latest = version;
  log("🏷️ ", C.green, `Set latest → v${version}`);
}

// Simpan RELEASES.json
fs.writeFileSync(RELEASES_JSON, JSON.stringify(releasesData, null, 2));
log("💾", C.green, `RELEASES.json tersimpan`);

// ─── LANGKAH 5: RINGKASAN ─────────────────────────────────────────────────────
console.log();
log("🎉", C.green, "=".repeat(60));
log("✅", C.green, `BUILD SELESAI — v${version}`);
log("🎉", C.green, "=".repeat(60));
console.log();
console.log(`${C.bold}File yang dihasilkan:${C.reset}`);

for (const [type, filename] of Object.entries(copiedFiles)) {
  const labels = {
    squirrel:         "  🪟 Squirrel (.exe)",
    msi:              "  🪟 WiX MSI  (.msi)",
    zip:              "  📦 ZIP Archive",
    squirrelReleases: "  📋 Squirrel RELEASES",
  };
  console.log(`${labels[type] || "  📄 " + type}: ${C.cyan}${filename}${C.reset}`);
}

console.log();
console.log(`${C.bold}Lokasi file:${C.reset} ${C.dim}${RELEASES_DIR}${C.reset}`);
console.log(`${C.bold}Update server:${C.reset} ${C.dim}cd update-server && npm start${C.reset}`);
console.log();

// ─── Helper ───────────────────────────────────────────────────────────────────
function compareVersions(a, b) {
  const pa = String(a).split(".").map(Number);
  const pb = String(b).split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}
