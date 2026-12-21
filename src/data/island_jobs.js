import { GREAT, place } from '../world/layout.js';
import { WALKS } from '../world/island_paths.js';

// Jobs use the same local axes as each landmark. Positions are where Eirik
// stands to use a prop, so route assistance can actually reach the marker.
const jobs = {
  jarnoy: [
    'The Last Shift', 'Three miners came out of Red Iron Mine. Four went in. The foreman left a tally at the entrance.',
    [[-1.45, 10, 'Light the lamp inside the mine.'], [3.6, 21, 'Read the marks on the ore cart.'],
      [-1.75, 29, 'Take the fourth miner’s token.'], [1.45, -0.8, 'Hang the token on the tally board.']],
  ],
  solvik: [
    'A Sail for Two', 'Two sisters are launching their first boat. Their mother left enough blue dye for one sail.',
    [[3.26, 1, 'Soak the yarn in the blue vat.'], [-2.3, 7.6, 'Weave the sisters’ sail.'], [0, -4.6, 'Raise the blue sail over the court.']],
  ],
  svartoy: [
    'One Light for Home', 'Fishers still steer by the lights of Wolf Watch. The last keeper left his tinder under the bench.',
    [[-5.7, -4.8, 'Collect tinder by the bench.'], [-3.5, -4.7, 'Kindle the watch fire.'], [3.05, -0.4, 'Light the tower beacon.']],
  ],
  myrholm: [
    'The Empty Rack', 'The family at Reed Landing has gone hungry for two nights. Their net caught on the last bend of the boardwalk.',
    [[0, -26, 'Free the net at the last bend.'], [0, -11, 'Haul in the catch by the lanterns.'], [-1.9, 2.4, 'Hang the catch on the empty rack.']],
  ],
  skalloy: [
    'A Rivet for the Ferry', 'A ferry is taking on water. The smith needs one more iron rivet before the tide turns.',
    [[4.1, -4, 'Take charcoal from the woodpile.'], [5.4, -1.9, 'Heat the iron in the kiln.'],
      [-2.4, 1.3, 'Hammer the rivet on the anvil.'], [7.4, -2.2, 'Leave the rivet in the cart.']],
  ],
};

export function sitePoint(s, u, v) {
  const path = WALKS[s.id].path, [x, z] = path.at(-1), [a, b] = path.at(-2);
  const yaw = Math.atan2(x - a, z - b), sn = Math.sin(yaw), c = Math.cos(yaw);
  return [s.x + x + c * u + sn * v, s.z + z - sn * u + c * v];
}

export const ISLAND_JOBS = Object.fromEntries(GREAT.map(s => {
  const [title, desc, stops] = jobs[s.id], id = 's_site_' + s.id;
  const [x, z] = sitePoint(s, 0, 0);
  return [id, {
    kind: 'side', title, desc, xp: 25, site: { x, z, island: s.id, board: sitePoint(s, 1.45, -0.8) },
    steps: stops.map(([u, v, text], i) => ({
      id: 'work' + i, text, type: 'event', key: id + '_' + i, marker: { pos: sitePoint(s, u, v) },
    })),
  }];
}));

const cave = place('solvik', 'cave');
ISLAND_JOBS.s_site_fogbell = {
  kind: 'side', title: 'The Fog Bell', xp: 35,
  desc: 'The sisters sail home tonight. A wave tore the bell from its beam. Without it they may miss the channel in the fog.',
  site: { ...cave, island: 'solvik', cave: true, board: [cave.x - 2.6, cave.z + 3.3] },
  steps: [
    [-4.3, 16, 'Take the rope from the stranded skiff.'],
    [-5.2, 26, 'Recover the bronze bell on the beach.'],
    [5, 26, 'Hang the bell above the pier.'],
    [5, 11, 'Pull the line to guide the sisters home.'],
  ].map(([u, v, text], i) => ({
    id: 'work' + i, text, type: 'event', key: 's_site_fogbell_' + i, marker: { pos: [cave.x + u, cave.z + v] },
  })),
};
