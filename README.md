# Voxel Terrain

Grow a forest, flood a valley or carve a canyon. Every landscape starts with a number. Share the link and a friend can open the same world, down to the trees.

**[Open the studio](https://maxihuang123-svg.github.io/voxel-terrain/)** · [Download the offline HTML](https://github.com/maxihuang123-svg/voxel-terrain/releases/latest/download/voxel-terrain.html)

## Demo

Watch the peaks rise, islands form and 397 trees grow in the snow. The final shot shows [the frozen valley](https://maxihuang123-svg.github.io/voxel-terrain/#land=frost&seed=2701&water=9&relief=29&trees=98) reloaded from the exported GLB file.

https://github.com/user-attachments/assets/14bd5bbf-180f-454a-b3a7-5059b1d00815

## Make a landscape

[![Alpine lake with snow-covered peaks and a river running through the middle](docs/studio.png)](https://maxihuang123-svg.github.io/voxel-terrain/)

1. Try [Archipelago](https://maxihuang123-svg.github.io/voxel-terrain/#land=islands), [Red canyon](https://maxihuang123-svg.github.io/voxel-terrain/#land=canyon) or [Frozen valley](https://maxihuang123-svg.github.io/voxel-terrain/#land=frost).
2. Enter a seed from 0 to 999999 or roll the die. Change sea level, mountain height and tree density. **Restore preset** returns to the original settings.
3. Drag to orbit and scroll or pinch to zoom. With the model focused, use the arrow keys, plus, minus and Home. **Map** looks straight down.
4. Choose **Share** to copy the settings. The link stores terrain parameters. Camera position and zoom stay local.

| [Archipelago](https://maxihuang123-svg.github.io/voxel-terrain/#land=islands) | [Red canyon](https://maxihuang123-svg.github.io/voxel-terrain/#land=canyon) |
| --- | --- |
| ![Turquoise islands](docs/islands.png) | ![Desert terraces](docs/canyon.png) |

## Take it with you

- **Image** saves a PNG from the current viewpoint without the controls.
- **3D model** exports the visible terrain, water and trees with vertex colors in a GLB. Open it in Blender or a glTF viewer. The terrain is a surface mesh, intended for rendering.
- **Heightmap** gives you a 112 × 112 grayscale PNG of ground elevation before water and trees. Multiply the 8-bit value by 55/255 and round to recover the block height. This export works without WebGL.

The offline edition is a single HTML file. Open it directly in a modern browser. It loads no remote scripts, fonts or textures. Links shared from that file open the public studio.

## Build and test

Use Node.js 22 or newer.

```sh
npm ci --prefer-offline
npm run build
npx playwright install chromium
npm test
```

Open `dist/index.html`. The same build writes `artifacts/voxel-terrain.html`. For an existing Chromium installation, set `CHROME_TEST_BINARY` to the executable.

[Noise](src/noise.js) supplies seeded value noise and fractal Brownian motion. [Terrain](src/terrain.js) combines them with a winding stream, ridges and biome-specific elevation profiles. [Model](src/model.js) emits the visible faces and tree geometry in a single mesh. Tests cover determinism, URL settings, all three exports, keyboard and mobile layouts, offline requests and the WebGL fallback.

[MIT license](LICENSE) · [Three.js notice](THREE-LICENSE.txt)
