// Soft ground shadows for nearby people. Each living figure has a diffuse core
// and two small contacts driven by the shin bones. All marks share a single draw.
import * as THREE from 'three';
import { TEX, shared } from './geo.js';
import { clamp } from '../core/util.js';

const actorLimit = 64 * 3, printLimit = 36, capacity = actorLimit + printLimit * 2;
const foot = new THREE.Vector3(), transform = new THREE.Matrix4();

export class ContactShadows {
  constructor(scene) {
    this.prints = [];
    const geometry = new THREE.PlaneGeometry().rotateX(-Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({
      map: TEX.dot, color: 0x18100b, transparent: true, opacity: 0.54,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    const batch = this.batch = new THREE.InstancedMesh(geometry, material, capacity);
    batch.count = 0; batch.frustumCulled = false;
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(batch);
  }

  update(g) {
    this.batch.count = 0;
    this.place(g, g.player);
    const wolf = g.story?.ch2?.wolf;
    if (wolf && wolf.pos.distanceToSquared(g.camera.position) < 24 * 24) {
      const { x, z } = wolf.pos, ground = this.surface(g.world, x, z, wolf.yaw);
      if (ground) this.stamp(ground, x, ground.y, z, 0.92, 2.1);
    }
    for (const n of g.npcs.values()) {
      if (this.batch.count > actorLimit - 3) break;
      if (n.visible && n.mode !== 'crew') this.place(g, n);
    }
    if (shared.uSnow.value <= 0.35) this.prints.length = 0;
    while (this.prints.length && g.state.playtime - this.prints[0].time >= 30) this.prints.shift();
    for (const mark of this.prints) {
      const { x, y, z, c, s, dx, dz, time, scale } = mark;
      const size = scale * clamp((30 - g.state.playtime + time) / 8, 0, 1);
      // Two impressions per stride, with a gap under the arch.
      const rise = dx * s + dz * c;
      this.stamp(mark, x + s * 0.07 * size, y + rise * 0.07 * size, z + c * 0.07 * size, 0.22 * size, 0.32 * size);
      this.stamp(mark, x - s * 0.09 * size, y - rise * 0.09 * size, z - c * 0.09 * size, 0.18 * size, 0.18 * size);
    }
    this.batch.visible = this.batch.count > 0;
    if (this.batch.visible) this.batch.instanceMatrix.needsUpdate = true;
  }

  surface(world, x, z, yaw) {
    const y = world.groundAt(x, z);
    if (y < 0) return;
    // Local tangent plane. Reject a cliff or deck edge instead of stretching across it.
    const dx = (world.groundAt(x + 0.24, z) - world.groundAt(x - 0.24, z)) / 0.48;
    const dz = (world.groundAt(x, z + 0.24) - world.groundAt(x, z - 0.24)) / 0.48;
    if (dx * dx + dz * dz > 1.6) return;
    return { x, y, z, dx, dz, c: Math.cos(yaw), s: Math.sin(yaw) };
  }

  leavePrint(g, actor) {
    const { h } = actor;
    const knee = Math.cos(h.phase) > 0 ? h.j.knR : h.j.knL;
    knee.localToWorld(foot.set(0, -0.465, 0.045));
    const mark = this.surface(g.world, foot.x, foot.z, actor.yaw);
    if (!mark || mark.y <= 0 || g.world.onIce(mark.x, mark.z) || Math.abs(mark.y - actor.pos.y) > 0.34) return;
    const last = this.prints.at(-1);
    if (last && (mark.x - last.x) ** 2 + (mark.z - last.z) ** 2 < 0.04) return;
    if (this.prints.length >= printLimit) this.prints.shift();
    this.prints.push({ ...mark, time: g.state.playtime, scale: h.scale });
  }

  stamp({ c, s, dx, dz }, px, py, pz, w, d) {
    transform.set(c * w, 0, s * d, px,
      (dx * c - dz * s) * w, 1, (dx * s + dz * c) * d, py + 0.016,
      -s * w, 0, c * d, pz, 0, 0, 0, 1);
    this.batch.setMatrixAt(this.batch.count++, transform);
  }

  place(g, actor) {
    const { pos, h, root } = actor;
    if (!root.visible || !h.bodyMesh.visible || actor.riding || h.lift || actor.float != null) return;
    const range = pos.distanceToSquared(g.camera.position);
    if (range >= 34 * 34) return;
    const { x, z } = pos, world = g.world;
    const plane = this.surface(world, x, z, actor.yaw);
    if (!plane || Math.abs(pos.y - plane.y) > 0.34) return;
    const size = h.scale * clamp((1156 - range) / 460, 0, 1);
    this.stamp(plane, x, plane.y, z, size * 1.12, size * 0.88);
    if (actor.dead || range > 16 * 16) return;
    for (const knee of [h.j.knL, h.j.knR]) {
      // Boot sole relative to the knee in buildBody (bodies.js).
      knee.localToWorld(foot.set(0, -0.465, 0.045));
      const ground = world.groundAt(foot.x, foot.z);
      const weight = clamp(1 - (foot.y - ground - 0.05 * h.scale) / (0.16 * h.scale), 0, 1);
      if (weight > 0.08 && Math.abs(ground - plane.y) < 0.5)
        this.stamp(plane, foot.x, ground, foot.z, size * 0.35 * weight, size * 0.56 * weight);
    }
  }
}
