import * as T from 'three'
import { soundscape } from './audio.js'

const $ = (id) => document.getElementById(id)
const clamp = T.MathUtils.clamp
export function walk(camera, selectDeck) {
  const canvas = $('view'),
    body = document.body.classList,
    keys = new Set()
  const help = document.querySelector('dialog'),
    joystick = $('stick')
  const stepSound = soundscape($('audio'))
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  let navigation
  const motion = new T.Vector2(),
    stick = new T.Vector2()
  let yaw,
    pitch,
    step = 0,
    lastStep = 0,
    torch = false,
    zoom = false,
    bob = 0
  let drag = null,
    stickId = null,
    lastTap = 0

  function restart() {
    clear()
    const start = navigation.start(innerWidth / innerHeight)
    yaw = start.yaw
    pitch = start.pitch
    camera.position.set(start.x, navigation.eyeHeight, start.z)
    step = lastStep = bob = 0
    body.remove('moved')
    torch = false
    camera.zoom = 1
  }
  function enter(deck) {
    navigation = deck
    restart()
  }
  function moveView(x, y, scale) {
    yaw -= (x * scale) / camera.zoom
    pitch = clamp(pitch - (y * scale) / camera.zoom, -1.4, 1.4)
    body.add('moved')
  }
  function clear() {
    drag = null
    keys.clear()
    motion.set(0, 0)
    zoom = false
    stickId = null
    stick.set(0, 0)
    joystick.firstElementChild.style.transform = ''
  }
  function controls() {
    if (help.open) {
      help.close()
      return
    }
    if (document.pointerLockElement) document.exitPointerLock()
    clear()
    body.remove('clean')
    help.showModal()
  }
  $('help').onclick = $('close').onclick = controls
  $('reset').onclick = () => {
    help.close()
    restart()
  }
  help.onclick = (e) => {
    const b = help.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) help.close()
  }
  const expand = $('expand')
  expand.hidden = !document.fullscreenEnabled
  expand.onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }
  document.addEventListener('fullscreenchange', () => {
    expand.setAttribute('aria-pressed', !!document.fullscreenElement)
    expand.title = document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen'
    expand.setAttribute('aria-label', expand.title)
  })
  window.addEventListener('blur', clear)
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const number = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)
    if (number && !e.repeat) {
      selectDeck(Number(number[1]) - 1)
      return
    }
    if (!navigation) return
    if (e.code === 'KeyH' && !e.repeat) {
      controls()
      return
    }
    if (help.open) return
    if (e.code.startsWith('Arrow')) e.preventDefault()
    keys.add(e.code)
    if (e.repeat) return
    if (e.code === 'KeyF') torch = !torch
    if (e.code === 'KeyI') body.toggle('clean')
    if (e.code === 'KeyM') $('audio').click()
    if (e.code === 'Escape') body.remove('clean')
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  document.addEventListener('pointerlockchange', () => {
    clear()
    body.toggle('locked', !!document.pointerLockElement)
    if (!document.pointerLockElement) body.remove('clean')
  })
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerdown = (e) => {
    if (e.button === 2) {
      zoom = true
      return
    }
    if (document.pointerLockElement || drag || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, distance: 0 }
  }
  canvas.onpointermove = (e) => {
    if (document.pointerLockElement) {
      moveView(e.movementX, e.movementY, 0.0021)
      return
    }
    if (drag?.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    drag.x = e.clientX
    drag.y = e.clientY
    drag.distance += Math.hypot(dx, dy)
    moveView(dx, dy, e.pointerType === 'touch' ? 0.0044 : 0.0038)
  }
  window.addEventListener('pointerup', (e) => {
    if (e.button === 2) zoom = false
    if (e.pointerId === stickId) {
      stickId = null
      stick.set(0, 0)
      joystick.firstElementChild.style.transform = ''
    }
    if (e.pointerId !== drag?.id) return
    if (drag.distance < 4) {
      if (e.pointerType === 'touch') {
        if (e.timeStamp - lastTap < 340) torch = !torch
        lastTap = e.timeStamp
      } else if (canvas.requestPointerLock) {
        canvas.requestPointerLock()?.catch(() => {}) // Drag remains available in embedded views.
      }
    }
    drag = null
  })
  window.addEventListener('pointercancel', clear)
  function steer(e) {
    if (e.pointerId !== stickId) return
    const r = joystick.getBoundingClientRect()
    stick
      .set(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2)
      .divideScalar(38)
      .clampLength(0, 1)
    joystick.firstElementChild.style.transform = 'translate(' + stick.x * 34 + 'px,' + stick.y * 34 + 'px)'
    body.add('moved')
  }
  joystick.onpointerdown = (e) => {
    stickId = e.pointerId
    joystick.setPointerCapture(stickId)
    steer(e)
  }
  joystick.onpointermove = steer

  // Circular footprint versus the cabinets, chair bases and gate thresholds.
  function collide(pos) {
    const radius = 0.21
    pos.z = clamp(pos.z, navigation.nearZ, navigation.farZ)
    for (const o of navigation.obstacles) {
      const dx = pos.x - clamp(pos.x, o.x - o.w, o.x + o.w)
      const dz = pos.z - clamp(pos.z, o.z - o.d, o.z + o.d)
      const d = Math.hypot(dx, dz)
      if (d < radius && d > 0) {
        pos.x += (dx * (radius - d)) / d
        pos.z += (dz * (radius - d)) / d
      }
    }
  }

  const pressed = (key) => Number(keys.has(key))
  const desired = new T.Vector2()
  const bayEl = $('bay')
  let lastArea = bayEl.textContent
  let lastAspect = 0,
    lastFov = 0,
    lastZoom = 0
  function update(dt) {
    const ax = pressed('ArrowRight') - pressed('ArrowLeft'),
      ay = pressed('ArrowDown') - pressed('ArrowUp')
    if (ax || ay) moveView(ax, ay, dt * 1.57)
    const run = keys.has('ShiftLeft') || keys.has('ShiftRight')
    desired
      .set(pressed('KeyD') - pressed('KeyA') + stick.x, pressed('KeyS') - pressed('KeyW') + stick.y)
      .clampLength(0, 1)
      .multiplyScalar(run ? 3.29 : 1.72)
    motion.lerp(desired, 1 - Math.exp(-dt * 17))
    const p = camera.position,
      beforeX = p.x,
      beforeZ = p.z
    p.x += (motion.x * Math.cos(yaw) + motion.y * Math.sin(yaw)) * dt
    p.z += (motion.y * Math.cos(yaw) - motion.x * Math.sin(yaw)) * dt
    collide(p)
    collide(p)
    const distance = Math.hypot(p.x - beforeX, p.z - beforeZ)
    if (distance > 0.0004) body.add('moved')
    step += distance * (run ? 3.85 : 4.7)
    if (step - lastStep > Math.PI) {
      lastStep = step
      stepSound()
    }
    bob = T.MathUtils.damp(bob, Math.min(1, distance / (dt + 0.0001)), 10, dt)
    p.y = navigation.eyeHeight + (reduced ? 0 : 0.016 * bob * Math.cos(step * 2))
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
    const aspect = innerWidth / innerHeight
    const fov = navigation.fov(aspect)
    const targetZoom = zoom ? 1.97 : 1
    let nextZoom = T.MathUtils.damp(camera.zoom, targetZoom, 18, dt)
    if (Math.abs(nextZoom - targetZoom) < 1e-5) nextZoom = targetZoom
    if (aspect !== lastAspect || fov !== lastFov || nextZoom !== lastZoom) {
      camera.aspect = lastAspect = aspect
      camera.fov = lastFov = fov
      camera.zoom = lastZoom = nextZoom
      camera.updateProjectionMatrix()
    }
    const area = navigation.area(p.z)
    if (lastArea !== area) bayEl.textContent = lastArea = area
    return torch ? 12 : 0
  }
  return { enter, update }
}
