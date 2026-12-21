import test from 'node:test';
import assert from 'node:assert/strict';
import { WALKS, visitLandmark } from '../../src/world/island_paths.js';
import { GREAT, PLACES } from '../../src/world/layout.js';
import { buildRealmHeights, localChartAt } from '../../src/world/realm.js';
import { nearPolyline } from '../../src/core/util.js';

buildRealmHeights();
for (const s of GREAT) {
  test(s.name + ' has a connected route, valid map labels and a one-time discovery', () => {
    const { path, labels } = WALKS[s.id];
    const [a, b] = path[0], [dx, dz] = path.at(-1);
    const x = s.x + dx, z = s.z + dz;
    assert.ok(s.roads.some(r => nearPolyline(a, b, r, 1) < 1), 'trail must branch from an existing road');
    for (const key in labels) assert.ok(PLACES[s.id][key], key);
    assert.equal(localChartAt(x, z)?.id, s.id);
    const state = { xp: 100, flags: {} };
    assert.equal(visitLandmark(state, s, s.x + a, s.z + b), 0);
    assert.equal(visitLandmark(state, s, x, z), 10);
    const resumed = JSON.parse(JSON.stringify(state));
    assert.equal(visitLandmark(resumed, s, x, z), 0);
    assert.equal(resumed.xp, 110);
  });
}
