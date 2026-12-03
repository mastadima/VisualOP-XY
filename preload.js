const { contextBridge, ipcRenderer } = require("electron");

function subscribe(channel, callback) {
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld("visualOpXY", {
  openVisualizerWindows: () => ipcRenderer.invoke("visualizers:open"),
  getVisualizerState: () => ipcRenderer.invoke("visualizers:get-state"),
  sendVisualizerCommand: (command) =>
    ipcRenderer.invoke("visualizers:command", command),
  generateVisual: () => ipcRenderer.invoke("visualizers:generate"),
  setVisualizerUiVisible: (visible) =>
    ipcRenderer.invoke("visualizers:set-ui-visible", visible),
  getSavedVisuals: () => ipcRenderer.invoke("visualizers:saved:list"),
  saveVisual: (name) => ipcRenderer.invoke("visualizers:saved:save", name),
  applySavedVisual: (id) =>
    ipcRenderer.invoke("visualizers:saved:apply", id),
  deleteSavedVisual: (id) =>
    ipcRenderer.invoke("visualizers:saved:delete", id),
  requestMicrophoneAccess: () =>
    ipcRenderer.invoke("permissions:request-microphone"),
  openMicrophoneSettings: () =>
    ipcRenderer.invoke("permissions:open-microphone-settings"),
  onVisualizerCommand: (callback) =>
    subscribe("visualizers:command", callback),
  onClock: (callback) => subscribe("visualizers:clock", callback),
  sendSharedEvent: (event) => ipcRenderer.send("visualizers:shared-event", event),
  onSharedEvent: (callback) =>
    subscribe("visualizers:shared-event", callback),
  onPrimaryRole: (callback) =>
    subscribe("visualizers:primary-role", callback)
});
