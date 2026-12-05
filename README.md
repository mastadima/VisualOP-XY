# VisualOP-XY

VisualOP-XY is a generative audio visualizer for Teenage Engineering OP-XY.
It analyzes the selected audio input and renders synchronized, full-screen
visuals across connected displays.

## Features

- Procedural shader presets with variations in shape and color.
- Distinct styles including pixel CRT, vector oscilloscope, fluid plasma, and
  a Pocket Operator-inspired pixel world with a running character and
  audio-reactive scenery in the OP-XY grayscale/red palette.
- Audio-geometry visuals with Lissajous traces, mirrored resonant patterns,
  and volumetric audio-reactive ribbons.
- Stereo oscilloscope and Lissajous modes (left/right mapped to X/Y), plus a
  petal-shaped radial spectrum.
- Smooth afterglow, restrained bloom, and subtle CRT chromatic fringe, scanlines,
  grain, and vignette for analog visuals.
- Three seed-selected analog palettes: cyan/magenta neon, amber phosphor, and
  mint/lime.
- Visual response to overall level, bass, midrange, treble, beats, and pitch.
- Synchronized full-screen visualizer windows for multiple displays.
- Generate new visuals, save favorites locally, and restore them later.
- Select an audio input directly. MIDI is not required.

## Visual gallery

| Stereo Oscilloscope | Stereo Lissajous | Radial Spectrum |
| --- | --- | --- |
| ![Stereo oscilloscope with neon afterglow](screenshots/oscilloscope-stereo.png) | ![Stereo Lissajous figure](screenshots/lissajous.png) | ![Audio-reactive radial spectrum](screenshots/radial-spectrum.png) |
| Mirrored Resonance | Volumetric Ribbons | |
| ![Mirrored Resonance visualizer](screenshots/mirrored-resonance.png) | ![Volumetric Ribbons visualizer](screenshots/volumetric-ribbons.png) | |

## Quick start

Download the latest installer from
[GitHub Releases](https://github.com/mastadima/VisualOP-XY/releases):

- **macOS Apple Silicon:** `VisualOP-XY-1.0.3-arm64.dmg`
- **Windows x64:** `VisualOP-XY.Setup.1.0.3.exe`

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

> Note: The current in-app interface is in Russian. The labels below are shown
> in Russian so you can match them on screen.

1. Connect the OP-XY to your computer over USB and make sure it appears as an
   audio input.
2. In the visualizer panel, choose **OP-XY** from **Аудиоустройство** (Audio
   device).
3. Click **Начать анализ** (Start analysis). The app displays the overall
   level, frequency bands, spectrum, and detected pitch.
4. The visualizer reacts to the audio on every connected display.

## Generate and save visuals

Use the controller window to:

1. Click **Создать новый визуал** (Create new visual) to generate another
   style and variation.
2. Enter a name under **Сохранить этот вариант**, then click
   **Добавить в избранное** (Add to favorites) to save it on this computer.
3. Under **Избранные варианты**, select a saved favorite and click **Открыть**
   (Open) to restore it across displays.
4. Adjust **Интенсивность визуального отклика** (Visual response intensity)
   to change how strongly the image reacts to sound.
5. Use **Скрыть интерфейс** (Hide interface) for a clean full-screen display.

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
