# System Architecture

Game Motion Director is designed as a small, dependency-free pipeline where one deterministic procedural pose sampler drives the interactive browser preview, rendered video frames, numerical audits, and BVH skeleton exports.

```mermaid
flowchart LR
  Moves["engine/moves.json<br/>Canonical Rig & Moves"] --> CLI["scripts/director.py<br/>Plan Validation & Bundler"]
  Plan["plan.json<br/>Clips, Params, Keyframes"] --> CLI
  Three["assets/three.module.min.js<br/>Bundled Three.js r170"] --> CLI
  Engine["engine/*.mjs<br/>motion, scene, player"] --> CLI
  Tpl["templates/studio.html"] --> CLI
  CLI --> HTML["preview.html<br/>Offline Single-File Player"]
  HTML --> Browser["WebGL 2 Browser<br/>Interactive Preview / Export"]
  HTML --> PW["Optional Playwright<br/>Stills, Audits, BVH, Frames"]
  PW --> BVH["*.bvh + validate_bvh.py"]
  PW --> FF["Optional FFmpeg<br/>H.264 MP4 + ffprobe"]
  BVH --> BL["Optional Blender<br/>bvh_to_fbx.py → .fbx"]
```

## Core Components

### 1. Canonical Spec (`engine/moves.json`)

Single source of truth for:

- Coordinate system (`metres`, `+Y` up, `+X` forward, `+Z` anatomical right)
- Supported modes, camera views, 16:9 widths, and frame rates
- 19-joint BVH skeleton order (`Hips` pre-order traversal matching `engine/motion.mjs`)
- Built-in move metadata and starter obstacle dimensions

Both `scripts/director.py` and automated sync tests read this file.

### 2. Procedural Motion Engine (`engine/motion.mjs`)

- Pure deterministic `sample(id, t, mode, opts)` function evaluated from absolute clip-centered time `t = localTime - seconds / 2`.
- 19-joint fixed-length skeleton (`Hips`, `Spine`, `Chest`, `Neck`, `Head`, paired `Arm`/`ForeArm`/`Hand`, paired `UpLeg`/`Leg`/`Foot`/`ToeBase`).
- Two-link analytical IK (`reach()`) using smooth maximum-reach clamping and bend-plane hinge normal twist framing (avoiding the global `±Z` roll singularity).
- Gravity-driven airborne arcs (`0.5 * g * (a^2 - t^2)`), stance-foot locking during `walk` and `sprint`, heel-toe roll, adjustable movement `params`, and cubic-interpolated `custom` keyframe authoring.
- `bvh()` exporter producing centimetre-scaled `ZXY` Euler BVH text with equivalent-branch unwrapping (`(z, x, y) ≡ (z + π, π - x, y + π)`).
- `computeCOM()`, `checkJointLimits()`, `checkObstacleClearance()`, and `auditClip()` validation helpers.

### 3. Three.js Scene & Overlays (`engine/scene.mjs`)

- Styled procedural courier mannequin, studio grid stage, instanced warm industrial rooftop skyline (batched by material for software WebGL performance), and radial contact shadows.
- Toggleable diagnostic overlays: 19-joint skeleton overlay (with translucent mannequin), trajectory trails (hips orange, left blue, right green), and center-of-mass marker with ground plumb line.
- Fixed cameras (`three-quarter`, `side`, `left-side`, `front`, `back`, `top`), interactive `free` orbit drag camera, and dynamic follow camera in `gameplay` mode.

### 4. Interactive Player (`engine/player.mjs` + `templates/studio.html`)

- Self-contained offline HTML interface with zero external network dependencies.
- Controls: play/pause/restart, timeline scrubber with clip markers, frame-by-frame stepping, playback speed (`0.1×`–`2×`), clip selector, loop toggle, mode/camera selectors, overlay toggles, BVH/PNG/Plan JSON export, and collapsible live validation report.
- Exposes `window.director` (`image`, `bvh`, `audit`, `validateAll`) for deterministic batch sampling by `scripts/director.py`.

### 5. CLI Tooling (`scripts/`)

- `scripts/director.py` — validates plan JSON, embeds Three.js r170 + engine into standalone `preview.html`, optionally launches headless Chromium (via Playwright with automatic Chrome/Edge fallback) to run audits, export stills/BVH, and encode H.264 MP4 clips verified with `ffprobe`.
- `scripts/validate_bvh.py` — stdlib-only BVH parser, FK bone-length checker, timing checker, root-motion/in-place assertion checker, and Euler jump reporter.
- `scripts/bvh_to_fbx.py` — background Blender script to convert BVH to skeleton-only FBX with a clean-scene re-import round-trip check.
