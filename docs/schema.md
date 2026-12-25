# Plan JSON & Parameter Schema

Plans are UTF-8 JSON files (BOM tolerated). Validate any plan without launching a browser using:

```sh
python scripts/director.py path/to/plan.json --validate-plan
```

## Top-Level Fields

| Field | Type | Required | Allowed Values |
| --- | --- | --- | --- |
| `title` | string | Yes | Non-empty display title |
| `mode` | string | Yes | `"gameplay"`, `"reference"`, `"mocap"` |
| `view` | string | Yes | `"three-quarter"`, `"side"`, `"left-side"`, `"front"`, `"back"`, `"top"`, `"free"` |
| `fps` | integer | Yes | `12`, `15`, `24`, `25`, `30`, `48`, `50`, `60` |
| `width` | integer | Yes | `320`, `480`, `640`, `768`, `960`, `1024`, `1280`, `1600`, `1920`, `2560`, `3840` (`height = width * 9 // 16`) |
| `params` | object | No | Plan-wide movement overrides (inherited by every clip) |
| `clips` | array | Yes | Non-empty list of clip objects |

## Clip Object Fields

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `id` | string | Yes | One of `walk`, `sprint`, `speed-vault`, `kong-vault`, `precision-jump`, `wall-climb`, `ledge-pull`, `slide`, `landing-roll`, `custom` |
| `seconds` | integer | Yes | Whole seconds in `[4, 10]` |
| `label` | string | No | Optional display name shown in the UI selector |
| `params` | object | No | Clip-level overrides merged on top of plan `params` |
| `keyframes` | array | For `custom` only | At least 2 keyframe objects sorted by `t` |

## Movement Parameters (`params`)

| Parameter | Range | Default | Effect |
| --- | --- | --- | --- |
| `speed` | `[0.5, 1.6]` | `1.0` | Horizontal travel speed multiplier |
| `strideScale` | `[0.7, 1.3]` | `1.0` | Stride length multiplier (`walk` / `sprint`) |
| `jumpScale` | `[0.7, 1.3]` | `1.0` | Airborne time/arc multiplier (`precision-jump` / vaults) |
| `gravity` | `[5.0, 15.0]` | `9.81` | Gravitational acceleration in m/s² for airborne arcs |
| `leanOffset` | `[-0.25, 0.25]` | `0.0` | Forward torso lean offset in radians |
| `vaultHeight` | `[0.75, 1.10]` | `0.91` | Vault obstacle height in metres (syncs scene box & hand/leg clearance) |
| `obstacle` | enum | `null` | Obstacle layout for `custom` clips: `"none"`, `"vault"`, `"gap"`, `"wall"`, `"ledge"`, `"rail"`, `"drop"` |

## Custom Keyframe Format (`id: "custom"`)

Each keyframe specifies `t` in local clip seconds (`[0, seconds]`) and any subset of:

- Scalar fields: `x`, `y`, `z`, `lean`, `twist`, `roll`, `leftFootPitch`, `rightFootPitch`, `leftHandPitch`, `rightHandPitch`
- 3-vector fields (`[x, y, z]` in metres): `leftFoot`, `rightFoot`, `leftHand`, `rightHand`, `leftKneePole`, `rightKneePole`, `leftElbowPole`, `rightElbowPole`

Missing fields smoothly inherit defaults (neutral stance on ground, arms resting at sides). Values between keyframes use cubic smoothstep interpolation and are solved with the fixed-length two-link IK solver.

See [`../examples/custom-keyframe.json`](../examples/custom-keyframe.json) for a complete working example.
