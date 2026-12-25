# Motion direction

The sample rig uses metres. The right side lies along +Z. Use `t = localTime - seconds / 2`. Each clip is independent and centered on its action. The studio has short approach and recovery handles so the whole body can fit. Gameplay allows longer travel. Match modes when comparing a video against its BVH.

| Plan ID | Action to inspect | Starter dimensions and review notes |
| --- | --- | --- |
| walk | Double-support heel-toe gait and counter-swing | ~1.32 m/s default. Inspect stance-foot lock and subtle pelvic sway. |
| sprint | Alternate foot supports and arm drive | Inspect two successive plants. Trim the idle handles before preparing a cycle. |
| speed-vault | One hand supports the weight as both legs swing aside | ~0.91 m box (override via `params.vaultHeight`). Inspect the right palm from −0.30 to −0.16 s and leg clearance at center. |
| kong-vault | Both hands lead and both knees tuck | Same box. Check palm separation, early release and toes clearing the far edge. |
| precision-jump | Gather, launch, cross, absorb | 1.38 m gap in gameplay. Studio floor lines show the two lips. Check takeoff and landing around ±0.4 s. |
| wall-climb | Approach, grip and climb onto the obstacle | 1.46 m high. Check hands against the edge, elbow direction and knee clearance. |
| ledge-pull | Start in a hang and rise onto the platform | 2.02 m high. Check grip during the hold, then staggered foot placements. |
| slide | Drop hips, extend one leg, clear the rail, stand | About 1.04 m clear. Studio uses an open-sided rail so the camera can see the torso. |
| landing-roll | Drop, flex, tuck, rotate and recover | 0.46 m step. The stylized roll removes the delivery bag for clearance. Check the head, shoulder and foot contacts. |
| custom | User-authored `keyframes` array | Solved via the same fixed-length two-link IK rig; set `params.obstacle` if needed. |

## Extend an action in a project copy

- Keep the bundled folder intact. Copy the source into the project's working area before editing the motion library. Use a separate output folder.
- In `engine/motion.mjs`, register the ID in `moves`. Add a branch to `sample` for pelvis motion, foot targets and wrist positions. Use `step`, `gate` or `keys` for timing with continuous boundaries. Let `reach` solve the limbs. Clamp geometric reach by adjusting the character or prop. Avoid overstretched targets.
- In `engine/scene.mjs`, set props in `layout` and camera behavior in `draw`. Add a camera yaw for the new index or use a keyed lookup with a fallback. Align the visible geometry with the targets. Keep the actor visible through the entry and exit. Update canonical move IDs and metadata in `engine/moves.json` (`scripts/director.py` loads it automatically).
- In `engine/player.mjs`, keep UI separate from the video canvas. The reference mode displays the last ~0.36 s of hip, wrist and ankle movement. Clean renders omit traces. An exported BVH is always one clip, without props, camera or overlays.
- For linked gameplay, offset successive root transforms so the last support foot of one shot becomes the first support on the next. Match heading, velocity, floor height and camera continuity. For a cycle, compare first and last local transforms and the root delta. A replay loop alone does not create a seamless animation.
- For supplied rigs, create an explicit source-to-target bone table, record rest-pose rotations and scale from limb lengths, then test a neutral stance and a single step. Use actual user assets only where available. If a clip needs new tracking or authored keyframes, report the work accurately.

## QA priorities

1. Inspect actual contact and adjacent frames from two views. Watch both the wrist and palm, and distinguish the toe from the ankle.
2. Check that the body compresses before launch, rotates continuously and absorbs the landing. Remove penetrating props, abrupt flips and impossible support points.
3. Check sliding, depth ambiguities and obscured limbs. Rerender a cleaner angle where possible. Treat a stylized mannequin as a visual prototype until a tracker has been tested.
4. Keep the source JSON, camera view, FPS, root-motion choice and per-clip names together. Never infer a measured performance from generated poses.
