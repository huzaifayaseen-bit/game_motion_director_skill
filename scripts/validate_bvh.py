"""Validate Biovision Hierarchy (BVH) exports for structure, timing, and motion quality.

Uses only the Python standard library. Can be imported as a module or run as a CLI:
    python scripts/validate_bvh.py path/to/clip.bvh --expected-frames 180 --expected-fps 30
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path
from typing import Any

EXPECTED_JOINTS = [
    "Hips",
    "Spine",
    "Chest",
    "Neck",
    "Head",
    "LeftArm",
    "LeftForeArm",
    "LeftHand",
    "RightArm",
    "RightForeArm",
    "RightHand",
    "LeftUpLeg",
    "LeftLeg",
    "LeftFoot",
    "LeftToeBase",
    "RightUpLeg",
    "RightLeg",
    "RightFoot",
    "RightToeBase",
]


def _mat3_mul(a: list[list[float]], b: list[list[float]]) -> list[list[float]]:
    return [
        [sum(a[i][k] * b[k][j] for k in range(3)) for j in range(3)]
        for i in range(3)
    ]


def _mat3_vec(m: list[list[float]], v: tuple[float, float, float]) -> tuple[float, float, float]:
    return (
        m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
        m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
        m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
    )


def _rot_axis(axis: str, deg: float) -> list[list[float]]:
    rad = math.radians(deg)
    c, s = math.cos(rad), math.sin(rad)
    if axis == "X":
        return [[1.0, 0.0, 0.0], [0.0, c, -s], [0.0, s, c]]
    if axis == "Y":
        return [[c, 0.0, s], [0.0, 1.0, 0.0], [-s, 0.0, c]]
    if axis == "Z":
        return [[c, -s, 0.0], [s, c, 0.0], [0.0, 0.0, 1.0]]
    raise ValueError(f"Unsupported rotation axis: {axis}")


def parse_bvh(text: str) -> dict[str, Any]:
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    if not lines or lines[0] != "HIERARCHY":
        raise ValueError("BVH must start with HIERARCHY")
    if "MOTION" not in lines:
        raise ValueError("BVH missing MOTION section")
    motion_idx = lines.index("MOTION")

    joints: list[dict[str, Any]] = []
    stack: list[int] = []
    in_end_site = False
    end_site_parent: int | None = None
    channel_count = 0

    i = 1
    while i < motion_idx:
        tok = lines[i]
        if tok.startswith(("ROOT ", "JOINT ")):
            parts = tok.split()
            if len(parts) != 2:
                raise ValueError(f"Malformed joint header: {tok}")
            parent = stack[-1] if stack else None
            joint_idx = len(joints)
            joints.append({
                "name": parts[1],
                "parent": parent,
                "offset": None,
                "channels": [],
                "end_site": None,
                "is_root": tok.startswith("ROOT "),
            })
            if i + 1 >= motion_idx or lines[i + 1] != "{":
                raise ValueError(f"Missing '{{' after {tok}")
            stack.append(joint_idx)
            i += 2
            continue
        if tok == "End Site":
            if not stack:
                raise ValueError("End Site outside joint block")
            if i + 1 >= motion_idx or lines[i + 1] != "{":
                raise ValueError("Missing '{' after End Site")
            in_end_site = True
            end_site_parent = stack[-1]
            i += 2
            continue
        if tok.startswith("OFFSET "):
            vals = tok.split()[1:]
            if len(vals) != 3:
                raise ValueError(f"OFFSET must have 3 values: {tok}")
            vec = tuple(float(v) for v in vals)
            if not all(math.isfinite(v) for v in vec):
                raise ValueError(f"Non-finite OFFSET: {tok}")
            if in_end_site and end_site_parent is not None:
                joints[end_site_parent]["end_site"] = vec
            elif stack:
                joints[stack[-1]]["offset"] = vec
            else:
                raise ValueError("OFFSET outside joint block")
            i += 1
            continue
        if tok.startswith("CHANNELS "):
            parts = tok.split()
            if len(parts) < 3:
                raise ValueError(f"Malformed CHANNELS line: {tok}")
            n = int(parts[1])
            chans = parts[2:]
            if len(chans) != n:
                raise ValueError(f"CHANNELS count mismatch: expected {n}, got {len(chans)}")
            if not stack:
                raise ValueError("CHANNELS outside joint block")
            joints[stack[-1]]["channels"] = chans
            channel_count += n
            i += 1
            continue
        if tok == "}":
            if in_end_site:
                in_end_site = False
                end_site_parent = None
            elif stack:
                stack.pop()
            else:
                raise ValueError("Unexpected '}'")
            i += 1
            continue
        raise ValueError(f"Unexpected token in HIERARCHY: {tok}")

    if stack or in_end_site:
        raise ValueError("Unclosed brace in HIERARCHY")
    if not joints:
        raise ValueError("No joints defined in HIERARCHY")
    if sum(1 for j in joints if j["is_root"]) != 1:
        raise ValueError("BVH must contain exactly one ROOT joint")
    for j in joints:
        if j["offset"] is None:
            raise ValueError(f"Joint {j['name']} missing OFFSET")

    if motion_idx + 2 >= len(lines):
        raise ValueError("Incomplete MOTION header")
    frames_tok = lines[motion_idx + 1]
    ft_tok = lines[motion_idx + 2]
    if not frames_tok.startswith("Frames:"):
        raise ValueError(f"Expected 'Frames:', got: {frames_tok}")
    if not ft_tok.startswith("Frame Time:"):
        raise ValueError(f"Expected 'Frame Time:', got: {ft_tok}")
    declared_frames = int(frames_tok.split(":", 1)[1].strip())
    frame_time = float(ft_tok.split(":", 1)[1].strip())
    if not math.isfinite(frame_time) or frame_time <= 0:
        raise ValueError(f"Invalid Frame Time: {frame_time}")

    raw_rows = lines[motion_idx + 3:]
    frames: list[list[float]] = []
    for idx, row in enumerate(raw_rows):
        vals = [float(x) for x in row.split()]
        if len(vals) != channel_count:
            raise ValueError(
                f"Frame {idx} has {len(vals)} values, expected {channel_count}"
            )
        if not all(math.isfinite(v) for v in vals):
            raise ValueError(f"Non-finite value on frame {idx}")
        frames.append(vals)

    return {
        "joints": joints,
        "channel_count": channel_count,
        "declared_frames": declared_frames,
        "frame_time": frame_time,
        "frames": frames,
    }


def validate_bvh_data(
    parsed: dict[str, Any],
    *,
    expected_frames: int | None = None,
    expected_fps: float | None = None,
    in_place: bool | None = None,
    strict_rig: bool = True,
) -> dict[str, Any]:
    errors: list[str] = []
    warnings: list[str] = []

    joints = parsed["joints"]
    frames = parsed["frames"]
    declared = parsed["declared_frames"]
    ft = parsed["frame_time"]
    fps = 1.0 / ft
    names = [j["name"] for j in joints]

    if declared != len(frames):
        errors.append(f"Frame count mismatch: header declares {declared}, found {len(frames)} rows")
    if expected_frames is not None and len(frames) != expected_frames:
        errors.append(f"Expected {expected_frames} frames, found {len(frames)}")
    if expected_fps is not None and abs(ft - (1.0 / expected_fps)) > 1e-5:
        errors.append(f"Expected Frame Time {1.0/expected_fps:.8f} ({expected_fps} fps), got {ft:.8f}")
    if strict_rig and names != EXPECTED_JOINTS:
        errors.append(f"Joint hierarchy mismatch: got {len(names)} joints ({names[:5]}...)")

    if not frames:
        errors.append("BVH contains zero motion frames")
        return {"status": "fail", "errors": errors, "warnings": warnings}

    # Check root-motion vs in-place behavior.
    root_xs = [row[0] for row in frames]
    root_zs = [row[2] for row in frames]
    max_abs_x = max(abs(x) for x in root_xs)
    disp_x_cm = root_xs[-1] - root_xs[0]
    disp_z_cm = root_zs[-1] - root_zs[0]
    if in_place is True and max_abs_x > 1e-2:
        errors.append(f"In-place BVH has horizontal X motion (max |X|={max_abs_x:.4f} cm)")
    if in_place is False and max_abs_x < 0.5:
        warnings.append(f"Root-motion BVH has near-zero X travel (max |X|={max_abs_x:.4f} cm)")

    # Forward kinematics bone-length consistency & joint height audit (in centimetres).
    rest_lens = [
        math.sqrt(sum(c * c for c in j["offset"])) for j in joints
    ]
    max_bone_err_cm = 0.0
    min_y_cm = float("inf")
    max_euler_delta_deg = 0.0
    max_delta_info = None

    # Precompute channel slices per joint.
    slices: list[tuple[int, list[str]]] = []
    cursor = 0
    for j in joints:
        chans = j["channels"]
        slices.append((cursor, chans))
        cursor += len(chans)

    for f_idx, row in enumerate(frames):
        world_pos: list[tuple[float, float, float]] = [(0.0, 0.0, 0.0)] * len(joints)
        world_rot: list[list[list[float]]] = [
            [[1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [0.0, 0.0, 1.0]]
        ] * len(joints)

        for j_idx, j in enumerate(joints):
            start, chans = slices[j_idx]
            pos = list(j["offset"])
            local_m = [[1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [0.0, 0.0, 1.0]]
            for c_off, cname in enumerate(chans):
                val = row[start + c_off]
                if cname == "Xposition":
                    pos[0] += val
                elif cname == "Yposition":
                    pos[1] += val
                elif cname == "Zposition":
                    pos[2] += val
                elif cname.endswith("rotation"):
                    local_m = _mat3_mul(local_m, _rot_axis(cname[0], val))

            p_idx = j["parent"]
            if p_idx is None:
                world_pos[j_idx] = (pos[0], pos[1], pos[2])
                world_rot[j_idx] = local_m
            else:
                rel = _mat3_vec(world_rot[p_idx], (pos[0], pos[1], pos[2]))
                wp = (
                    world_pos[p_idx][0] + rel[0],
                    world_pos[p_idx][1] + rel[1],
                    world_pos[p_idx][2] + rel[2],
                )
                world_pos[j_idx] = wp
                world_rot[j_idx] = _mat3_mul(world_rot[p_idx], local_m)
                seg_len = math.sqrt(sum((wp[a] - world_pos[p_idx][a]) ** 2 for a in range(3)))
                err = abs(seg_len - rest_lens[j_idx])
                if err > max_bone_err_cm:
                    max_bone_err_cm = err
            min_y_cm = min(min_y_cm, world_pos[j_idx][1])
            if j["end_site"] is not None:
                es = _mat3_vec(world_rot[j_idx], j["end_site"])
                min_y_cm = min(min_y_cm, world_pos[j_idx][1] + es[1])

        if f_idx > 0:
            prev = frames[f_idx - 1]
            for c in range(3, len(row)):
                d = abs(row[c] - prev[c])
                if d > max_euler_delta_deg:
                    max_euler_delta_deg = d
                    max_delta_info = {"frame": f_idx, "channelIndex": c, "deltaDeg": round(d, 2)}

    if max_bone_err_cm > 1e-2:
        errors.append(f"Bone-length drift detected in FK reconstruction: {max_bone_err_cm:.4f} cm")
    if min_y_cm < -2.0:
        warnings.append(f"Joint dips below ground plane: {min_y_cm:.2f} cm")
    if max_euler_delta_deg > 120.0:
        warnings.append(f"Large single-frame Euler delta: {max_euler_delta_deg:.2f}° ({max_delta_info})")

    status = "fail" if errors else ("warn" if warnings else "pass")
    return {
        "status": status,
        "jointCount": len(joints),
        "channelCount": parsed["channel_count"],
        "frames": len(frames),
        "fps": round(fps, 4),
        "frameTime": ft,
        "durationSeconds": round(len(frames) * ft, 4),
        "rootDisplacementXcm": round(disp_x_cm, 3),
        "rootDisplacementZcm": round(disp_z_cm, 3),
        "maxAbsRootXcm": round(max_abs_x, 3),
        "maxBoneLengthErrorCm": float(f"{max_bone_err_cm:.3e}"),
        "minJointHeightCm": round(min_y_cm, 3),
        "maxEulerDeltaDeg": round(max_euler_delta_deg, 2),
        "maxEulerDeltaInfo": max_delta_info,
        "errors": errors,
        "warnings": warnings,
    }


def validate_bvh_file(path: Path, **kwargs: Any) -> dict[str, Any]:
    text = path.read_text(encoding="utf-8")
    parsed = parse_bvh(text)
    report = validate_bvh_data(parsed, **kwargs)
    report["file"] = str(path.name)
    return report


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("bvh", type=Path, help="Path to a .bvh file to validate")
    ap.add_argument("--expected-frames", type=int)
    ap.add_argument("--expected-fps", type=float)
    ap.add_argument("--in-place", action="store_true", help="Assert horizontal X travel is zero")
    ap.add_argument("--root-motion", action="store_true", help="Warn if horizontal X travel is near zero")
    ap.add_argument("--allow-custom-rig", action="store_true", help="Skip 19-joint GMD name check")
    args = ap.parse_args()

    in_place_flag: bool | None = True if args.in_place else (False if args.root_motion else None)
    try:
        report = validate_bvh_file(
            args.bvh,
            expected_frames=args.expected_frames,
            expected_fps=args.expected_fps,
            in_place=in_place_flag,
            strict_rig=not args.allow_custom_rig,
        )
    except Exception as exc:
        print(json.dumps({"status": "fail", "file": str(args.bvh), "errors": [str(exc)]}, indent=2))
        return 1

    print(json.dumps(report, indent=2))
    return 1 if report["status"] == "fail" else 0


if __name__ == "__main__":
    sys.exit(main())
