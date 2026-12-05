const {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  screen,
  session,
  shell,
  systemPreferences
} = require("electron");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const { performance } = require("node:perf_hooks");

const visualizerWindows = new Map();
const visualWorlds = [
  "orbit",
  "aurora",
  "resonance",
  "tunnel",
  "lattice",
  "liquid",
  "nebula",
  "vortex",
  "pixel",
  "oscilloscope",
  "plasma",
  "pocket",
  "lissajous",
  "kaleidoscope",
  "ribbons",
  "radial"
];
const legacyVisualWorlds = {
  city: "lattice",
  forest: "aurora",
  river: "liquid",
  railway: "tunnel",
  botanical: "aurora",
  flower: "resonance",
  cosmos: "orbit",
  mountains: "lattice"
};

function randomSeed() {
  return crypto.randomBytes(4).readUInt32LE(0) || 1;
}

function randomVisualWorld(except) {
  const choices = visualWorlds.filter((world) => world !== except);
  return choices[crypto.randomInt(choices.length)];
}

let visualizerState = {
  seed: randomSeed(),
  world: randomVisualWorld(),
  volume: 1,
  uiVisible: true
};
let savedVisuals = [];
let savedVisualsPath;
let primaryDisplayId;
let controllerWindow;

function openVisualizerWindows() {
  primaryDisplayId ??= screen.getPrimaryDisplay().id;

  for (const display of screen.getAllDisplays()) {
    const existingWindow = visualizerWindows.get(display.id);
    if (existingWindow && !existingWindow.isDestroyed()) {
      continue;
    }

    const window = new BrowserWindow({
      x: display.bounds.x,
      y: display.bounds.y,
      width: display.bounds.width,
      height: display.bounds.height,
      fullscreen: true,
      show: false,
      webPreferences: {
        preload: path.join(__dirname, "preload.js"),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    });

    visualizerWindows.set(display.id, window);
    window.once("ready-to-show", () => window.show());
    window.webContents.once("did-finish-load", () => {
      window.webContents.send("visualizers:clock", {
        timestamp: performance.now()
      });
      window.webContents.send("visualizers:primary-role", {
        isPrimary: display.id === primaryDisplayId
      });
      window.webContents.send("visualizers:command", {
        type: "sync",
        state: { ...visualizerState }
      });
    });
    window.once("closed", () => {
      if (visualizerWindows.get(display.id) === window) {
        visualizerWindows.delete(display.id);
      }
      if (display.id === primaryDisplayId && visualizerWindows.size > 0) {
        primaryDisplayId = visualizerWindows.keys().next().value;
        for (const [displayId, remainingWindow] of visualizerWindows) {
          remainingWindow.webContents.send("visualizers:primary-role", {
            isPrimary: displayId === primaryDisplayId
          });
        }
      }
    });
    window.loadFile(path.join(__dirname, "visualizer.html"), {
      query: {
        primary: display.id === primaryDisplayId ? "true" : "false",
        seed: String(visualizerState.seed),
        world: visualizerState.world
      }
    });
  }
}

function createControllerWindow() {
  controllerWindow = new BrowserWindow({
    width: 440,
    height: 680,
    minWidth: 380,
    minHeight: 580,
    resizable: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  controllerWindow.loadFile(path.join(__dirname, "controller.html"));
  controllerWindow.once("closed", () => {
    controllerWindow = null;
    app.quit();
  });
}

function reconcileDisplays() {
  const connectedDisplayIds = new Set(
    screen.getAllDisplays().map((display) => display.id)
  );

  for (const [displayId, window] of visualizerWindows) {
    if (!connectedDisplayIds.has(displayId)) {
      window.close();
      visualizerWindows.delete(displayId);
    }
  }

  const nextPrimaryDisplayId = screen.getPrimaryDisplay().id;
  if (nextPrimaryDisplayId !== primaryDisplayId) {
    primaryDisplayId = nextPrimaryDisplayId;
    for (const [displayId, window] of visualizerWindows) {
      window.webContents.send("visualizers:primary-role", {
        isPrimary: displayId === primaryDisplayId
      });
    }
  }

  openVisualizerWindows();
}

function isController(webContents) {
  return Boolean(controllerWindow && webContents === controllerWindow.webContents);
}

function isPrimaryVisualizer(webContents, origin) {
  const primaryWindow = visualizerWindows.get(primaryDisplayId);
  return Boolean(
    primaryWindow &&
      webContents === primaryWindow.webContents &&
      origin.startsWith("file://")
  );
}

function broadcastCommand(command) {
  for (const window of visualizerWindows.values()) {
    window.webContents.send("visualizers:command", command);
  }
  if (controllerWindow && !controllerWindow.isDestroyed()) {
    controllerWindow.webContents.send("visualizers:command", command);
  }
}

function normalizeSharedEvent(payload) {
  if (!payload || typeof payload !== "object" || !payload.detail) {
    return undefined;
  }

  const { type, detail } = payload;
  if (type === "audio-metrics") {
    const metrics = ["overall", "low", "mid", "high"];
    const waveform = detail.waveform;
    const spectrum = detail.spectrum;
    const pitch = detail.pitch;
    if (
      !metrics.every(
        (key) =>
          Number.isFinite(detail[key]) && detail[key] >= 0 && detail[key] <= 1
      ) ||
      !Number.isFinite(detail.beat) ||
      detail.beat < 0 ||
      detail.beat > 1 ||
      !Array.isArray(waveform) ||
      waveform.length !== 64 ||
      !waveform.every(
        (sample) => Number.isFinite(sample) && sample >= -1 && sample <= 1
      ) ||
      !Array.isArray(spectrum) ||
      spectrum.length !== 48 ||
      !spectrum.every(
        (sample) => Number.isFinite(sample) && sample >= 0 && sample <= 1
      ) ||
      (pitch !== null &&
        (!pitch ||
          typeof pitch !== "object" ||
          !Number.isFinite(pitch.hz) ||
          pitch.hz < 35 ||
          pitch.hz > 2000 ||
          !Number.isInteger(pitch.midi) ||
          pitch.midi < 0 ||
          pitch.midi > 127 ||
          typeof pitch.note !== "string" ||
          pitch.note.length > 4 ||
          !Number.isFinite(pitch.confidence) ||
          pitch.confidence < 0 ||
          pitch.confidence > 1))
    ) {
      return undefined;
    }
    return {
      type,
      detail: {
        ...Object.fromEntries(metrics.map((key) => [key, detail[key]])),
        beat: detail.beat,
        pitch: pitch ? { ...pitch } : null,
        spectrum: [...spectrum],
        waveform: [...waveform]
      }
    };
  }
}

function isVisualizerCommand(command) {
  if (!command || typeof command !== "object") {
    return false;
  }
  return (
    command.type === "set-volume" &&
    Number.isFinite(command.volume) &&
    command.volume >= 0 &&
    command.volume <= 1
  );
}

ipcMain.handle("visualizers:open", (event) => {
  if (!isController(event.sender)) {
    throw new Error("Only the controller can open visualizer windows.");
  }
  openVisualizerWindows();
});

ipcMain.handle("visualizers:get-state", (event) => {
  if (!isController(event.sender)) {
    throw new Error("Only the controller can read visualizer state.");
  }
  return { ...visualizerState };
});

ipcMain.handle("visualizers:command", (event, command) => {
  if (!isController(event.sender)) {
    throw new Error("Only the controller can send visualizer commands.");
  }
  if (!isVisualizerCommand(command)) {
    throw new Error("Invalid visualizer command.");
  }

  visualizerState = { ...visualizerState, volume: command.volume };
  broadcastCommand({ type: "sync", state: { ...visualizerState } });
  return { ...visualizerState };
});

ipcMain.handle("visualizers:generate", (event) => {
  if (!isController(event.sender) && !isPrimaryVisualizer(event.sender, event.sender.getURL())) {
    throw new Error("Only the controller or primary visualizer can generate a visual.");
  }

  let seed;
  do {
    seed = randomSeed();
  } while (seed === visualizerState.seed);
  visualizerState = {
    ...visualizerState,
    seed,
    world: randomVisualWorld(visualizerState.world)
  };
  broadcastCommand({ type: "sync", state: { ...visualizerState } });
  return { ...visualizerState };
});

ipcMain.handle("visualizers:set-ui-visible", (event, visible) => {
  if (
    (!isController(event.sender) &&
      !isPrimaryVisualizer(event.sender, event.sender.getURL())) ||
    typeof visible !== "boolean"
  ) {
    throw new Error("Invalid visualizer interface visibility request.");
  }

  visualizerState = { ...visualizerState, uiVisible: visible };
  broadcastCommand({ type: "sync", state: { ...visualizerState } });
  return { ...visualizerState };
});

ipcMain.handle("visualizers:saved:list", (event) => {
  if (!isController(event.sender)) {
    throw new Error("Only the controller can read saved visuals.");
  }
  return savedVisuals.map((visual) => ({ ...visual }));
});

ipcMain.handle("visualizers:saved:save", async (event, name) => {
  if (!isController(event.sender)) {
    throw new Error("Only the controller can save visuals.");
  }
  if (typeof name !== "string" || !name.trim() || name.trim().length > 48) {
    throw new Error("Give the saved visual a name of 1–48 characters.");
  }

  const savedVisual = {
    id: crypto.randomUUID(),
    name: name.trim(),
    seed: visualizerState.seed,
    world: visualizerState.world,
    volume: visualizerState.volume,
    createdAt: new Date().toISOString()
  };
  savedVisuals.push(savedVisual);
  try {
    await persistSavedVisuals();
  } catch (error) {
    savedVisuals.pop();
    throw error;
  }
  return savedVisuals.map((visual) => ({ ...visual }));
});

ipcMain.handle("visualizers:saved:apply", (event, id) => {
  if (!isController(event.sender)) {
    throw new Error("Only the controller can apply saved visuals.");
  }
  const savedVisual = savedVisuals.find((visual) => visual.id === id);
  if (!savedVisual) {
    throw new Error("The selected saved visual was not found.");
  }

  visualizerState = {
    ...visualizerState,
    seed: savedVisual.seed,
    world: savedVisual.world,
    volume: savedVisual.volume
  };
  broadcastCommand({ type: "sync", state: { ...visualizerState } });
  return { ...visualizerState };
});

ipcMain.handle("visualizers:saved:delete", async (event, id) => {
  if (!isController(event.sender)) {
    throw new Error("Only the controller can delete saved visuals.");
  }
  const index = savedVisuals.findIndex((visual) => visual.id === id);
  if (index < 0) {
    throw new Error("The selected saved visual was not found.");
  }
  const [deletedVisual] = savedVisuals.splice(index, 1);
  try {
    await persistSavedVisuals();
  } catch (error) {
    savedVisuals.splice(index, 0, deletedVisual);
    throw error;
  }
  return savedVisuals.map((visual) => ({ ...visual }));
});

async function loadSavedVisuals() {
  savedVisualsPath = path.join(app.getPath("userData"), "saved-visuals.json");
  let serialized;
  try {
    serialized = await fs.readFile(savedVisualsPath, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }
    throw error;
  }

  const parsed = JSON.parse(serialized);
  if (
    !Array.isArray(parsed) ||
    parsed.some(
      (visual) =>
        !visual ||
        typeof visual.id !== "string" ||
        typeof visual.name !== "string" ||
        !Number.isInteger(visual.seed) ||
        visual.seed < 0 ||
        visual.seed > 0xffffffff ||
        (visual.world !== undefined &&
          (typeof visual.world !== "string" ||
            (!visualWorlds.includes(visual.world) &&
              !Object.hasOwn(legacyVisualWorlds, visual.world)))) ||
        !Number.isFinite(visual.volume) ||
        visual.volume < 0 ||
        visual.volume > 1 ||
        typeof visual.createdAt !== "string"
    )
  ) {
    throw new Error(`Saved visuals file has an invalid format: ${savedVisualsPath}`);
  }
  for (const visual of parsed) {
    visual.world =
      visual.world === undefined
        ? "orbit"
        : legacyVisualWorlds[visual.world] || visual.world;
  }
  return parsed;
}

async function persistSavedVisuals() {
  await fs.mkdir(path.dirname(savedVisualsPath), { recursive: true });
  await fs.writeFile(savedVisualsPath, JSON.stringify(savedVisuals, null, 2));
}

ipcMain.handle("permissions:open-microphone-settings", async (event) => {
  const origin = event.sender.getURL();
  if (!isPrimaryVisualizer(event.sender, origin)) {
    throw new Error("Only the primary visualizer can open microphone settings.");
  }

  const settingsUrl =
    process.platform === "darwin"
      ? "x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone"
      : process.platform === "win32"
        ? "ms-settings:privacy-microphone"
        : undefined;
  if (!settingsUrl) {
    throw new Error("Microphone privacy settings are not available on this platform.");
  }

  await shell.openExternal(settingsUrl);
});

ipcMain.handle("permissions:request-microphone", async (event) => {
  const origin = event.sender.getURL();
  if (!isPrimaryVisualizer(event.sender, origin)) {
    throw new Error("Only the primary visualizer can request microphone access.");
  }

  if (process.platform === "darwin") {
    const statusBefore = systemPreferences.getMediaAccessStatus("microphone");
    if (statusBefore === "granted") {
      return { granted: true, status: statusBefore, requestAttempted: false };
    }
    if (statusBefore === "denied" || statusBefore === "restricted") {
      return {
        granted: false,
        status: statusBefore,
        requestAttempted: false
      };
    }
    const granted = await systemPreferences.askForMediaAccess("microphone");
    return {
      granted,
      status: systemPreferences.getMediaAccessStatus("microphone"),
      requestAttempted: true
    };
  }

  if (process.platform === "win32") {
    const status = systemPreferences.getMediaAccessStatus("microphone");
    return {
      granted: status !== "denied" && status !== "restricted",
      status,
      requestAttempted: false
    };
  }

  return { granted: true, status: "not-managed", requestAttempted: false };
});

ipcMain.on("visualizers:shared-event", (event, payload) => {
  const primaryWindow = visualizerWindows.get(primaryDisplayId);
  if (!primaryWindow || event.sender !== primaryWindow.webContents) {
    return;
  }

  const sharedEvent = normalizeSharedEvent(payload);
  if (!sharedEvent) {
    console.error("Discarding invalid visualizer sync event.");
    return;
  }

  for (const [displayId, window] of visualizerWindows) {
    if (displayId !== primaryDisplayId) {
      window.webContents.send("visualizers:shared-event", sharedEvent);
    }
  }
});

app.whenReady().then(async () => {
  primaryDisplayId = screen.getPrimaryDisplay().id;
  try {
    savedVisuals = await loadSavedVisuals();
  } catch (error) {
    console.error("Failed to load saved visuals:", error);
    dialog.showErrorBox(
      "Не удалось загрузить сохранённые визуалы",
      `Приложение не может прочитать файл избранного: ${error.message}`
    );
    app.quit();
    return;
  }

  session.defaultSession.setPermissionCheckHandler(
    (webContents, permission, requestingOrigin, details) => {
      if (!isPrimaryVisualizer(webContents, requestingOrigin)) {
        return false;
      }

      if (permission !== "media" || details.mediaType !== "audio") {
        return false;
      }

      return true;
    }
  );

  session.defaultSession.setPermissionRequestHandler(
    (webContents, permission, callback, details) => {
      const isPrimaryApp = isPrimaryVisualizer(webContents, webContents.getURL());
      const mediaTypes = details.mediaTypes || [];
      const isAudioOnly =
        mediaTypes.includes("audio") && !mediaTypes.includes("video");

      if (!isPrimaryApp) {
        callback(false);
        return;
      }

      if (permission !== "media" || !isAudioOnly) {
        callback(false);
        return;
      }

      if (process.platform !== "darwin") {
        callback(true);
        return;
      }

      systemPreferences
        .askForMediaAccess("microphone")
        .then(callback, (error) => {
          console.error("Microphone permission request failed:", error);
          callback(false);
        });
    }
  );

  createControllerWindow();
  openVisualizerWindows();

  const clockTimer = setInterval(() => {
    const clock = { timestamp: performance.now() };
    for (const window of visualizerWindows.values()) {
      window.webContents.send("visualizers:clock", clock);
    }
  }, 50);

  screen.on("display-added", reconcileDisplays);
  screen.on("display-removed", reconcileDisplays);
  app.on("before-quit", () => clearInterval(clockTimer));

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createControllerWindow();
      openVisualizerWindows();
    }
  });
});
