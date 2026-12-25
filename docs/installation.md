# Installation Guide

Game Motion Director uses a tiered dependency model: the core preview builder and BVH validator need **zero** third-party packages.

## Platform Verification Status

| Platform | Core CLI & Tests | Browser / FFmpeg | Blender FBX |
| --- | --- | --- | --- |
| Windows 10/11 (PowerShell) | **Verified** on Windows with Python 3.12.2 & Node.js 24.19.0 | **Verified** with system Chrome + FFmpeg 9.1 (`libx264`) | Not tested on this host |
| Linux (Ubuntu/Debian) | Standard CI workflow configured in `.github/workflows/ci.yml` — *verify locally* | Standard commands below — *not yet run on this host* | Not tested on this host |
| macOS | Standard CI workflow configured in `.github/workflows/ci.yml` — *verify locally* | Standard commands below — *not yet run on this host* | Not tested on this host |

## 1. Clone the Repository

```sh
git clone https://github.com/huzaifayaseen-bit/game_motion_director_skill.git
cd game_motion_director_skill
```

## 2. Core Requirements (Offline Previews & BVH Validation)

Install **Python 3.10+**. No `pip install` is required.

- **Windows:** `python --version` (or `py -3 --version`)
- **Linux / macOS:** `python3 --version`

Verify the CLI works:

```sh
python scripts/director.py --version
python scripts/director.py examples/courier.json --validate-plan
```

## 3. Optional: Engine Unit Tests

Install **Node.js 20+** and run:

```sh
node --version
node --test tests/test_engine.mjs
```

No `npm install` is needed — tests import the bundled `assets/three.module.min.js` directly.

## 4. Optional: Headless Browser Checks, Stills & Batch BVH Export

Create an isolated virtual environment and install Playwright:

### Windows (PowerShell)

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install playwright
```

If Google Chrome or Microsoft Edge is already installed, `scripts/director.py` detects it automatically as a fallback, or you can pass it explicitly:

```powershell
python scripts/director.py examples/courier.json ..\out --check --browser "C:\Program Files\Google\Chrome\Application\chrome.exe"
```

Otherwise, download Playwright's bundled Chromium:

```powershell
python -m playwright install chromium
```

### Linux (Ubuntu/Debian)

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install playwright
python -m playwright install chromium
python -m playwright install-deps chromium
```

### macOS

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install playwright
python -m playwright install chromium
```

You can also set the `GMD_BROWSER` environment variable to point to any Chrome, Edge, or Chromium executable.

## 5. Optional: MP4 Video Export (`--video`)

Install FFmpeg (which includes `ffprobe` and `libx264`):

- **Windows:** `winget install Gyan.FFmpeg`
- **Ubuntu/Debian:** `sudo apt-get update && sudo apt-get install -y ffmpeg`
- **macOS:** `brew install ffmpeg`

Verify:

```sh
ffmpeg -version
ffprobe -version
ffmpeg -encoders | grep libx264   # PowerShell: ffmpeg -encoders | Select-String libx264
```

## 6. Optional: Blender FBX Conversion

Install **Blender 3.6 LTS or 4.x** from https://www.blender.org/ and ensure `blender` is on `PATH` (or invoke its full executable path). See [`blender-unity.md`](blender-unity.md).
