# Deep Space · Deck 07

**[Explore Deck 07 in your browser](https://hulkholden.github.io/deepspace/)**

[![Deck 07 with red and amber lights shining through the floor grille, glowing monitor banks and exposed overhead pipes](docs/deck-07.jpg)](https://hulkholden.github.io/deepspace/)

A first-person Three.js walkthrough of a spacecraft operations deck. Walk through two pressure frames to reach the observation window, or turn around to explore the equipment beside the aft airlock.

## Running the scene

Use Bun for package management and Node.js 22 or later for the build tools. The walkthrough needs a browser with hardware-accelerated WebGL 2 and floating-point render targets. The models, surface texture, and code are all served locally. Audio starts muted.

```sh
bun install --frozen-lockfile
bun run dev
```

Open the address printed by Vite. Run `bun run build` to produce the standalone static site in `dist/`. Use `bun run preview` to serve that build locally. The site uses relative asset paths and can be hosted under a subdirectory.

## Publishing to GitHub Pages

The [Pages workflow](.github/workflows/pages.yml) publishes the [live walkthrough](https://hulkholden.github.io/deepspace/) when you push a tag matching `v*`. It builds the tagged commit with the Bun version in `package.json` and the frozen lockfile, then uploads only `dist/`. Branch pushes and tag deletions skip deployment.

To publish, update the version in `package.json` and commit the changes. Tag that commit and push the tag. For example, for version 1.2.1, run

```sh
git tag -a v1.2.1 -m "Release v1.2.1"
git push origin refs/tags/v1.2.1
```

[Check the deployment](https://github.com/hulkholden/deepspace/actions/workflows/pages.yml) for the build log and site URL. The repository uses GitHub Actions as the Pages source, and the `github-pages` environment allows tags matching `v*`.

## Controls

| Action | Desktop |
| --- | --- |
| Walk and strafe | W A S D |
| Look around | Drag or use the arrow keys |
| Capture or release the pointer | Click the scene or press Esc |
| Run | Hold Shift |
| Inspect instruments | Hold the right mouse button |
| Flashlight | F |
| Cabin sound and footsteps | M |
| Hide or restore the interface | I |
| Controls and return to starting view | H |

On a touchscreen, use the left joystick to walk and swipe elsewhere to look. Double-tap for the flashlight. The keyboard icon opens the controls and reset menu.

## Editing the scene

- `src/scene.js` places equipment, collision bounds and light sources. Three.js coordinates are in metres, with Y up. The opening view looks toward negative Z.
- `src/hull.js` builds the floor, cabinets and wall terminals. `src/trench.js` builds the open grilles, pipework and inspection lights under the floor. `src/overhead.js` routes the ducts, cable looms and ceiling lights.
- `src/instruments.js` draws the ten animated display programs and bay signs. `src/markings.js` supplies the key legends, service labels and wear decals. The display content is simulated.
- `src/geometry.js` batches the rigid meshes by bay. `src/renderer.js` and `src/glsl/` handle deferred shading, shadows, ambient occlusion, volumetric light, reflections, depth of field and HDR bloom.
- `src/walk.js` handles navigation and collisions. `src/audio.js` synthesizes the cabin ambience and footsteps in the browser.

The four Sculta exports in `public/models/` are ready to load. To regenerate them after editing the sources, use Sculta 0.4.6 and Python 3 from the project root.

```sh
sculta eval --strict --scene --out public/models/bulkhead.glb models/bulkhead.sculta
sculta eval --strict --scene --out public/models/chair.glb models/chair.sculta
sculta eval --strict --scene --out public/models/case.glb models/case.sculta
python3 models/console.py
```

Sculta uses Z up and exports glTF with Y up. If you move the monitor openings in the console generator, update the display placements in `src/scene.js` to match. To regenerate the tileable metal texture, run `node tools/surface.mjs`. Its red and green channels store normal offsets, blue stores colour variation, and alpha stores roughness.
