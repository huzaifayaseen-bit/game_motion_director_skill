## Summary

<!-- Describe what changed and why. -->

## Type of Change

- [ ] Bug fix
- [ ] New movement or animation improvement
- [ ] Preview UI / UX enhancement
- [ ] CLI / validation / export improvement
- [ ] Documentation / AI agent skill update
- [ ] Tests / CI

## Verification

Report only checks you actually ran:

- [ ] `python -m unittest discover -s tests -p "test_*.py" -v`
- [ ] `node --test tests/test_engine.mjs`
- [ ] Optional: Browser preview check (`--check` / manual WebGL 2 inspection)
- [ ] Optional: FFmpeg MP4 render (`--video`)
- [ ] Optional: Blender FBX round-trip (`scripts/bvh_to_fbx.py`)

### Notes / Visual Review

<!-- Paste relevant report.json metrics, screenshots, or known remaining warnings. -->

## Checklist

- [ ] Core preview generation remains dependency-free (Python stdlib + bundled Three.js r170).
- [ ] Synthetic procedural motion is not misrepresented as human motion capture.
- [ ] No large temporary renders, credentials, or unlicensed assets were added.
- [ ] Relevant docs (`README.md`, `docs/`, `SKILL.md`, `CHANGELOG.md`) are updated if behavior changed.
