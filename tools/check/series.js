// Development only. Travel is accelerated by placing the character near markers.
// Try dialogue, activities and interactions first. Log every supplied quest event
// separately so this never presents a scripted transition as a player action.
import { readSave } from '../../src/core/save.js';
import { chapterArt } from '../../src/ui/art.js';
import { rng } from '../../src/core/util.js';

export async function part(ids, next, isolated) {
  const result = { chapters: [], steps: [], simulated: [], prompts: {}, items: {} };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 400 && !window.__game?.debug; i++) await wait(100);
  const g = window.__game, d = g.debug, p = g.player, q = g.quests, random = Math.random;
  const run = seconds => d.run(seconds, 24);
  const check = (ok, why) => { if (!ok) throw Error(why); };
  const saved = () => readSave('campaign')?.state;
  const enter = q.enter.bind(q);
  q.enter = (id, restoring) => {
    const step = q.step(id);
    if (step && ids.includes(id)) {
      const key = id + '.' + step.id;
      if (!result.steps.includes(key)) result.steps.push(key);
      result.at = key;
    }
    return enter(id, restoring);
  };
  let handoff = false;
  g.reloadCheckpoint = () => { handoff = true; };
  d.manual(true); Math.random = rng(65);
  try {
    if (isolated && ids[0] !== 'q_morning') {
      g.startAt(ids[0]); g.guided = true; g.ui.refreshTracker(); g.autosave();
    } else g.startCampaign();
    for (const id of ids) {
      const def = q.defs[id], art = new Image();
      art.src = chapterArt(id); await art.decode();
      check(art.naturalWidth > 0, id + ' artwork');
      for (let i = 0; i < 40 && !q.isActive(id) && !q.isDone(id); i++) await run(0.5);
      check(q.isActive(id) || q.isDone(id), id + ' never opened');
      for (const s of def.steps) {
        const key = id + '.' + s.id;
        check(result.steps.includes(key), key + ' never entered');
        if (!q.at(id, s.id)) continue;
        const current = () => q.at(id, s.id);
        check(document.querySelector('#tracker small'), 'missing guided tracker');
        await run(0.25);
        let tries = 0, idle = 0;
        for (let i = 0; current() && i < 240; i++) {
          if (g.mode === 'dialogue') { await d.talkThrough(0); continue; }
          if (g.cine.active && g.mode === 'cutscene') { await run(1); continue; }
          if (g.mode === 'activity') {
            const a = g.activity;
            if (a?.calls) {
              const action = a.last?.key || (a.live > 0 && a.calls[a.i % a.calls.length].key);
              if (action) await d.tap(g.input.bindings[action][0]); else await run(.2);
              continue;
            }
            if (!a?.zone) break;
            for (let f = 0; f < 1500 && g.activity === a; f++) {
              const [lo, hi] = a.zone(), pos = 0.5 + 0.5 * Math.sin(a.t);
              g.input.simulate('KeyE', !a.busy && !a.swinging && pos > lo + .015 && pos < hi - .015);
              g.frame(1 / 60, false);
            }
            g.input.simulate('KeyE', false);
            if (g.activity === a) break;
            await run(.4); continue;
          }
          const bird = g.ravens;
          if (bird.eye) {
            const mark = bird.markables.find(m => !m.done && (!m.enabled || m.enabled()));
            if (bird.target) await d.use();
            else if (mark) {
              const a = mark.pos(), pos = bird.flier.position;
              bird.yaw = Math.atan2(a.x - pos.x, a.z - pos.z);
              await run(.4);
            } else await d.tap('KeyV');
            continue;
          }
          if (g.combat.active || g.story.failing) break;
          if (g.mode !== 'play' || p.frozen) { await run(.6); continue; }
          if ((s.id === 'eye' || key === 'q_taken.reach' || key === 'q_peddlers.watch' || key === 'q_captain.tide') && i < 3) {
            await d.tap('KeyV'); continue;
          }
          if (key === 'q_wings.guard') { await d.tap('Mouse2'); continue; }
          if (key === 'q_lesson.home' && !g.story.a2.epi.landed) { await run(.5); continue; }
          if (s.type === 'kill' && s.key === 'deer') {
            const a = g.wildlife.animals.find(a => a.kind === 'deer' && !a.dead && !a.dest && a.t > 2.4);
            if (!a) { await run(.3); continue; }
            if (!p.crouch) await d.tap('KeyC');
            if (p.equipped !== 'bow') await d.tap('Digit2');
            if (!g.inventory.has('arrow')) break;
            p.teleport(a.pos.x + 12, a.pos.z, -Math.PI / 2);
            await d.aimAt(a.pos.x + Math.sin(a.yaw) * .7, a.pos.y + 1.8, a.pos.z + Math.cos(a.yaw) * .7);
            await d.loose(); continue;
          }
          const leader = g.npcs.get(s.marker?.npc);
          if (s.type === 'reach' && leader?.mode === 'lead') {
            await d.near(s.marker.npc, 1.5); await run(.7); continue;
          }
          const mk = g.story.markerFor(s);
          if (mk && tries++ < (s.count || 1) + 3) {
            check(Number.isFinite(mk.x + mk.z), 'invalid marker');
            const npc = s.marker.npc;
            p.teleport(mk.x + (npc ? 0.85 : 0), mk.z, -Math.PI / 2);
            await run(.35);
            if (!current()) break;
            if (g.mode === 'play' && g.interaction && !p.frozen) {
              result.prompts[key] = g.interaction.label;
              await d.use(); await run(.8);
            }
          } else if (++idle > 12) break;
          await run(.5);
        }
        if (current()) {
          result.simulated.push(key);
          if (g.mode === 'activity') g.activity?.finish?.(false);
          if (g.combat.active) g.combat.clear();
          if (g.ravens.eye) g.ravens.exitEye();
          for (let n = 0; current() && n < (s.count || 1); n++)
            q.notify(s.type, Array.isArray(s.key) ? s.key[0] : s.key);
        }
        check(!current(), key + ' blocked');
        check(!handoff, key + ' triggered a premature reload');
      }
      check(q.isDone(id) && saved()?.quests[id]?.status === 'done', id + ' missing completion save');
      result.items[id] = Object.keys(g.state.inventory);
      result.chapters.push(id);
    }
    for (let i = 0; i < 350 && !document.querySelector('#tomenu'); i++) {
      if (g.mode === 'dialogue') await d.talkThrough(); else await run(1);
    }
    const button = document.querySelector('#next');
    check(document.querySelector('#tomenu') && !!button === !!next, 'wrong chapter ending');
    if (next) {
      button.click();
      check(handoff && saved().quests[next]?.status === 'active', 'next checkpoint missing');
    }
  } catch (err) { result.error = String(err.stack || err).split('\n').slice(0, 4).join(' '); }
  finally { Math.random = random; }
  return result;
}
