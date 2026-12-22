const { app, BrowserWindow, shell } = require("electron");
const path = require("path");
let url = "https://example.com";
try { url = require("./config.json").url; } catch {}
app.whenReady().then(() => {
  const w = new BrowserWindow({ width: 1280, height: 800, backgroundColor: "#0f0512", autoHideMenuBar: true, icon: path.join(__dirname, "icon.png") });
  w.loadURL(url);
  w.webContents.setWindowOpenHandler(({ url: u }) => { shell.openExternal(u); return { action: "deny" }; });
});
app.on("window-all-closed", () => app.quit());
