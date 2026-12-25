"""Build an offline Three.js preview and optionally render video, stills, reports, and BVH."""
from __future__ import annotations

import argparse
import base64
import json
import math
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

VERSION = "0.1.0"
ROOT = Path(__file__).resolve().parents[1]
SAFE_ID_RE = re.compile(r"^[a-z0-9-]+$")
ALLOWED_OBSTACLES = ("none", "vault", "gap", "wall", "ledge", "rail", "drop")
PARAM_BOUNDS = {
    "speed": (0.5, 1.6),
    "strideScale": (0.7, 1.3),
    "jumpScale": (0.7, 1.3),
    "gravity": (5.0, 15.0),
    "leanOffset": (-0.25, 0.25),
    "vaultHeight": (0.75, 1.1),
}
VEC3_KEYS = ("leftFoot", "rightFoot", "leftHand", "rightHand", "leftKneePole", "rightKneePole", "leftElbowPole", "rightElbowPole")
SCALAR_KEYS = ("x", "y", "z", "lean", "twist", "roll", "leftFootPitch", "rightFootPitch", "leftHandPitch", "rightHandPitch")


def read(name: str) -> str:
    return (ROOT / name).read_text(encoding="utf-8")


def load_spec() -> dict[str, Any]:
    return json.loads(read("engine/moves.json"))


def is_real_number(val: Any) -> bool:
    return isinstance(val, (int, float)) and not isinstance(val, bool) and math.isfinite(val)


def validate_params(params: Any, context: str) -> dict[str, Any]:
    if not isinstance(params, dict):
        raise ValueError(f"{context}: params must be an object")
    clean: dict[str, Any] = {}
    for k, v in params.items():
        if k == "obstacle":
            if v not in ALLOWED_OBSTACLES:
                raise ValueError(f"{context}: unknown obstacle {v!r}; expected one of {ALLOWED_OBSTACLES}")
            clean[k] = v
        elif k in PARAM_BOUNDS:
            lo, hi = PARAM_BOUNDS[k]
            if not is_real_number(v) or v < lo or v > hi:
                raise ValueError(f"{context}: param {k!r} must be a finite number in [{lo}, {hi}]")
            clean[k] = float(v)
        else:
            raise ValueError(f"{context}: unknown param {k!r}")
    return clean


def validate_keyframes(kfs: Any, seconds: int, context: str) -> list[dict[str, Any]]:
    if not isinstance(kfs, list) or len(kfs) < 2:
        raise ValueError(f"{context}: custom clip requires at least 2 keyframes")
    clean: list[dict[str, Any]] = []
    for idx, kf in enumerate(kfs):
        if not isinstance(kf, dict):
            raise ValueError(f"{context}: keyframe {idx} must be an object")
        t = kf.get("t")
        if not is_real_number(t) or t < 0 or t > seconds:
            raise ValueError(f"{context}: keyframe {idx} 't' must be in [0, {seconds}]")
        entry: dict[str, Any] = {"t": float(t)}
        for k, v in kf.items():
            if k == "t":
                continue
            if k in SCALAR_KEYS:
                if not is_real_number(v):
                    raise ValueError(f"{context}: keyframe {idx} {k!r} must be a finite number")
                entry[k] = float(v)
            elif k in VEC3_KEYS:
                if not isinstance(v, list) or len(v) != 3 or not all(is_real_number(n) for n in v):
                    raise ValueError(f"{context}: keyframe {idx} {k!r} must be a 3-number array")
                entry[k] = [float(n) for n in v]
            else:
                raise ValueError(f"{context}: keyframe {idx} unknown key {k!r}")
        clean.append(entry)
    return sorted(clean, key=lambda item: item["t"])


def run(*cmd: Any) -> None:
    subprocess.run([str(s) for s in cmd], check=True)


def detect_browser() -> str | None:
    candidates: list[str] = []
    if sys.platform == "win32":
        pf = os.environ.get("ProgramFiles", r"C:\Program Files")
        pf86 = os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)")
        la = os.environ.get("LocalAppData", "")
        candidates += [
            os.path.join(pf, r"Google\Chrome\Application\chrome.exe"),
            os.path.join(pf86, r"Google\Chrome\Application\chrome.exe"),
            os.path.join(la, r"Google\Chrome\Application\chrome.exe"),
            os.path.join(pf, r"Microsoft\Edge\Application\msedge.exe"),
            os.path.join(pf86, r"Microsoft\Edge\Application\msedge.exe"),
        ]
    elif sys.platform == "darwin":
        candidates += [
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "/Applications/Chromium.app/Contents/MacOS/Chromium",
            "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
        ]
    else:
        for name in ("google-chrome", "chromium", "chromium-browser", "microsoft-edge"):
            found = shutil.which(name)
            if found:
                candidates.append(found)
    for c in candidates:
        if c and Path(c).is_file():
            return c
    return None


def load(args: argparse.Namespace) -> dict[str, Any]:
    spec = load_spec()
    supported_modes = tuple(spec["supportedModes"])
    supported_views = tuple(spec["supportedViews"])
    supported_widths = tuple(spec["supportedWidths"])
    supported_fps = tuple(spec["supportedFps"])
    allowed_moves = {m["id"] for m in spec["moves"]} | {"custom"}

    if not args.plan.is_file():
        raise FileNotFoundError(f"Plan file not found: {args.plan}")
    conf = json.loads(args.plan.read_text(encoding="utf-8-sig"))
    if not isinstance(conf, dict):
        raise ValueError("Plan JSON must be an object")

    for key in ("mode", "view", "width", "fps"):
        val = getattr(args, key)
        if val is not None:
            conf[key] = val

    if conf.get("mode") not in supported_modes:
        raise ValueError(f"Unknown mode {conf.get('mode')!r}; expected one of {supported_modes}")
    if conf.get("view") not in supported_views:
        raise ValueError(f"Unknown camera view {conf.get('view')!r}; expected one of {supported_views}")
    title = conf.get("title")
    if not isinstance(title, str) or not title.strip():
        raise ValueError("Supply a non-empty string title")

    w = conf.get("width")
    if type(w) is not int or w not in supported_widths:
        raise ValueError(f"Use a supported 16:9 width: {supported_widths}")
    conf["height"] = w * 9 // 16

    fps = conf.get("fps")
    if type(fps) is not int or fps not in supported_fps:
        raise ValueError(f"Unsupported frame rate {fps!r}; expected one of {supported_fps}")

    if "params" in conf and conf["params"] is not None:
        conf["params"] = validate_params(conf["params"], "plan")

    raw_clips = conf.get("clips")
    if not isinstance(raw_clips, list) or not raw_clips:
        raise ValueError("Plan must contain a non-empty 'clips' list")

    if args.only:
        raw_clips = [c for c in raw_clips if isinstance(c, dict) and c.get("id") == args.only]
        if not raw_clips:
            raise ValueError(f"Requested move {args.only!r} missing from plan")

    clean_clips: list[dict[str, Any]] = []
    for idx, c in enumerate(raw_clips):
        if not isinstance(c, dict):
            raise ValueError(f"Clip {idx} must be an object")
        cid = c.get("id")
        if not isinstance(cid, str) or not SAFE_ID_RE.match(cid) or cid not in allowed_moves:
            raise ValueError(f"Unknown move {cid!r}")
        secs = c.get("seconds")
        if type(secs) is not int or secs < 4 or secs > 10:
            raise ValueError(f"Clip {idx} ({cid}): use 4-10 whole seconds per move")
        entry: dict[str, Any] = {"id": cid, "seconds": secs}
        if "label" in c:
            if not isinstance(c["label"], str) or not c["label"].strip():
                raise ValueError(f"Clip {idx} ({cid}): label must be a non-empty string")
            entry["label"] = c["label"].strip()
        merged_params: dict[str, Any] = {}
        if "params" in conf and isinstance(conf["params"], dict):
            merged_params.update(conf["params"])
        if "params" in c and c["params"] is not None:
            merged_params.update(validate_params(c["params"], f"clip {idx} ({cid})"))
        if merged_params:
            entry["params"] = merged_params
        if cid == "custom":
            entry["keyframes"] = validate_keyframes(c.get("keyframes"), secs, f"clip {idx} (custom)")
        elif "keyframes" in c:
            raise ValueError(f"Clip {idx} ({cid}): keyframes are only supported on 'custom' clips")
        clean_clips.append(entry)

    conf["clips"] = clean_clips
    conf["showSkeleton"] = bool(getattr(args, "show_skeleton", False))
    return conf


def build(conf: dict[str, Any], out: Path) -> Path:
    page = read("templates/studio.html")
    js = "\n".join(read(f"engine/{f}.mjs") for f in ("motion", "scene", "player"))
    module = base64.b64encode((ROOT / "assets/three.module.min.js").read_bytes()).decode("ascii")
    cfg_json = json.dumps(conf, ensure_ascii=True).replace("<", "\\u003c")
    page = page.replace("@@THREE@@", module).replace("@@ENGINE@@", js).replace("@@CONFIG@@", cfg_json)
    page += "\n<!-- Three.js r170\n" + read("assets/THREE-LICENSE.txt") + "\n-->\n"
    dest = out / "preview.html"
    dest.write_text(page, encoding="utf-8")
    (out / "plan.json").write_text(json.dumps(conf, indent=2), encoding="utf-8")
    return dest


def verify(file: Path, n: int, cfg: dict[str, Any]) -> dict[str, Any]:
    raw = subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "v:0",
        "-show_entries", "stream=width,height,nb_frames,avg_frame_rate,codec_name,duration",
        "-of", "json", str(file),
    ])
    streams = json.loads(raw).get("streams", [])
    if not streams:
        raise RuntimeError(f"No video stream found in {file}")
    m = streams[0]
    nb = int(m["nb_frames"]) if m.get("nb_frames") not in (None, "N/A") else -1
    fps_num, fps_den = (int(x) for x in m["avg_frame_rate"].split("/"))
    actual_fps = fps_num / fps_den if fps_den else 0.0
    if (
        [nb, m["width"], m["height"], m["codec_name"]] != [n, cfg["width"], cfg["height"], "h264"]
        or abs(float(m["duration"]) - n / cfg["fps"]) > 0.002
        or abs(actual_fps - cfg["fps"]) > 0.01
    ):
        raise RuntimeError(f"Video metadata mismatch: {m}")
    return m


def _validate_bvh_export(path: Path, expected_frames: int, expected_fps: int, in_place: bool) -> dict[str, Any]:
    sys.path.insert(0, str(ROOT / "scripts"))
    import validate_bvh as vbvh  # local module in scripts/

    report = vbvh.validate_bvh_file(
        path,
        expected_frames=expected_frames,
        expected_fps=expected_fps,
        in_place=in_place,
        strict_rig=True,
    )
    if report["status"] == "fail":
        raise RuntimeError(f"BVH validation failed for {path.name}: {report['errors']}")
    return report


def render(args: argparse.Namespace, conf: dict[str, Any], dest: Path, out: Path) -> None:
    try:
        from playwright.sync_api import sync_playwright
    except ModuleNotFoundError as exc:
        raise RuntimeError(
            "Playwright is required for headless rendering/checks. Install it in a venv:\n"
            "  python -m pip install playwright\n"
            "  python -m playwright install chromium\n"
            "Or pass --browser PATH pointing to an installed Chrome/Edge/Chromium binary."
        ) from exc

    ff = ["ffmpeg", "-loglevel", "error", "-y"]
    if args.video and not all(shutil.which(p) for p in ("ffmpeg", "ffprobe")):
        raise RuntimeError("Add ffmpeg and ffprobe (with libx264) to PATH for --video export.")

    exe = args.browser or os.environ.get("GMD_BROWSER")
    with sync_playwright() as pw:
        opts: dict[str, Any] = {"headless": True}
        if exe:
            resolved = Path(exe).resolve()
            if not resolved.is_file():
                raise FileNotFoundError(f"Browser executable not found: {resolved}")
            opts["executable_path"] = str(resolved)
        if args.software:
            opts["args"] = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
        try:
            browser = pw.chromium.launch(**opts)
        except Exception as launch_err:
            fallback = None if exe else detect_browser()
            if fallback:
                print(f"Using system browser: {fallback}", flush=True)
                opts["executable_path"] = fallback
                browser = pw.chromium.launch(**opts)
            else:
                raise RuntimeError(
                    "Could not launch Chromium. Run 'python -m playwright install chromium' "
                    "or pass --browser PATH to Chrome/Edge/Chromium."
                ) from launch_err

        try:
            page = browser.new_page()
            errors: list[str] = []
            page.on("pageerror", lambda e: errors.append(str(e)[:320]))
            page.goto(dest.as_uri() + "?batch", wait_until="load")
            if errors:
                raise RuntimeError(errors[0])
            page.wait_for_function("window.director !== undefined", timeout=45000)
            fps = conf["fps"]

            def grab(k: int) -> bytes:
                data = page.evaluate("i=>director.image(i)", k)
                if errors or not data:
                    raise RuntimeError(errors or "No frame returned by canvas")
                return base64.b64decode(data)

            offset = 0
            files: list[Path] = []
            report: list[dict[str, Any]] = []
            for j, clip in enumerate(conf["clips"]):
                n = clip["seconds"] * fps
                name = f"{j+1:02d}-" + clip["id"]
                print(name, n, "frames", flush=True)
                audit = page.evaluate("i=>director.audit(i)", j)
                print(audit, flush=True)
                row: dict[str, Any] = dict(clip, startFrame=offset, frames=n, check=audit)
                if audit["extent"] is not None and audit["extent"] >= 0.98:
                    print("Check framing near screen edge", flush=True)
                if args.stills:
                    for i, dt in enumerate((-0.65, -0.26, 0, 0.28, 0.6)):
                        k = offset + n // 2 + round(dt * fps)
                        (out / f"{name}-{i}.jpg").write_bytes(grab(k))
                if args.bvh:
                    bvh_reports: dict[str, Any] = {}
                    for ip in ([False, True] if args.bvh == "both" else [args.bvh == "in-place"]):
                        suffix = "-ip" if ip else "-root"
                        data = page.evaluate("a=>director.bvh(...a)", [j, ip])
                        if "NaN" in data or "Infinity" in data or f"Frames: {n}\n" not in data:
                            raise RuntimeError(f"Invalid BVH generated for {name}")
                        bvh_path = out / f"{name}{suffix}.bvh"
                        bvh_path.write_text(data, encoding="ascii")
                        if args.validate_bvh:
                            bvh_reports[suffix.lstrip("-")] = _validate_bvh_export(bvh_path, n, fps, ip)
                    if bvh_reports:
                        row["bvhValidation"] = bvh_reports
                if args.video:
                    target = out / f"{name}.mp4"
                    cmd = ff + [
                        "-f", "image2pipe", "-framerate", str(fps), "-c:v", "mjpeg", "-i", "-",
                        "-an", "-c:v", "libx264", "-preset", "fast", "-crf", "17",
                        "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(target),
                    ]
                    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
                    assert proc.stdin is not None
                    try:
                        for i in range(n):
                            proc.stdin.write(grab(offset + i))
                    finally:
                        proc.stdin.close()
                        if proc.wait() != 0:
                            raise RuntimeError(f"Video encoder failed for {target.name}")
                    row["video"] = verify(target, n, conf)
                    files.append(target)
                offset += n
                report.append(row)
        finally:
            browser.close()

    if len(files) > 1:
        manifest = out / "clips.txt"
        manifest.write_text("".join(f"file '{f.name}'\n" for f in files), encoding="ascii")
        run(*ff, "-f", "concat", "-safe", "1", "-i", manifest, "-c", "copy", "-movflags", "+faststart", out / "reel.mp4")
        verify(out / "reel.mp4", offset, conf)
    summary = {
        "version": VERSION,
        "mode": conf["mode"],
        "view": conf["view"],
        "width": conf["width"],
        "height": conf["height"],
        "fps": fps,
        "clips": report,
    }
    (out / "report.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")


def build_parser() -> argparse.ArgumentParser:
    spec = load_spec()
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--version", action="version", version=f"game-motion-director {VERSION}")
    ap.add_argument("plan", type=Path, help="Path to a plan JSON file")
    ap.add_argument("output", type=Path, nargs="?", help="Output directory outside the repository root")
    ap.add_argument("--mode", choices=spec["supportedModes"])
    ap.add_argument("--view", choices=spec["supportedViews"])
    ap.add_argument("--only", help="Filter plan clips to a single move ID")
    ap.add_argument("--width", type=int, choices=spec["supportedWidths"])
    ap.add_argument("--fps", type=int, choices=spec["supportedFps"])
    ap.add_argument("--browser", help="Path to Chrome, Edge, or Chromium executable")
    ap.add_argument("--video", action="store_true", help="Encode H.264 MP4 clips and reel.mp4")
    ap.add_argument("--stills", action="store_true", help="Save five key-frame JPG stills per clip")
    ap.add_argument("--software", action="store_true", help="Enable SwiftShader software WebGL")
    ap.add_argument("--check", action="store_true", help="Run browser pose audit and write report.json")
    ap.add_argument("--show-skeleton", action="store_true", help="Enable skeleton overlay by default in preview")
    ap.add_argument("--bvh", choices=("root", "in-place", "both"), help="Export BVH files")
    ap.add_argument("--validate-bvh", action="store_true", help="Validate exported BVH files via validate_bvh.py")
    ap.add_argument("--validate-plan", action="store_true", help="Validate the plan JSON and exit without building")
    return ap


def main() -> int:
    ap = build_parser()
    args = ap.parse_args()
    conf = load(args)
    if args.validate_plan:
        print(json.dumps({"status": "ok", "title": conf["title"], "mode": conf["mode"], "fps": conf["fps"], "width": conf["width"], "height": conf["height"], "clips": len(conf["clips"])}, indent=2))
        return 0
    if args.output is None:
        ap.error("output directory is required unless --validate-plan is specified")
    out = args.output.resolve()
    if out == ROOT or ROOT in out.parents:
        raise ValueError("Choose an output folder outside the installed skill")
    out.mkdir(parents=True, exist_ok=True)
    dest = build(conf, out)
    print(dest, flush=True)
    if args.video or args.bvh or args.stills or args.check:
        render(args, conf, dest, out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
