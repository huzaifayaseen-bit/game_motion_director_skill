# Game Motion Director

[![CI](https://github.com/huzaifayaseen-bit/game_motion_director_skill/actions/workflows/ci.yml/badge.svg)](https://github.com/huzaifayaseen-bit/game_motion_director_skill/actions/workflows/ci.yml)
[![Release: v0.1.0](https://img.shields.io/badge/release-v0.1.0-green.svg)](https://github.com/huzaifayaseen-bit/game_motion_director_skill/releases/tag/v0.1.0)
[![Live Demo](https://img.shields.io/badge/demo-live%20on%20GitHub%20Pages-dcfa70.svg?labelColor=101214)](https://huzaifayaseen-bit.github.io/game_motion_director_skill/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A lightweight, dependency-free procedural 3D character animation toolkit and AI agent skill for indie game developers. Turn compact JSON movement plans into offline interactive Three.js r170 previews, H.264 reference videos, and validated 19-joint BVH skeletal clips for Blender and Unity.

**[Try the Live Demo](https://huzaifayaseen-bit.github.io/game_motion_director_skill/)** · **[Download v0.1.0 Release](https://github.com/huzaifayaseen-bit/game_motion_director_skill/releases/tag/v0.1.0)** · **[Showcase Reel (MP4)](demos/videos/reel.mp4)** · **[Sample BVH Exports](demos/bvh/)**

> **Important:** All motion in this toolkit is **synthetic procedural animation** computed from deterministic math and two-link IK. It is **not** captured human motion capture (mocap) and is intended for prototyping, visual reference, blocking, and study.

## Problem Statement

Indie developers and solo technical artists often need quick, inspectable parkour and locomotion references—before committing to expensive mocap shoots, bulky DCC scenes, or cloud video tools that cannot export skeletons. Existing video generators cannot output deterministic frame-stepped angles or rig-accurate BVH curves, while heavy game-engine prototypes slow down early movement ideation.

Game Motion Director solves this with a single deterministic procedural pose sampler that drives an offline browser preview, clean fixed-camera MP4 renders, automated pose audits, and centimetre-scaled BVH exports—all built with zero required Python packages and a bundled copy of Three.js r170.

## Main Features

- **19-joint fixed-length procedural rig** (metres, `+Y` up, `+X` forward, `+Z` right) with two-link analytical IK, smooth maximum-reach clamping, and bend-plane hinge twist framing
- **9 built-in moves + custom keyframes:** `walk`, `sprint`, `speed-vault`, `kong-vault`, `precision-jump`, `wall-climb`, `ledge-pull`, `slide`, `landing-roll`, and `custom` keyframed clips
- **Adjustable movement parameters:** `speed`, `strideScale`, `jumpScale`, `gravity`, `leanOffset`, `vaultHeight`, and custom `obstacle` layouts
- **Offline Three.js r170 preview:** Play/pause/restart, timeline scrubber with clip markers, frame-by-frame stepping (`−1f` / `+1f`), `0.1×`–`2×` playback speeds, loop toggle, 7 camera angles (`three-quarter`, `side`, `left-side`, `front`, `back`, `top`, `free` orbit), toggleable **Skeleton**, **Trails**, and **COM** overlays, live validation panel, and one-click BVH / PNG / Plan JSON export
- **Three rendering modes:** `gameplay` (sunset rooftop follow camera), `reference` (fixed camera with hip/hand/foot trails), and `mocap` (clean plain stage with no backpack, trails, or UI)
- **Deterministic sampling & validation:** Exact 30/60 FPS (12–60 FPS supported) sampling, biomechanics-inspired center-of-mass estimation, joint-limit & clearance checks, and standalone BVH validator (`scripts/validate_bvh.py`)
- **Optional Blender FBX bridge:** `scripts/bvh_to_fbx.py` converts exported BVH clips into baked armature-only FBX files inside a clean background Blender process
- **AI agent skill ready:** Includes `SKILL.md`, `agents/openai.yaml`, `references/`, and `examples/` for agent-assisted animation workflows

## Original Animation Preview

All images below were rendered directly by this repository's `scripts/director.py` pipeline. **[Open the interactive live demo](https://huzaifayaseen-bit.github.io/game_motion_director_skill/)** directly in your browser (or open [`demos/index.html`](demos/index.html) offline), and browse [`demos/README.md`](demos/README.md) for videos and sample BVH exports.

![Precision jump gameplay preview](demos/images/precision-jump.jpg)

| Speed vault | Wall climb | Slide |
| :---: | :---: | :---: |
| ![Speed vault](demos/images/speed-vault.jpg) | ![Wall climb](demos/images/wall-climb.jpg) | ![Slide](demos/images/slide.jpg) |

| Running (`sprint`) | Landing roll | Walk + skeleton overlay |
| :---: | :---: | :---: |
| ![Sprint](demos/images/sprint.jpg) | ![Landing roll](demos/images/landing-roll.jpg) | ![Walk with skeleton overlay](demos/images/walk-skeleton.jpg) |

- Watch the 24-second showcase reel: [`demos/videos/reel.mp4`](demos/videos/reel.mp4) (`640×360`, `30 fps`, H.264)
- Download sample BVH exports: [`demos/bvh/`](demos/bvh/)

## Installation

Core preview building and BVH validation require **Python 3.10+ only** (standard library — no `pip install`).

```sh
git clone https://github.com/huzaifayaseen-bit/game_motion_director_skill.git
cd game_motion_director_skill
python scripts/director.py --version
```

Optional tools (install only what you need):

```sh
# Headless browser checks, stills, and batch BVH export
python -m venv .venv
# Windows: .\.venv\Scripts\Activate.ps1 | Linux/macOS: source .venv/bin/activate
python -m pip install playwright
python -m playwright install chromium   # or pass --browser PATH to Chrome/Edge/Chromium
```

- **Node.js 20+** — only needed for `node --test tests/test_engine.mjs` and BVH round-trip tests
- **FFmpeg + ffprobe (`libx264`)** — only needed for `--video` MP4 export
- **Blender 3.6+ / 4.x** — only needed for `scripts/bvh_to_fbx.py`

See [`docs/installation.md`](docs/installation.md) for platform-specific setup and verification notes across Windows, Linux, and macOS.

## Quick Start

Validate a plan and build an offline interactive preview:

```sh
python scripts/director.py examples/courier.json --validate-plan
python scripts/director.py examples/courier.json ../courier-preview
```

Open `../courier-preview/preview.html` in any WebGL 2 browser. Keyboard shortcuts: `Space` play/pause · `←` / `→` frame step · `R` restart · `L` loop clip · `S` skeleton overlay.

> Outputs must always be written **outside** the repository folder (`scripts/director.py` enforces this guard).

## Agent Skill Installation

Keep the repository directory intact (`SKILL.md`, `agents/`, `assets/`, `engine/`, `examples/`, `references/`, `scripts/`, `templates/`).

- **Codex / compatible Agent Skills directories:** Copy or symlink this folder into your agent's configured skills directory (for example `~/.codex/skills/game-motion-director/` or `.claude/skills/game-motion-director/` depending on your tool's documented path).
- **Project-local use:** Keep the extracted folder beside your game project and instruct your coding agent to read `SKILL.md` before running commands.

> Compatibility note: `SKILL.md` and `agents/openai.yaml` follow the documented skill structure, but have not been runtime-executed inside external hosted Codex or Claude Code UIs during this release. Verify loading inside your target agent host.

## CLI Command Examples

```sh
# 1. Validate a plan JSON without launching a browser
python scripts/director.py examples/parkour-params.json --validate-plan

# 2. Build a single-move preview with skeleton overlay enabled by default
python scripts/director.py examples/walk.json ../walk-preview --show-skeleton

# 3. Audit poses, save 5 keyframe stills per clip, and export + validate both BVH variants
python scripts/director.py examples/courier.json ../courier-check \
  --mode mocap --view three-quarter --width 640 --fps 30 \
  --check --stills --bvh both --validate-bvh

# 4. Render a 1280x720 30 fps gameplay concept reel + individual MP4s
python scripts/director.py examples/courier.json ../courier-game --width 1280 --fps 30 --video

# 5. Render a single move at 60 fps in clean MoCap reference mode
python scripts/director.py examples/vault.json ../vault-60 \
  --only speed-vault --mode mocap --view side --width 1280 --fps 60 --video --bvh root --validate-bvh

# 6. Validate any BVH file standalone
python scripts/validate_bvh.py demos/bvh/03-speed-vault-root.bvh \
  --expected-frames 120 --expected-fps 30 --root-motion
```

## Blender and Unity Workflows

1. Export BVH from the CLI (`--bvh root`, `--bvh in-place`, or `--bvh both` with `--validate-bvh`) or directly from the browser player (**Save BVH ↓**).
2. Convert BVH to skeleton-only FBX using Blender:
   ```sh
   blender --background --factory-startup --python-exit-code 1 \
     --python scripts/bvh_to_fbx.py -- \
     demos/bvh/03-speed-vault-root.bvh ../exports/SpeedVault.fbx
   ```
3. Import into Unity (`Assets/Animations/`), inspect **Generic** playback first to confirm raw scale/orientation (~1.7 m height, `+Y` up), then map to **Humanoid** manually if compatible. Trim approach/recovery handles before setting loops or root motion.

See [`docs/blender-unity.md`](docs/blender-unity.md) and [`references/unity.md`](references/unity.md) for the full checklist.

## System Architecture

See [`docs/architecture.md`](docs/architecture.md) for the full Mermaid diagram and component breakdown:

- `engine/moves.json` — canonical rig hierarchy, supported parameters, views, widths, FPS, and move definitions
- `engine/motion.mjs` — deterministic procedural pose sampler, two-link IK, COM, joint-limit/clearance checks, and BVH exporter
- `engine/scene.mjs` — Three.js courier rig, studio grid, instanced sunset rooftop set, contact shadows, cameras, and skeleton/trail/COM overlays
- `engine/player.mjs` + `templates/studio.html` — offline accessible player UI and `window.director` batch API
- `scripts/director.py`, `scripts/validate_bvh.py`, `scripts/bvh_to_fbx.py` — build/render CLI, BVH validator, and optional Blender converter

## Export Formats

| Format | Flag / Button | Details |
| --- | --- | --- |
| Offline HTML preview | default | Self-contained `preview.html` (~0.96 MB, embeds Three.js r170 + MIT license notice) |
| BVH skeleton | `--bvh root \| in-place \| both` / **Save BVH ↓** | 19 joints, cm, `+Y` up, `+X` forward, `ZXY` Euler degrees, equivalent-branch unwrapping |
| MP4 video | `--video` | Constant-rate H.264 `yuv420p` (no audio), verified with `ffprobe` |
| JPG stills / PNG frame | `--stills` / **PNG** | 5 contact-area JPG stills per clip or instant PNG snapshot |
| JSON reports & plans | `--check` / **Plan JSON** | Normalized `plan.json` and per-clip numerical audit `report.json` |
| FBX skeleton *(optional)* | `scripts/bvh_to_fbx.py` | Baked armature-only FBX via external Blender 3.6+/4.x |

## Dependencies

- **Required (core):** Python 3.10+ (stdlib only) + bundled Three.js r170 (`assets/three.module.min.js`)
- **Optional (testing):** Node.js 20+
- **Optional (headless export):** `playwright` + Chromium (or installed Chrome/Edge/Chromium)
- **Optional (video):** `ffmpeg` and `ffprobe` with `libx264`
- **Optional (FBX):** Blender 3.6+ / 4.x

## Known Limitations

- **Synthetic procedural motion only** — not optical mocap and not validated as photorealistic human movement.
- **Standalone shots** — clips do not yet chain continuously with blended transitions or matched foot phases.
- **Remaining motion-refinement notes:**
  - `speed-vault` BVH `RightArm` shows an ~84.8°/frame Euler delta near the `ZXY` gimbal pole (underlying quaternion delta is ~23.5°/frame).
  - `landing-roll` BVH `LeftArm` shows a ~71.8°/frame Euler delta (~56.3°/frame quaternion; `status: pass`).
  - Minor stance-foot slip (~0.03–0.23 m/s) can still appear near heel-strike/toe-off in fixed-camera `mocap` / parameterized plans (all 9 built-in moves pass strict `auditClip` checks at 30 and 60 FPS).
- **Untested external integrations in this release:** `scripts/bvh_to_fbx.py` was **not** executed end-to-end in Blender on the release host (Blender not installed here), and Unity Humanoid/Generic Avatar import must be verified manually per target character (no Unity Editor installed on this host).
- **No audio, pose estimation, or external GLB/FBX character loader** built in.

## Development Roadmap

See [`ROADMAP.md`](ROADMAP.md) for planned milestones (v0.2.x motion polish & Blender verification, v0.3.x continuous route chaining & in-browser keyframe editor, v0.4.x+ additional actions & retargeting helpers).

## Contributing

Contributions are welcome! Please read [`CONTRIBUTING.md`](CONTRIBUTING.md), [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md), and [`SECURITY.md`](SECURITY.md). Run the lightweight tests before submitting a PR:

```sh
python -m unittest discover -s tests -p "test_*.py" -v
node --test tests/test_engine.mjs
```

## License and Third-Party Acknowledgments

- **Game Motion Director:** [MIT License](LICENSE) — Copyright © 2026 Huzaifa Yasin.
- **Bundled Three.js r170 (`assets/three.module.min.js`):** [MIT License](assets/THREE-LICENSE.txt) — Copyright © 2010–2024 three.js authors. See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
- **Code of Conduct:** Adapted from Contributor Covenant v2.1.
