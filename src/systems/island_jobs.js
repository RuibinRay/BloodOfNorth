import * as THREE from 'three';
import { ISLAND_JOBS } from '../data/island_jobs.js';
import { WALKS } from '../world/island_paths.js';
import { M, box, cyl, sphere, tint } from '../world/geo.js';
import { tr } from '../i18n/i18n.js';

// Each display is derived from saved quest progress. Nothing is collected
// twice, and a restored chapter doesn't have to replay an action to rebuild it.
function display(id, root, fx) {
  function part(geo, mat, x, y, z, from, until = Infinity) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.userData = { from, until };
    m.receiveShadow = true;
    root.add(m);
    return m;
  }
  if (id === 'jarnoy') {
    part(cyl(0.195, 0.205, 0.49, 8), M.ember, -2.1, 2.3, 10, 1);
    for (const [u, h, v, start, end] of [[-1.8, 0.82, 29.8, 0, 3], [1.45, 1.24, -1.06, 4]]) {
      const token = part(tint(cyl(0.17, 0.17, 0.07, 10), 0xffbf56), M.vcPlain, u, h, v, start, end);
      token.rotation.x = Math.PI / 2;
    }
  } else if (id === 'solvik') {
    for (const side of [-1, 1]) part(cyl(0.07, 0.11, 3.5, 6), M.timber, side * 3, 6.22, -5, 3);
    part(box(6.5, 0.13, 0.15), M.plank, 0, 7.74, -5, 3);
    for (let i = -3; i <= 3; i++) {
      const g = new THREE.PlaneGeometry(0.76, 3.1, 3, 8), p = g.attributes.position;
      for (let j = 0; j < p.count; j++) p.setZ(j, -0.54 * Math.cos(p.getY(j)) - 0.025 * i * i);
      g.computeVertexNormals(); g.rotateY(Math.PI);
      part(tint(g, i % 2 ? 0x336484 : 0x204760), M.vcPlain, i * 0.76, 6.18, -5, 3);
    }
    part(tint(sphere(0.34), 0x336484), M.vcPlain, -2.3, 1.2, 8.9, 1, 3);
  } else if (id === 'svartoy') {
    for (const [u, h, v, step] of [[-4.5, 0.18, -4.8, 2], [4.1, 6.65, 3, 3]]) {
      const bowl = part(cyl(0.76, 0.46, 0.49, 8), M.iron, u, h, v, step);
      part(cyl(0.67, 0.67, 0.06, 8), M.ember, u, h + 0.25, v, step);
      const pos = root.localToWorld(new THREE.Vector3(u, h + 0.32, v));
      bowl.userData.fire = fx.addFire(pos.x, pos.y, pos.z, step === 2 ? 1.45 : 2.2, { on: false });
    }
  } else if (id === 'myrholm') {
    for (let i = -4; i <= 4; i++) {
      part(sphere(0.12).scale(1, 2.75, 0.58), M.iron, -3, 1.75, 2.4 + i * 0.31, 3);
      part(cyl(0.018, 0.018, 1.63, 4), M.timber, 1.48, 1.03, -26 + i * 0.3, 0, 1).rotation.x = 0.42;
      part(cyl(0.018, 0.018, 2.56, 4), M.timber, 1.48, 1.03 + i * 0.17, -26, 0, 1).rotation.x = Math.PI / 2;
    }
  } else if (id === 'skalloy') {
    part(box(0.67, 0.11, 0.15), M.ember, -3.5, 1.27, 1.3, 2, 3);
    for (let i = -1; i <= 1; i++) part(cyl(0.09, 0.05, 0.36, 7), M.iron, 8.9, 1.56, -2.1 + 0.29 * i, 4);
  }
}

export function installIslandJobs(g) {
  const jobs = [];
  for (const [id, def] of Object.entries(ISLAND_JOBS)) {
    const { x, z, board, island } = def.site;
    const path = WALKS[island].path, [u, v] = path.at(-1), [a, b] = path.at(-2);
    const root = new THREE.Group();
    root.position.set(x, WALKS[island].elevation, z);
    root.rotation.y = Math.atan2(u - a, v - b);
    display(island, root, g.fx);
    root.visible = false; g.scene.add(root);
    const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), M.ember);
    marker.visible = false; g.scene.add(marker);
    jobs.push({ id, def, root, marker });
    const canWork = () => !g.combat.active && !g.player.riding && !g.player.frozen && !g.player.dead;
    const boardId = id + '_board';
    g.world.addInteractable({
      id: boardId, x: board[0], z: board[1], r: 2.65,
      label: 'Side quest · ' + def.title,
      enabled: () => !g.state.quests[id] && canWork(),
      use: () => {
        if (g.state.quests[id] || !canWork()) return;
        g.quests.start(id);
        g.ui.toast(def.desc);
      },
    });
    for (const step of def.steps) {
      const [sx, sz] = step.marker.pos;
      const enabled = () => g.quests.at(id, step.id) && canWork();
      g.world.addInteractable({
        id: step.key, x: sx, z: sz, r: 2.15, label: step.text, enabled,
        use: () => {
          if (!enabled()) return;
          g.quests.notify('event', step.key);
          if (g.quests.isDone(id)) g.ui.toast(tr('+{0} renown', def.xp));
        },
      });
    }
  }
  return () => {
    const t = g.state.playtime;
    for (const { id, def, root, marker } of jobs) {
      const q = g.state.quests[id], step = q?.step ?? 0;
      const d = Math.hypot(root.position.x - g.player.pos.x, root.position.z - g.player.pos.z);
      root.visible = d < 155;
      if (root.visible) for (const part of root.children) {
        const data = part.userData;
        part.visible = step >= data.from && step < data.until;
        if (data.fire) data.fire.on = part.visible;
      }
      marker.visible = !q && d < 24 && g.settings.objectiveMarkers && g.mode === 'play';
      if (marker.visible) {
        const [x, z] = def.site.board;
        marker.position.set(x, root.position.y + 2.32 + Math.sin(t * 3) * 0.08, z);
        marker.rotation.y = t * 1.7;
      }
    }
  };
}
