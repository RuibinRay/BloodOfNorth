import * as THREE from 'three';
import { M, TEX, at, box, cyl, sphere, tint, rope } from './geo.js';
import { makeShip, barrel, crate } from './props.js';
import { rng, smoothstep } from '../core/util.js';

// Local +Z faces the open sea. The boy and cat sit at +1.6, outside the vault.
export function buildSeaCave(ctx, world, scene, x, z) {
  const R = rng(3821);
  const put = (geo, mat, u, h, v, ...angles) => ctx.b.add(at(geo, x + u, h, z + v, ...angles), mat);
  const width = v => 4.9 + 4.1 * smoothstep(5, 12, v);
  const peak = v => 8.6 + 3.4 * smoothstep(6, 17, v) - 2.3 * smoothstep(22, 32, v);
  world.seaCave = {
    x, z,
    blocksCamera(px, py, pz) {
      const v = pz - z, u = Math.abs(px - x);
      if (v < 3 || v > 33 || u > 16) return false;
      return u > width(v) - 0.6 || py > peak(v) - 1.2 - 4 * (u / width(v)) ** 2;
    },
  };

  // Close the inner arch against an outer crown at both portals. The wet rock
  // catches blue light from below and warm pools of light around the lanterns.
  const lamps = [[-3.8, 3.8, 4.2], [3.8, 3.8, 4.2], [-7.5, 2.5, 14],
    [-7.5, 2.5, 26], [6.5, 2.8, 11], [6.5, 2.8, 19], [6.5, 2.8, 27]];
  const pos = [], uv = [], colors = [], indices = [];
  const ring = [[-1,-.45],[-1,.09],[-1,.28],[-.98,.47],[-.92,.63],[-.81,.78],
    [-.61,.9],[-.34,.95],[0,1],[.3,.98],[.61,.89],[.83,.77],[.94,.6],
    [1,.44],[1,.23],[1,.05],[1,-.45],[1.55,-.45],[1.55,.47],[1.38,.91],
    [.94,1.21],[.42,1.34],[0,1.4],[-.52,1.32],[-1.05,1.16],[-1.52,.77],[-1.55,-.45]];
  const N = ring.length;
  for (let i = 0; i <= 36; i++) {
    const v = 4 + i * 0.75;
    for (let j = 0; j < N; j++) {
      const [a, b] = ring[j], u = a * (width(v) + R() * 0.8), h = b * peak(v) + R() * 0.67;
      pos.push(u, h, v + (R() - .5) * .72);
      uv.push(v * .22, j * .45);
      const day = j > 16 ? .33 : .042 + .29 * Math.exp(-Math.min(i, 36 - i) * .32);
      const blue = .55 * Math.exp(-Math.abs(h - 1) * .31);
      let fire = 0;
      for (const [lx, ly, lz] of lamps) fire += 2.8 / (1 + (u-lx)**2 + (h-ly)**2 + (v-lz)**2);
      const k = .67 + R() * .53;
      colors.push(k * (day + fire), k * (day * 1.12 + blue + fire * .45), k * (day * 1.3 + blue * 1.2 + fire * .09));
      const n = i * N + j, next = i * N + (j + 1) % N;
      if (i) indices.push(n-N, next-N, n, n, next-N, next);
    }
  }
  for (const offset of [0, 36 * N]) {
    // Triangulate the irregular crescent without sealing the walkable opening.
    const outline = ring.map((_, j) => new THREE.Vector2(pos[(offset+j)*3], pos[(offset+j)*3+1]));
    // The cliff face needs its own front projection. Reusing the lengthwise
    // tunnel UV here stretches a single column of pixels across the portal.
    const start = pos.length / 3;
    for (let j = 0; j < N; j++) {
      const p = (offset + j) * 3, k = .24 + R() * .21;
      pos.push(pos[p], pos[p+1], pos[p+2]);
      uv.push(pos[p] / 5, pos[p+1] / 5);
      colors.push(k, k * 1.05, k * 1.09);
    }
    for (const face of THREE.ShapeUtils.triangulateShape(outline, [])) indices.push(...face.map(j => start + j));
  }
  const vault = new THREE.BufferGeometry();
  for (const [key, data, size] of [['position', pos, 3], ['uv', uv, 2], ['color', colors, 3]])
    vault.setAttribute(key, new THREE.Float32BufferAttribute(data, size));
  vault.setIndex(indices); vault.computeVertexNormals();
  const stone = new THREE.MeshBasicMaterial({ map: TEX.gCliff, vertexColors: true, side: THREE.DoubleSide });
  put(vault, stone, 0, 0, 0);

  for (const side of [-1, 1]) {
    world.addBox(x + side * 6.3, z + 6.4, 1.85, 2.6, 0, 10);
    world.addBox(x + side * 10.9, z + 10.4, 3.9, 1.7, 0, 12);
    world.addBox(x + side * 11.8, z + 21.5, 3.4, 9.7, 0, 13);
    // Stepped basalt buttresses break up the silhouette on the beach.
    for (let i = 0; i < 17; i++) {
      const v = 3.8 + i * 1.68, u = width(v) + 2.1 + R();
      const h = peak(v) * (.64 + .51 * R());
      put(tint(cyl(1.32, 2.6, h+4, 6, 5), 0x898990), stone, side*u, h/2-2, v, .07, R(), -.1*side);
      if (i < 5 || i > 12) put(tint(sphere(1, 6, 4), 0x929b96), stone, side*u, h, v, .23, R(), .2, 1.9, 1.44, 2.23);
      if (i < 4) {
        const r = 1.7 + R() * 1.25;
        put(tint(sphere(1, 6, 4), 0x999995), stone, side*(u+3), 3.4, v-2.5, .2, R(), .25, r, r*1.6, r);
        world.addCircle(x+side*(u+3), z+v-2.5, r, 7);
      }
    }
    for (let i = 0; i < 50; i++) {
      const v = 5 + R() * 26, r = .14 + R()**2 * .67, u = width(v) - .3 - R() * 1.05;
      const h = v < 12 ? 2.2 - (v-5)*.22 : side < 0 ? .76 : -.1;
      put(tint(sphere(r, 5, 4), i%3 ? 0x485257 : 0x789497), stone, side*u, h, v, R(), R(), 0);
    }
    for (let i = 0; i < 60; i++) {
      const v = 5 + R()*25, f = .23 + R()*.57, h = .6 + R()**2 * 2.5;
      put(tint(cyl(.18 + h*.11, .018, h, 5), 0x505c62), stone,
        side*width(v)*f, peak(v)*(1.04 - .33*f*f) - h*.32, v, 0, R(), R()*.17);
    }
  }
  for (const v of [4, 31]) for (let i = -3; i <= 3; i++) {
    const f = i / 4;
    put(tint(sphere(1, 6, 4), i%2 ? 0x818581 : 0x969a90), stone, width(v)*f, peak(v)*(1.21-.32*f*f), v,
      R()*.4, R()*.5, -.4*f, width(v)*.34, 1.55+R(), 1.7+R());
  }

  // The west beach leads to the stranded skiff. Across the channel, an L-shaped
  // timber pier shares its exact footprint and height with the walk surface.
  const skiff = makeShip({ L: 6.5, B: 1.9, D: .67, rise: .72, seed: 71 });
  skiff.position.set(x-2.1, .21, z+16); skiff.rotation.set(.06, -.13, -.22); scene.add(skiff);
  world.addBox(x-2.1, z+16, .88, 2.95, -.13, 1);
  barrel(ctx, x-7.2, z+20); crate(ctx, x-6.9, z+22, .3, .84);
  for (const [u, v, len, yaw] of [[5, 17.5, 20, 0], [-.5, 26, 8, Math.PI/2]]) {
    // Overlap the two decks by 5 cm so strict edge tests never drop a foot into the sea.
    world.addDeck({ x: x+u, z: z+v, hw: 1.5, hl: len/2 + .05, yaw, y: .86 });
    for (let i = 0; i < len/.25; i++) {
      const along = (i+.5)*.25-len/2;
      put(box(3 + R()*.11, .18, .24), M.plank, u+along*Math.sin(yaw), .77, v+along*Math.cos(yaw), 0, yaw, 0);
    }
    for (const s of [-1, 1]) put(box(.22,.31,len), M.timber, u+s*Math.cos(yaw),.55,v-s*Math.sin(yaw),0,yaw,0);
  }
  for (const u of [-3,0,3]) for (const v of [24.7,27.3]) {
    put(cyl(.13,.19,2.15), M.timber, u,-.26,v);
    put(rope([u,-.12,v],[u+.85,.69,v],.09),M.timber,0,0,0);
  }
  for (const u of [3.6,6.4]) for (let v = 11; v <= 27; v += 4) {
    if (u < 4 && v === 27) continue;
    put(cyl(.115,.16,3.5), M.timber, u,.13,v);
    if (v === 11) continue;
    put(rope([u,1.73,v-4],[u,1.43,v-2],.036), M.timber, 0,0,0);
    put(rope([u,1.43,v-2],[u,1.73,v],.036), M.timber, 0,0,0);
  }
  for (const u of [3.6,6.4]) put(box(.24,5.8,.24), M.carved, u,1.7,27.3);
  put(box(3.8,.35,.36), M.carved, 5,4.37,27.3);
  for (const s of [-1,1]) {
    put(box(.19,1.44,.19), M.timber, 5+s*.98,3.78,27.3,0,0,s*.78);
    for (const y of [3.21,3.32,4.19,4.49]) put(box(.29,.065,.4), M.iron, 5+s*1.4,y,27.3);
  }
  put(rope([5,4.23,27.3],[5,3.14,27.3],.055), M.timber, 0,0,0);
  // Keeper's notice and bronze-fitted lanterns.
  for (const u of [-3.3,-1.9]) put(box(.14,2.1,.14), M.timber, u,3.07,4);
  put(box(1.8,1,.14), M.carved,-2.6,3.48,4);
  put(tint(box(.67,.73,.035),0xecc582), M.vcPlain,-2.6,3.48,3.9);
  for (let i = 0; i < 5; i++) put(box(.32 + R()*.2,.026,.04), M.dark,-2.6,3.66-i*.09,3.87);
  world.addBox(x-2.6,z+4,.9,.12,0,2);
  for (const [u,h,v] of lamps) {
    put(cyl(.07,.11,h+1),M.timber,u,(h-1)/2,v);
    put(cyl(.19,.19,.52,7),M.ember,u,h,v);
    for (const s of [-1,1]) put(cyl(.19,.26,.14,7),M.iron,u,h+s*.3,v);
    for (let j=0;j<4;j++) put(box(.035,.56,.035),M.iron,u+Math.cos(j*1.57)*.19,h,v+Math.sin(j*1.57)*.19);
  }
}
