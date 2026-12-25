# Demos

Reproducible outputs generated directly from [`showcase.json`](showcase.json) (and [`../examples/walk.json`](../examples/walk.json) for the skeleton reference still). All videos are H.264 `yuv420p` at `640×360`, `30 fps`, re-encoded with `libx264 -crf 27 -preset slow` to keep the repository lightweight (**~4.5 MB** total across this folder).

## Interactive Browser Demo

Open [`index.html`](index.html) locally in any WebGL 2 browser (no server or internet connection required), or deploy this `demos/` directory to GitHub Pages using [`.github/workflows/pages.yml`](../.github/workflows/pages.yml).

## Included Movements

| Movement | Screenshot | Video (4 s, 640×360, 30 fps) | Sample BVH (root motion, 120 f) |
| --- | --- | --- | --- |
| Running (`sprint`) | [sprint.jpg](images/sprint.jpg) | [sprint.mp4](videos/sprint.mp4) | [01-sprint-root.bvh](bvh/01-sprint-root.bvh) |
| Precision jump (`precision-jump`) | [precision-jump.jpg](images/precision-jump.jpg) | [precision-jump.mp4](videos/precision-jump.mp4) | [02-precision-jump-root.bvh](bvh/02-precision-jump-root.bvh) |
| Speed vault (`speed-vault`) | [speed-vault.jpg](images/speed-vault.jpg) | [speed-vault.mp4](videos/speed-vault.mp4) | [03-speed-vault-root.bvh](bvh/03-speed-vault-root.bvh) |
| Wall climb (`wall-climb`) | [wall-climb.jpg](images/wall-climb.jpg) | [wall-climb.mp4](videos/wall-climb.mp4) | [04-wall-climb-root.bvh](bvh/04-wall-climb-root.bvh) |
| Slide (`slide`) | [slide.jpg](images/slide.jpg) | [slide.mp4](videos/slide.mp4) | [05-slide-root.bvh](bvh/05-slide-root.bvh) |
| Landing roll (`landing-roll`) | [landing-roll.jpg](images/landing-roll.jpg) | [landing-roll.mp4](videos/landing-roll.mp4) | [06-landing-roll-root.bvh](bvh/06-landing-roll-root.bvh) |

Full 24-second concatenated showcase: [videos/reel.mp4](videos/reel.mp4) (720 frames, verified with `ffprobe`).  
Walk cycle with skeleton & motion trail overlay: [images/walk-skeleton.jpg](images/walk-skeleton.jpg).

## Reproduce Locally

```sh
python scripts/director.py demos/showcase.json ../demos-web --width 1280 --fps 30 --stills
python scripts/director.py demos/showcase.json ../demos-video --width 640 --fps 30 --video
python scripts/director.py demos/showcase.json ../demos-bvh --mode mocap --view three-quarter --width 640 --fps 30 --bvh root --validate-bvh
python scripts/director.py examples/walk.json ../demos-walk --width 1280 --fps 30 --stills --show-skeleton
```
