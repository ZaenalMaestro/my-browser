module.exports = {
  packagerConfig: {
    asar: true,
    name: "MyBrowser",
    executableName: "my-browser",
    // icon: './assets/icon',  // tambahkan icon .ico untuk Windows
    appVersion: require('./package.json').version,
  },
  rebuildConfig: {},
  makers: [
    // ─── SQUIRREL: installer Windows + support auto-update ────────────────
    {
      name: "@electron-forge/maker-squirrel",
      config: {
        name: "MyBrowser",
        authors: "Your Name",
        description: "Simple Browser with auto-update",
        // setupIcon: './assets/icon.ico',
        // iconUrl: 'https://your-server.com/icon.ico',

        // ── Aktifkan remoteReleases ──────────────────────────────────────
        // Squirrel.Windows akan upload RELEASES + .nupkg ke sini saat build
        // dan membaca dari sini saat cek update
        // Format endpoint: GET /update/win32/:version
        // remoteReleases: "http://localhost:4000/update/squirrel",
      },
    },

    // ─── WIX: installer MSI enterprise-grade ─────────────────────────────
    {
      name: "@electron-forge/maker-wix",
      config: {
        language: 1033,
        manufacturer: "Your Name",
        appUserModelId: "com.yourname.my-browser",
        // icon: './assets/icon.ico',
        ui: {
          chooseDirectory: true,
        },
      },
    },

    // ─── ZIP: untuk distribusi manual ────────────────────────────────────
    {
      name: "@electron-forge/maker-zip",
      platforms: ["win32", "darwin", "linux"],
    },
  ],
  plugins: [
    {
      name: "@electron-forge/plugin-auto-unpack-natives",
      config: {},
    },
  ],
};