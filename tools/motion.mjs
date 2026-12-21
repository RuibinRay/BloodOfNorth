// Exercise the shipped rig and map controls in a temporary Chrome profile.
import { createServer } from 'vite';
import { Browser } from './check/browser.mjs';

async function exercise(scene, prefix) {
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const assert = (ok, reason) => { if (!ok) throw Error(reason); };
  const el = selector => document.querySelector(selector);
  const snap = async name => {
    if (name === 'atlas' || name === 'town') {
      const art = el('.atlas-art');
      for (let i = 0; i < 100 && (art.hidden || !art.naturalWidth); i++) await wait(100);
      assert(!art.hidden && art.naturalWidth, 'missing map art ' + art.src);
      await art.decode();
    }
    await new Promise(done => { window.__snapDone = done; window.__snap(prefix + name); });
  };
  for (let i = 0; i < 400 && !window.__game?.debug; i++) await wait(100);
  const g = window.__game, d = g.debug, p = g.player;
  d.manual(true);
  if (scene === 'map') {
    g.startCampaign(); await d.run(6);
    await d.tap('KeyM'); await wait(600);
    assert(el('.atlas .trail-key'), 'opening walk missing');
    el('[data-focus="goal"]').click(); await wait(650);
    assert(g.ui.mapView.valley.w < 150, 'objective zoom');
    const canvas = el('#map-wrap canvas'), rect = canvas.getBoundingClientRect();
    const click = () => {
      for (const type of ['pointerdown', 'pointerup']) canvas.dispatchEvent(new PointerEvent(type, {
        clientX: rect.left + rect.width * .75, clientY: rect.top + rect.height * .75
      }));
    };
    click();
    assert(g.state.waypoint && !el('[data-focus="pin"]').hidden, 'missing waypoint');
    await snap('atlas');
    click(); assert(!g.state.waypoint, 'waypoint not cleared');
    el('[data-v="sea"]').click();
    assert(el('[data-v="sea"].on'), 'sea map');
    el('[data-v="realm"]').click();
    assert(el('[data-v="realm"].on'), 'realm map');
    el('[data-z="me"]').click();
    assert(el('[data-v="valley"].on'), 'return to valley');
    return { maps: 3, script: el('script[src]').src };
  }
  g.startAt('q_farm'); await d.run(2);
  const h = p.h, j = h.j;
  assert(p.adult && j.ankleL && j.armR, 'missing adult rig');
  await d.tap('KeyM'); await wait(500);
  assert(el('[data-v="town"].on'), 'town map');
  el('[data-focus="goal"]')?.click(); await wait(700); await snap('town');
  g.resume(); d.time(13);
  const shoot = async name => {
    const {x,y,z} = p.pos;
    g.camera.position.set(x - 1.95, y + 1.18, z + 1.32);
    g.camera.lookAt(x, y + .97, z + .15); g.camera.updateMatrixWorld();
    g.draw(); await wait(260); await snap(name);
  };
  await d.tap('KeyN');
  p.cam.yaw = 0;
  g.input.simulate('KeyW', true); await d.run(1);
  assert(p.walking && p.moving, 'walking');
  await shoot('stride');
  g.input.simulate('KeyW', false); await d.run(.65);
  d.give('father_axe'); p.equip('father_axe');
  let hits = 0;
  g.events.on('playerSwing', () => hits++);
  const rest = j.armR.scale.z;
  p.swing(true); const action = h.action;
  assert(action?.heavy, 'no heavy swing');
  await d.run(action.dur * .24);
  const flex = j.armR.scale.z;
  assert(flex > rest && !hits, 'missing windup');
  await shoot('windup');
  await d.run(action.dur * .23);
  assert(hits === 1 && action.fired, 'impact timing');
  await shoot('impact');
  await d.run(1);
  assert(!h.busy && j.armR.scale.z < flex, 'no recovery');
  for (const id of ['sword','spear','maul']) {
    d.give(id); assert(p.equip(id), 'cannot equip ' + id);
    p.stamina = 100; p.swing(false); await d.run(1.8);
    assert(!h.busy && j.haR.matrixWorld.elements.every(Number.isFinite), id + ' recovery');
  }
  assert(hits === 4, 'expected four hits, got ' + hits);
  return { hits, rest, flex, recovered: j.armR.scale.z };
}

const live = process.argv.includes('--live');
const server = live ? null : await createServer({ logLevel: 'silent', server: { host: '127.0.0.1', port: 5195, hmr: false, watch: null } });
let browser;
try {
  await server?.listen();
  browser = await Browser.launch();
  const url = live ? 'https://ruibinray.github.io/BloodOfNorth/?motion=' + Date.now() : server.resolvedUrls.local[0];
  for (const scene of ['map', 'rig']) {
    const { value, thrown } = await browser.run(url, `(${exercise})('${scene}', '${live ? 'live-' : ''}')`, 240000);
    if (thrown.length) throw Error(thrown.join(' '));
    console.log(scene, value);
  }
} finally { browser?.close(); await server?.close(); }
