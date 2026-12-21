// Inspect the actual terrain and settlement meshes in an isolated game.
import { createServer } from 'vite';
import { Browser } from './check/browser.mjs';
import { NEST_LANE } from '../src/world/layout.js';

async function inspect(chapter, prefix, nestLane) {
  const wait = ms => new Promise(done => setTimeout(done, ms));
  for (let i = 0; i < 400 && !window.__game?.debug; i++) await wait(100);
  const g = window.__game, d = g.debug;
  d.manual(true); g.startAt(chapter); await d.run(6); d.time(14);
  const shots = {
    q_morning: [
      ['home', [-26, 2.1, 72], [-26, 1.2, 58]],
      ['green', [0, 2.2, 75], [7, 1, 46]],
      ['shore', [3, 2.6, 117], [4, 1.3, 152]],
      ['valley', [-23, 33, 116], [-4, 0, 55]],
    ],
    q_farm: [
      ['square', [1298, 2.3, 709], [1297, 1.6, 674]],
      ['lane', [1300, 2.1, 706], [1300, 1, 750]],
      ['farm', [1300, 38, 761], [1297, 0, 696]],
      ['hill', [1292, 3.1, 624], [1290, 2, 573]],
    ],
  };
  // Sample the same collision and height queries as a player walking these trails.
  const routes = chapter === 'q_morning' ? [
    [[0, 74], [3, 112], [6, 133], [6, 149], [6, 169]],
  ] : [
    [[1300, 760], [1300, 710], [1298, 691], [1306, 682], [1307, 671], [1304, 664],
      [1296, 660], [1291, 618], [1284, 596], [1280, 586]],
    [[1291, 618], [1268, 625], [1255, 610], [1258, 588], [1280, 577]],
    [[1306, 706], ...nestLane.map(([x, z]) => [1300 + x, 560 + z]), [1242, 764]],
  ];
  let samples = 0;
  for (const road of routes) {
    let previous;
    for (let i = 1; i < road.length; i++) {
      const [ax, az] = road[i - 1], [bx, bz] = road[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) * 4);
      for (let j = 0; j <= n; j++) {
        const x = ax + (bx - ax) * j / n, z = az + (bz - az) * j / n, pos = { x, z };
        g.world.resolve(pos, 0.42);
        const y = g.world.groundAt(x, z);
        if (!Number.isFinite(y) || y <= 0 || Math.abs(y - previous) > 0.32 || Math.hypot(pos.x - x, pos.z - z) > 0.01)
          throw Error('Obstruction or gap at ' + [x, y, z] + ' resolved to ' + JSON.stringify(pos));
        previous = y; samples++;
      }
    }
  }
  const results = {};
  for (const [id, from, to] of shots[chapter]) {
    const height = a => g.world.groundAt(a[0], a[2]) + a[1];
    const draw = () => {
      g.camera.position.set(from[0], height(from), from[2]);
      g.camera.lookAt(to[0], height(to), to[2]); g.camera.updateMatrixWorld();
      g.sky.dome.position.copy(g.camera.position); g.draw();
    };
    draw(); await wait(1100);
    const patch = g.world.veg.patches.find(p => p.density && Math.abs(p.x - from[0]) < 100);
    for (let i = 0; patch && !patch.done && i < 180; i++) {
      // Manual mode pauses the usual frame loop. Let the camera request its next
      // patch even when an earlier one was still growing at the time of the draw.
      g.world.veg.update(g.camera, g.scene.fog.density);
      await wait(100);
    }
    if (patch && !patch.count) throw Error('Ground cover failed to grow');
    draw();
    const photo = document.createElement('img');
    photo.src = g.renderer.domElement.toDataURL('image/jpeg', .96);
    photo.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:99999';
    document.body.append(photo); await photo.decode();
    await new Promise(done => { window.__snapDone = done; window.__snap(prefix + id); });
    photo.remove();
    results[id] = [g.drawn.calls, Math.round(g.drawn.tris / 1000)];
  }
  return { samples, results, script: document.querySelector('script[src]').src };
}
const live = process.argv.includes('--live');
const server = live ? null : await createServer({ logLevel: 'silent', server: { host: '127.0.0.1', port: 5197, hmr: false, watch: null } });
let browser;
try {
  await server?.listen();
  browser = await Browser.launch();
  const url = live ? 'https://ruibinray.github.io/BloodOfNorth/?world=' + Date.now() : server.resolvedUrls.local[0];
  for (const chapter of ['q_morning', 'q_farm']) {
    const prefix = live ? 'live-world-' : process.argv.includes('--before') ? 'before-' : 'world-';
    const { value, thrown } = await browser.run(url, `(${inspect})('${chapter}', '${prefix}', ${JSON.stringify(NEST_LANE)})`, 240000);
    if (thrown.length) throw Error(thrown.join(' '));
    console.log(chapter, value);
  }
} finally { browser?.close(); await server?.close(); }
