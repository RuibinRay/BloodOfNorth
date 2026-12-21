// Metres from each island's centre. Each walk starts on an existing road and
// ends at the clear spot in front of its landmark. +Z points south.
export const WALKS = {
  jarnoy: {
    name: 'Red Iron Mine', color: 0xa44528, elevation: 27.8,
    path: [[28, 32], [9, 19], [-26, 20], [-54, 37], [-73, 50], [-100, 50]],
    labels: { town: 'Harbor', tower: 'Watchtower', furnaces: 'Furnaces', hamlet: 'Fishing village', hall: 'Hall' },
  },
  solvik: {
    name: 'The Dyers’ Court', color: 0xd4941e, elevation: 10,
    path: [[-80, 110], [-53, 104], [-40, 85], [-28, 62], [-5, 55]],
    labels: { quay: 'Quay', hall: 'Hall', cave: 'Sea cave' },
  },
  svartoy: {
    name: 'Wolf Watch', color: 0x3c4552, elevation: 12.5,
    path: [[14, -150], [38, -149], [55, -137], [78, -126], [96, -126]],
    labels: { harbor: 'Harbor', bridgeN: 'Bridge', town: 'Town', hall: 'Hall', pens: 'Thrall pen' },
  },
  myrholm: {
    name: 'Reed Landing', color: 0x327363, elevation: 0.46,
    path: [[20, -120], [-8, -120], [-36, -138], [-66, -138], [-87, -117]],
    labels: { landing: 'Harbor', hall: 'Hall', tower: 'Watchtower', stiltsW: 'Stilt village', stiltsE: 'Stilt village' },
  },
  skalloy: {
    name: 'The Twin Kilns', color: 0x953630, elevation: 15.5,
    path: [[40, 10], [61, 3], [78, -14], [91, -34], [91, -57]],
    labels: { harbor: 'Harbor', forge: 'Forge', quarry: 'Quarry', hall: 'Hall' },
  },
};

// The flag travels with the normal save. No chapter changes or quest handoffs.
export function visitLandmark(state, island, x, z) {
  if (!island?.walk || state.flags['walk_' + island.id]) return 0;
  const [dx, dz] = island.walk.path.at(-1);
  if (Math.hypot(x - island.x - dx, z - island.z - dz) > 4) return 0;
  state.flags['walk_' + island.id] = true;
  state.xp += 10;
  return 10;
}
