# Deep Space

A first-person Three.js walkthrough of two spacecraft decks. Press **1** for the operations deck or **2** for the gallery. The keyboard icon opens the scene selector on desktop and touchscreens.

| [1 · Deck 07 · Operations](https://deepspace.holden.dev/) | [2 · Deck 03 · Gallery](https://deepspace.holden.dev/#gallery) |
| --- | --- |
| [![Monitor banks, overhead pipes and a glowing floor grille on Deck 07](docs/deck-07.jpg)](https://deepspace.holden.dev/) | [![Starlight through the windows, circular pressure frames and the reflected glow of the airlock on Deck 03](docs/deck-03.jpg)](https://deepspace.holden.dev/#gallery) |

On Deck 07, walk through the pressure frames to the observation window. On Deck 03, follow the floor lights past the window bays to the airlock. The gallery takes its curved frames and mix of cyan and amber lighting from [this reference](https://cdn.midjourney.com/813f31d4-57bd-460b-b8eb-85b2b7f0227e/0_0.png).

## Running the walkthrough

Use Bun for package management and Node.js 22 or later for the build tools. The walkthrough needs a browser with hardware-accelerated WebGL 2 and floating-point render targets. The models, surface texture, and code are all served locally. Audio starts muted.

```sh
bun install --frozen-lockfile
bun run dev
```

Open the address printed by Vite. Append `#gallery` to start on Deck 03. Each scene loads its models on first visit. Run `bun run build` to produce the standalone static site in `dist/`. Use `bun run preview` to serve that build locally. The site uses relative asset paths and can be hosted under a subdirectory.

## Deploying to Cloudflare Workers

The [deploy workflow](.github/workflows/deploy.yml) builds the site with Bun and deploys `dist/` as a Cloudflare Workers Static Assets project to [deepspace.holden.dev](https://deepspace.holden.dev/) using the `cf` CLI on pushes to `main` and manual `workflow_dispatch` runs. Pull requests run `cf deploy dist --dry-run` to validate the build and configuration.

To verify or deploy locally (requires Node.js 22.18+ for `cf`):

```sh
bun run deploy:dry-run
bun run deploy
```

[Check the deployment](https://github.com/hulkholden/deepspace/actions/workflows/deploy.yml) for the build and deploy logs.

## Controls

| Action | Desktop |
| --- | --- |
| Switch scenes | 1 or 2 |
| Walk and strafe | W A S D |
| Look around | Drag or use the arrow keys |
| Capture or release the pointer | Click the scene or press Esc |
| Run | Hold Shift |
| Inspect instruments | Hold the right mouse button |
| Flashlight | F |
| Cabin sound and footsteps | M |
| Hide or restore the interface | I |
| Controls and return to starting view | H |

On a touchscreen, use the left joystick to walk and swipe elsewhere to look. Double-tap for the flashlight. The keyboard icon opens the scene selector, controls and reset menu.

## Editing the scenes

- `src/main.js` selects the scene. `src/world.js` loads the models and provides shared helpers for placing equipment, collision bounds and light sources. Three.js coordinates are in metres, with Y up. The opening view looks toward negative Z.
- `src/scene.js` lays out Deck 07. `src/hull.js` builds the floor, cabinets and wall terminals. `src/trench.js` builds the open grilles, pipework and inspection lights under the floor. `src/overhead.js` routes the ducts, cable looms and ceiling lights.
- `src/gallery.js` places the pressure frames, windows, terminals and airlocks on Deck 03. `src/galleryHull.js` builds the polished floor, sidewalls, conduits and skylights.
- `src/instruments.js` draws the ten shared display programs, four gallery programs and bay signs. `src/markings.js` supplies the key legends, service labels and wear decals. The display content is simulated.
- `src/geometry.js` batches the rigid meshes by bay. `src/renderer.js` and `src/glsl/` handle deferred shading, shadows, ambient occlusion, volumetric light, reflections, depth of field and HDR bloom. Both decks use fullscreen FXAA after tone mapping.
- `src/walk.js` handles navigation and collisions. `src/audio.js` synthesizes the cabin ambience and footsteps in the browser.

The seven Sculta exports in `public/models/` are ready to load. To regenerate them after editing the sources, use Sculta 0.4.6 and Python 3 from the project root.

```sh
sculta eval --strict --scene --out public/models/bulkhead.glb models/bulkhead.sculta
sculta eval --strict --scene --out public/models/chair.glb models/chair.sculta
sculta eval --strict --scene --out public/models/case.glb models/case.sculta
python3 models/console.py
sculta eval --strict --scene --out public/models/iris.glb models/iris.sculta
sculta eval --strict --scene --out public/models/airlock.glb models/airlock.sculta
python3 models/avionics.py
```

Sculta uses Z up and exports glTF with Y up. If you move the monitor openings, update the display placements in `src/scene.js` for the console or `src/gallery.js` for the avionics rack and airlock. To regenerate the tileable metal texture, run `node tools/surface.mjs`. Its red and green channels store normal offsets, blue stores colour variation, and alpha stores roughness.
