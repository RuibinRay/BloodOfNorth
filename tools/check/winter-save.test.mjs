import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readSave, writeSave, SAVE_VERSION } from '../../src/core/save.js';

function slot(t, step, venison, flags = {}) {
  const data = { v: 1, at: 123, meta: {}, state: { quests: { q_white: { step, count: 0 } }, inventory: { venison }, flags } };
  const stored = new Map([['botn.save.campaign', JSON.stringify(data)]]);
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: k => stored.get(k), setItem: (k, v) => stored.set(k, v),
  } });
  t.after(() => { if (old) Object.defineProperty(globalThis, 'localStorage', old); else delete globalThis.localStorage; });
  return { data, stored };
}

for (const [name, step, meat, next, freed] of [
  ['gathering', 1, 0, 1], ['harvest', 4, 0, 4], ['before feeding', 5, 3, 5],
  ['already fed', 5, 2, 7], ['freed during animation', 5, 2, 5, true],
  ['return after rescue', 6, 2, 5, true], ['cook', 7, 2, 8], ['sleep', 8, 1, 9], ['completed', 9, 1, 10],
]) test('old winter save: ' + name, t => {
  const { data, stored } = slot(t, step, meat, step === 5 && freed ? { wolfFreed: true } : {});
  const save = readSave('campaign');
  assert.equal(save.state.quests.q_white.step, next);
  assert.equal(save.state.inventory.venison, meat);
  assert.equal(!!save.state.flags.wolfFreed, !!freed);
  assert.deepEqual(JSON.parse(stored.get('botn.save.campaign')), data);
  assert.equal(writeSave('slot1', save.state, save.meta), true);
  const roundTrip = readSave('slot1');
  assert.equal(roundTrip.v, SAVE_VERSION);
  assert.deepEqual(roundTrip.state, save.state);
});

test('unrelated saves are unchanged and future versions stay unreadable', t => {
  const { data, stored } = slot(t, 0, 0);
  data.state.quests = { q_morning: { step: 1 } };
  stored.set('botn.save.slot1', JSON.stringify(data));
  assert.deepEqual(readSave('slot1').state, data.state);
  stored.set('botn.save.slot1', JSON.stringify({ ...data, v: SAVE_VERSION + 1 }));
  assert.equal(readSave('slot1'), null);
});
