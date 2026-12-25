# Release Notes — v0.1.0

**Release date:** 2026-12-25  
**License:** MIT (bundled Three.js r170 also under MIT — see [`../THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md))

This is the first versioned public release of **Game Motion Director**, a procedural Three.js game-motion study and BVH animation toolkit for indie game developers and AI coding agents.

## Highlights

- **Deterministic 19-joint procedural rig:** Fixed-length limbs, smooth maximum-reach clamping, bend-plane hinge twist framing, gravity-driven jump arcs, and biomechanics-inspired center-of-mass estimation.
- **9 built-in moves + custom keyframes:** `walk` (new), `sprint`, `speed-vault`, `kong-vault`, `precision-jump`, `wall-climb`, `ledge-pull`, `slide`, `landing-roll`, and `custom` keyframe clips.
- **Adjustable movement parameters:** Plan- and clip-level overrides for `speed`, `strideScale`, `jumpScale`, `gravity`, `leanOffset`, `vaultHeight`, and custom `obstacle`.
- **Upgraded offline Three.js r170 preview:** Play/pause/restart, clip ticks, frame readout, `0.1×`–`2×` playback speed, 7 camera angles (including `free` orbit), toggleable skeleton/trajectory/COM overlays, live validation panel, and BVH/PNG/Plan JSON export.
- **BVH export & validation:** Root-motion and in-place BVH export with equivalent-branch `ZXY` Euler unwrapping, plus standalone stdlib validator (`scripts/validate_bvh.py`).
- **Automated tests & CI:** Node.js engine tests, Python plan/BVH validator tests, BVH round-trip tests, opt-in browser/FFmpeg integration tests, and GitHub Actions workflows.
- **Reproducible demos:** Compact preview videos, screenshots, config JSON, sample BVH files, and a GitHub Pages-ready `demos/index.html`.

## Key Fixes in This Release

- Fixed IK twist singularities causing 150°–180° single-frame flips during `wall-climb`, `ledge-pull`, and `landing-roll`.
- Fixed landing-roll helmet ground penetration (`minHeadHeight`: 0.050 m → 0.306 m) and smoothed wrist release (`maxEuler`: 71.84°).
- Fixed sprint knee hyperextension lock snaps via soft maximum-reach clamping and lowered nominal sprint pelvis height (`0.935` → `0.884` m), plus consecutive-frame stance tracking in `auditClip()`.
- Fixed wall-climb/ledge-pull knee wall penetration and double-smoothstep knee swing spike (`RightUpLeg` max quaternion delta: 69.93° → 39.55°/frame; BVH max Euler: 42.93°).
- Fixed coplanar z-fighting along the deck cap, seams, edge stripes, and abutting walls in `engine/scene.mjs`.
- Corrected joint emission order metadata (`engine/moves.json` and `scripts/validate_bvh.py`) to match depth-first pre-order BVH emission.

## Known Issues & Limitations

- All motion is **synthetic procedural animation** — not human motion capture.
- All 9 built-in moves pass strict `auditClip` checks at 30 and 60 FPS in both `gameplay` and `mocap` modes (`warnings: []`, `maxBoneLengthError < 1e-15 m`). Remaining subtle curves:
  - `speed-vault` BVH `RightArm` shows an ~84.8°/frame `ZXY` Euler delta near the gimbal pole (underlying quaternion delta is ~23.5°/frame).
  - `landing-roll` BVH `LeftArm` shows an ~71.8°/frame Euler delta (~56.3°/frame quaternion).
  - Minor stance-foot slip (~0.03–0.23 m/s) can appear in fixed-camera `mocap` / parameterized plans near heel-strike/toe-off.
- `scripts/bvh_to_fbx.py` requires Blender 3.6+/4.x and was **not** executed end-to-end on the release preparation host.
- Unity Humanoid/Generic import has not been runtime-tested inside Unity as part of this release (no Unity Editor installed on this host).
- Clips are standalone takes without continuous multi-move transition blending yet.

## Next Milestones

See [`../ROADMAP.md`](../ROADMAP.md) for planned v0.2.x (motion refinement, Blender verification, configurable obstacle dimensions) and v0.3.x (route chaining, in-browser keyframe editor, glTF export) work.
