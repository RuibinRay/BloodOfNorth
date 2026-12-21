// Only run by tools/campaign.mjs on the local development server in a throwaway profile.
import { ORDER } from '../../src/data/chapters.js';
import { ART } from '../../src/data/art.js';
import { readSave } from '../../src/core/save.js';
import { rng } from '../../src/core/util.js';
import { walkingPath } from '../../src/systems/trail.js';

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
async function walkToMarker(seconds = 65) {
  const p = g.player, current = q.tracked()[0].step;
  key('KeyO', true);
  for (let i = 0; i < seconds * 5; i++) {
    await d.run(0.2, 30);
    if (!p.trail.step || q.tracked()[0]?.step !== current) break;
  }
  key('KeyO', false); await d.run(0.4);
  assert(!p.trail.step && !p.moving, 'releasing the key should stop movement');
  return g.interaction?.label || ('no prompt at ' + p.pos.x.toFixed(1) + ',' + p.pos.z.toFixed(1));
}

export async function opening() {
  open();
  assert(!el('[data-chapter="q_wood"]') && el('.roads button:enabled').dataset.chapter === ORDER[0], 'future chapters must be locked');
  await wait(500); await snap('campaign');
  play(); await d.run(6);
  assert(g.guided && q.at('q_morning', 'ylva'), 'campaign did not begin');
  assert(el('#tracker img.contact') && el('#tracker .current'), 'missing guide portrait or current step');
  await d.tap('KeyN');
  key('KeyW', true); await d.run(0.75);
  assert(g.player.walking && g.player.speed > 1 && g.player.speed < 1.8, 'walk pace');
  assert(!g.contacts.prints.length, 'snow prints on dry ground');
  key('ShiftLeft', true); await d.run(0.6);
  assert(g.player.sprinting && g.player.speed > 4, 'sprint override');
  key('ShiftLeft', false); await d.run(0.6);
  assert(g.player.walking && g.player.speed < 1.8, 'return to walk');
  key('KeyW', false); await d.tap('KeyN');
  // Walk through the village without teleporting, then use ordinary interaction controls.
  const speak = async (npc) => {
    const label = await walkToMarker();
    assert(g.npcs.get(npc).dist(g.player) < 2.5, npc + ' too far, ' + label);
    await d.use(); await d.run(0.35); await d.talkThrough(); await d.run(0.6);
  };
  await speak('ylva');
  assert(saved().quests.q_morning.step === 1, 'mother dialogue did not save');
  await speak('ragnar');
  assert(q.at('q_wood', 'chop'), 'father dialogue did not unlock chapter 2');
  assert(el('#banner.chapter')?.style.backgroundImage.includes('url('), 'missing chapter painting');
  const block = await walkToMarker();
  await d.use();
  assert(g.mode === 'activity', 'woodcutting was not available, ' + block);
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
  assert(el('.next-page')?.dataset.page === 'q_hunt', 'missing next page');
  await wait(350); await snap('woodcutting');
  assert(!readSave('auto'), 'campaign touched ordinary autosave');
  return 'walk, sprint, two speakers, five logs, firewood, chapter 3';
}

export async function resume() {
  open(); play(); await d.run(0.6);
  assert(g.guided && q.at('q_hunt', 'follow') && g.inventory.count('firewood') === 10, 'failed to resume hunt');
  g.saveGame('slot1');
  await wait(1600); // let the minimap's idle callback build the chart
  key('KeyO', true); await d.run(1);
  assert(g.player.trail.step, 'guided walk did not start');
  assert(g.ui.minimap.radius < 25, 'nearby guide should zoom the map');
  g.draw(); await wait(400); await snap('walking');
  key('KeyA', true); await d.run(0.3);
  assert(!g.player.trail.step, 'manual steering must override guided walking');
  key('KeyA', false); key('KeyO', false); await d.run(0.5);
  assert(g.ui.minimap.radius > 50, 'manual travel should restore map scale');
  const label = await walkToMarker(145);
  assert(q.at('q_hunt', 'target'), 'lost Ragnar on the meadow path, ' + label + ' gap ' + g.npcs.get('ragnar').dist(g.player));
  return 'restored inventory, took manual control and followed Ragnar to the meadow';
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
  el('.roads button').click();
  for (const [i, id] of ORDER.entries()) {
    assert(el('.roads button[aria-current=true]').dataset.chapter === id, 'wrong page ' + id);
    assert(document.querySelectorAll('.steps .done').length === q.defs[id].steps.length, 'incomplete page ' + id);
    const next = el('.next-page');
    assert(next?.dataset.page === ORDER[i + 1], 'bad link ' + id);
    next?.click();
  }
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

async function gather(i) {
  const label = await walkToMarker(24);
  assert(g.interaction?.id.startsWith('sap'), 'tree ' + i + ' unreachable, ' + label);
  const tree = Number(g.interaction.id.slice(3));
  assert(!g.state.flags.cutSpruces?.includes(tree), 'walked to a harvested tree');
  await d.use(); await d.run(2);
  assert(g.inventory.count('bough') === i && g.state.flags.cutSpruces.length === i, 'missing bough ' + i);
}

export async function winter() {
  g.startAt('q_white'); g.guided = true; await d.run(20);
  assert(q.at('q_white', 'boughs'), 'winter opening');
  await gather(1);
  assert(el('#toasts').getBoundingClientRect().bottom < el('#bar-health').getBoundingClientRect().top,
    'pickup notifications cover the survival meters');
  g.draw();
  const { prints, batch } = g.contacts, count = prints.length;
  assert(count >= 3 && count <= 36 && batch.count >= 2 * count, 'footprints missing or unbounded');
  await d.run(1);
  assert(prints.length === count, 'footsteps while stationary');
  await wait(350); await d.run(0.2); g.draw(); await wait(200); await snap('winter-guide');
  await gather(2);
  assert(saved().flags.cutSpruces?.length === 2, 'partial gathering checkpoint missing');
  await d.run(31); g.draw();
  assert(!prints.length, 'bootprints did not expire');
  return count + ' bootprints after first walk, expired after 30 seconds';
}

export async function winterResume() {
  g.loadGame('campaign'); await d.run(1);
  assert(q.at('q_white', 'boughs') && g.inventory.count('bough') === 2, 'lost boughs on reload');
  assert(g.story.ch2.saplings.filter(s => s.cut).length === 2, 'cut trees returned');
  await gather(3); await gather(4);
  assert(q.at('q_white', 'shelter'), 'four boughs should open shelter step');
  const label = await walkToMarker(25);
  assert(g.interaction?.id === 'shelter', 'lean-to unreachable, ' + label);
  await d.use(); await d.run(4);
  assert(q.at('q_white', 'food') && !g.inventory.count('bough'), 'shelter did not use the boughs');
  const log = saved().quests.q_white;
  assert(log.gained.bough === 4 && log.spent.bough === 4, 'shelter materials');
  await d.tap('KeyJ');
  assert(el('.finds.spent')?.textContent.includes('−4'), 'missing spent boughs in journal');
  el('.finds.spent').scrollIntoView({ block: 'center' });
  await wait(350); await snap('winter-ledger');
  return 'resumed mid-gather, cut remaining trees and repaired the shelter';
}

// A separate edge case at the shelter. Start the hunt with an empty quiver.
export async function emptyQuiver() {
  g.loadGame('campaign');
  g.inventory.remove('arrow', 99, true); await d.run(1);
  assert(g.interaction?.id === 'spareArrows' && g.story.markerFor(q.step('q_white')), 'no way to replenish arrows');
  await d.use(); await d.run(1);
  assert(saved().inventory.arrow === 6 && g.interaction?.id !== 'spareArrows', 'refill missing or repeatable when full');
  return 'restocked an empty quiver at the shelter';
}

// Fresh visits use the checkpoints made by actual play on the previous page.
export async function hunt() {
  const random = Math.random;
  Math.random = rng(42);
  try {
    g.loadGame('campaign'); await d.run(1);
    assert(q.at('q_white', 'food'), 'hunt did not resume');
    await walkToMarker(32);
    assert(g.story.ch2.atTracks, 'walk did not reach the tracks ' + JSON.stringify(g.player.pos));
    await d.tap('KeyC'); await d.tap('Digit2');
    const start = g.inventory.count('arrow');
    // Track a grazing deer, aim above the neck to allow for drop, then fire the bow.
    for (let i = 0; i < 40 && q.at('q_white', 'food') && g.inventory.has('arrow'); i++) {
      const deer = g.wildlife.animals.filter(a => a.kind === 'deer' && !a.dead && !a.dest && a.speed < 0.1 && a.t > 2.3);
      deer.sort((a, b) => a.pos.distanceTo(g.player.pos) - b.pos.distanceTo(g.player.pos));
      const a = deer[0];
      if (!a) { await d.run(0.5); continue; }
      const range = a.pos.distanceTo(g.player.pos);
      await d.aimAt(a.pos.x + Math.sin(a.yaw) * 0.7, a.pos.y + 1.59 + 3.25 * (range / 48) ** 2, a.pos.z + Math.cos(a.yaw) * 0.7);
      await d.loose();
    }
    assert(q.at('q_white', 'harvest'), 'hunt failed, arrows left ' + g.inventory.count('arrow'));
    assert(saved().quests.q_white.carcass && saved().inventory.arrow === g.inventory.count('arrow'), 'hunt checkpoint');
    return 'followed the tracks, hunted with ' + (start - g.inventory.count('arrow')) + ' arrow(s)';
  } finally { Math.random = random; }
}

export async function harvest() {
  const before = saved();
  g.loadGame('campaign'); await d.run(1);
  const { x, z } = before.quests.q_white.carcass, body = g.story.deerBody;
  assert(body.pos.x === x && body.pos.z === z && before.inventory.arrow === g.inventory.count('arrow'), 'deer moved or arrows changed');
  const meat = g.inventory.count('venison');
  const label = await walkToMarker();
  assert(g.interaction?.id.startsWith('body'), 'harvest out of reach ' + label);
  await d.use(); await d.run(1);
  assert(q.at('q_white', 'return') && !g.story.ch2.wolf && g.inventory.count('venison') === meat + 3, 'harvest or return');
  const path = await walkToMarker();
  assert(q.at('q_white', 'wolf'), 'did not reach camp ' + path + ' ' + el('#toasts').textContent + ' ' + JSON.stringify(g.player.pos));
  await walkToMarker(16);
  for (let i = 0; i < 40 && g.interaction?.id !== 'feedwolf'; i++) await d.run(0.25);
  assert(g.interaction?.id === 'feedwolf', 'wolf never reached the fire');
  await d.use(); await d.run(1);
  assert(q.at('q_white', 'snare') && saved().inventory.venison === meat + 2, 'missing snare checkpoint');
  return 'harvested, returned to camp and fed the wolf';
}

export async function rescue() {
  const before = saved(), meat = before.inventory.venison, compassion = before.traits.compassion || 0;
  g.loadGame('campaign'); await d.run(1);
  const wolf = g.story.ch2.wolf;
  assert(wolf.w.state === 'eat' && wolf.pos.x === before.quests.q_white.snare.x && g.inventory.count('venison') === meat, 'feeding lost');
  await walkToMarker(15);
  assert(g.interaction?.id === 'cutwire', 'snare unreachable ' + JSON.stringify(g.player.pos));
  await d.run(0.6); g.draw(); await wait(350); await d.run(0.2); g.draw(); await wait(220); await snap('winter-rescue');
  assert(g.player.cam.pair > 0.8 && wolf.model.userData.feeding, 'guided view did not frame the rescue');
  await d.use(); await d.run(3);
  assert(q.at('q_white', 'cook') && saved().flags.wolfFreed && saved().traits.compassion === compassion + 1, 'wolf rescue');
  assert(!g.player.frozen && !g.story.ch2.snare && !g.story.ch2.meal && !g.player.cam.animal, 'rescue cleanup');
  for (const [id, target] of [['cook', 'sleep'], ['bedroll', 'wake']]) {
    await walkToMarker(20);
    assert(g.interaction?.id === id, 'missing ' + id + ' at ' + JSON.stringify(g.player.pos));
    await d.use(); await d.run(4);
    assert(q.at(id === 'cook' ? 'q_white' : 'q_ice', target), 'missing ' + target);
  }
  assert(g.inventory.count('venison') === meat - 1 && g.player.hunger > 90 && q.isDone('q_white'), 'meal or chapter transition');
  return 'cut the snare, gained compassion, cooked, slept and opened Thin Ice';
}

// Take the northern route around the patrols, deliberately fall through, then retry.
export async function ice() {
  g.startAt('q_ice'); g.guided = true;
  const p = g.player, ch = g.story.ch2;
  const where = () => [p.pos.x, p.pos.z, p.warmth].map(Math.round).join(',');
  let reload = false;
  g.reloadCheckpoint = () => { reload = true; };
  await d.run(21, 30);
  assert(q.at('q_ice', 'flee') && p.crouch, 'wake up');
  async function approach(x, z) {
    const path = walkingPath(g.world, p.pos, { x, z }, 1.2);
    assert(path, 'no route to ' + [x,z] + ' from ' + where());
    key('KeyW', true);
    for (const target of path) {
      for (let i = 0; i < 700; i++) {
        if (q.isDone('q_ice')) break;
        const dx = target.x - p.pos.x, dz = target.z - p.pos.z;
        if (Math.hypot(dx, dz) < .24) break;
        assert(!reload && !g.story.failing && i < 699, 'stopped at ' + where() + ' aiming for ' + JSON.stringify(target));
        p.cam.yaw = Math.atan2(dx, dz);
        await d.run(.1, 30);
      }
    }
    key('KeyW', false);
  }
  for (const [x, z] of [[-116,-133],[-80,-164],[-32,-170],[15,-170],[55,-155],[56,-122]]) await approach(x, z);
  assert(q.at('q_ice', 'cross'), 'riverbank ' + where());
  p.cam.yaw = Math.PI / 2; key('KeyW', true);
  for (let i = 0; i < 100 && !g.world.onIce(p.pos.x, p.pos.z); i++) await d.run(.2, 30);
  await d.run(2, 30); key('KeyW', false); await d.run(6.5, 30);
  assert(ch.strain > .6 && el('#bar-ice span').textContent.includes('Keep moving'), 'missing warning ' + where() + ' ' + ch.strain);
  g.draw(); await wait(350); await d.run(.2); g.draw(); await wait(220); await snap('ice-cracks');
  const warmth = p.warmth;
  await d.run(11, 30);
  assert(p.pos.x < 61 && p.crouch && !p.frozen && p.warmth < warmth && !ch.strain, 'bank recovery ' + where());
  p.cam.yaw = Math.PI / 2; key('KeyW', true);
  for (let i = 0; i < 180 && q.at('q_ice', 'cross'); i++) await d.run(.2, 30);
  key('KeyW', false);
  assert(q.at('q_ice', 'climb'), 'east bank ' + where());
  await approach(118, -122);
  for (let i = 0; i < 200 && !el('#next'); i++) await d.run(1, 24);
  assert(q.isDone('q_ice') && el('#next') && !reload, 'no rescue ' + where());
  el('#next').click();
  assert(reload && saved().quests.q_hearth.status === 'active', 'farm handoff');
  return 'evaded patrols, fell through, crossed crouched and reached the farmer';
}

async function logAtNest(count) {
  const label = await walkToMarker();
  assert(g.interaction?.id.startsWith('grub'), 'log unreachable ' + label);
  await d.use(); await d.run(1);
  assert(new Set(saved().quests.q_hearth.logs).size === count, 'log count ' + count);
}

export async function nest() {
  g.guided = true; d.jump('q_hearth', 'name'); await d.run(1);
  assert(q.at('q_hearth', 'name') && g.mode === 'dialogue', 'restored naming dialogue');
  await d.talkThrough(); await d.run(.5);
  await logAtNest(1);
  return 'named the ravens and searched the first log';
}

export async function nestResume() {
  g.loadGame('campaign'); await d.run(1);
  await logAtNest(2); await logAtNest(3);
  assert(q.at('q_hearth', 'feed'), 'three logs');
  const label = await walkToMarker();
  assert(g.interaction?.id === 'nestfeed', 'nest unreachable ' + label);
  await d.use(); await d.run(2);
  assert(q.at('q_hearth', 'hrefna'), 'feeding the chicks');
  return 'resumed at the next log and fed the chicks';
}
