"""Opt-in Playwright browser and FFmpeg integration tests.

Run manually with:
    GMD_RUN_INTEGRATION=1 python -m unittest tests/test_integration_optional.py -v
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RUN_INTEGRATION = os.environ.get("GMD_RUN_INTEGRATION") == "1"


@unittest.skipUnless(RUN_INTEGRATION, "Set GMD_RUN_INTEGRATION=1 to run browser/FFmpeg integration tests")
class OptionalIntegrationTests(unittest.TestCase):
    def test_browser_check_and_bvh_export(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            out = Path(td) / "browser-out"
            cmd = [
                sys.executable, str(ROOT / "scripts/director.py"),
                str(ROOT / "examples/vault.json"), str(out),
                "--width", "640", "--fps", "30", "--check", "--stills", "--bvh", "both", "--validate-bvh",
            ]
            subprocess.run(cmd, check=True)
            report = json.loads((out / "report.json").read_text(encoding="utf-8"))
            self.assertEqual(report["fps"], 30)
            self.assertEqual(report["width"], 640)
            self.assertEqual(report["height"], 360)
            self.assertEqual(len(report["clips"]), 1)
            self.assertTrue((out / "01-speed-vault-root.bvh").is_file())
            self.assertTrue((out / "01-speed-vault-ip.bvh").is_file())
            self.assertTrue((out / "01-speed-vault-2.jpg").is_file())

    @unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "FFmpeg/ffprobe not on PATH")
    def test_ffmpeg_video_render_and_ffprobe_verify(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            out = Path(td) / "video-out"
            cmd = [
                sys.executable, str(ROOT / "scripts/director.py"),
                str(ROOT / "examples/walk.json"), str(out),
                "--width", "640", "--fps", "30", "--video",
            ]
            subprocess.run(cmd, check=True)
            mp4 = out / "01-walk.mp4"
            self.assertTrue(mp4.is_file() and mp4.stat().st_size > 1024)
            report = json.loads((out / "report.json").read_text(encoding="utf-8"))
            self.assertEqual(report["clips"][0]["video"]["codec_name"], "h264")


if __name__ == "__main__":
    unittest.main()
