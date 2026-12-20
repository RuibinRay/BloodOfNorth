// Only run by tools/campaign.mjs on the local development server in a throwaway profile.
import { ORDER } from '../../src/data/chapters.js';
import { ART } from '../../src/data/art.js';
import { readSave } from '../../src/core/save.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const assert = (ok, message) => { if (!ok) throw new Error(message); };
for (let i = 0; i < 400 && !window.__game?.debug; i++) await wait(100);
const g = window.__game, d = g.debug, q = g.quests;
d.manual(true);
const el = (s) => document.querySelector(s);
const snap = (name) => new Promise((resolve) => { window.__snapDone = resolve; window.__snap(name); });
const open = () => el('#menu-buttons button').click();
const play = () => el('#follow-story').click();
const saved = () => readSave('campaign').state;
const key = (code, held) => g.input.simulate(code, held);

export async function opening() {
  open();
  assert(!el('[data-chapter="q_wood"]') && el('.roads button:enabled').dataset.chapter === ORDER[0], 'future chapters must be locked');
  await wait(500); await snap('campaign');
  play(); await d.run(6);
  assert(g.guided && q.at('q_morning', 'ylva'), 'campaign did not begin');
  await d.tap('KeyN');
  key('KeyW', true); await d.run(0.75);
  assert(g.player.walking && g.player.speed > 1 && g.player.speed < 1.8, 'walk pace');
  key('ShiftLeft', true); await d.run(0.6);
  assert(g.player.sprinting && g.player.speed > 4, 'sprint override');
  key('ShiftLeft', false); await d.run(0.6);
  assert(g.player.walking && g.player.speed < 1.8, 'return to walk');
  key('KeyW', false); await d.tap('KeyN');
  // Place the player by each speaker, then use the ordinary interact and conversation controls.
  const speak = async (npc) => {
    await d.near(npc); await d.use(); await d.run(0.35); await d.talkThrough(); await d.run(0.6);
  };
  await speak('ylva');
  assert(saved().quests.q_morning.step === 1, 'mother dialogue did not save');
  await speak('ragnar');
  assert(q.at('q_wood', 'chop'), 'father dialogue did not unlock chapter 2');
  const mk = g.story.markerFor(q.step('q_wood'));
  await d.use(mk.x, mk.z + 1);
  assert(g.mode === 'activity', 'woodcutting was not available');
  for (let f = 0; f < 1800 && g.activity; f++) {
    const a = g.activity, [lo, hi] = a.zone(), pos = 0.5 + 0.5 * Math.sin(a.t);
    key('KeyE', !a.swinging && pos > lo + 0.035 && pos < hi - 0.035);
    g.frame(1 / 60, false);
  }
  key('KeyE', false); await d.run(1);
  assert(q.at('q_wood', 'talk') && g.inventory.count('firewood') === 10, 'five logs');
  await speak('ragnar');
  assert(q.at('q_hunt', 'follow'), 'hunt did not unlock');
  await d.tap('KeyJ');
  el('[data-chapter="q_wood"]').click();
  assert(el('.finds img')?.src.endsWith('firewood.webp'), 'earned firewood missing');
  await wait(350); await snap('woodcutting');
  assert(!readSave('auto'), 'campaign touched ordinary autosave');
  return 'walk, sprint, two speakers, five logs, firewood, chapter 3';
}

export async function resume() {
  open(); play(); await d.run(0.6);
  assert(g.guided && q.at('q_hunt', 'follow') && g.inventory.count('firewood') === 10, 'failed to resume hunt');
  g.saveGame('slot1');
  return 'restored inventory and current objective on a fresh page';
}

export async function jump() {
  const before = JSON.stringify(saved());
  g.startAt('q_lesson'); await d.run(0.4); g.autosave();
  assert(!g.guided && readSave('auto').state.quests.q_lesson && before === JSON.stringify(saved()), 'chapter jump overwrote campaign');
  return 'jump to epilogue leaves campaign alone';
}

// Exercise the real quest machine, save writes, tracker and chapter summary buttons.
// Inject expected quest events instead of staging battles, waiting on NPCs or playing cutscenes.
export async function sequence() {
  const before = JSON.stringify(readSave('auto'));
  g.guided = true; d.begin();
  g.story.onStep = () => {};
  g.story.onQuestDone = () => {};
  let handoffs = 0, total = 0;
  g.reloadCheckpoint = () => {
    handoffs++;
    g.state = saved();
    // Mirror the active quest portion of restore without staging the world.
    for (const { id } of q.tracked()) q.enter(id, true);
  };
  q.start(ORDER[0]);
  for (const [i, id] of ORDER.entries()) {
    const def = q.defs[id];
    assert(q.isActive(id) && ART.chapters[id], id + ' failed to open');
    for (const [j, s] of def.steps.entries()) {
      assert(q.at(id, s.id) && saved().quests[id].step === j, id + '.' + s.id + ' checkpoint');
      assert(el('#tracker small')?.textContent.includes('Step ' + (j + 1) + ' / ' + def.steps.length), id + ' step counter');
      q.notify(s.type, '__wrong__');
      assert(q.at(id, s.id), id + ' accepted wrong key');
      for (let k = 0; k < (s.count || 1); k++) {
        assert(q.at(id, s.id), id + ' advanced too early');
        q.notify(s.type, Array.isArray(s.key) ? s.key[0] : s.key);
      }
      total++;
    }
    assert(q.isDone(id) && saved().quests[id].status === 'done', id + ' completion');
    if (!def.next) {
      g.ui.showChapterEnd();
      const button = el('#next');
      assert(!!button === (i < ORDER.length - 1), id + ' missing or extra handoff');
      if (button) button.click();
    }
  }
  assert(handoffs === 9 && JSON.stringify(readSave('auto')) === before, 'bad handoff or autosave');
  assert(readSave('slot1').state.quests.q_hunt.status === 'active', 'manual slot changed');
  return ORDER.length + ' chapters, ' + total + ' objective events, ' + handoffs + ' handoffs';
}

export async function ending() {
  for (const lang of ['es', 'ja', 'zh', 'en']) {
    await g.setLanguage(lang); open();
    assert(document.querySelectorAll('.roads button:enabled').length === ORDER.length, lang + ' incomplete');
    assert(el('.journey progress').value === ORDER.length, lang + ' bad progress');
  }
  await wait(300); await snap('campaign-end');
  play();
  assert(el('#tomenu') && !el('#next') && el('#sandbox'), 'final save must reopen the ending');
  return 'all chapters unlocked, four languages and final save';
}

// Start at the gate and steer Eirik by turning the camera. No teleport, quest injection or cutscene skips.
export async function hill() {
  g.startAt('q_lesson'); await d.run(1); await d.tap('KeyN');
  const p = g.player, where = () => [p.pos.x, p.pos.z].map(Math.round).join(',');
  async function approach(step, radius) {
    const mk = g.story.markerFor(q.step('q_lesson'));
    key('KeyW', true);
    for (let i = 0; i < 250 && q.at('q_lesson', step); i++) {
      const dx = mk.x - p.pos.x, dz = mk.z - p.pos.z;
      if (Math.hypot(dx, dz) <= radius) break;
      p.cam.yaw = Math.atan2(dx, dz);
      await d.run(0.2, 30);
    }
    key('KeyW', false); await d.run(2);
  }
  await approach('hill', 2);
  assert(q.at('q_lesson', 'lesson'), 'stuck on hill at ' + where());
  await d.use();
  for (let i = 0; i < 180 && !q.at('q_lesson', 'home'); i++) await d.run(1, 30);
  assert(q.at('q_lesson', 'home'), 'could not speak with Little Brokk at ' + where());
  await approach('home', 1.7);
  // The raven only comes down after the narration. Wait for the kneel prompt like a player would.
  for (let i = 0; i < 35 && g.interaction?.id !== 'e8kneel'; i++) await d.run(1, 30);
  assert(g.interaction?.id === 'e8kneel', 'no kneel prompt at ' + where());
  await d.use();
  for (let i = 0; i < 300 && !el('#tomenu'); i++) await d.run(1, 30);
  assert(q.isDone('q_lesson') && el('#tomenu'), 'could not finish at the stone at ' + where());
  return 'walked from the gate, spoke with Little Brokk and finished at the stone';
}
