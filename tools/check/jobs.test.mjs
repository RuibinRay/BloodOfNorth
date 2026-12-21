import test from 'node:test';
import assert from 'node:assert/strict';
import { Quests } from '../../src/systems/systems.js';
import { ISLAND_JOBS } from '../../src/data/island_jobs.js';
import { ORDER } from '../../src/data/chapters.js';
import { QUESTS } from '../../src/data/act1.js';
import '../../src/data/act6.js';

for (const [id, job] of Object.entries(ISLAND_JOBS)) {
  test(job.title + ' preserves the chapter, resumes every step and rewards once', () => {
    const noop = () => {};
    const game = {
      state: { xp: 0, quests: { q_marsh: { status: 'active', step: 0, count: 0 } } },
      player: { pos: job.site }, story: { onStep: noop, onQuestDone: noop },
      ui: { questBanner: noop, refreshTracker: noop }, audio: { play: noop }, autosave: noop,
    };
    const q = new Quests(game, QUESTS);
    assert.ok(!ORDER.includes(id));
    q.start(id);
    assert.equal(q.tracked()[0].id, 'q_marsh');
    assert.equal(q.fieldList()[0].id, id);
    game.player.pos = { x: 0, z: 0 };
    assert.equal(q.fieldList()[0].id, 'q_marsh');
    game.player.pos = job.site;
    for (const step of job.steps) {
      game.state = JSON.parse(JSON.stringify(game.state));
      assert.equal(q.step(id), step);
      q.notify('event', step.key);
      q.notify('event', step.key);
    }
    q.start(id);
    assert.ok(q.isDone(id));
    assert.equal(game.state.xp, id === 's_site_fogbell' ? 35 : 25);
    assert.equal(q.fieldList()[0].id, 'q_marsh');
    assert.deepEqual(game.state.quests.q_marsh, { status: 'active', step: 0, count: 0 });
  });
}
for (const lang of ['zh', 'ja', 'es']) {
  test('all island jobs translated in ' + lang, async () => {
    const { default: table } = await import('../../src/i18n/' + lang + '/ui.js');
    for (const job of Object.values(ISLAND_JOBS)) {
      for (const key of [job.title, job.desc, ...job.steps.map(s => s.text)]) assert.ok(table[key], key);
    }
  });
}
