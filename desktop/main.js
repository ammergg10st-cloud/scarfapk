const { app, BrowserWindow, shell, session, globalShortcut } = require("electron");
const path = require("path");

let url = "https://scarfapk1-kge7.vercel.app";
try {
  const cfg = require("./config.json");
  if (cfg && cfg.url) url = cfg.url;
} catch {}

app.whenReady().then(async () => {
  // Always load latest web assets after a desktop update
  try {
    await session.defaultSession.clearCache();
  } catch {}

  // Allow notifications inside the PC desktop app
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    if (permission === "notifications" || permission === "media") return callback(true);
    return callback(false);
  });

  const w = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 420,
    minHeight: 560,
    title: "Scarf — Anime Dubbing Studio",
    backgroundColor: "#07071a",
    autoHideMenuBar: true,
    icon: path.join(__dirname, "icon.png"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  w.loadURL(url);

  // External links open in the user's browser; app routes stay inside Scarf
  w.webContents.setWindowOpenHandler(({ url: u }) => {
    shell.openExternal(u);
    return { action: "deny" };
  });

  // Quick reload shortcut inside desktop app (F5 / Ctrl+R)
  w.webContents.on("before-input-event", (event, input) => {
    if (input.type === "keyDown") {
      if (input.key === "F5" || ((input.control || input.meta) && input.key.toLowerCase() === "r")) {
        event.preventDefault();
        if (input.shift) w.webContents.reloadIgnoringCache();
        else w.webContents.reload();
      }
    }
  });
});

app.on("window-all-closed", () => {
  globalShortcut.unregisterAll();
  app.quit();
});
