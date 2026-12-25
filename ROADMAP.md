# Roadmap

Game Motion Director tracks realistic milestones based on actual open-source priorities. Dates are intentionally omitted until work is committed.

## Current Baseline — v0.1.0

- Deterministic procedural 19-joint mannequin rig (metres, +Y up, +X travel, +Z right)
- 9 built-in actions (`walk`, `sprint`, `speed-vault`, `kong-vault`, `precision-jump`, `wall-climb`, `ledge-pull`, `slide`, `landing-roll`) + custom keyframe clips
- Offline single-file Three.js r170 preview with skeleton, trajectory, and COM overlays
- BVH export (root-motion and in-place) + standalone BVH validator
- Optional FFmpeg MP4 rendering and Blender BVH-to-FBX script
- Automated Node/Python lightweight unit tests and opt-in browser/FFmpeg checks

## Near-Term — v0.2.x (Motion Quality & Authoring)

- [ ] Further smooth `speed-vault` right-arm orientation away from the `ZXY` Euler gimbal pole (~84.8°/frame Euler delta) and `landing-roll` tuck wrist trajectory (~71.8°/frame Euler delta)
- [ ] Tighten residual fixed-camera `mocap`/parameterized toe-off foot slip (~0.03–0.23 m/s) in `walk`, `sprint`, and vaults
- [ ] Verify `scripts/bvh_to_fbx.py` end-to-end across Blender 3.6 LTS and Blender 4.x LTS in CI or contributor testing
- [ ] Verify Unity Generic and Humanoid Avatar import and retargeting inside an installed Unity Editor
- [ ] Add seamless cycle trimming / loop-seam checking for `walk` and `sprint`
- [ ] Add configurable obstacle dimensions (gap width, wall height, ledge height, rail clearance, drop height) directly in plan JSON

## Mid-Term — v0.3.x (Transitions & Engine Pipelines)

- [ ] Continuous multi-move route chaining with blended transitions and foot-phase matching
- [ ] In-browser interactive keyframe editor for `custom` clips
- [ ] GLB/glTF skeleton preview export (alongside BVH)
- [ ] Sample Unity Humanoid Avatar mapping profile and tested import guide
- [ ] Optional Godot 4 skeleton retargeting guide
- [ ] External CLI packaging (`pyproject.toml` console entry point `gmd`)

## Longer-Term — v0.4.x+ (Rig & Scene Expansion)

- [ ] Additional parkour and combat locomotion studies (side-vault, lazy-vault, tic-tac, crouch-walk, jog, hard landing)
- [ ] Optional bone-retargeting mapper for user-supplied GLB/FBX characters
- [ ] Adjustable actor proportions (height, arm/leg ratios) with automatic obstacle-reach warnings
