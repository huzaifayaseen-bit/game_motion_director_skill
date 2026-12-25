# Changelog

All notable changes to Game Motion Director will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-25

Initial public release of Game Motion Director.

### Added

- Canonical move, skeleton, and parameter specification in `engine/moves.json`.
- Procedural `walk` cycle with heel-toe roll, double-support stance phase, counter-rotating torso, and arm swing.
- Adjustable movement parameters (`speed`, `strideScale`, `jumpScale`, `gravity`, `leanOffset`, `vaultHeight`, and custom `obstacle`).
- Custom keyframe authoring support (`"id": "custom"` clips with smooth cubic interpolation solved via fixed-length IK).
- Biomechanics-inspired center-of-mass (`computeCOM`) estimation, joint-limit checks, obstacle clearance checks, and per-clip `auditClip` reporting.
- Interactive preview enhancements: restart button, frame readout, playback speeds (`0.1×`–`2×`), timeline clip markers, skeleton overlay toggle, trajectory toggle, center-of-mass marker toggle, additional camera angles (`left-side`, `back`, `top`, `free` orbit), PNG frame export, plan JSON export, and collapsible live validation panel.
- Standalone BVH validator (`scripts/validate_bvh.py`) with HIERARCHY parsing, FK bone-length checks, timing checks, root-motion/in-place assertions, and Euler jump reporting.
- CLI improvements in `scripts/director.py`: `--version`, `--validate-plan`, `--validate-bvh`, `--show-skeleton`, strict `params`/`keyframes` validation, argparse choices, automatic system Chrome/Edge/Chromium fallback, `try/finally` browser cleanup, and `avg_frame_rate` verification in `ffprobe` checks.
- Safer argument handling and `--overwrite` flag in `scripts/bvh_to_fbx.py`.
- Example plans: `examples/walk.json`, `examples/parkour-params.json`, and `examples/custom-keyframe.json`.
- Automated unit tests (`tests/test_engine.mjs`, `tests/test_plan_validation.py`, `tests/test_bvh_validator.py`, `tests/test_bvh_roundtrip.py`), opt-in browser/FFmpeg integration tests, and GitHub Actions CI workflows.
- Reproducible demo assets under `demos/` including a GitHub Pages-ready `demos/index.html`, preview videos, screenshots, config, and sample BVH exports.
- Complete open-source repository documentation (`README.md`, `LICENSE`, `THIRD_PARTY_NOTICES.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `ROADMAP.md`, and `docs/`).

### Fixed

- Two-link IK twist flips caused by global `±Z` reference singularity in `engine/motion.mjs` (replaced with bend-plane hinge normal framing).
- Sudden knee hyperextension locks in `sprint` via smooth maximum-reach clamping and slightly lowered nominal sprint pelvis height (stance-foot slip eliminated in `gameplay` mode; `mocap` sprint slip reduced to 0.03 m/s).
- Wall-climb and ledge-pull arm compression, knee wall penetration, and double-smoothstep knee swing spike (reduced `RightUpLeg` quaternion delta from 69.93° to 39.55°/frame; BVH max Euler from 179.97° to 42.93°).
- Wall-climb, ledge-pull, and landing-roll rooftop z-fighting caused by coplanar body/cap/deck/stripe faces in `engine/scene.mjs`.
- Landing-roll helmet ground penetration, arm collapse, and wrist release snap (`minHeadHeight` 0.050 m → 0.306 m; max quaternion delta 56.28°/frame; BVH max Euler 71.84°).
- Stance-foot slip audit false positive in `auditClip()` (now compares consecutive stance frames only, instead of airborne touchdown transitions).
- BVH `ZXY` Euler unwrapping now evaluates equivalent branches `(z + 180°, 180° - x, y + 180°)` for smoother continuous curves.
- `tick()` wraparound safety, `findIndex` fallback, and pose restoration after `audit()` in `engine/player.mjs`.
- `webglcontextlost` handling and dynamic aspect ratio in `engine/scene.mjs`.
- Slide-rail clearance check scoped to frames where the actor passes under the rail.
