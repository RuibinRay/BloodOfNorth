import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cadence, stride, strikeTime, brace, thigh, shin, sole } from '../../src/entities/motion.js';
import { frameRoute, mapRegion, SEA_VIEW, REALM_VIEW, contains } from '../../src/ui/chart.js';

test('a planted boot travels backward at walking speed and the other foot swings through', () => {
  const speed = 1.4;
  const ankle = phase => {
    const p = {};
    stride(p, phase, speed, false, 1, 0);
    return -thigh * Math.sin(p.llx) - shin * Math.sin(p.llx + p.knL) - .094 * p.hry;
  };
  const velocity = (ankle(1.6) - ankle(1.4)) * cadence(speed, false) / .2;
  assert.ok(Math.abs(velocity + speed) < .03);
  assert.ok(ankle(5.5) > ankle(4));
});

test('strides stay finite and mirrored in walking, sprinting, reverse, strafing and crouching', () => {
  for (const speed of [.2, 1.4, 2.8, 5, 8]) for (const low of [true, false]) {
    for (const dir of [0, Math.PI / 2, Math.PI]) for (let i = 0; i < 80; i++) {
      const p = {};
      stride(p, Math.PI * i / 40, speed, low, Math.cos(dir), Math.sin(dir));
      assert.ok(Object.values(p).every(Number.isFinite));
      assert.ok(p.knL >= 0 && p.knR >= 0 && p.knL < 2.9 && p.knR < 2.9);
      if (!i) assert.ok(p.knL < p.knR || speed < .5 || low);
    }
  }
});

test('weapon curves reach the authored contact key on the damage frame and recover monotonically', () => {
  for (const [name, contact] of Object.entries({ atk1: .37, atk2: .37, atk3: .39, slam: .46, thrust: .37, shove: .47 })) {
    for (const hit of [.35, .4, .45, .5]) {
      assert.equal(strikeTime(name, hit, hit), contact);
      let last = -1;
      for (let i = 0; i <= 100; i++) {
        const t = strikeTime(name, i / 100, hit);
        assert.ok(t >= last && t <= 1); last = t;
      }
      assert.equal(last, 1);
    }
  }
});

test('the leading sole meets flat ground when the heavy strike lands', () => {
  const p = { hx: .04, hry: 0, by: .03, hy: -.2 };
  stride(p, 0, 0, false, 1, 0);
  brace(p, 1, 1, 1, false);
  const projected = thigh * Math.cos(p.llx) + shin * Math.cos(p.llx + p.knL);
  const clearance = .94 + p.hy - projected * Math.cos(p.llz) - sole;
  assert.ok(Math.abs(clearance) < .01);
  assert.equal(p.by, 0);
});

test('map focuses the correct region and frames both ends when possible', () => {
  const town = { x: 1299, z: 702, half: 300 };
  assert.equal(mapRegion(town, town), 'town');
  assert.equal(mapRegion({ x: 0, z: 0 }, town), 'valley');
  assert.equal(mapRegion({ x: 0, z: 600 }), 'sea');
  assert.equal(mapRegion({ x: -1200, z: 1440 }), 'realm');
  const ship = { x: -80, z: 550 }, port = { x: 120, z: 770 };
  for (const area of [SEA_VIEW, REALM_VIEW]) {
    const frame = frameRoute(area, ship, port);
    assert.ok(contains(frame, ship) && contains(frame, port));
    assert.ok(frame.w < area.w);
  }
});
