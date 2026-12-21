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
  const main = JSON.stringify(g.state.quests.q_marsh);
  const photo = async (name, from, to) => {
    const { x, z, y = 0 } = g.world.seaCave;
    if (from) {
      g.camera.position.set(x + from[0], y + from[1], z + from[2]);
      g.camera.lookAt(x + to[0], y + to[1], z + to[2]);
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

  const { x, z } = g.world.seaCave, id = 's_site_fogbell', def = q.defs[id];
  if (!resume) {
    for (const [u, v, a, b] of [[0,-12,0,4], [-2,5,-5,13], [-5,13,-5,26], [-5,26,5,26], [5,26,5,10]]) {
      for (let i = 0; i <= 60; i++) {
        const px = x+u+(a-u)*i/60, pz = z+v+(b-v)*i/60, pos = { x:px, z:pz };
        g.world.resolve(pos, .42);
        assert(Math.hypot(pos.x-px, pos.z-pz) < .01 && g.world.groundAt(px,pz) > 0, 'Blocked path ' + [px,pz]);
      }
    }
    p.teleport(x,z-2,0); await d.run(.75);
    await photo('gate', [2,4.6,-11], [0,4.7,6]);
    await d.use(...def.site.board);
    assert(q.isActive(id), 'Notice inaccessible ' + g.mode + ' ' + g.interaction?.label);
  } else {
    assert(q.at(id, 'work1') && Math.hypot(p.pos.x-x+4.3,p.pos.z-z-16) < 2.3, 'Checkpoint lost ' + [q.stepId(id),p.pos.x,p.pos.z]);
  }
  const xp = g.state.xp;
  for (let i = 0; i < 4 && q.isActive(id); i++) {
    const step = q.step(id);
    assert(q.fieldList()[0]?.id === id, 'Missing tracker ' + step.key);
    g.input.simulate('KeyO', true);
    for (let j = 0; j < 165 && g.interaction?.id !== step.key; j++) await d.run(.12, 30);
    g.input.simulate('KeyO', false); await d.run(.14);
    if (!resume) await photo('inside', [0,3.35,6], [0,2.8,21]);
    if (step.id === 'work1') await photo('pool', [-7.3,2.6,19], [2,2.6,26]);
    const label = await d.use();
    assert(step !== q.step(id), 'Missed ' + step.key + ' ' + [label,p.pos.x,p.pos.z,g.mode]);
    if (!resume) {
      assert(g.saveGame('slot1'), 'Failed to save');
      return { checkpoint: q.stepId(id), pos: [p.pos.x,p.pos.z] };
    }
    if (step.id === 'work2') await photo('exit', [2,2.55,20.4], [5,3.1,27]);
  }
  assert(q.isDone(id) && g.state.xp === xp + def.xp, 'Incorrect reward');
  g.draw();
  const ship = g.scene.getObjectByName('solvik-sisters');
  assert(ship?.visible && ship.position.z > z + 70, 'No returning boat');
  g.ui.sel.quest = id; g.openPanelFromPlay('journal');
  assert(document.querySelectorAll('.steps .done').length === 4, 'Incomplete journal');
  g.ui.closePanel();
  await d.run(3.3);
  assert(g.interaction?.id === id+'_ring', 'Bell no longer works');
  await d.use();
  assert(g.state.xp === xp + def.xp, 'Duplicate reward');
  await d.run(13); g.draw();
  assert(Math.abs(ship.position.z - z - 35.5) < .1, 'Boat missed the channel');
  await photo('home', [-5,2.8,26], [1.7,2.6,35.5]);
  const sail = ship.children.find(o => o.geometry?.type === 'PlaneGeometry');
  const blue = () => sail.geometry.attributes.color.getZ(115) > sail.geometry.attributes.color.getX(115);
  assert(!blue(), 'Sisters have the dyed sail before it was woven');
  // Advance the separate dye job through its normal quest events to check
  // both possible orders without repeating its full walk from jobs.mjs.
  q.start('s_site_solvik');
  for (const s of q.defs.s_site_solvik.steps) q.notify('event', s.key);
  g.draw();
  assert(blue(), 'Finished sail missing from the boat');
  await photo('sail', [-5,2.8,26], [1.7,2.6,35.5]);
  assert(q.fieldList()[0]?.id === 'q_marsh' && main === JSON.stringify(g.state.quests.q_marsh), 'Story changed');

  // Return to the rescue with the optional quest active. Fly the raven, mark
  // the child, then approach on foot to trigger the original morning scene.
  g.loadGame('slot1'); await d.run(2); d.jump('q_six', 'boy');
  p.teleport(x,z-25,0); await d.run(.6);
  assert(!q.fieldList().some(t => t.id === id), 'Side quest obscures rescue');
  assert(g.ravens.enterEye(), 'Raven unavailable');
  g.ravens.yaw = 0; await d.run(.4);
  assert(g.ravens.target?.id === 'a4boy', 'Missing boy ' + g.ravens.target?.id);
  await d.tap('KeyE'); g.ravens.exitEye();
  assert(q.at('q_six','cave'), 'Could not mark boy');
  p.cam.yaw = 0; g.input.simulate('KeyW',true);
  for (let i=0;i<90 && !q.at('q_six','wise');i++) await d.run(.1);
  g.input.simulate('KeyW',false);
  assert(q.at('q_six','wise'), 'Rescue failed ' + [p.pos.x,p.pos.z,q.stepId('q_six')]);
  return { done: id, renown: def.xp, rescue: q.stepId('q_six'), build: document.querySelector('script[src]').src };
}

const live = process.argv.includes('--live');
const server = live ? null : await createServer({ logLevel: 'silent', server: { host: '127.0.0.1', port: 5196, hmr: false, watch: null } });
let browser;
try {
  await server?.listen(); browser = await Browser.launch();
  const url = live ? 'https://ruibinray.github.io/BloodOfNorth/?cave=' + Date.now() : server.resolvedUrls.local[0];
  for (const resume of [false, true]) {
    const { value, thrown } = await browser.run(url, `(${check})(${resume}, '${live ? 'live-' : ''}cave-')`, 300000);
    if (thrown.length) throw Error(thrown.join(' '));
    console.log(value);
  }
} finally { browser?.close(); await server?.close(); }
