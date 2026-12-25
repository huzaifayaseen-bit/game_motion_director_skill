# Test Suite

Tests are split into **lightweight unit tests** (no browser, FFmpeg, or Blender required) and **opt-in integration tests**.

## Lightweight Tests (CI Default)

```sh
python -m unittest discover -s tests -p "test_*.py" -v
node --test tests/test_engine.mjs
```

| File | Coverage |
| --- | --- |
| `tests/test_plan_validation.py` | Plan JSON schema, invalid inputs, `bool`/`NaN` rejection, output path guard, `moves.json` sync with `engine/motion.mjs`, CLI flags, offline `preview.html` build & Three.js MIT license notice |
| `tests/test_bvh_validator.py` | BVH parser and validator checks (headers, frames, NaNs, FK bone-length consistency, root-motion vs in-place, malformed syntax) |
| `tests/test_engine.mjs` | All 9 built-in moves, `params` overrides, and `custom` keyframes at 30 and 60 FPS: hierarchy, bone lengths, determinism, numerical stability, BVH output, equivalent-branch `ZXY` Euler round-trip, COM, ground/head clearance, rotation continuity, contact checks |
| `tests/test_bvh_roundtrip.py` | Exports real BVH files from `engine/motion.mjs` via Node and validates every file with `scripts/validate_bvh.py` (skips if Node is absent) |

## Opt-In Browser & FFmpeg Integration Tests

Set `GMD_RUN_INTEGRATION=1` (requires `playwright` + Chromium or Chrome/Edge; FFmpeg test also requires `ffmpeg`/`ffprobe` on `PATH`):

```sh
# Linux / macOS
GMD_RUN_INTEGRATION=1 python -m unittest tests/test_integration_optional.py -v

# Windows PowerShell
$env:GMD_RUN_INTEGRATION="1"; python -m unittest tests/test_integration_optional.py -v
```

## Blender Integration Test (Not Automated in CI)

`scripts/bvh_to_fbx.py` requires an external Blender 3.6+/4.x installation:

```sh
blender --background --factory-startup --python-exit-code 1 \
  --python scripts/bvh_to_fbx.py -- \
  demos/bvh/03-speed-vault-root.bvh /tmp/speed-vault-test.fbx
```
