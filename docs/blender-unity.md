# Blender & Unity Workflows

> **Status notice:** BVH exports are generated and structurally validated with `scripts/validate_bvh.py`. The Blender conversion script (`scripts/bvh_to_fbx.py`) was updated for safer CLI handling and **has not been executed end-to-end in Blender on this host**. Unity Avatar import and retargeting must be verified on your own target rig.

## Exported BVH Specification

- **Joint count:** 19 joints (depth-first pre-order):
  `Hips`, `Spine`, `Chest`, `Neck`, `Head`, `LeftArm`, `LeftForeArm`, `LeftHand`, `RightArm`, `RightForeArm`, `RightHand`, `LeftUpLeg`, `LeftLeg`, `LeftFoot`, `LeftToeBase`, `RightUpLeg`, `RightLeg`, `RightFoot`, `RightToeBase`
- **Units:** Centimetres (converted from the internal metre rig on export)
- **Coordinate frame:** `+Y` up, `+X` forward travel, `+Z` anatomical right
- **Channels:** Root `Hips` has `Xposition Yposition Zposition Zrotation Xrotation Yrotation`; child joints have `Zrotation Xrotation Yrotation` (degrees)
- **Root variants:**
  - `root` (`--bvh root`): retains forward `X` travel rebased to `0` on frame 0 (recommended for checking obstacle distances or root-motion controllers)
  - `in-place` (`--bvh in-place`): locks root `X` to `0` while keeping height, rotation, and lateral sway (for controller-driven movement)

## Export and Validate BVH

```sh
python scripts/director.py examples/courier.json ../courier-bvh --mode mocap --fps 60 --bvh both --validate-bvh
```

Or validate any single BVH directly:

```sh
python scripts/validate_bvh.py ../courier-bvh/02-speed-vault-root.bvh --expected-frames 360 --expected-fps 60 --root-motion
python scripts/validate_bvh.py ../courier-bvh/02-speed-vault-ip.bvh --expected-frames 360 --expected-fps 60 --in-place
```

You can also export directly from the interactive browser preview via **Save BVH ↓**.

## Convert BVH to Skeleton-Only FBX in Blender

```sh
blender --background --factory-startup --python-exit-code 1 \
  --python scripts/bvh_to_fbx.py -- \
  ../courier-bvh/02-speed-vault-root.bvh ../exports/SpeedVault.fbx
```

Pass `--overwrite` to allow replacing an existing destination FBX.

What the script does:
1. Opens a fresh empty Blender scene.
2. Imports the BVH at `global_scale=0.01` (converting centimetres back to metres), `axis_forward='-Z'`, `axis_up='Y'`, `rotate_mode='QUATERNION'`.
3. Validates that the armature exists, has animation data, and contains finite bone matrices at start, midpoint, and end frames.
4. Exports a baked armature-only FBX (`add_leaf_bones=False`, `bake_anim_step=1`, `bake_anim_simplify_factor=0.0`).
5. Re-opens the FBX in a clean blank scene and verifies armature count, bone count, and animation frame span.

### Manual Blender Import

If importing manually in Blender GUI: **File → Import → Motion Capture (.bvh)** with `Scale = 0.01`, `Forward = -Z`, `Up = Y`, and match your scene FPS to the clip FPS.

## Unity Import Checklist

1. Import the `.fbx` file into your Unity project under `Assets/Animations/`.
2. In the **Model** tab, verify scale (expect ~1.7 m total mannequin height in metres) and check orientation (`+Z` forward conversion during FBX import).
3. In the **Rig** tab:
   - Try **Generic** first to verify the raw 19-joint clip plays identically to the preview.
   - If mapping to **Humanoid**, inspect every bone assignment carefully in **Configure…** — the procedural rig has no shoulders/clavicles, metacarpals, or spine twist bones, so verify arms/hips T-pose alignment manually.
4. In the **Animation** tab:
   - Trim approach/recovery handles before using a clip inside an Animator Controller.
   - Enable **Loop Time** only for cyclic actions (`walk`, `sprint`) after verifying seam pose & velocity. Keep vaults, jumps, climbs, slides, and rolls as one-shots.
   - For **root-motion** clips, test **Bake Into Pose** settings carefully to avoid doubled forward displacement.
   - For **in-place** clips, drive horizontal displacement through your CharacterController / Rigidbody and synchronize animation speed.
5. Verify hand/palm placement, toe ground clearance, and obstacle height alignment on your actual game character mesh.
