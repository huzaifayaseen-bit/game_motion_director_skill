"""Cross-runtime round-trip test: generate BVHs from engine/motion.mjs via Node and validate in Python."""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import validate_bvh as vbvh  # noqa: E402


@unittest.skipUnless(shutil.which("node"), "Node.js not installed")
class BvhRoundTripTests(unittest.TestCase):
    def test_all_builtin_moves_export_valid_root_and_inplace_bvh(self) -> None:
        spec = json.loads((ROOT / "engine/moves.json").read_text(encoding="utf-8"))
        move_ids = [m["id"] for m in spec["moves"]]

        with tempfile.TemporaryDirectory() as td:
            out_dir = Path(td)
            driver = out_dir / "export.mjs"
            three_url = (ROOT / "assets/three.module.min.js").resolve().as_uri()
            motion_path = json.dumps(str(ROOT / "engine/motion.mjs"))
            out_json = json.dumps(str(out_dir))
            ids_json = json.dumps(move_ids)
            driver.write_text(
                f"""import fs from 'node:fs';
import path from 'node:path';
import * as T from {json.dumps(three_url)};
const src = fs.readFileSync({motion_path}, 'utf8');
const E = new Function('T', src + '\\nreturn {{ bvh }};')(T);
for (const id of {ids_json}) {{
  for (const ip of [false, true]) {{
    const text = E.bvh({{ id, seconds: 4 }}, 'mocap', 30, ip);
    fs.writeFileSync(path.join({out_json}, `${{id}}-${{ip ? 'ip' : 'root'}}.bvh`), text, 'ascii');
  }}
}}
""",
                encoding="utf-8",
            )
            subprocess.run(["node", str(driver)], check=True)

            for mid in move_ids:
                for ip in (False, True):
                    bvh_path = out_dir / f"{mid}-{'ip' if ip else 'root'}.bvh"
                    with self.subTest(move=mid, in_place=ip):
                        report = vbvh.validate_bvh_file(
                            bvh_path,
                            expected_frames=120,
                            expected_fps=30,
                            in_place=ip,
                            strict_rig=True,
                        )
                        self.assertNotEqual(report["status"], "fail", report["errors"])
                        self.assertEqual(report["jointCount"], 19)
                        self.assertLess(report["maxBoneLengthErrorCm"], 1e-2)


if __name__ == "__main__":
    unittest.main()
