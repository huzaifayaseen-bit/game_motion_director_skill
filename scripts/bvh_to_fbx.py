"""Convert a Game Motion Director BVH file into a skeleton-only FBX via Blender.

Run inside a fresh background Blender process (Blender 3.6+/4.x):
    blender --background --factory-startup --python-exit-code 1 \\
        --python scripts/bvh_to_fbx.py -- input.bvh output.fbx [--overwrite]

Note: Verify Blender version and Unity/engine import settings in your own environment.
"""
import argparse
import math
import sys
from pathlib import Path

import bpy


def parse_args(argv: list[str]) -> argparse.Namespace:
    if "--" not in argv:
        raise ValueError("Pass input and output paths after '--': -- input.bvh output.fbx")
    after = argv[argv.index("--") + 1 :]
    ap = argparse.ArgumentParser(prog="bvh_to_fbx.py")
    ap.add_argument("input", type=Path, help="Existing input .bvh file")
    ap.add_argument("output", type=Path, help="Destination .fbx file")
    ap.add_argument("--overwrite", action="store_true", help="Allow overwriting an existing FBX file")
    return ap.parse_args(after)


def main() -> None:
    if not bpy.app.background:
        raise RuntimeError("Run inside a separate background Blender process; this script resets to an empty scene.")

    args = parse_args(sys.argv)
    src = args.input.resolve()
    dst = args.output.resolve()
    if src.suffix.lower() != ".bvh" or not src.is_file():
        raise ValueError(f"Supply an existing .bvh input file: {src}")
    if dst.suffix.lower() != ".fbx":
        raise ValueError(f"Output path must end with .fbx: {dst}")
    if dst.exists() and not args.overwrite:
        raise FileExistsError(f"Output already exists (pass --overwrite to replace): {dst}")
    dst.parent.mkdir(parents=True, exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_anim.bvh(
        filepath=str(src),
        global_scale=0.01,
        axis_forward="-Z",
        axis_up="Y",
        update_scene_fps=True,
        update_scene_duration=True,
        rotate_mode="QUATERNION",
    )
    obj = bpy.context.object
    scene = bpy.context.scene
    if obj is None or obj.type != "ARMATURE" or not obj.animation_data or not obj.animation_data.action:
        raise RuntimeError("BVH import did not produce an animated armature.")

    bone_count = len(obj.pose.bones)
    start, end = map(round, obj.animation_data.action.frame_range)
    scene.frame_start = start
    scene.frame_end = end
    for frame in (start, (start + end) // 2, end):
        scene.frame_set(frame)
        if not all(math.isfinite(v) for bone in obj.pose.bones for row in bone.matrix for v in row):
            raise ValueError(f"Non-finite bone matrix detected on frame {frame}.")
    scene.frame_set(start)

    result = bpy.ops.export_scene.fbx(
        filepath=str(dst),
        use_selection=False,
        object_types={"ARMATURE"},
        add_leaf_bones=False,
        axis_forward="-Z",
        axis_up="Y",
        apply_unit_scale=True,
        apply_scale_options="FBX_SCALE_UNITS",
        bake_anim=True,
        bake_anim_use_nla_strips=False,
        bake_anim_use_all_actions=False,
        bake_anim_use_all_bones=True,
        bake_anim_step=1,
        bake_anim_simplify_factor=0.0,
    )
    if "FINISHED" not in result or not dst.is_file() or not dst.stat().st_size:
        raise RuntimeError("FBX export failed.")

    # Round-trip sanity check inside a clean blank scene.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(dst), use_anim=True, anim_offset=0)
    armatures = [o for o in bpy.context.scene.objects if o.type == "ARMATURE"]
    if len(armatures) != 1 or len(armatures[0].pose.bones) != bone_count:
        raise RuntimeError("FBX re-import bone count mismatch.")
    if not armatures[0].animation_data or not armatures[0].animation_data.action:
        raise RuntimeError("FBX re-import is missing animation data.")
    re_start, re_end = armatures[0].animation_data.action.frame_range
    if abs((re_end - re_start) - (end - start)) > 1.1:
        raise RuntimeError(f"Unexpected FBX animation duration: {re_start}..{re_end} vs {start}..{end}")
    print(f"Re-imported {dst.name} with {bone_count} bones and {end - start + 1} sampled frames.")


if __name__ == "__main__":
    main()
