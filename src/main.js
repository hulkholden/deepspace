import * as T from 'three'
import { buildScene } from './scene.js'
import { instruments, signage } from './instruments.js'
import { lettering } from './markings.js'
import { createPipeline } from './renderer.js'
import { walk } from './walk.js'

async function start() {
  const renderer = new T.WebGLRenderer({
    canvas: document.getElementById('view'),
    powerPreference: 'high-performance',
  })
  if (!renderer.extensions.has('EXT_color_buffer_float'))
    throw Error('Floating-point render targets unavailable')
  const [world, alloy] = await Promise.all([
    buildScene(),
    new T.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'textures/alloy.png'),
  ])
  alloy.wrapS = alloy.wrapT = T.RepeatWrapping
  alloy.anisotropy = 4
  const screens = instruments()
  const render = createPipeline(renderer, world.root, world.lamps, {
    alloy,
    decals: signage(),
    markings: lettering(),
    displays: screens.displays,
  })
  const camera = new T.PerspectiveCamera(68, innerWidth / innerHeight, 0.04, 32)
  const update = walk(camera, world.obstacles)
  let last = 0
  renderer.setAnimationLoop((ms) => {
    const dt = Math.min((ms - last) * 0.001, 0.05)
    const light = update(dt)
    screens.update(ms * 0.001)
    render(camera, ms * 0.001, light)
    if (!last) {
      document.body.classList.remove('loading')
      document.getElementById('status').setAttribute('aria-hidden', 'true')
    }
    last = ms
  })
}
start().catch((err) => {
  console.error(err)
  document.getElementById('status').textContent = 'Deck unavailable. Check WebGL 2 support and reload.'
})
