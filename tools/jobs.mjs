// Fresh browser profile. Use the real prompt, quest journal, save and reload.
import { createServer } from 'vite';
import { Browser } from './check/browser.mjs';

async function check(resume, prefix) {
  const wait = ms => new Promise(done => setTimeout(done, ms));
  for (let i = 0; i < 600 && !window.__game?.debug; i++) {
    const status = document.getElementById('loading-text')?.textContent;
    if (status?.includes('Failed to start')) throw Error(status);
    await wait(100);
  }
  if (!window.__game?.debug) throw Error('Game did not finish loading');
  const g = window.__game, d = g.debug, p = g.player, q = g.quests;
  const assert = (ok, msg) => { if (!ok) throw Error(msg); };
  d.manual(true);
  if (resume) g.loadGame('slot1'); else g.startAt('q_marsh');
  await d.run(6); d.time(14);
  for (let i = 0; i < 30 && p.frozen; i++) { await wait(200); await d.run(0.35); }
  const jobs = Object.entries(q.defs).filter(([, def]) => def.site && !def.site.cave);
  assert(jobs.length === 5, 'Expected five island jobs');
  const main = JSON.stringify(g.state.quests.q_marsh);
  const photo = async (name, from, to) => {
    const { x, z, y } = g.world.mine;
    if (from) {
      g.camera.position.set(x - from[0], y + from[1], z + from[2]);
      g.camera.lookAt(x - to[0], y + to[1], z + to[2]);
    }
    g.camera.updateMatrixWorld(); g.sky.dome.position.copy(g.camera.position);
    g.draw(); await wait(450); g.draw();
    const frame = document.createElement('img');
    frame.src = g.renderer.domElement.toDataURL('image/jpeg', .96);
    frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:99999';
    document.body.append(frame); await frame.decode();
    await new Promise(done => { window.__snapDone = done; window.__snap(prefix + name); });
    frame.remove();
  };
  const { x, z } = g.world.mine;
  if (!resume) {
    // Check three lines along the track, including the approach and threshold.
    for (const u of [-0.7, 0, 0.7]) for (let i = -12; i < 122; i++) {
      const pos = { x: x - i / 4, z: z + u };
      g.world.resolve(pos, 0.42);
      assert(Math.hypot(pos.x - x + i / 4, pos.z - z - u) < 0.01, 'Blocked track at ' + [u, i / 4]);
    }
  } else {
    assert(q.at('s_site_jarnoy', 'work1'), 'Lost the lamp checkpoint');
    assert(Math.hypot(p.pos.x - x + 10, p.pos.z - z) < 2, 'Lost the saved position inside the mine');
  }
  for (const [id, def] of jobs) {
    const mine = id === 's_site_jarnoy';
    if (!q.isActive(id)) {
      p.teleport(def.site.x, def.site.z, -Math.PI / 2); await d.run(0.45);
      const label = await d.use();
      assert(q.isActive(id), 'Could not accept ' + id + ' got ' + label + ' mode ' + g.mode + ' ' +
        JSON.stringify([p.pos.x,p.pos.z,!!g.combat.active,!!p.riding,!!p.frozen,!!p.dead,!!g.ravens.eye,
          g.world.interactables.find(it => it.id === id + '_board')?.enabled()]));
    }
    if (mine && !resume) {
      p.cam.yaw = -Math.PI / 2; g.input.simulate('KeyW', true);
      for (let i = 0; i < 140 && x - p.pos.x < 9.5; i++) await d.run(0.08);
      g.input.simulate('KeyW', false); await d.run(0.3);
      assert(x - p.pos.x >= 9.5, 'Stuck walking into mine ' + p.pos.x);
      await d.use(); assert(q.at(id, 'work1'), 'Could not light lamp at ' + [p.pos.x, p.pos.z]);
      await photo('tunnel', [5.8, 1.7, 0], [19, 2.05, 0]);
      assert(g.saveGame('slot1'), 'Cannot save');
      return { checkpoint: q.stepId(id), pos: [p.pos.x, p.pos.z] };
    }
    const xp = g.state.xp;
    for (let i = 0; i < def.steps.length && q.isActive(id); i++) {
      assert(q.fieldList()[0]?.id === id, 'Wrong tracked task at ' + id + ' ' + [p.pos.x, p.pos.z]);
      const step = q.step(id);
      if (mine && step.id === 'work2') await photo('chamber', [16.8, 1.97, -0.8], [27, 2.3, 0.5]);
      g.input.simulate('KeyO', true);
      for (let j = 0; j < 185 && g.interaction?.id !== step.key; j++) await d.run(0.12, 30);
      g.input.simulate('KeyO', false); await d.run(0.14);
      const label = await d.use();
      assert(step !== q.step(id), 'Could not use ' + step.key + ' got ' + label + ' at ' + [p.pos.x, p.pos.z]);
    }
    assert(q.isDone(id) && g.state.xp === xp + def.xp, 'Completion or reward failed for ' + id);
    g.ui.sel.quest = id;
    g.openPanelFromPlay('journal');
    assert(document.querySelectorAll('.steps .done').length === def.steps.length, 'Journal incomplete for ' + id);
    g.ui.closePanel();
    if (!mine) {
      // Let the new fire and smoke emitters run before taking the picture.
      g.draw(); await d.run(1.25);
      const { x, z, island } = def.site;
      const [a, b] = def.site.board;
      const yaw = Math.atan2(-0.8, 1.45) - Math.atan2(b - z, a - x);
      const y = g.world.groundAt(x, z);
      const range = island === 'solvik' ? 15 : 12;
      g.camera.position.set(x - range * Math.sin(yaw), y + 3.6, z - range * Math.cos(yaw));
      g.camera.lookAt(x, y + (island === 'solvik' ? 3.7 : 1.9), z);
      await photo(island);
    }
    await d.use(def.site.x, def.site.z);
    assert(g.state.xp === xp + def.xp, 'Repeated reward at ' + id);
    assert(q.fieldList()[0]?.id === 'q_marsh', 'Did not restore story tracking');
  }
  assert(main === JSON.stringify(g.state.quests.q_marsh), 'Main quest changed');
  return { done: jobs.map(([id]) => id), build: document.querySelector('script[src]').src };
}

const live = process.argv.includes('--live');
const server = live ? null : await createServer({ logLevel: 'silent', server: { host: '127.0.0.1', port: 5199, hmr: false, watch: null } });
let browser;
try {
  await server?.listen(); browser = await Browser.launch();
  const url = live ? 'https://ruibinray.github.io/BloodOfNorth/?mine=' + Date.now() : server.resolvedUrls.local[0];
  for (const resume of [false, true]) {
    const { value, thrown } = await browser.run(url, `(${check})(${resume}, '${live ? 'live-' : ''}mine-')`, 300000);
    if (thrown.length) throw Error(thrown.join(' '));
    console.log(value);
  }
} finally { browser?.close(); await server?.close(); }
