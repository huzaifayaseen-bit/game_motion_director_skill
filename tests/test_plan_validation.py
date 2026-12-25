"""Lightweight unit tests for plan JSON validation, CLI flags, moves.json sync, and offline HTML build."""
from __future__ import annotations

import json
import re
import subprocess
import sys
import tempfile
import unittest
from argparse import Namespace
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import director  # noqa: E402


def _make_args(plan_path: Path, **overrides) -> Namespace:
    defaults = {
        "plan": plan_path,
        "mode": None,
        "view": None,
        "width": None,
        "fps": None,
        "only": None,
        "show_skeleton": False,
    }
    defaults.update(overrides)
    return Namespace(**defaults)


class PlanValidationTests(unittest.TestCase):
    def test_all_example_plans_are_valid(self) -> None:
        examples = sorted((ROOT / "examples").glob("*.json"))
        self.assertGreaterEqual(len(examples), 6)
        for path in examples:
            with self.subTest(plan=path.name):
                conf = director.load(_make_args(path))
                self.assertEqual(conf["height"], conf["width"] * 9 // 16)
                self.assertGreater(len(conf["clips"]), 0)

    def test_moves_spec_matches_motion_mjs(self) -> None:
        spec = director.load_spec()
        motion_src = (ROOT / "engine/motion.mjs").read_text(encoding="utf-8")
        spec_ids = {m["id"] for m in spec["moves"]}
        for mid in spec_ids:
            self.assertIn(f"'{mid}':", motion_src, f"Move {mid} missing from motion.mjs")

    def test_invalid_inputs_rejected(self) -> None:
        base = {
            "title": "Test",
            "mode": "mocap",
            "view": "side",
            "fps": 30,
            "width": 640,
            "clips": [{"id": "walk", "seconds": 5}],
        }
        cases = [
            ({**base, "title": "   "}, "empty title"),
            ({**base, "mode": "invalid"}, "unknown mode"),
            ({**base, "view": "orbit-bad"}, "unknown view"),
            ({**base, "width": 700}, "unsupported width"),
            ({**base, "fps": True}, "bool fps"),
            ({**base, "fps": 29}, "unsupported fps"),
            ({**base, "clips": []}, "empty clips"),
            ({**base, "clips": [{"id": "../evil", "seconds": 5}]}, "traversal move id"),
            ({**base, "clips": [{"id": "walk", "seconds": 3}]}, "too short"),
            ({**base, "clips": [{"id": "walk", "seconds": 11}]}, "too long"),
            ({**base, "clips": [{"id": "walk", "seconds": True}]}, "bool seconds"),
            ({**base, "params": {"speed": 99}}, "param out of range"),
            ({**base, "params": {"unknown": 1}}, "unknown param"),
            ({**base, "clips": [{"id": "walk", "seconds": 5, "keyframes": [{"t": 0}, {"t": 5}]}]}, "keyframes on builtin"),
            ({**base, "clips": [{"id": "custom", "seconds": 5, "keyframes": [{"t": 0}]}]}, "too few keyframes"),
            ({**base, "clips": [{"id": "custom", "seconds": 5, "keyframes": [{"t": 0}, {"t": 6}]}]}, "keyframe t out of bounds"),
        ]
        with tempfile.TemporaryDirectory() as td:
            for idx, (payload, desc) in enumerate(cases):
                with self.subTest(case=desc):
                    p = Path(td) / f"bad-{idx}.json"
                    p.write_text(json.dumps(payload), encoding="utf-8")
                    with self.assertRaises(ValueError):
                        director.load(_make_args(p))

    def test_nan_param_rejected(self) -> None:
        with self.assertRaises(ValueError):
            director.validate_params({"speed": float("nan")}, "test")
        with self.assertRaises(ValueError):
            director.validate_params({"speed": float("inf")}, "test")
        with self.assertRaises(ValueError):
            director.validate_params({"speed": True}, "test")

    def test_only_filter_works_and_rejects_missing(self) -> None:
        plan = ROOT / "examples/courier.json"
        conf = director.load(_make_args(plan, only="speed-vault"))
        self.assertEqual([c["id"] for c in conf["clips"]], ["speed-vault"])
        with self.assertRaises(ValueError):
            director.load(_make_args(plan, only="walk"))

    def test_build_offline_preview_preserves_three_license_and_escapes_script(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            out = Path(td) / "preview-out"
            out.mkdir()
            plan_path = Path(td) / "plan.json"
            plan_path.write_text(json.dumps({
                "title": "Test </script><script>alert(1)</script>",
                "mode": "mocap",
                "view": "side",
                "fps": 30,
                "width": 640,
                "clips": [{"id": "walk", "seconds": 4}],
            }), encoding="utf-8")
            conf = director.load(_make_args(plan_path))
            html_path = director.build(conf, out)
            html = html_path.read_text(encoding="utf-8")
            self.assertIn("Three.js r170", html)
            self.assertIn("Copyright © 2010-2024 three.js authors", html)
            self.assertNotIn("https://", re.sub(r"<!--.*?-->", "", html, flags=re.S))
            self.assertNotIn("</script><script>alert(1)", html)
            self.assertIn("\\u003c/script>", html)
            self.assertTrue((out / "plan.json").is_file())

    def test_cli_refuses_output_inside_repo(self) -> None:
        inside = ROOT / "tmp-should-fail"
        proc = subprocess.run(
            [sys.executable, str(ROOT / "scripts/director.py"), str(ROOT / "examples/walk.json"), str(inside)],
            capture_output=True,
            text=True,
        )
        self.assertNotEqual(proc.returncode, 0)
        self.assertFalse(inside.exists())

    def test_cli_version_and_validate_plan(self) -> None:
        v = subprocess.run(
            [sys.executable, str(ROOT / "scripts/director.py"), "--version"],
            capture_output=True,
            text=True,
            check=True,
        )
        self.assertIn(director.VERSION, v.stdout)
        ok = subprocess.run(
            [sys.executable, str(ROOT / "scripts/director.py"), str(ROOT / "examples/courier.json"), "--validate-plan"],
            capture_output=True,
            text=True,
            check=True,
        )
        data = json.loads(ok.stdout)
        self.assertEqual(data["status"], "ok")
        self.assertEqual(data["clips"], 8)


if __name__ == "__main__":
    unittest.main()
