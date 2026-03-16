const express = require("express");
const path = require("path");
const fs = require("fs");
const app = express();

const PORT = 4000;
const RELEASES_DIR = path.join(__dirname, "releases");

function loadReleases() {
  const raw = fs.readFileSync(path.join(__dirname, "RELEASES.json"), "utf-8");
  return JSON.parse(raw);
}

function compareVersions(a, b) {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}

app.use((req, res, next) => {
  console.log(`[REQUEST] ${req.method} ${req.url}`);
  next();
});

// Squirrel hit: GET /update/win32/RELEASES?id=MyBrowser&localVersion=1.0.0&arch=amd64
app.get("/update/win32/RELEASES", (req, res) => {
  const filePath = path.join(RELEASES_DIR, "RELEASES");
  if (!fs.existsSync(filePath)) {
    console.warn("File RELEASES tidak ditemukan!");
    return res.status(404).send();
  }
  res.setHeader("Content-Type", "text/plain");
  res.sendFile(filePath);
});

// Squirrel hit: GET /update/win32/releases?id=mybrowser&localversion=1.0.0&arch=amd64
app.get("/update/win32/releases", (req, res) => {
  const filePath = path.join(RELEASES_DIR, "RELEASES");
  if (!fs.existsSync(filePath)) {
    console.warn("File RELEASES tidak ditemukan!");
    return res.status(404).send();
  }
  res.setHeader("Content-Type", "text/plain");
  res.sendFile(filePath);
});

// Squirrel hit: GET /update/win32/MyBrowser-1.0.0-full.nupkg
app.get("/update/win32/:filename", (req, res, next) => {
  const filename = req.params.filename;

  // Skip kalau bukan file yang valid
  if (!filename.endsWith(".nupkg") && !filename.endsWith(".exe")) {
    return next();
  }

  const filePath = path.join(RELEASES_DIR, filename);
  if (!fs.existsSync(filePath)) {
    console.warn(`File tidak ditemukan: ${filename}`);
    return res.status(404).send();
  }
  res.sendFile(filePath);
});

// Endpoint JSON untuk check update (dipanggil Squirrel pertama kali)
app.get("/update/win32", (req, res) => {
  const localVersion = req.query.localVersion || req.query.localversion;

  let data;
  try {
    data = loadReleases();
  } catch (err) {
    return res.status(500).json({ error: "Server error" });
  }

  if (!localVersion || compareVersions(data.latest, localVersion) <= 0) {
    return res.status(204).end();
  }

  const latestRelease = data.releases.find(r => r.version === data.latest);
  if (!latestRelease) {
    return res.status(500).json({ error: "Release tidak ditemukan" });
  }

  res.json({
    url: `http://localhost:${PORT}/update/win32/${latestRelease.files.nupkg}`,
    name: latestRelease.version,
    notes: latestRelease.releaseNotes || "",
    pub_date: latestRelease.releaseDate || new Date().toISOString(),
  });
});

app.use("/releases", express.static(RELEASES_DIR));

app.get("/", (req, res) => {
  res.json({ status: "ok", latest: loadReleases().latest });
});

app.listen(PORT, () => {
  console.log(`Server jalan di http://localhost:${PORT}`);
  const files = fs.readdirSync(RELEASES_DIR);
  console.log(`Files di releases/:`, files);
});