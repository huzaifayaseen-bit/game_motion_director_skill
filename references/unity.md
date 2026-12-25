# Blender and Unity handoff

## Direct skeleton export

Use the player's **Save BVH ↓** button to save the selected action. For batch export, append `--bvh root`, `--bvh in-place` or `--bvh both` to the render command. Prefer the root version when checking obstacle distances. The in-place version removes forward X travel while retaining height, rotation and lateral sway. It still needs controller timing and foot cleanup.

The bundled 19-joint hierarchy (depth-first pre-order) is `Hips → Spine → Chest → Neck → Head`, paired `Arm → ForeArm → Hand` chains (attached to `Chest`), and paired `UpLeg → Leg → Foot → ToeBase` chains (attached to `Hips`). BVH stores centimetres, +Y up, +X forward travel, ZXY local Euler channels in degrees (with equivalent-branch unwrapping) and one sample per output frame. The first horizontal position is rebased to zero. Geometry, props and constraints are absent. The animation is synthetic procedural motion.

## Convert a take

Use a fresh Blender background process with BVH import and FBX import/export enabled. Supply an existing BVH and a new destination. The script creates an empty background scene, checks sample matrices, bakes the armature, reopens the FBX and checks the bone count and animation span. It refuses to replace an existing output.

```sh
blender --background --factory-startup --python-exit-code 1 --python scripts/bvh_to_fbx.py -- ../courier-clean/02-speed-vault-root.bvh ../exports/SpeedVault.fbx
```

The number prefix reflects the order after filtering. A single selected speed vault is 01-speed-vault-root.bvh. If using Blender manually, import BVH with scale 0.01 and source frame rate, then inspect the result in metres. The file contains an armature and animation only. Confirm orientation, action range, bone names and scale before retargeting.

## Apply to a game character

1. Duplicate the character or test in a blank scene. Compare hip height, local forward direction, arm rest pose, shoulder hierarchy and ankle orientation. Map the source to your target rig and compensate for rest-pose differences. Add a T-pose calibration where required.
2. Review the motion on the actual character. Pin supporting feet and palms, remove toe or knee intersections, and adjust the root to the exact ledge or vault dimensions. Bake on the target rig if needed.
3. In Unity, inspect the imported animation preview. Validate the Humanoid mapping if compatible. Otherwise retarget to the character's skeleton in Blender and test a matching Generic rig. Do not assume an avatar can be copied between unrelated hierarchies.
4. Choose who drives displacement. If the animation drives movement, test root motion in isolation. For controller-driven traversal, use the in-place version and provide the forward motion through the controller. Check for doubled movement, heading and landing height.
5. Trim start and end handles. Loop only repeatable movements after matching the pose and velocity at the seam. Use one-shots for vaults, jumps and recoveries. Verify transitions, controller collision, contact timing and root displacement during play.

A successful Blender round trip demonstrates a readable animated skeleton. It leaves character-specific retargeting and game integration to be verified.
