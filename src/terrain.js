import { fbm2, valueNoise2, hash2i } from './noise.js';

export const size = 112;
export const presets = {
  alpine: { name: 'Alpine lake', seed: 4187, water: 10, relief: 25, trees: 42 },
  islands: { name: 'Archipelago', seed: 9212, water: 11, relief: 15, trees: 65 },
  canyon: { name: 'Red canyon', seed: 815, water: 7, relief: 18, trees: 10 },
  frost: { name: 'Frozen valley', seed: 2701, water: 9, relief: 29, trees: 24 },
};
export const limits = { seed: [0, 999999], water: [3, 19], relief: [5, 36], trees: [0, 100] };
export function parse(hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const name = params.get('land');
  const land = Object.hasOwn(presets, name) ? name : 'alpine';
  const state = { land };
  for (const [key, [min, max]] of Object.entries(limits)) {
    const raw = params.get(key);
    state[key] = /^\d{1,6}$/.test(raw) && +raw >= min && +raw <= max ? +raw : presets[land][key];
  }
  return state;
}
export function generate({ land, seed, water, relief, trees }) {
  const grid = [];
  let peak = 0,
    dry = 0;
  const offset = (hash2i(12, 8, seed) - 0.5) * 0.32;
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size,
        v = (z + 0.5) / size;
      const r = (salt) => hash2i(x * 13 + salt * 89, z * 23, seed);
      const continental = fbm2(u * 3.9, v * 3.9, seed, 5);
      const ridge = 1 - Math.abs(2 * fbm2(u * 5, v * 5, seed + 67, 4) - 1);
      const detail = valueNoise2(x / 4, z / 4, seed + 9);
      const center =
        0.5 + 0.14 * Math.sin(v * 6.2 + seed * 0.17) + 0.09 * Math.cos(v * 10 + seed * 0.02) + offset;
      const river = Math.abs(u - center) + 0.24 * (continental - 0.5) + 0.026 * (detail - 0.5);
      const bell = (cx, cz, w) => Math.exp(-((u - cx) ** 2 + (v - cz) ** 2) / w);
      let elevation;
      if (land === 'islands') {
        elevation = (continental - 0.38) * 2.35 + ridge * 0.17 + 0.16 - 0.25 * Math.hypot(u - 0.5, v - 0.5);
      } else if (land === 'canyon') {
        elevation =
          Math.min(1, Math.max(0, (river - 0.045) * 4.3)) * (0.63 + continental * 0.59) +
          (continental - 0.47) * 0.44;
        elevation = Math.floor(elevation * 10) / 10;
      } else {
        const hills =
          0.94 * bell(0.24 + offset, 0.25, 0.056) +
          0.59 * bell(0.77, 0.24 - offset, 0.042) +
          0.32 * bell(0.89, 0.81, 0.04);
        const bank = Math.min(1, Math.max(0, (river - 0.046 - 0.12 * bell(0.51, 0.68, 0.054)) * 5));
        elevation =
          (hills * (0.48 + 0.65 * ridge) + 0.38 + (continental - 0.5) * 0.81) * (0.11 + 0.89 * bank);
        elevation += (continental - 0.5) * 0.22 + (detail - 0.5) * 0.05;
      }
      const height = Math.max(2, Math.min(55, Math.round(4 + relief * elevation)));
      const wet = height < water;
      const snow = land === 'frost' || (land === 'alpine' && height > 23 + continental * 7);
      const rock = !snow && land === 'alpine' && height > 19 + continental * 8;
      const forest = valueNoise2(x / 14, z / 14, seed + 4);
      const tree =
        height > water + 1 &&
        !rock &&
        height < (land === 'frost' ? 22 : 27) &&
        r(1) < trees * 0.0017 * forest &&
        (land !== 'canyon' || r(17) < 0.42);
      grid.push({ height, wet, snow, rock, tree, tone: r(11), growth: r(19), forest });
      peak = Math.max(height, peak);
      if (!wet) dry++;
    }
  return { grid, peak, dry };
}
