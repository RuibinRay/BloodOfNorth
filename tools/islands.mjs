// Validate the playable trail, map and landmark pin on each great island.
import { createServer } from 'vite';
import { Browser } from './check/browser.mjs';
import { GREAT } from '../src/world/layout.js';
import { WALKS } from '../src/world/island_paths.js';

async function inspect(islands, prefix) {
  const wait = ms => new Promise(done => setTimeout(done, ms));
  for (let i = 0; i < 400 && !window.__game?.debug; i++) await wait(100);
  const g = window.__game, d = g.debug, world = g.world;
  d.manual(true); g.startAt('q_marsh'); await d.run(5); d.time(14);
  const errors = [], counts = {};
  const snap = async (key, canvas) => {
    const photo = document.createElement('img');
    photo.src = canvas.toDataURL('image/jpeg', .96);
    photo.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:99999;object-fit:contain;background:#17130f';
    document.body.append(photo); await photo.decode();
    await new Promise(done => { window.__snapDone = done; window.__snap(prefix + key); });
    photo.remove();
  };
  for (const { id, x, z, path } of islands) {
    let previous, n = 0, blocked = false;
    for (let i = 1; i < path.length; i++) {
      const [a, b] = path[i - 1], [u, v] = path[i];
      const steps = Math.ceil(Math.hypot(a - u, b - v) * 4);
      for (let j = 0; j <= steps; j++) {
        const X = x + a + (u - a) * j / steps, Z = z + b + (v - b) * j / steps;
        const pos = { x: X, z: Z }, y = world.groundAt(X, Z);
        world.resolve(pos, 0.42);
        if (!blocked && (!Number.isFinite(y) || y < 0.2 || Math.abs(y - previous) > 0.28 ||
            Math.hypot(X - pos.x, Z - pos.z) > 0.001)) {
          errors.push([id, X, Z, previous, y, pos.x, pos.z]); blocked = true;
        }
        previous = y; n++;
      }
    }
    counts[id] = n;
    const [u, v] = path.at(-1), [a, b] = path.at(-2), tx = x + u, tz = z + v;
    g.player.teleport(x + path[0][0], z + path[0][1], 0);
    g.openPanelFromPlay('map');
    const pin = document.querySelector('button[data-focus="sight"]');
    if (!pin || !document.querySelector('.maptabs .on[data-v="town"]')) throw Error('Local map missing on ' + id);
    pin.click();
    if (g.state.waypoint?.x !== tx || g.state.waypoint?.z !== tz) throw Error('Incorrect waypoint on ' + id);
    if (id === 'myrholm') await snap('chart', document.querySelector('#map-wrap canvas'));
    pin.click();
    if (g.state.waypoint) throw Error('Could not remove waypoint on ' + id);
    g.ui.closePanel();
    g.player.teleport(tx, tz, 0);
    await d.run(0.4);
    if (!g.state.flags['walk_' + id]) throw Error('No discovery at ' + id + ' in mode ' + g.mode);
    const earned = g.state.xp;
    await d.run(0.4);
    if (earned !== g.state.xp) throw Error('Repeated reward at ' + id);
    g.openPanelFromPlay('map');
    if (!document.querySelector('[data-focus="sight"]')?.textContent.includes('✓')) throw Error('Discovery missing from ' + id);
    document.querySelector('.maptabs [data-v="realm"]').click();
    g.ui.closePanel();
    g.player.teleport(x + path[0][0], z + path[0][1], 0);
    const yaw = Math.atan2(u - a, v - b);
    const view = async (name, along, side, lift, aim) => {
      const X = tx - along * Math.sin(yaw) + side * Math.cos(yaw), Z = tz - along * Math.cos(yaw) - side * Math.sin(yaw);
      g.camera.position.set(X, world.groundAt(X, Z) + lift, Z);
      g.camera.lookAt(tx, world.groundAt(tx, tz) + aim, tz);
      g.camera.updateMatrixWorld(); g.sky.dome.position.copy(g.camera.position); g.draw();
      const patch = world.veg.patches.find(p => p.x === x && p.z === z);
      for (let i = 0; patch && !patch.done && i < 150; i++) {
        world.veg.update(g.camera, g.scene.fog.density); await wait(80);
      }
      await wait(280); g.draw(); await snap(name, g.renderer.domElement);
    };
    await view(id, 17, 1, 3.4, 2.1);
    if (id === 'myrholm') await view('crossing', 59, 18, 25, 0.5);
  }
  return { counts, errors, build: document.querySelector('script[src]').src };
}

const live = process.argv.includes('--live');
const server = live ? null : await createServer({ logLevel: 'silent', server: { host: '127.0.0.1', port: 5198, hmr: false, watch: null } });
let browser;
try {
  await server?.listen(); browser = await Browser.launch();
  const url = live ? 'https://ruibinray.github.io/BloodOfNorth/?isles=' + Date.now() : server.resolvedUrls.local[0];
  const islands = GREAT.map(({ id, x, z }) => ({ id, x, z, path: WALKS[id].path }));
  const { value, thrown } = await browser.run(url, `(${inspect})(${JSON.stringify(islands)}, '${live ? 'live-' : ''}isle-')`, 300000);
  if (thrown.length) throw Error(thrown.join(' '));
  console.log(JSON.stringify(value));
  if (value.errors.length) throw Error('Obstructed island path');
} finally { browser?.close(); await server?.close(); }
