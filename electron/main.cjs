const { app, BrowserWindow, ipcMain, dialog, shell, globalShortcut } = require("electron");
const path = require("path");
const fs = require("fs/promises");

const ALLOWED_EXT = new Set([
  "pdf", "docx", "doc", "rtf", "pptx", "xlsx",
  "txt", "md", "csv", "json", "html", "htm", "log",
  "png", "jpg", "jpeg", "webp", "gif", "bmp"
]);
const SKIP_DIRS = new Set(["node_modules", ".git", ".next", "dist", "build", "__pycache__", ".venv"]);
const MAX_FILES_PER_SCAN = 400;
const MAX_FILE_BYTES = 80 * 1024 * 1024;

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 920,
    minHeight: 600,
    title: "Docfinder — AI Document Vault",
    backgroundColor: "#f5f6f8",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  const isDev = !app.isPackaged && process.env.NODE_ENV !== "production";
  if (isDev && process.env.VITE_DEV_SERVER_URL !== "false") {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL || "http://localhost:5173").catch(() => {
      mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
    });
  } else {
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

async function walkFolder(dirPath, rootPath, results) {
  if (results.length >= MAX_FILES_PER_SCAN) return;
  let entries;
  try {
    entries = await fs.readdir(dirPath, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (results.length >= MAX_FILES_PER_SCAN) break;
    if (entry.name.startsWith(".")) continue;
    const fullPath = path.join(dirPath, entry.name);

    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) {
        await walkFolder(fullPath, rootPath, results);
      }
      continue;
    }

    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).slice(1).toLowerCase();
    if (!ALLOWED_EXT.has(ext)) continue;

    try {
      const stat = await fs.stat(fullPath);
      if (stat.size <= 0 || stat.size > MAX_FILE_BYTES) continue;
      const bytes = await fs.readFile(fullPath);
      results.push({
        name: entry.name,
        fullPath,
        relativePath: path.relative(rootPath, fullPath).replace(/\\/g, "/"),
        size: stat.size,
        lastModified: stat.mtimeMs,
        buffer: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
      });
    } catch {
      // Skip unreadable files
    }
  }
}

ipcMain.handle("docfinder:pick-directory", async () => {
  if (!mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ["openDirectory"],
    title: "Select Folder to Index in Docfinder"
  });
  if (result.canceled || !result.filePaths.length) return null;
  const dirPath = result.filePaths[0];
  const files = [];
  await walkFolder(dirPath, dirPath, files);
  return { dirPath, files };
});

ipcMain.handle("docfinder:scan-directory", async (_event, dirPath) => {
  if (!dirPath) return { dirPath: "", files: [] };
  const files = [];
  await walkFolder(dirPath, dirPath, files);
  return { dirPath, files };
});

ipcMain.handle("docfinder:reveal-in-folder", async (_event, filePath) => {
  if (!filePath) return false;
  shell.showItemInFolder(filePath);
  return true;
});

ipcMain.handle("docfinder:open-path", async (_event, filePath) => {
  if (!filePath) return "";
  return shell.openPath(filePath);
});

ipcMain.handle("docfinder:get-platform", () => ({
  platform: process.platform,
  arch: process.arch,
  electron: process.versions.electron
}));

app.whenReady().then(() => {
  createWindow();

  globalShortcut.register("CommandOrControl+Shift+D", () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
    mainWindow.webContents.send("docfinder:focus-search");
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("will-quit", () => {
  globalShortcut.unregisterAll();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
