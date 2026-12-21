import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Inventory, Quests } from '../../src/systems/systems.js';

function kit(guided = true) {
  const state = { inventory: { arrow: 2 }, quests: {
    side: { status: 'active', step: 0 }, story: { status: 'active', step: 0, finds: ['bow'] },
  } };
  const g = { guided, state, events: { emit() {} } };
  g.quests = new Quests(g, { side: { kind: 'side', steps: [{}] }, story: { kind: 'main', steps: [{}] } });
  return { bag: new Inventory(g, {}), ...state.quests };
}

test('existing stacks and older discoveries record new quantities exactly once per pickup', () => {
  const { bag, story, side } = kit();
  bag.add('arrow', 3, true);
  bag.add('arrow', 4, true);
  assert.deepEqual(story.finds, ['bow', 'arrow']);
  assert.deepEqual(story.gained, { arrow: 7 });
  assert.equal(bag.count('arrow'), 9);
  assert.equal(side.gained, undefined);
});

test('the journal counts only what was available and spent during the chapter', () => {
  const { bag, story } = kit();
  bag.remove('arrow', 1, true);
  bag.remove('arrow', 5, true);
  assert.equal(bag.remove('arrow', 1, true), false);
  assert.deepEqual(story.spent, { arrow: 2 });
  story.status = 'done';
  bag.add('arrow', 3, true);
  assert.equal(story.gained, undefined);
});

test('ordinary inventory actions leave guided records alone', () => {
  const { bag, story } = kit(false);
  bag.add('arrow', 1, true);
  bag.remove('arrow', 1, true);
  assert.deepEqual(story, { status: 'active', step: 0, finds: ['bow'] });
});
