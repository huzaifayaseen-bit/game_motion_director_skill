"""Unit tests for scripts/validate_bvh.py parser and validation rules."""
from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import validate_bvh as vbvh  # noqa: E402

SAMPLE_SIMPLE_BVH = """HIERARCHY
ROOT Hips
{
  OFFSET 0 0 0
  CHANNELS 6 Xposition Yposition Zposition Zrotation Xrotation Yrotation
  JOINT Spine
  {
    OFFSET 0 18 0
    CHANNELS 3 Zrotation Xrotation Yrotation
    End Site
    {
      OFFSET 0 20 0
    }
  }
}
MOTION
Frames: 3
Frame Time: 0.0333333333
0 93 0 0 0 0 0 0 0
5 94 0 0 0 0 2 0 0
10 93 0 0 0 0 4 0 0
"""


class BvhValidatorTests(unittest.TestCase):
    def test_valid_simple_bvh_passes_without_strict_rig(self) -> None:
        parsed = vbvh.parse_bvh(SAMPLE_SIMPLE_BVH)
        report = vbvh.validate_bvh_data(
            parsed,
            expected_frames=3,
            expected_fps=30,
            in_place=False,
            strict_rig=False,
        )
        self.assertEqual(report["status"], "pass")
        self.assertEqual(report["jointCount"], 2)
        self.assertEqual(report["channelCount"], 9)
        self.assertAlmostEqual(report["rootDisplacementXcm"], 10.0)
        self.assertLess(report["maxBoneLengthErrorCm"], 1e-4)

    def test_in_place_assertion_flags_moving_root(self) -> None:
        parsed = vbvh.parse_bvh(SAMPLE_SIMPLE_BVH)
        report = vbvh.validate_bvh_data(parsed, in_place=True, strict_rig=False)
        self.assertEqual(report["status"], "fail")
        self.assertTrue(any("In-place" in e for e in report["errors"]))

    def test_strict_rig_flags_wrong_joint_names(self) -> None:
        parsed = vbvh.parse_bvh(SAMPLE_SIMPLE_BVH)
        report = vbvh.validate_bvh_data(parsed, strict_rig=True)
        self.assertEqual(report["status"], "fail")
        self.assertTrue(any("hierarchy mismatch" in e for e in report["errors"]))

    def test_frame_count_mismatch_fails(self) -> None:
        bad = SAMPLE_SIMPLE_BVH.replace("Frames: 3", "Frames: 5")
        parsed = vbvh.parse_bvh(bad)
        report = vbvh.validate_bvh_data(parsed, strict_rig=False)
        self.assertEqual(report["status"], "fail")

    def test_non_finite_value_raises(self) -> None:
        bad = SAMPLE_SIMPLE_BVH.replace("5 94 0", "NaN 94 0")
        with self.assertRaises(ValueError):
            vbvh.parse_bvh(bad)

    def test_malformed_header_raises(self) -> None:
        with self.assertRaises(ValueError):
            vbvh.parse_bvh("NOT_BVH\n")
        with self.assertRaises(ValueError):
            vbvh.parse_bvh("HIERARCHY\nROOT Hips\n{\nOFFSET 0 0 0\nMOTION\nFrames: 0\nFrame Time: 0.033\n")


if __name__ == "__main__":
    unittest.main()
