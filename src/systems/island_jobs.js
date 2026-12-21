import * as THREE from 'three';
import { ISLAND_JOBS } from '../data/island_jobs.js';
import { WALKS } from '../world/island_paths.js';
import { M, box, cyl, sphere, tint, rope } from '../world/geo.js';
import { tr } from '../i18n/i18n.js';
import { makeShip } from '../world/props.js';
import { Humanoid } from '../entities/humanoid.js';

// Only build the crew when the bell has brought them into view. The heading
// and arrival are reconstructed from the save clock, including mid-crossing.
function returningSkiff(g) {
  const ship = makeShip({ L: 7.8, B: 2.35, D: .83, rise: .96, seed: 83 });
  ship.name = 'solvik-sisters';
  const add = (geo, mat, y) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = y; ship.add(mesh);
    return mesh;
  };
  add(cyl(.076,.13,6.1), M.timber, 3.36);
  add(cyl(.07,.07,5), M.timber, 5.92).rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) add(rope([0,6.23,0],[0,1.18,s*3.6],.027), M.timber, 0);
  const cloth = new THREE.PlaneGeometry(4.55, 3.45, 20, 10), p = cloth.attributes.position;
  for (let i = 0; i < p.count; i++) {
    p.setZ(i, .16 + .82 * Math.cos(p.getY(i)*.88) * Math.cos(p.getX(i)*.48));
  }
  cloth.computeVertexNormals();
  const sail = add(cloth, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true }), 4.16);
  const crew = [new Humanoid({ female: true, hairStyle: 'braid', tunic: 0x317591, hair: 0xd29045 }),
    new Humanoid({ female: true, hairStyle: 'bun', tunic: 0xa54325, hair: 0x663322 })];
  crew.forEach((h, i) => {
    h.root.position.set(i ? -.36 : .36, .25, i ? -1.44 : 1.4);
    h.setLoop('sit'); h.snap(); ship.add(h.root);
  });
  g.scene.add(ship);
  return (show, site, elapsed) => {
    ship.visible = show;
    if (!show) return;
    const f = Math.max(0, 1 - elapsed / 16) ** 1.55;
    ship.position.set(site.x + .6 + 12*f, -.08, site.z + 35.5 + 45*f);
    ship.rotation.y = Math.atan2(-12,-45);
    const dyed = g.quests.isDone('s_site_solvik');
    if (sail.userData.dyed !== dyed) {
      sail.userData.dyed = dyed;
      tint(cloth, 0xffffff);
      const colors = cloth.attributes.color, stripe = new THREE.Color();
      for (let i = 0; i < p.count; i++) {
        const border = Math.abs(p.getX(i)) > 2 || Math.abs(p.getY(i)) > 1.6;
        stripe.setHex(border ? 0xe4bf79 : dyed ? 0x266691 : 0xa24b33);
        stripe.multiplyScalar(i % 21 % 4 ? 1 : .72);
        colors.setXYZ(i, stripe.r, stripe.g, stripe.b);
      }
    }
    for (const h of crew) h.update(g.frameDt || 1/60);
  };
}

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
  if (id === 'fogbell') {
    for (let i = 0; i < 4; i++) {
      part(tint(new THREE.TorusGeometry(.39, .055, 5, 14), 0xdfae65), M.vcPlain,
        -2.77, .85 + .08 * i, 16, 0, 1).rotation.x = Math.PI / 2;
    }
    const profile = [[.05,.06],[.24,.13],[.33,.24],[.39,.68],[.51,.83],[.59,.88],[.59,.96],[.5,.96],[.31,.72],[.24,.31],[0,.2]];
    for (const hung of [false, true]) {
      const mesh = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, -h)), 20);
      const bell = part(tint(mesh, 0xd2984b), M.vcPlain, hung ? 5 : -6.1, hung ? 4.19 : 1.74,
        hung ? 27.3 : 26, hung ? 3 : 0, hung ? Infinity : 2);
      bell.userData.swing = hung;
    }
    part(rope([5,3.25,27.3], [6.22,3.18,26.9], .032), M.timber, 0,0,0,3);
    part(rope([6.22,3.18,26.9], [6.22,2.69,11], .032), M.timber, 0,0,0,3);
    part(cyl(.038,.038,1.04), M.timber, 6.22,2.17,11,3);
    part(new THREE.TorusGeometry(.18,.04,6,12), M.ember, 6.22,1.5,11,3);
  } else if (id === 'jarnoy') {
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
  let skiff;
  for (const [id, def] of Object.entries(ISLAND_JOBS)) {
    const { x, z, board, island, cave } = def.site;
    const path = WALKS[island].path, [u, v] = path.at(-1), [a, b] = path.at(-2);
    const root = new THREE.Group();
    root.position.set(x, cave ? 0 : WALKS[island].elevation, z);
    root.rotation.y = cave ? 0 : Math.atan2(u - a, v - b);
    display(cave ? 'fogbell' : island, root, g.fx);
    root.visible = false; g.scene.add(root);
    const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), M.ember);
    marker.visible = false; g.scene.add(marker);
    jobs.push({ id, def, root, marker });
    const canWork = () => g.quests.siteAvailable(def.site) && !g.combat.active && !g.player.riding && !g.player.frozen && !g.player.dead;
    const ring = () => { root.userData.rung = g.state.playtime; g.audio.play('fogbell'); };
    if (cave) g.world.addInteractable({
      id: id + '_ring', x: x + 5, z: z + 11, r: 2.15, label: 'Ring the fog bell',
      enabled: () => g.quests.isDone(id) && canWork() && g.state.playtime - (root.userData.rung ?? -10) > 3,
      use: ring,
    });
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
          if (cave && step === def.steps.at(-1)) {
            g.state.quests[id].rungAt = g.state.playtime;
            ring();
          }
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
      if (def.site.cave) {
        const show = root.visible && q?.status === 'done' && g.quests.siteAvailable(def.site);
        if (show && !skiff) skiff = returningSkiff(g);
        skiff?.(show, def.site, t - (q?.rungAt ?? t - 16));
      }
      if (root.visible) for (const part of root.children) {
        const data = part.userData;
        part.visible = step >= data.from && step < data.until;
        if (data.swing) {
          const dt = t - root.userData.rung;
          part.rotation.x = dt >= 0 && dt < 5 ? .64 * Math.sin(dt * 7) * Math.exp(-dt) : 0;
        }
        if (data.fire) data.fire.on = part.visible;
      }
      marker.visible = !q && d < 24 && g.quests.siteAvailable(def.site) && g.settings.objectiveMarkers && g.mode === 'play';
      if (marker.visible) {
        const [x, z] = def.site.board;
        marker.position.set(x, g.world.groundAt(x, z) + 2.32 + Math.sin(t * 3) * 0.08, z);
        marker.rotation.y = t * 1.7;
      }
    }
  };
}
