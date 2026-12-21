// Short, optional walks on solid ground. The player still owns interactions and story choices.
const limit = 80;
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const directions = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

// Bounded A* around structures, trees and water. Validate each edge at player scale and
// remove redundant corners. No navigation meshes or collision changes to scripted scenes.
export function walkingPath(world, start, goal, radius) {
  const length = distance(start, goal);
  if (length > limit) return null;
  const reach = length + 14;
  const boxes = world.boxes.filter(b => Math.abs(b.x - start.x) < reach + b.hw + b.hd &&
    Math.abs(b.z - start.z) < reach + b.hw + b.hd);
  const probe = { x: 0, z: 0 };
  function clear(a, b) {
    const n = Math.max(1, Math.ceil(distance(a, b) / 0.36));
    let height = world.groundAt(a.x, a.z);
    for (let i = 1; i <= n; i++) {
      const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n;
      const y = world.groundAt(x, z);
      if (y < -0.2 || Math.abs(y - height) > 0.7) return false;
      height = y;
      probe.x = x; probe.z = z;
      world.resolve(probe, 0.31, boxes);
      if (Math.abs(x - probe.x) + Math.abs(z - probe.z) > 0.001) return false;
    }
    return true;
  }
  if (length <= radius) return [];
  const end = { x: goal.x + (start.x - goal.x) * radius / length, z: goal.z + (start.z - goal.z) * radius / length };
  if (clear(start, end)) return [end];

  const first = { x: start.x, z: start.z, u: 0, v: 0, cost: 0, score: length };
  const open = [first], best = new Map([[0, 0]]);
  for (let visited = 0; open.length && visited < 700; visited++) {
    let k = 0;
    for (let i = 1; i < open.length; i++) if (open[i].score < open[k].score) k = i;
    const at = open[k];
    open[k] = open[open.length - 1]; open.pop();
    if (at.cost > best.get(at.u * 1024 + at.v)) continue;
    if (distance(at, goal) <= radius) {
      const path = [];
      for (let point = at; point.prev; point = point.prev) path.push(point);
      path.reverse();
      const result = [];
      let anchor = first;
      for (let i = 0; i < path.length; i++) {
        let j = Math.min(path.length - 1, i + 10);
        while (j > i && !clear(anchor, path[j])) j--;
        anchor = path[j]; result.push({ x: anchor.x, z: anchor.z }); i = j;
      }
      return result;
    }
    for (const [du, dv] of directions) {
      const u = at.u + du, v = at.v + dv, key = u * 1024 + v;
      const cost = at.cost + (du && dv ? Math.SQRT2 : 1) * 0.8;
      if (cost > reach || cost >= (best.get(key) ?? Infinity) - 1e-6) continue;
      const next = { u, v, x: start.x + u * 0.8, z: start.z + v * 0.8, cost, prev: at };
      if (!clear(at, next)) continue;
      best.set(key, cost);
      next.score = cost + 1.16 * distance(next, goal);
      open.push(next);
    }
  }
  return null;
}

// Timed escapes, the ice crossing, stealth, chases and unstable ground need manual steering.
const manualQuests = new Set(['q_ashes', 'q_ice', 'q_taken', 'q_pens', 'q_blackshore']);
const manualSteps = new Set(['q_axe.home', 'q_peddlers.chase', 'q_marsh.ground', 'q_ironwolf.out']);
// Only the approach is assisted. Cutting the boughs and placing them require interaction.
const campStops = new Map([['boughs', 1.55], ['shelter', 1.55], ['food', 1.55], ['harvest', 1.55],
  ['wolf', 6.8], ['snare', 0.55], ['cook', 1.9], ['sleep', 1.55]]);
// A scripted event can be anything from opening a door to fighting a fleet.
// Only offer the walk when a live interaction actually exists at the marker.
function approach(g, tracked, marker) {
  const { step, id } = tracked;
  if (g.guided && id === 'q_white' && campStops.has(step.id)) return campStops.get(step.id);
  if (g.npcs?.get(step.marker?.npc)?.mode === 'lead' && step.type === 'reach') return 2.6;
  if (step.type === 'talk') return 1.65;
  if (step.type === 'activity') return 1.25;
  if (step.type === 'reach') return Math.max(0.85, (step.r || 0) - 0.6);
  if ((!g.guided && !tracked.def?.site) || step.type !== 'event' || g.story?.stealthActive || g.player.float != null) return 0;
  if (step.marker?.npc) {
    const n = g.npcs.get(step.marker.npc);
    if (n?.visible && !n.dead && n.talk) return 1.65;
  }
  const it = g.world.nearestInteractable(marker);
  if (!it) return 0;
  const at = it.pos ? it.pos() : it, gap = distance(at, marker);
  // Stay inside the interaction radius regardless of the direction of arrival.
  return gap < 1.5 && it.r - gap > 0.8 ? Math.min(1.65, it.r - gap - 0.45) : 0;
}
function eligible(g, tracked, marker) {
  return marker && tracked && !manualQuests.has(tracked.id) && !manualSteps.has(tracked.id + '.' + tracked.step.id) &&
    g.settings.objectiveMarkers && !g.combat.active &&
    !g.player.riding && !g.player.frozen && !g.ravens.eye &&
    distance(g.player.pos, marker) <= limit && approach(g, tracked, marker) > 0;
}
export function walkTarget(g, tracked, marker) {
  return g.mode === 'play' && eligible(g, tracked, marker);
}
export function previewTrail(g, tracked, marker) {
  if (!eligible(g, tracked, marker) || g.player.crouch || g.player.float != null) return null;
  return walkingPath(g.world, g.player.pos, marker, approach(g, tracked, marker));
}

export class Trail {
  stop() { this.step = null; this.path = null; }
  steer(p, ctrl, manual, dt) {
    const g = p.game, inp = g.input;
    if (!ctrl || manual || !inp.held('trail') || p.crouch || p.dodgeT > 0 ||
        ['attack', 'block', 'interact', 'dodge', 'crouch', 'sprint'].some(k => inp.held(k))) return this.stop();
    if (!this.step && !inp.hit('trail')) return;
    const tracked = g.quests.fieldList()[0], step = tracked?.step;
    if (!step || (this.step && this.step !== step)) return this.stop();
    const mk = g.story.markerFor(step);
    if (!walkTarget(g, tracked, mk)) {
      if (!this.step) g.ui.toast('Choose a nearby walking objective or move manually.');
      return this.stop();
    }
    const leader = g.npcs.get(step.marker?.npc)?.mode === 'lead';
    const radius = approach(g, tracked, mk);
    const gap = distance(p.pos, mk);
    if (!this.step) { this.step = step; this.stall = 0; this.age = 0; }
    if (gap <= radius + 0.13) {
      if (!leader) return this.stop();
      this.path = null; this.stall = 0;
      return;
    }
    this.age += dt;
    if (!this.path || (this.age > 0.45 && distance(mk, this.goal) > 0.75)) {
      this.age = 0; this.goal = { x: mk.x, z: mk.z };
      this.path = walkingPath(g.world, p.pos, mk, radius);
    }
    if (!this.path?.length || this.stall > 1) {
      g.ui.toast('No clear path. Move past the obstacle and try again.');
      return this.stop();
    }
    while (this.path.length && distance(this.path[0], p.pos) < 0.12) this.path.shift();
    if (!this.path.length) { this.path = null; return; }
    const target = this.path[0], remaining = distance(target, p.pos);
    this.stall = !p.moving && p.speed > 0.2 ? this.stall + dt : 0;
    return { x: (target.x - p.pos.x) / remaining, z: (target.z - p.pos.z) / remaining };
  }
}
