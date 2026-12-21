// Permanent sights off the five island roads. The yard is oriented with the
// last approach, so the player enters along local +Z. Leave its centre clear.
import { at, M, box, cyl, sphere, cone, rope, tint, shieldGeo } from './geo.js';
import { heightAt } from './terrain.js';
import { GREAT } from './layout.js';
import { pole } from './realm_props.js';
import * as P from './props.js';
import { rng } from '../core/util.js';
import { buildMine } from './mine.js';

const Q = Math.PI / 2;
function yard(ctx, x, z, yaw, y = heightAt(x, z)) {
  const point = (u, v) => P.toWorld(x, z, yaw, u, v);
  function put(g, mat, u, h, v, rx = 0, ry = 0, rz = 0) {
    const [px, pz] = point(u, v);
    ctx.b.add(at(g, px, y + h, pz, rx, yaw + ry, rz), mat);
  }
  function beam(a, b, r, mat = M.timber) {
    const to = ([u, h, v]) => { const [X, Z] = point(u, v); return [X, y + h, Z]; };
    ctx.b.add(rope(to(a), to(b), r), mat);
  }
  const block = (u, v, w, d, h) => ctx.addBox(...point(u, v), w / 2, d / 2, yaw, h);
  const post = (u, v, h, r = 0.15) => {
    put(cyl(r * 0.84, r, h + 0.7, 7), M.bark, u, h / 2 - 0.35, v);
    ctx.addCircle(...point(u, v), r, h);
  };
  const paint = (g, col, u, h, v, ...angles) => put(tint(g, col, 0.13, 17), M.vcPlain, u, h, v, ...angles);
  return { point, put, beam, block, post, paint, yaw, y };
}

function mine(ctx, site) {
  const { put, paint, post, block, point, yaw } = site;
  buildMine(ctx, site);
  const R = rng(820);
  for (let i = -5; i <= 5; i++) {
    if (Math.abs(i) < 3) continue;
    const h = 10 - Math.abs(i) * 1.25 + R() * 1.6;
    const u = i * 2.04, v = 8.4 - Math.abs(i) * 0.9;
    put(sphere(1, 8, 5).scale(2.6, h * 0.7, 3.1), M.stone, u, h * 0.29, v, 0.1, R(), R() * 0.45);
    for (let k = 0; k < 6; k++) {
      const size = 0.3 + R() * 0.66;
      paint(sphere(1, 5, 4).scale(size, size * 0.62, 0.58), k % 2 ? 0x683b2b : 0x915533,
        u + R() * 1.6 - 0.8, h * (0.22 + R() * 0.36), v - 2.63, R(), R(), R());
    }
    block(u, v, 2.3, 5.2, h);
  }
  put(sphere(1, 10, 5).scale(5.8, 2.25, 2.5), M.stone, 0, 6.7, 5.15);
  for (const k of [-1, 1]) {
    post(k * 2.55, 3.45, 4.8, 0.32);
    put(box(0.3, 2.5, 0.37), M.plank, k * 1.76, 3.56, 3.4, 0, 0, k * 0.78);
    put(box(0.14, 0.11, 11), M.iron, k * 0.82, 0.12, -1.8);
    P.woodpile(ctx, ...point(k * 6, -3.8), yaw, 4, 7);
  }
  for (let i = 0; i < 12; i++) put(box(2.38, 0.1, 0.21), M.timber, 0, 0.04, 3 - i * 0.91);
  put(box(6.5, 0.52, 0.55), M.plank, 0, 4.41, 3.4);
  P.cart(ctx, ...point(-5.3, 0), yaw - 0.4);
  for (let i = 0; i < 28; i++) {
    const u = 4.9 + R() * 2.5, v = R() * 2.7;
    paint(sphere(0.53, 5, 4), i % 3 ? 0x8e4933 : 0x55443c, u, 0.06 + R() * 0.56, v, R(), R());
  }
  block(6.1, 1.35, 3, 3.1, 1.1);
}

function dyers(ctx, { put, paint, point, post, beam, yaw }) {
  const dyes = [0xaf3922, 0xe8b44b, 0x366777, 0xa14934, 0xf6dfa6];
  for (const side of [-1, 1]) {
    for (const v of [-5, 1, 7]) {
      post(side * 3, v, 4.7);
      post(side * 7, v, 3.4);
      beam([side * 3, 4.48, v], [side * 7, 3.15, v], 0.08);
      beam([-3, 4.48, v], [3, 4.48, v], 0.045);
      for (let i = -3; i <= 3; i++) {
        paint(cone(0.34, 0.87, 4).scale(1.45, 1, 0.15), dyes[(i + 3) % dyes.length],
          i * 0.78, 4.06, v, Math.PI, 0, i * 0.034);
      }
    }
    for (let i = 0; i < 16; i++) {
      const v = -4.65 + i * 0.75, dye = i % 2 ? 0xe4c580 : side > 0 ? 0x9c3f2c : 0x255860;
      paint(box(4.75, 0.05, 0.754), dye, side * 5, 3.82, v, 0, 0, -side * 0.32);
      paint(box(0.055, 0.42, 0.734), dye, side * 2.76, 4.33, v);
    }
    for (let i = 0; i < 5; i++) {
      const v = -3 + i * 1.95;
      put(cyl(0.79, 0.61, 1.02, 10), M.plank, side * 4.65, 0.51, v);
      for (const h of [0.2, 0.87]) put(cyl(0.65 + h * 0.17, 0.65 + h * 0.17, 0.07, 10), M.iron, side * 4.65, h, v);
      paint(cyl(0.71, 0.71, 0.06, 12), dyes[i], side * 4.65, 1.02, v);
      ctx.addCircle(...point(side * 4.65, v), 0.78, 1);
      paint(box(0.07, 2.35, 1.7), dyes[4 - i], side * 6.94, 1.98, v);
    }
    P.loom(ctx, ...point(side * 2.3, 9), yaw);
  }
  P.cart(ctx, ...point(-8.3, -7.5), yaw + 0.2);
}

function watch(ctx, { put, point, yaw }) {
  // A broken pair of basalt towers, open toward the ravine.
  for (const side of [-1, 1]) {
    const u = 6 * side;
    for (let row = 0; row < (side > 0 ? 12 : 8); row++) {
      for (let i = 0; i < 10; i++) {
        const a = (i + (row % 2) * 0.5) * Math.PI / 5;
        if (row > 5 + (side > 0 ? 4 : 0) + Math.sin(a) * 2 || (row === 11 && i % 2)) continue;
        put(box(1.73, 0.82, 1.06), M.stone, u + Math.sin(a) * 2.42, row * 0.83 + 0.36, 3 + Math.cos(a) * 2.42, 0, a);
      }
    }
    ctx.addCircle(...point(u, 3), 2.98, 8);
    pole(ctx, ...point(u - side * 2.94, 1), side > 0 ? 8 : 5.9, 'wolf', yaw - side * Q);
    for (let i = 0; i < 3; i++)
      put(shieldGeo(0.55, 0.1, i + 1), M.shield, u + (i - 1) * 1.2, 2.43, -0.01 + Math.abs(i - 1) * 0.22, -Q, (1 - i) * 0.38);
  }
  P.fireRing(ctx, ...point(-4.5, -4.8), 0.82);
  P.bench(ctx, ...point(-6.7, -4.8), yaw + Q);
  P.runestone(ctx, ...point(4.4, -4.5), yaw);
}

function kilns(ctx, { point, put, paint, y, yaw, beam }) {
  put(cyl(0.47, 0.57, 0.78, 9), M.bark, -3.5, 0.39, 1.3);
  put(box(0.52, 0.25, 0.44), M.iron, -3.5, 0.88, 1.3);
  put(box(1.09, 0.21, 0.57), M.iron, -3.5, 1.1, 1.3);
  put(cone(0.24, 0.48, 7), M.iron, -2.77, 1.09, 1.3, 0, 0, -Q);
  ctx.addCircle(...point(-3.5, 1.3), 0.6, 1.2);
  for (const side of [-1, 1]) {
    const u = side * 5.4;
    put(cyl(2.15, 3.5, 5.3, 12), M.stone, u, 2.55, 3);
    put(cyl(0.98, 2.35, 2.6, 12), M.stone, u, 6.41, 3);
    for (const [r, h] of [[3.1, 1.76], [2.51, 4.1], [2.31, 5.32], [1.32, 7.45]]) {
      put(cyl(r, r, 0.29, 12), M.iron, u, h, 3);
    }
    put(cyl(0.93, 0.93, 0.15, 12), M.ember, u, 7.72, 3);
    put(box(2.02, 2.01, 0.62), M.dark, u, 1.01, -0.26);
    for (let i = -3; i <= 3; i++) {
      paint(box(0.22, 0.65 + 0.26 * Math.cos(i), 0.1), 0xb2441d, u + i * 0.26, 0.56, -0.59);
      put(box(0.14, 0.42, 0.1), M.ember, u + i * 0.26, 0.35, -0.68);
    }
    for (const k of [-1, 1]) put(box(0.36, 2.3, 0.75), M.stone, u + k * 1.13, 1.12, -0.28);
    put(box(2.91, 0.42, 0.74), M.stone, u, 2.29, -0.25);
    const [x, z] = point(u, 3);
    ctx.addCircle(x, z, 3.58, 7.6);
    ctx.smoke.push({ x, z, y: y + 7.93, id: 'kiln' + side });
    P.woodpile(ctx, ...point(u, -5.4), yaw - side * 0.4, 6, 10);
    for (let i = 0; i < 8; i++) {
      const d = i * 0.54;
      beam([u - 0.6, d, 10 - d], [u + 0.6, d, 10 - d], 0.09);
    }
    for (const k of [-1, 1]) beam([u + k * 0.54, 0, 10], [u + k * 0.54, 4.8, 5.2], 0.12);
  }
  P.cart(ctx, ...point(8.9, -2.1), yaw + Q);
}

const DECK = 1.15;
function marshWalk(ctx, world, s) {
  const path = s.walk.path;
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i - 1], [u, v] = path[i], yaw = Math.atan2(u - x, v - z);
    const len = Math.hypot(x - u, z - v), n = Math.ceil(len / 0.54);
    const A = s.x + (x + u) / 2, B = s.z + (z + v) / 2;
    const { put, beam, block } = yard(ctx, A, B, yaw, DECK);
    world.addDeck({ x: A, z: B, yaw, hw: 1.82, hl: len / 2 + 0.48, y: DECK });
    for (let j = -1; j <= n; j++) {
      put(box(3.64, 0.16, len / n - 0.008), j % 5 ? M.plank : M.timber,
        0, -0.08 - i * 0.004, (j + 0.5) * len / n - len / 2);
    }
    for (const k of [-1, 1]) {
      put(box(0.21, 0.36, len + 0.92), M.bark, k * 1.47, -0.31, 0);
      // Keep a gap at each turning platform so the player can leave the walk.
      block(k * 1.72, 0, 0.19, len - 3.8, 1);
      const spans = Math.ceil(len / 5);
      for (let j = 0; j <= spans; j++) {
        const d = (len - 4) / spans, v = j * d - len / 2 + 2;
        const h = j % 3 === 0 ? 2.1 : 1.1;
        const p = k * 1.72;
        put(cyl(0.1, 0.15, h + 2.8, 6), M.bark, p, (h - 2.8) / 2, v);
        if (h > 2) {
          put(box(0.32, 0.4, 0.32), M.ember, p, h + 0.14, v);
          put(cone(0.38, 0.24, 4), M.iron, p, h + 0.44, v, 0, Q / 2);
        }
        if (j) {
          beam([p, 1, v], [p, 0.73, v - d / 2], 0.035);
          beam([p, 0.73, v - d / 2], [p, 1, v - d], 0.035);
        }
      }
    }
  }
}

function landing(ctx, { put, point, post, yaw, beam }) {
  for (const k of [-1, 1]) {
    for (const v of [-3.1, 1.7, 6.5]) {
      post(k * 4.5, v, 3.7, 0.2);
      beam([k * 4.5, 3.5, v], [-k * 0.95, 6.45, v], 0.15);
      beam([0, 3.4, v], [k * 4.5, 3.4, v], 0.11);
    }
    put(box(6.1, 0.32, 11.2, 2), M.thatch, k * 2.55, 4.51, 1.7, 0, 0, -k * 0.49);
    put(box(0.19, 0.29, 11.5), M.timber, k * 5.22, 3.11, 1.7);
    P.dryingRack(ctx, ...point(k * 3, 2.4), yaw + Q, k > 0);
    P.barrel(ctx, ...point(k * 3.1, -2.4));
    P.crate(ctx, ...point(k * 3.6, 5.5), yaw + 0.4, 1);
  }
  put(box(0.3, 0.29, 11.7), M.bark, 0, 5.96, 1.7);
}

export function buildIslandSites(ctx, world) {
  const sites = { jarnoy: mine, solvik: dyers, svartoy: watch, myrholm: landing, skalloy: kilns };
  for (const s of GREAT) {
    const { path, color } = s.walk, [u, v] = path.at(-1), [a, b] = path.at(-2);
    if (s.marsh) marshWalk(ctx, world, s);
    const x = s.x + u, z = s.z + v, yaw = Math.atan2(u - a, v - b);
    if (s.marsh) {
      // Lower the final three metres of the footbridge onto the landing.
      for (let i = 0; i < 4; i++) {
        const [X, Z] = P.toWorld(x, z, yaw, 0, 0.95 + i * 0.72), y = DECK - 0.14 * (i + 1);
        ctx.b.add(at(box(3.64, 0.23, 0.74), X, y - 0.115, Z, 0, yaw), M.plank);
        world.addDeck({ x: X, z: Z, hw: 1.82, hl: 0.37, yaw, y });
      }
    }
    const site = yard(ctx, x, z, yaw);
    if (s.id === 'jarnoy') world.mine = { x, z, y: site.y };
    sites[s.id](ctx, site);
    // A posted job where the trail ends. Keep the middle of the path open.
    site.post(1.45, -0.8, 1.94, 0.09);
    site.put(box(0.87, 1.04, 0.12), M.plank, 1.45, 1.41, -0.9);
    site.paint(box(0.57, 0.75, 0.035), 0xe7cf98, 1.45, 1.41, -0.99);
    for (let i = 0; i < 4; i++) site.put(box(0.35 - (i % 2) * 0.06, 0.026, 0.02), M.dark, 1.45, 1.62 - i * 0.1, -1.015);
    site.paint(cyl(0.074, 0.074, 0.04, 8), 0x982d23, 1.45, 1.17, -1.01, Q);
    if (s.marsh) continue;
    for (let i = 0; i < path.length - 1; i++) {
      const [dx, dz] = path[i], [ex, ez] = path[i + 1], bearing = Math.atan2(ex - dx, ez - dz);
      const [X, Z] = P.toWorld(s.x + dx, s.z + dz, bearing, 2.95, 4);
      pole(ctx, X, Z, i === 0 ? 4.2 : 3, color, bearing + Q);
      ctx.addCircle(X, Z, 0.14, 3);
    }
  }
}
