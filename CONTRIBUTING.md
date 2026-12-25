# Contributing to Game Motion Director

Thank you for helping improve Game Motion Director. Contributions from indie game developers, technical artists, animators, and AI tooling engineers are welcome.

## Ground Rules

- Keep core preview generation **dependency-free** (Python 3.10+ standard library + bundled Three.js r170).
- Distinguish **synthetic procedural animation** from captured human motion capture in code comments, docs, and UI text.
- Preserve existing working move IDs and JSON plan compatibility unless making an explicitly planned breaking change.
- Do not commit large temporary render dumps, API keys, credentials, or third-party assets without compatible licensing and attribution.
- Do not invent metrics, benchmarks, or test results — only report checks you actually ran.

## Development Setup

```sh
git clone https://github.com/huzaifayaseen-bit/game_motion_director_skill.git
cd game_motion_director_skill
```

Core development needs only:

- Python 3.10+
- Node.js 20+ (for engine unit tests in `tests/test_engine.mjs`)

Optional tools for full rendering tests:

- Playwright + Chromium (or system Chrome/Edge via `--browser` / `GMD_BROWSER`)
- FFmpeg + ffprobe with `libx264`
- Blender 3.6+ / 4.x (for testing `scripts/bvh_to_fbx.py`)

## Running Tests

Run the lightweight test suite before opening a pull request:

```sh
python -m unittest discover -s tests -p "test_*.py" -v
node --test tests/test_engine.mjs
```

Browser and FFmpeg integration tests are opt-in and skip cleanly when optional tools are unavailable. See [`tests/README.md`](tests/README.md) for details.

## Adding or Improving a Movement

1. Update canonical metadata in `engine/moves.json` (ID, label, category, default duration, obstacle metadata).
2. Implement or update the deterministic `sample(id, t, mode, opts)` branch in `engine/motion.mjs`.
   - Maintain fixed bone lengths (solved through `reach()`).
   - Keep trajectories continuous across clip boundaries and free of NaN/Inf.
   - Check joint limits, ground clearance, and obstacle clearance.
3. Match props and camera framing in `engine/scene.mjs`.
4. Add or update unit test coverage in `tests/test_engine.mjs` and an example plan if helpful.
5. Inspect stills across contact frames from at least two views (`side` and `three-quarter`).

## Pull Request Process

1. Fork the repository and create a topic branch from `main`.
2. Keep pull requests focused on a single improvement or fix.
3. Update relevant documentation (`README.md`, `docs/`, `SKILL.md`, or `CHANGELOG.md`).
4. Run the lightweight tests and note which optional checks (browser, FFmpeg, Blender) you ran or could not run.
5. Complete the checklist in `.github/pull_request_template.md`.

## Reporting Bugs & Suggesting Features

Use the GitHub issue templates under `.github/ISSUE_TEMPLATE/`. For security vulnerabilities, follow [`SECURITY.md`](SECURITY.md) instead of opening a public issue.
