import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as T from '../assets/three.module.min.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const movesSpec = JSON.parse(fs.readFileSync(path.join(ROOT, 'engine/moves.json'), 'utf8'));
const motionSource = fs.readFileSync(path.join(ROOT, 'engine/motion.mjs'), 'utf8');

function createEngine() {
  return new Function(
    'T',
    `${motionSource}\nreturn { moves, MOVE_IDS, rig, hips, spine, chest, neck, head, limbs, restLengths, sample, bvh, auditClip, computeCOM, checkJointLimits, unwrapZXY, mergeParams };`
  )(T);
}

const BUILTIN_MOVES = movesSpec.moves.map(m => m.id);
const EXPECTED_JOINTS = movesSpec.skeleton.joints;

test('skeleton hierarchy matches moves.json (19 joints, fixed pre-order)', () => {
  const E = createEngine();
  assert.equal(E.rig.length, 19);
  const visited = [];
  (function walk(node) {
    visited.push(node.name);
    for (const child of node.kids) walk(child);
  })(E.hips);
  assert.deepEqual(visited, EXPECTED_JOINTS);
  assert.equal(E.hips.parent, null);
  assert.equal(E.limbs.length, 2);
});

test('move IDs match engine/moves.json specification', () => {
  const E = createEngine();
  const engineBuiltins = E.MOVE_IDS.filter(id => id !== 'custom');
  assert.deepEqual(engineBuiltins.sort(), [...BUILTIN_MOVES].sort());
  assert.ok(E.MOVE_IDS.includes('custom'));
});

test('all built-in moves are deterministic, finite, and keep fixed bone lengths at 30 and 60 FPS', () => {
  const E = createEngine();
  for (const fps of [30, 60]) {
    for (const id of BUILTIN_MOVES) {
      const clip = { id, seconds: 6 };
      const res = E.auditClip(clip, 'mocap', fps, null);
      assert.equal(res.frames, 6 * fps, `${id}@${fps} frame count`);
      assert.ok(res.maxBoneLengthError < 1e-6, `${id}@${fps} bone drift ${res.maxBoneLengthError}`);
      assert.ok(res.minJointHeight >= -0.01, `${id}@${fps} joint below floor: ${res.minJointHeight}`);
      assert.ok(Number.isFinite(res.maxJointStep) && res.maxJointStep < 0.5, `${id}@${fps} joint step ${res.maxJointStep}`);
      assert.ok(Number.isFinite(res.maxAngleDeltaDeg) && res.maxAngleDeltaDeg < 90, `${id}@${fps} angle jump ${res.maxAngleDeltaDeg}`);

      // Determinism check: sampling the exact same timestamp twice returns identical transforms.
      E.sample(id, 0.25, 'mocap', clip);
      const snap1 = E.rig.map(b => [...b.p.toArray(), ...b.q.toArray()]);
      E.sample(id, -1.7, 'gameplay', clip);
      E.sample(id, 0.25, 'mocap', clip);
      const snap2 = E.rig.map(b => [...b.p.toArray(), ...b.q.toArray()]);
      assert.deepEqual(snap1, snap2, `${id}@${fps} determinism`);
    }
  }
});

test('landing-roll clears floor with head and avoids extreme arm flips', () => {
  const E = createEngine();
  const res = E.auditClip({ id: 'landing-roll', seconds: 6 }, 'mocap', 30, null);
  assert.ok(res.minHeadHeight >= 0.20, `landing-roll head too low: ${res.minHeadHeight}`);
  assert.ok(res.maxAngleDeltaDeg <= 65, `landing-roll rotation jump too high: ${res.maxAngleDeltaDeg}`);
  assert.equal(res.status, 'pass');
});

test('all built-in moves pass strict motion checks in mocap and gameplay modes at 30 FPS', () => {
  const E = createEngine();
  for (const mode of ['mocap', 'gameplay']) {
    for (const id of BUILTIN_MOVES) {
      const res = E.auditClip({ id, seconds: 6 }, mode, 30, null);
      assert.equal(res.status, 'pass', `${id}[${mode}] warnings: ${res.warnings.join('; ')}`);
    }
  }
});

test('wall-climb and ledge-pull stay free of wall penetration and sharp flips', () => {
  const E = createEngine();
  for (const id of ['wall-climb', 'ledge-pull']) {
    const res = E.auditClip({ id, seconds: 6 }, 'mocap', 30, null);
    assert.ok(!res.warnings.some(w => w.includes('penetrates wall')), `${id}: ${res.warnings}`);
    assert.ok(res.maxAngleDeltaDeg < 50, `${id} angle jump: ${res.maxAngleDeltaDeg}`);
  }
});

test('parameter overrides adjust travel speed, jump arc, and vault clearance', () => {
  const E = createEngine();
  const base = E.auditClip({ id: 'precision-jump', seconds: 6 }, 'gameplay', 30, null);
  const fast = E.auditClip({ id: 'precision-jump', seconds: 6, params: { speed: 1.4, jumpScale: 1.25 } }, 'gameplay', 30, null);
  assert.ok(fast.rootDisplacementX > base.rootDisplacementX * 1.25, 'speed multiplier increases travel');

  // Verify vaultHeight parameter raises the hand support peak accordingly.
  const lowV = E.sample('speed-vault', -0.22, 'mocap', { params: { vaultHeight: 0.80 } });
  const hiV = E.sample('speed-vault', -0.22, 'mocap', { params: { vaultHeight: 1.05 } });
  assert.ok(hiV.py > lowV.py + 0.15, 'vaultHeight raises support height');
});

test('custom keyframe clip interpolates cleanly and preserves bone lengths', () => {
  const E = createEngine();
  const plan = JSON.parse(fs.readFileSync(path.join(ROOT, 'examples/custom-keyframe.json'), 'utf8'));
  const clip = plan.clips[0];
  const res = E.auditClip(clip, plan.mode, plan.fps, null);
  assert.equal(res.status, 'pass', `custom warnings: ${res.warnings.join('; ')}`);
  assert.equal(res.frames, clip.seconds * plan.fps);
  assert.ok(Math.abs(res.rootDisplacementX - 0.3) < 1e-4);
  assert.ok(res.maxBoneLengthError < 1e-6);
});

test('computeCOM stays finite and sits above ground during locomotion', () => {
  const E = createEngine();
  for (const id of ['walk', 'sprint']) {
    E.sample(id, 0, 'gameplay', { id, seconds: 6 });
    const com = E.computeCOM();
    assert.ok([com.x, com.y, com.z].every(Number.isFinite));
    assert.ok(com.y > 0.7 && com.y < 1.25, `${id} COM.y=${com.y}`);
  }
});

test('unwrapZXY equivalent branch produces identical 3D rotation matrices', () => {
  const E = createEngine();
  const sampleEuler = new T.Euler(1.15, -0.7, 0.42, 'ZXY');
  const qOrig = new T.Quaternion().setFromEuler(sampleEuler);
  const unwrapped = E.unwrapZXY(sampleEuler, [180 + 24, 180 - 65, 180 - 40]);
  const qCheck = new T.Quaternion().setFromEuler(
    new T.Euler(
      unwrapped[1] * Math.PI / 180,
      unwrapped[2] * Math.PI / 180,
      unwrapped[0] * Math.PI / 180,
      'ZXY'
    )
  );
  assert.ok(qOrig.angleTo(qCheck) < 1e-6, 'Equivalent Euler branch preserves orientation');
});

test('BVH export structure, frame counts, root-motion vs in-place behavior', () => {
  const E = createEngine();
  const clip = { id: 'speed-vault', seconds: 5 };
  const rootBvh = E.bvh(clip, 'mocap', 30, false);
  const ipBvh = E.bvh(clip, 'mocap', 30, true);

  for (const text of [rootBvh, ipBvh]) {
    assert.ok(text.startsWith('HIERARCHY\n'));
    assert.ok(text.includes('MOTION\nFrames: 150\nFrame Time: 0.0333333333\n'));
    assert.ok(!text.includes('NaN') && !text.includes('Infinity'));
    const jointNames = [...text.matchAll(/(?:ROOT|JOINT)\s+(\S+)/g)].map(m => m[1]);
    assert.deepEqual(jointNames, EXPECTED_JOINTS);
    const dataLines = text.trim().split('\n').slice(text.trim().split('\n').indexOf('MOTION') + 3);
    assert.equal(dataLines.length, 150);
    assert.equal(dataLines[0].trim().split(/\s+/).length, 3 + 19 * 3);
  }

  const getRootXs = text => {
    const lines = text.trim().split('\n');
    return lines.slice(lines.indexOf('MOTION') + 3).map(l => Number(l.trim().split(/\s+/)[0]));
  };
  const rootXs = getRootXs(rootBvh);
  const ipXs = getRootXs(ipBvh);
  assert.equal(rootXs[0], 0);
  assert.ok(Math.max(...rootXs.map(Math.abs)) > 100, 'root BVH retains forward X travel in cm');
  assert.ok(Math.max(...ipXs.map(Math.abs)) < 1e-5, 'in-place BVH locks X to zero');
});
