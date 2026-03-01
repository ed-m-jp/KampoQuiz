const path = require("node:path");
const { app, BrowserWindow } = require("electron");
const db = require("./src/main/db");
const registerIpc = require("./src/main/ipc");

function createMainWindow() {
  const window = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 900,
    minHeight: 620,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  window.loadFile(path.join(__dirname, "src/renderer/index.html"));
}

app.whenReady().then(async () => {
  try {
    await db.initDatabase();
    registerIpc(db);
    createMainWindow();
  } catch (error) {
    console.error("Failed to initialize app:", error);
    app.quit();
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
