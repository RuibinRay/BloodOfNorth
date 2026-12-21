// Permanent village detail. Story-built gates, markets and ruined houses remain
// in mainland.js so they still change with the chapter.
import { M, at, box, cyl, sphere, rope, shieldGeo } from './geo.js';
import { heightAt } from './terrain.js';
import { stall } from './mainland.js';
import { MAIN } from './layout.js';
import * as P from './props.js';
import { rng } from '../core/util.js';

const quarterTurn = Math.PI / 2;

// A roofed way through the green. Only the two carved uprights are solid.
function passage(ctx, x, z, w) {
  const y = heightAt(x, z), b = ctx.b;
  for (const k of [-1, 1]) {
    const px = x + k * w;
    b.add(at(cyl(0.38, 0.53, 0.85, 7), px, y + 0.22, z), M.stone);
    b.add(at(box(0.41, 4.9, 0.41), px, y + 2.55, z), M.carved);
    for (const h of [0.75, 2.7, 4.05]) b.add(at(box(0.46, 0.13, 0.46), px, y + h, z), M.iron);
    b.add(at(box(0.24, 2.24, 0.26), px - k * 0.75, y + 3.63, z, 0, 0, k * 0.8), M.timber);
    ctx.addCircle(px, z, 0.5, 4.7);
    b.add(at(box(2 * w + 2.3, 0.22, 1.42), x, y + 4.88, z + k * 0.58, k * 0.53), M.turf);
    b.add(at(box(2 * w + 2.4, 0.2, 0.19), x, y + 4.48, z + k * 1.19), M.plank);
    for (const side of [-1, 1]) {
      b.add(at(box(0.17, 0.22, 2.48), px + k * 1.02, y + 5.05, z + side * 0.36, side * 0.53), M.carved);
      b.add(at(shieldGeo(0.52, 0.08, k + 1), px, y + 3.4, z + side * 0.28, quarterTurn), M.shield);
    }
  }
  b.add(at(box(2 * w + 1.6, 0.46, 0.4), x, y + 4.32, z), M.carved);
  b.add(at(cyl(0.13, 0.13, w * 2 + 2.8, 7), x, y + 5.24, z, 0, 0, quarterTurn), M.bark);
}

// Two open sides, a high ridge and a low back rail, leaving a clear aisle under the roof.
function fishHouse(ctx, x, z) {
  const b = ctx.b, y = heightAt(x, z);
  for (const k of [-1, 1]) {
    for (const dx of [-3.6, 0, 3.6]) {
      b.add(at(cyl(0.14, 0.2, 3.9, 8), x + dx, y + 1.27, z + k * 2.1), M.bark);
      ctx.addCircle(x + dx, z + k * 2.1, 0.2, 3);
      b.add(at(box(0.19, 0.19, 4.5), x + dx, y + 3.9, z + k * 0.99, k * 0.57), M.timber);
      b.add(at(box(0.24, 0.21, 5.2), x + dx, y + 3, z), M.timber);
    }
    b.add(at(box(8.5, 0.24, 3.45, 2), x, y + 3.75, z + k * 1.4, k * 0.57), M.thatch);
    b.add(at(box(8.7, 0.22, 0.2), x, y + 2.85, z + k * 2.82), M.plank);
  }
  b.add(at(cyl(0.14, 0.14, 9.3, 8), x, y + 4.7, z, 0, 0, quarterTurn), M.bark);
  P.dryingRack(ctx, x - 1.8, z + 1.8, 0);
  P.barrel(ctx, x + 2.6, z + 1.4); P.crate(ctx, x + 1.5, z + 1.6, 0.2, 0.96);
  P.dryingRack(ctx, x + 5.1, z - 1.6, -0.4);
}

function landing(ctx, world, dock) {
  const { x, z0: end, hw } = dock, z0 = end - 16, y = heightAt(x, z0) + 0.05;
  const slope = (dock.y - y) / (end - z0), b = ctx.b;
  world.platforms.push({ x, hw, z0, z1: end, y, slope });
  for (let z = z0; z < end; z += 0.5) {
    b.add(at(box(hw * 2, 0.15, 0.492), x, y + (z + 0.25 - z0) * slope - 0.075, z + 0.25, -Math.atan(slope)), M.plank);
  }
  for (const side of [-1, 1]) {
    const px = x + side * hw;
    b.add(at(box(0.19, 0.24, 16.1), px - side * 0.17, (y + dock.y) / 2 - 0.19, z0 + 8, -Math.atan(slope)), M.timber);
    for (let i = 0; i <= 6; i++) {
      const z = z0 + i * 4, h = y + Math.min(16, i * 4) * slope;
      b.add(at(cyl(0.11, 0.16, 3.4, 7), px, h - 0.58, z), M.bark);
      b.add(at(cyl(0.134, 0.134, 0.15, 7), px, h + 0.93, z), M.iron);
      if (i) {
        const dh = i <= 4 ? 4 * slope : 0, mid = [px, h + 0.6 - dh / 2, z - 2];
        b.add(rope([px, h + 0.93 - dh, z - 4], mid, 0.035), M.timber);
        b.add(rope(mid, [px, h + 0.93, z], 0.035), M.timber);
      }
    }
  }
  // Shore hoist and suspended sling.
  const X = x + 6, Z = z0 + 2, Y = heightAt(X, Z);
  b.add(at(cyl(0.18, 0.31, 6.9, 9), X, Y + 3, Z), M.bark);
  b.add(at(box(5.5, 0.23, 0.27), X - 1, Y + 4.3, Z, 0, 0, -0.21), M.timber);
  b.add(rope([X + 1.6, Y + 3.78, Z], [X, Y + 6.4, Z], 0.05), M.timber);
  b.add(rope([X, Y + 6.4, Z], [X - 3.4, Y + 5, Z], 0.05), M.timber);
  b.add(at(cyl(0.28, 0.28, 0.2, 10), X - 3.35, Y + 4.87, Z, quarterTurn), M.iron);
  b.add(rope([X - 3.35, Y + 4.86, Z], [X - 3.35, Y + 2.2, Z], 0.04), M.timber);
  for (const sign of [-1, 1]) {
    b.add(rope([X - 3.35, Y + 2.2, Z], [X - 3.35 + sign * 0.56, Y + 1.15, Z], 0.035), M.timber);
    b.add(at(box(0.09, 0.85, 1.07), X - 3.35 + sign * 0.42, Y + 1.15, Z), M.iron);
  }
  b.add(at(box(1.1, 0.8, 1.05), X - 3.35, Y + 1.15, Z), M.plank);
  ctx.addCircle(X, Z, 0.34, 6); ctx.addBox(X - 3.35, Z, 0.56, 0.53, 0, 1.6);
  fishHouse(ctx, x - 15, z0 - 2);
  P.barrel(ctx, x - 4.5, z0 + 0.5); P.barrel(ctx, x - 5.1, z0 + 1);
  P.crate(ctx, X + 1.4, Z - 0.8, 0.4, 1); P.cart(ctx, X + 5, Z - 5, -0.65);
  stall(ctx, X + 1.4, Z - 5.8, -1.95, 0x913526, 71);
}

// Drystone cairns above the beach and at forks on the birch trail.
function cairn(ctx, x, z, high) {
  const R = rng(Math.round(1173 + x * 71 + z)), y = heightAt(x, z);
  for (let i = 0; i < high; i++) {
    const w = 0.82 - i * 0.095;
    ctx.b.add(at(sphere(1, 6, 4), x + R() * 0.12, y + 0.27 * i, z, 0, R() * 3, 0.06, w, 0.23, w * 0.74), M.stone);
  }
  ctx.addCircle(x, z, 0.62, high * 0.27);
}

export function buildVillages(ctx, world, dock) {
  landing(ctx, world, dock);
  passage(ctx, 2.3, 99, 4);
  stall(ctx, 7.6, 64, -1.42, 0x883429, 51);
  stall(ctx, 8.1, 69, -1.7, 0xc9914a, 52);
  P.barrel(ctx, 7, 66.5); P.crate(ctx, 7.2, 71.2, 0.3, 0.86);
  P.cart(ctx, -8, 81, -0.55);
  for (const [x, z, h] of [[-3, 120, 5], [14, 114, 4], [32, 129, 6], [-18, 132, 5]]) cairn(ctx, x, z, h);

  const { x, z } = MAIN.find(s => s.id === 'bjornstead');
  passage(ctx, x, z + 176, 4.7);
  P.cart(ctx, x - 8, z + 166, 0.19); P.hayStack(ctx, x - 10.5, z + 167, 0.85);
  P.woodpile(ctx, x + 10, z + 165, 1.4, 4, 7);
  P.barrel(ctx, x + 8, z + 174); P.crate(ctx, x + 8.8, z + 173, 0.17, 0.86);
  P.dryingRack(ctx, x - 11.6, z + 187, 1.4);
  P.hayStack(ctx, x + 19, z + 138, 0.84); P.cart(ctx, x - 24, z + 138, 1.18);
  for (const [u, v, h] of [[-13, 67, 6], [-5, 68, 4], [-20, 39, 5], [-10, 35, 3], [-47, 37, 5], [-38, 23, 4]]) cairn(ctx, x + u, z + v, h);
}
