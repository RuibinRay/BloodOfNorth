import * as THREE from 'three';
import { M, TEX, box, cyl, sphere, tint } from './geo.js';
import { rng } from '../core/util.js';
import * as P from './props.js';

// Coordinates inside Red Iron Mine are metres from its tally board clearing.
// The first gallery opens into a double-width working chamber beyond the lamp.
export function buildMine(ctx, site) {
  const { put, point, block, paint, yaw, beam } = site;
  const R = rng(961);
  const lamps = [[1.9, 5], [-2.1, 10], [2.1, 15], [-4.7, 20], [4.7, 24], [-3, 29]];
  // A continuous ring mesh. Bake warm light into the facets instead of paying
  // for six extra point lights in every outdoor material on the islands.
  const pos = [], colors = [], index = [], uv = [];
  const ring = [[-1, -0.6], [-1, 1.2], [-1, 3.3], [-0.82, 4.6], [-0.4, 5.4],
    [0, 5.65], [0.4, 5.4], [0.82, 4.6], [1, 3.3], [1, 1.2], [1, -0.6]];
  const N = ring.length;
  for (let row = 0; row <= 60; row++) {
    const v = 3.2 + row * 0.5, w = 3.05 + 2.95 * THREE.MathUtils.smoothstep(v, 14, 18);
    for (let j = 0; j < N; j++) {
      const [side, h] = ring[j], u = side * (w + R() * 0.52);
      const H = h + (R() - 0.5) * 0.36 + Math.max(0, w - 3.5) * Math.max(0, h - 3) * 0.23;
      pos.push(u, H, v);
      uv.push(v / 4.4, j * 0.31);
      const k = 0.57 + R() * 0.58, sky = 0.025 + 0.21 * Math.exp((3 - v) * 0.5);
      let light = 0;
      for (const [a, b] of lamps) light += 0.72 / (1 + (u - a) ** 2 + (H - 2.3) ** 2 + (v - b) ** 2);
      colors.push((sky + light) * k * 2, (sky * 1.22 + light * 0.38) * k * 2, (sky * 1.52 + light * 0.08) * k * 2);
      if (row && j) {
        const i = row * N + j;
        index.push(i - N - 1, i - N, i, i, i - 1, i - N - 1);
      }
    }
  }
  const lining = new THREE.BufferGeometry();
  lining.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  lining.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  lining.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  lining.setIndex(index); lining.computeVertexNormals();
  const rock = new THREE.MeshBasicMaterial({ map: TEX.gCliff, vertexColors: true, side: THREE.DoubleSide });
  put(lining, rock, 0, 0, 0);

  // End wall, solid sides and overburden. Only the rock outside the lining
  // blocks the player. The front of the first timber frame stays open.
  block(0, 35, 22, 6, 9);
  put(tint(box(14, 8, 1.5, 4), 0x515159), rock, 0, 3.3, 32.6);
  for (const k of [-1, 1]) {
    block(k * 6.55, 9.85, 7.5, 13.3, 7);
    block(k * 8.2, 24.3, 5.5, 16.2, 9);
    for (let v = 7; v <= 34; v += 3) {
      const wide = v < 16 ? 4.3 : 7.5;
      put(sphere(1, 8, 5).scale(2.25, 4.8 + R() * 2, 3.9), M.stone, k * (wide + 1.35), 2.1, v, 0.08, 0, 0.12);
    }
    put(box(0.14, 0.12, 22), M.iron, k * 0.82, 0.14, 14.7);
    for (let i = 0; i < 36; i++) {
      const v = 5 + R() * 26, w = v < 16 ? 2.63 : 5.25;
      paint(sphere(0.15 + R() * 0.39, 5, 4), i % 5 ? 0x50494a : 0x904529, k * w, 0.04, v, R(), 0, R());
    }
  }
  for (let v = 4; v <= 25; v += 0.94) put(box(2.4, 0.11, 0.19), M.timber, 0, 0.07, v);
  for (let v = 7; v < 36; v += 4) {
    const wide = v < 16 ? 5.8 : 9.3;
    put(sphere(1, 10, 6).scale(wide, 2.6 + R(), 5.4), M.stone, 0, v < 12 ? 9.9 : 11.7, v, 0, 0, R() * 0.12);
  }
  for (const v of [5, 10, 15, 20, 25, 30]) {
    const w = v <= 15 ? 2.55 : 5.15, h = v <= 15 ? 4.18 : 5.22;
    for (const k of [-1, 1]) {
      put(box(0.34, h + 0.5, 0.43), M.timber, w * k, h / 2, v);
      ctx.addCircle(...point(w * k, v), 0.24, h);
      beam([k * w, h - 1.45, v], [k * (w - 1.5), h, v], 0.18);
      for (const H of [0.4, h - 1.48]) put(box(0.38, 0.16, 0.48), M.iron, k * w, H, v);
    }
    put(box(2 * w + 1, 0.45, 0.47), M.plank, 0, h, v);
  }
  for (const [u, v] of lamps) {
    beam([u, 2.6, v], [u, v > 15 ? 5.22 : 4.2, v], 0.035, M.iron);
    put(cyl(0.17, 0.19, 0.48, 7), v === 10 ? M.dark : M.ember, u, 2.3, v);
    for (const h of [2.03, 2.57]) put(cyl(0.23, 0.23, 0.09, 7), M.iron, u, h, v);
  }
  for (let i = 0; i < 58; i++) {
    const u = R() * 11 - 5.5, h = 2.1 + u * 0.23 + R() * 1.34;
    const seam = new THREE.IcosahedronGeometry(0.39 + R() * 0.37, 0).scale(1.6, 0.6, 0.67);
    put(tint(seam, i % 4 ? 0x984b2f : 0xd18a5a, 0.58, i), rock, u, h, 31.66, R() * 0.3, 0, R() * 0.44);
  }
  for (let i = 0; i < 14; i++) {
    put(tint(new THREE.IcosahedronGeometry(1, 1).scale(1.4, 1.9 + R(), 0.88), 0x595562, 0.5, i), rock,
      i * 0.9 - 5.8, i % 2 ? -0.95 : 6.72, 31.81, 0.2, R(), 0);
  }
  // A loaded ore cart, with four tally cuts and a missing wheel.
  put(box(1.36, 0.86, 2.35), M.plank, 3.72, 1.01, 22.96);
  block(3.72, 22.96, 1.56, 2.4, 1.5);
  for (const u of [2.99, 4.45]) for (const v of [22.24, 23.67])
    if (u !== 2.99 || v !== 22.24) put(cyl(0.56, 0.56, 0.14, 10), M.iron, u, 0.58, v, 0, 0, Math.PI / 2);
  for (let i = 0; i < 14; i++) paint(sphere(0.29, 6, 4), i % 2 ? 0x82492a : 0x5a4232, 3.32 + R() * 0.84, 1.44, 22.15 + R() * 1.6);
  for (let i = 0; i < 4; i++) paint(box(0.047, 0.48, 0.03), 0xf1cd91, 3.4 + i * 0.2, 1.04, 21.77, 0, 0, -0.18);
  P.barrel(ctx, ...point(-4.7, 24)); P.crate(ctx, ...point(-4.25, 25.4), yaw, 1);
  P.woodpile(ctx, ...point(-3.8, 18.8), yaw, 3, 6);
  put(box(1.18, 0.64, 0.9), M.stone, -1.8, 0.3, 30);
}
