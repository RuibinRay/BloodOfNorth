import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../../src/world/world.js';
import { walkingPath, walkTarget } from '../../src/systems/trail.js';

const start = { x: 0, z: 0 }, goal = { x: 12, z: 0 };
const flat = () => { const world = new World(); world.groundAt = () => 0; return world; };

test('short walk ends within interaction distance without touching the speaker', () => {
  const world = flat();
  assert.deepEqual(walkingPath(world, start, goal, 1.65), [{ x: 10.35, z: 0 }]);
  assert.deepEqual(walkingPath(world, goal, goal, 1), []);
  assert.equal(walkingPath(world, start, { x: 82, z: 0 }, 1), null);
});

test('a rotated building and tree can be passed without collision', () => {
  const world = flat();
  world.addBox(5, 0, 1, 3, Math.PI / 6);
  world.addCircle(8, 0, 1.1);
  const path = walkingPath(world, start, goal, 1);
  assert.ok(path?.length > 1);
  let from = start;
  for (const to of path) {
    for (let i = 1; i <= 100; i++) {
      const pos = { x: from.x + (to.x - from.x) * i / 100, z: from.z + (to.z - from.z) * i / 100 };
      const before = { ...pos };
      world.resolve(pos, 0.3);
      assert.deepEqual(pos, before);
    }
    from = to;
  }
  assert.ok(Math.hypot(from.x - goal.x, from.z - goal.z) <= 1);
});

test('a deep channel, closed gate and sheer ledge stop assistance', () => {
  const world = flat();
  world.groundAt = (x) => x > 4 && x < 6 ? -2 : 0;
  assert.equal(walkingPath(world, start, goal, 1), null);
  world.groundAt = (x) => x > 5 ? 4 : 0;
  assert.equal(walkingPath(world, start, goal, 1), null);
  world.groundAt = () => 0;
  world.addBox(5, 0, 0.15, 45);
  assert.equal(walkingPath(world, start, goal, 1), null);
});

test('manual control for danger, combat, hidden markers, non-walking tasks and travel', () => {
  const g = { mode: 'play', settings: { objectiveMarkers: true }, player: { pos: start }, combat: {}, ravens: {} };
  const q = { id: 'q_morning', step: { type: 'talk', id: 'ylva' } };
  assert.ok(walkTarget(g, q, goal));
  for (const id of ['q_ashes', 'q_ice', 'q_pens', 'q_taken']) assert.ok(!walkTarget(g, { ...q, id }, goal));
  assert.ok(!walkTarget(g, { ...q, step: { type: 'kill' } }, goal));
  for (const [obj, prop] of [[g.combat, 'active'], [g.player, 'riding'], [g.ravens, 'eye'], [g.player, 'frozen']]) {
    obj[prop] = true; assert.ok(!walkTarget(g, q, goal)); obj[prop] = false;
  }
  g.settings.objectiveMarkers = false; assert.ok(!walkTarget(g, q, goal));
});

test('a guided event needs an enabled interaction at its marker and a safe approach', () => {
  const g = { mode: 'play', guided: true, settings: { objectiveMarkers: true }, player: { pos: start },
    combat: {}, ravens: {}, story: {}, world: { nearestInteractable: () => null } };
  const q = { id: 'q_hearth', step: { id: 'grubs', type: 'event' } };
  assert.ok(!walkTarget(g, q, goal));
  g.world.nearestInteractable = () => ({ ...goal, r: 2 });
  assert.ok(walkTarget(g, q, goal));
  g.story.stealthActive = true; assert.ok(!walkTarget(g, q, goal));
  g.story.stealthActive = false; g.guided = false; assert.ok(!walkTarget(g, q, goal));
});
