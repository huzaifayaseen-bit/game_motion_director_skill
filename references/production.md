# Rendering and checks

## Local setup

The browser preview embeds Three.js, the project JSON, all motion functions and the controls. Build it with Python or open an already-built HTML file locally in a WebGL 2 browser. No CDN, model download or Node.js build is required for preview. Avoid chat attachment viewers that disable JavaScript.

Batch export uses Playwright. Install only missing dependencies in a project environment. Activate the environment or call its Python executable directly.

```sh
python -m venv ../motion-env
# Windows PowerShell
../motion-env/Scripts/python.exe -m pip install playwright
../motion-env/Scripts/python.exe -m playwright install chromium
# macOS or Linux
../motion-env/bin/python -m pip install playwright
../motion-env/bin/python -m playwright install chromium
```

Use the appropriate operating-system pair. Invoke `scripts/director.py` with that same interpreter. If Chrome or Edge is already installed, pass its executable with `--browser` or set `GMD_BROWSER` instead of downloading a browser. Check `ffmpeg -version`, `ffprobe -version` and the availability of the `libx264` encoder for MP4. Use `--software` only for a trusted local scene on a machine where default WebGL fails. Software rendering can take significantly longer. If the host cannot install software, deliver the interactive HTML and explain the missing export step.

## Available arguments

| Argument | Effect |
| --- | --- |
| `plan.json output-folder` | Required positional paths. Writes preview.html and plan.json. Reusing a folder replaces files with matching names. |
| `--mode gameplay`, `--mode reference`, `--mode mocap` | Set one pass. Use distinct output folders for each. |
| `--view` | `three-quarter`, `side`, `left-side`, `front`, `back`, `top`, or `free` (interactive orbit). Gameplay uses its own moving camera. |
| `--only ID` | Keep matching entries present in the source plan. |
| `--width N` | 320, 480, 640, 768, 960, 1024, 1280, 1600, 1920, 2560 or 3840. Height follows 16:9. |
| `--fps N` | 12, 15, 24, 25, 30, 48, 50 or 60 samples per second. |
| `--validate-plan` | Validate JSON schema, move IDs, `params`, and `keyframes` without launching a browser. |
| `--check` | Launch browser and sample every pose. Write `report.json`. |
| `--stills` | Also write JPGs at about −0.65, −0.26, 0, +0.28 and +0.60 seconds from each center. |
| `--bvh root`, `--bvh in-place`, `--bvh both` | Sample the rig once per frame and write separate BVH files. |
| `--validate-bvh` | Validate every exported BVH via `scripts/validate_bvh.py`. |
| `--show-skeleton` | Enable the 19-joint skeleton overlay by default in generated previews. |
| `--video` | Sample clean canvas frames and encode individual H.264 clips. Concatenate matching multi-clip passes without re-encoding. |
| `--browser PATH`, `--software` | Browser executable override and optional software WebGL backend. |

## Review and troubleshooting

Read report.json. All indices are zero-based. Confirm that the frame count equals seconds times fps. The studio extent is the greatest absolute normalized projected coordinate of sampled joints. Values near 1 need a wider camera. Joint centers do not include clothing or mesh thickness. The moving game camera has no numeric extent check. Inspect the actual frames.

Minimum sampled joint height and maximum joint travel per frame help locate issues. A small negative height can indicate a toe or hand below the floor. Compare fast steps at the same FPS. Inspect locally with frame stepping. A numerical pass cannot certify anatomy, contact or tracker quality.

Raise the camera distance for cropping. Change studio angle for occlusion. Adjust the target trajectory or the obstacle for contact errors. For a missing browser, install the matching Playwright browser or pass a working executable. For a black frame, check WebGL 2, browser console errors and that all rig values are finite. Use a smaller draft before attempting high resolution. Keep the full output if generating a smaller review copy.
