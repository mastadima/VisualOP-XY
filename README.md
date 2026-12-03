# VisualOP-XY

VisualOP-XY is a generative audio visualizer for Teenage Engineering OP-XY.
It analyzes the selected audio input and renders synchronized, full-screen
visuals across connected displays.

## Features

- Procedural shader presets with variations in shape and color.
- Visual response to overall level, bass, midrange, treble, beats, and pitch.
- Synchronized full-screen visualizer windows for multiple displays.
- Generate new visuals, save favorites locally, and restore them later.
- Select an audio input directly. MIDI is not required.

## Quick start

Download the latest installer from
[GitHub Releases](https://github.com/mastadima/VisualOP-XY/releases):

- **macOS Apple Silicon:** `VisualOP-XY-1.0.0-arm64.dmg`
- **Windows x64:** `VisualOP-XY.Setup.1.0.0.exe`

### macOS

1. Open the DMG and drag VisualOP-XY to Applications.
2. Launch VisualOP-XY and approve microphone access when macOS asks.
3. If Gatekeeper blocks the app, Control-click it in Finder, choose **Open**,
   and confirm. The current build is not notarized.

### Windows

1. Download and run the Windows x64 installer.
2. Follow the installer prompts and launch VisualOP-XY from the Start menu.
3. If Windows SmartScreen warns that the app is unrecognized, verify that the
   installer came from the official Releases page before proceeding. The
   current build is not code-signed.

## Connect OP-XY audio

1. Connect the OP-XY to your computer over USB and make sure it appears as an
   audio input.
2. In the visualizer panel, choose **OP-XY** from **Audio device**.
3. Click **Start analysis**. The app displays the overall level, frequency
   bands, spectrum, and detected pitch.
4. The visualizer reacts to the audio on every connected display.

## Generate and save visuals

Use the controller window to:

1. Click **Create new visual** to generate another style and variation.
2. Enter a name and click **Add to favorites** to save the current version on
   this computer.
3. Select a saved favorite and click **Open** to restore it across displays.
4. Adjust **Visual response intensity** to change how strongly the image reacts
   to sound.
5. Use **Hide interface** when you want a clean full-screen display.

## Run from source

Install [Bun](https://bun.sh/) and the project dependencies, then run:

```sh
bun install
bun run start
```

Build installers:

```sh
bun run build:mac
bun run build:win
```
