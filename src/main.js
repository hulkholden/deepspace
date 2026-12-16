import * as T from 'three'
import { buildScene } from './scene.js'
import { signage } from './instruments.js'
import { lettering } from './markings.js'
import { createPipeline } from './renderer.js'
import { walk } from './walk.js'

const decks = [
  { id: 'deck-07', name: 'Deck 07', build: buildScene },
  { id: 'gallery', name: 'Deck 03', build: async () => (await import('./gallery.js')).buildGallery() },
]
const status = document.getElementById('status')
const canvas = document.getElementById('view')

async function start() {
  const renderer = new T.WebGLRenderer({ canvas, depth: false, stencil: false, powerPreference: 'high-performance' })
  if (!renderer.extensions.has('EXT_color_buffer_float'))
    throw Error('Floating-point render targets unavailable')
  const alloy = new T.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'textures/alloy.png')
  const pipeline = alloy.then((texture) => {
    texture.wrapS = texture.wrapT = T.RepeatWrapping
    texture.anisotropy = 4
    return createPipeline(renderer, {
      alloy: texture,
      decals: signage(),
      markings: lettering(),
    })
  })
  const camera = new T.PerspectiveCamera(68, innerWidth / innerHeight, 0.04, 32)
  const buttons = document.querySelectorAll('#decks button')
  const controls = walk(camera, choose)
  let active, requested, render
  function choose(i) {
    if (!decks[i]) return
    document.querySelector('dialog').close()
    location.hash = decks[i].id
  }
  buttons.forEach((button, i) => {
    button.onclick = () => choose(i)
  })

  // Keep the first visit to each deck lazy. A quick change of destination
  // while a model is downloading must never move the player back.
  async function select() {
    const deck = decks.find((item) => '#' + item.id === location.hash) || decks[0]
    requested = deck
    if (active === deck) {
      status.setAttribute('aria-hidden', 'true')
      document.body.classList.remove('loading')
      return
    }
    status.textContent = 'Loading ' + deck.name
    status.removeAttribute('aria-hidden')
    document.body.classList.add('loading')
    try {
      deck.ready ??= Promise.all([deck.build(), pipeline]).then(([world, prepare]) => ({
        navigation: world.navigation,
        draw: prepare(world),
      }))
      const { navigation, draw } = await deck.ready
      if (deck !== requested) return
      controls.enter(navigation)
      render = draw
      active = deck
      document.title = 'Deep Space — ' + deck.name
      document.getElementById('deck').textContent = deck.name
      canvas.setAttribute('aria-label', 'First-person view of ' + deck.name)
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', decks[i] === deck))
      status.setAttribute('aria-hidden', 'true')
      document.body.classList.remove('loading')
    } catch (err) {
      deck.ready = null
      if (deck === requested) unavailable(err)
    }
  }
  window.addEventListener('hashchange', select)
  select()
  const gl = renderer.getContext()
  const fences = []
  let last = 0
  renderer.setAnimationLoop((ms) => {
    if (!render || active !== requested) return
    // Drain completed GPU fences and cap work to 2 frames in flight so faster
    // displays (e.g. 120 Hz) never overflow the 3-buffer swapchain and stall.
    while (fences.length) {
      const [sync, created] = fences[0]
      if (gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.SIGNALED && ms - created < 250) break
      gl.deleteSync(sync)
      fences.shift()
    }
    if (fences.length >= 2) return
    const dt = last ? Math.min((ms - last) * 0.001, 0.05) : 0
    const light = controls.update(dt)
    if (render(camera, ms * 0.001, light)) {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      if (sync) {
        fences.push([sync, ms])
        gl.flush()
      }
    }
    last = ms
  })
}

function unavailable(err) {
  console.error(err)
  status.textContent = 'Deck unavailable. Check WebGL 2 support and reload.'
}
start().catch(unavailable)
