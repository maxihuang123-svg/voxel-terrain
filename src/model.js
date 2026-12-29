import * as T from 'three';
import { size } from './terrain.js';

const palettes = {
  alpine: ['#83a957', '#a5bf68', '#467645', '#22583c', '#29aeb7', '#126389'],
  islands: ['#9ebf52', '#bfdc79', '#478c46', '#23624a', '#42d9c7', '#16819e'],
  canyon: ['#dc8652', '#efb465', '#779561', '#477359', '#51c2b9', '#237f90'],
  frost: ['#d9ecee', '#f5fbff', '#578c83', '#305863', '#99dfe4', '#4c8cb1'],
};
const color = (hex) => new T.Color(hex);
export function landscape(state, { grid }) {
  const { land, water } = state;
  const [grass, meadow, leaf, pine, shallow, deep] = palettes[land].map(color);
  const sand = color(land === 'canyon' ? '#f6c880' : '#ebd39a');
  const dirt = color(land === 'canyon' ? '#a44229' : '#8c674a');
  const stone = color(land === 'canyon' ? '#d46635' : '#888883');
  const base = color(land === 'canyon' ? '#713329' : '#535355');
  const ice = color('#edf6f6');
  const positions = [],
    colors = [],
    indices = [];
  function quad(a, b, c, d, shade) {
    const i = positions.length / 3;
    positions.push(...a, ...b, ...c, ...d);
    for (let n = 0; n < 4; n++) colors.push(shade.r, shade.g, shade.b);
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  function top(x, z, X, Z, y, c) {
    quad([x, y, z], [x, y, Z], [X, y, Z], [X, y, z], c);
  }
  function box(x, y, z, w, h, d, c) {
    const X = x + w,
      Y = y + h,
      Z = z + d;
    top(x, z, X, Z, Y, c);
    quad([x, y, z], [X, y, z], [X, y, Z], [x, y, Z], c);
    quad([x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z], c);
    quad([X, y, Z], [X, y, z], [X, Y, z], [X, Y, Z], c);
    quad([X, y, z], [x, y, z], [x, Y, z], [X, Y, z], c);
    quad([x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z], c);
  }
  const visible = (x, z) =>
    x < 0 || x >= size || z < 0 || z >= size ? 0 : Math.max(water - 0.18, grid[z * size + x].height);
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++) {
      const { height: h, wet, snow, rock, tree, tone, growth, forest } = grid[z * size + x];
      const y = visible(x, z);
      const cliff = land === 'canyon';
      let c = grass.clone().lerp(meadow, 1 - forest);
      if (wet) c = shallow.clone().lerp(deep, Math.min(1, (water - h - 1) / 7));
      else if (snow) c = ice.clone();
      else if (rock) c = stone.clone().lerp(ice, tone * 0.32);
      else if (h <= water + 1) c = sand.clone();
      const ambient = [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ].filter(([dx, dz]) => visible(x + dx, z + dz) > y + 0.2).length;
      c.multiplyScalar((1 - ambient * 0.086) * (1 + (tone - 0.5) * (wet ? 0.08 : 0.18)));
      top(x, z, x + 1, z + 1, y, c);
      // Only exposed sides are needed. Split the silhouette into layers of soil and rock.
      function side(ax, az, bx, bz, bottom) {
        if (bottom >= y) return;
        const edge = bottom === 0;
        const levels = edge ? [1.4, 3.8, Math.max(4, h - 2), h - 0.82, y] : [h - 0.82, y];
        let low = bottom;
        for (const hi of levels) {
          const high = Math.min(y, hi);
          if (high <= low) continue;
          const shade = wet
            ? deep
            : high === y
              ? c
              : high <= 1.4
                ? base
                : high <= 3.8
                  ? stone
                  : cliff
                    ? dirt
                    : h > 21
                      ? stone
                      : dirt;
          quad(
            [ax, low, az],
            [bx, low, bz],
            [bx, high, bz],
            [ax, high, az],
            shade.clone().multiplyScalar(0.78 + tone * 0.18),
          );
          low = high;
        }
      }
      side(x, z, x, z + 1, visible(x - 1, z));
      side(x + 1, z + 1, x + 1, z, visible(x + 1, z));
      side(x + 1, z, x, z, visible(x, z - 1));
      side(x, z + 1, x + 1, z + 1, visible(x, z + 1));
      if (wet && tone < 0.021)
        box(x + 0.13, y + 0.015, z + 0.36, 0.74, 0.034, 0.14, ice.clone().lerp(shallow, 0.52));
      if (tree) {
        const f = 0.74 + growth * 0.72;
        const trunk = color('#604131');
        if (cliff) {
          box(x + 0.2, h, z + 0.2, 0.6, 2 * f, 0.6, pine);
          box(x + 0.6, h + 0.7, z + 0.25, 0.76, 0.35, 0.4, pine);
          box(x + 1.04, h + 0.7, z + 0.25, 0.32, 0.82, 0.4, pine);
        } else {
          box(x + 0.27, h, z + 0.27, 0.46, 2 * f, 0.46, trunk);
          const foliage = pine.clone().lerp(leaf, tone);
          const layers = land === 'islands' ? [2, 2.4, 1.5] : [2.15, 1.65, 1.1, 0.56];
          layers.forEach((span, i) => {
            const w = span * f,
              cap = snow && i === layers.length - 1;
            box(
              x + 0.5 - w / 2,
              h + (0.83 + i * 0.88) * f,
              z + 0.5 - w / 2,
              w,
              1.02 * f,
              w,
              cap ? ice : foliage.clone().multiplyScalar(0.82 + i * 0.14),
            );
          });
        }
      }
    }
  quad([0, 0, 0], [size, 0, 0], [size, 0, size], [0, 0, size], base);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  g.translate(-size / 2, 0, -size / 2);
  const mesh = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  mesh.name = 'Landscape ' + state.seed;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
