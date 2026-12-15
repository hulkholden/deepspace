import * as T from 'three'
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js'
import surfaceVert from './glsl/surface.vert?raw'
import surfaceFrag from './glsl/surface.frag?raw'
import lightFrag from './glsl/light.frag?raw'
import volumeFrag from './glsl/volume.frag?raw'
import finalFrag from './glsl/final.frag?raw'
import { instruments } from './instruments.js'
import { batch } from './geometry.js'

const uniform = (value) => ({ value })
const target = (w = 1, h = 1, opts = {}) =>
  new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, ...opts })
function buffers(size = 1) {
  return new T.WebGLRenderTarget(size, size, {
    count: 3,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
    depthTexture: new T.DepthTexture(size, size),
  })
}
function shader(fragmentShader, uniforms, defines = {}) {
  return new T.ShaderMaterial({
    vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv=uv;
      gl_Position=vec4(position,1.);
    }`,
    fragmentShader,
    uniforms,
    defines,
    depthWrite: false,
    depthTest: false,
  })
}
const downsample = `
  varying vec2 vUv;
  uniform vec2 stepUV;
  uniform sampler2D src;
  uniform bool prefilter;
  vec3 tap(vec2 off) {
    vec3 c=texture2D(src,vUv+off*stepUV).rgb;
    float b=max(c.r,max(c.g,c.b));
    return prefilter ? c*smoothstep(.33,1.55,b) : c;
  }
  void main() {
    vec3 a=tap(vec2(-1.,-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,1.));
    vec3 b=tap(vec2(-2.,0.))+tap(vec2(2.,0.))+tap(vec2(0.,2.))+tap(vec2(0.,-2.));
    gl_FragColor=vec4(a*.15+b*.06+tap(vec2(0.))*.16,1.);
  }`

// The rigid hull allows us to bake the depth maps once. The moving camera,
// specular highlights, monitor emissions and deck reflections stay live.
function shadowMaps(renderer, scene, lamps) {
  const size = 3072
  const atlas = target(size, size, {
    type: T.UnsignedByteType,
    depthBuffer: true,
    depthTexture: new T.DepthTexture(size, size),
  })
  atlas.depthTexture.compareFunction = T.LessEqualCompare
  atlas.depthTexture.minFilter = atlas.depthTexture.magFilter = T.LinearFilter
  const center = [],
    power = []
  // Store shadow transforms in a texture to fit mobile WebGL uniform limits.
  const matrices = new Float32Array(lamps.length * 16)
  const depthMaterial = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide })
  scene.overrideMaterial = depthMaterial
  renderer.setRenderTarget(atlas)
  renderer.clear()
  renderer.autoClear = false
  lamps.forEach(({ pos, rgb, range, radius, aim, fov }, i) => {
    center.push(new T.Vector4(...pos, range * range))
    power.push(new T.Vector4(...rgb, aim ? radius : -radius))
    const matrix = new T.Matrix4()
    if (!aim) return
    if (i >= 36) throw Error('Shadow atlas is full')
    const camera = new T.PerspectiveCamera(fov, 1, 0.05, range)
    camera.position.set(...pos)
    camera.lookAt(...aim)
    atlas.viewport.set((i % 6) * 512, Math.floor(i / 6) * 512, 512, 512)
    renderer.setRenderTarget(atlas)
    renderer.render(scene, camera)
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).toArray(matrices, i * 16)
  })
  scene.overrideMaterial = null
  renderer.autoClear = true
  depthMaterial.dispose()
  const shadowData = new T.DataTexture(matrices, 4, lamps.length, T.RGBAFormat, T.FloatType)
  shadowData.needsUpdate = true
  return {
    atlas: uniform(atlas.depthTexture),
    center: uniform(center),
    power: uniform(power),
    shadowData: uniform(shadowData),
  }
}

// The two texels per emitter hold its finite line segment and radiance.
// Keep them out of the global loop over all the lights in the corridor.
function trenchTable(bays) {
  const data = new Float32Array(bays.length * 24)
  bays.forEach((emitters, bay) => {
    emitters.forEach(({ x, y, z, half, color, power, r }, i) => {
      const offset = bay * 24 + i * 8
      data.set([x, y, z, half], offset)
      color
        .clone()
        .multiplyScalar(power)
        .toArray(data, offset + 4)
      data[offset + 7] = r
    })
  })
  const table = new T.DataTexture(data, 6, bays.length, T.RGBAFormat, T.FloatType)
  table.needsUpdate = true
  return table
}

// Both decks draw through one set of full-resolution targets and one bloom
// chain. Only static geometry, shadow maps and the reflection probe are local.
export function createPipeline(renderer, textures) {
  let revision = 0
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2))
  quad.frustumCulled = false
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  function pass(mat, out, face = 0) {
    quad.material = mat
    renderer.setRenderTarget(out, face)
    renderer.render(quad, ortho)
  }

  const g = buffers(),
    small = buffers(),
    hdr = target()
  const mip = { minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true }
  const deck = target(1, 1, mip)
  const haze = target()
  const levels = Array.from({ length: 5 }, () => target())
  const blur = shader(downsample, {
    src: uniform(null),
    stepUV: uniform(new T.Vector2()),
    prefilter: uniform(true),
  })
  const finish = shader(finalFrag, {
    src: uniform(hdr.texture),
    depth: uniform(g.depthTexture),
    phase: uniform(0),
    focus: uniform(1),
    clip: uniform(new T.Vector2()),
  })
  levels.forEach((level, i) => {
    finish.uniforms['glow' + i] = uniform(level.texture)
  })
  // FXAA detects edges in the tone-mapped image, including emissive strips
  // and reflections that aren't edges in the geometry buffers.
  const color = target(1, 1, { type: T.UnsignedByteType })
  const fxaa = shader(FXAAShader.fragmentShader, {
    tDiffuse: uniform(color.texture),
    resolution: uniform(new T.Vector2()),
  })
  function resize() {
    revision++
    const budget = matchMedia('(pointer: coarse)').matches ? 1150000 : 2900000
    const ratio = Math.min(devicePixelRatio * 1.16, 1.75, Math.sqrt(budget / (innerWidth * innerHeight)))
    const w = Math.round(innerWidth * ratio),
      h = Math.round(innerHeight * ratio)
    renderer.setSize(w, h, false)
    g.setSize(w, h)
    hdr.setSize(w, h)
    color.setSize(w, h)
    fxaa.uniforms.resolution.value.set(1 / w, 1 / h)
    haze.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
    deck.setSize(Math.ceil(w * 0.4), Math.ceil(h * 0.4))
    small.setSize(deck.width, deck.height)
    levels.forEach((level, i) => level.setSize(Math.ceil(w / 2 ** (1 + i)), Math.ceil(h / 2 ** (1 + i))))
  }
  resize()
  window.addEventListener('resize', resize)
  function composite(camera, t) {
    let input = hdr
    for (const level of levels) {
      blur.uniforms.prefilter.value = input === hdr
      blur.uniforms.src.value = input.texture
      blur.uniforms.stepUV.value.set(1 / input.width, 1 / input.height)
      pass(blur, level)
      input = level
    }
    finish.uniforms.phase.value = t % 30
    finish.uniforms.focus.value = 1 / camera.zoom
    finish.uniforms.clip.value.set(camera.near, camera.far)
    pass(finish, color)
    pass(fxaa, null)
  }

  return function prepare({ root, lamps, trenchLights, gallery = false }) {
    const screens = instruments(gallery)
    const defines = gallery ? { GALLERY: 1 } : {}
    const material = new T.ShaderMaterial({
      glslVersion: T.GLSL3,
      defines,
      vertexShader: surfaceVert,
      fragmentShader: surfaceFrag,
      uniforms: {
        alloy: uniform(textures.alloy),
        decals: uniform(textures.decals),
        markings: uniform(textures.markings),
        displays: uniform(screens.displays),
        time: uniform(0),
        reflected: uniform(false),
      },
    })
    const scene = new T.Scene()
    scene.add(batch(root, material))
    const probe = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType, depthBuffer: false, ...mip })
    const light = shader(
      lightFrag,
      {
        ...shadowMaps(renderer, scene, lamps),
        trench: uniform(trenchLights ? trenchTable(trenchLights) : null),
        haze: uniform(haze.texture),
        paint: uniform(null),
        surface: uniform(null),
        lights: uniform(null),
        depth: uniform(null),
        reflection: uniform(null),
        environment: uniform(null),
        invVP: uniform(new T.Matrix4()),
        time: material.uniforms.time,
        eye: uniform(new T.Vector3()),
        forward: uniform(new T.Vector3()),
        viewport: uniform(new T.Vector2()),
        mirror: uniform(false),
        probe: uniform(false),
        lamp: uniform(0),
        lens: uniform(1),
      },
      { ...defines, COUNT: lamps.length },
    )
    // The beams share the light pass's camera, depth and shadow atlas. Only
    // fixtures with suspended dust in their cone need volumetric integration.
    const beams = lamps.flatMap(({ scatter }, i) => (scatter ? [new T.Vector2(i, scatter)] : []))
    const volume = shader(
      volumeFrag,
      { ...light.uniforms, beams: uniform(beams) },
      {
        COUNT: lamps.length,
        BEAMS: beams.length,
      },
    )
    function view(camera, buffer, out, face = 0) {
      material.uniforms.reflected.value = out === deck
      renderer.setRenderTarget(buffer)
      renderer.render(scene, camera)
      const u = light.uniforms
      u.invVP.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
      u.eye.value.setFromMatrixPosition(camera.matrixWorld)
      camera.getWorldDirection(u.forward.value)
      u.paint.value = buffer.textures[0]
      u.surface.value = buffer.textures[1]
      u.lights.value = buffer.textures[2]
      u.depth.value = buffer.depthTexture
      u.viewport.value.set(buffer.width, buffer.height)
      u.lens.value = camera.projectionMatrix.elements[5] * 0.5
      u.mirror.value = out === deck
      u.probe.value = out === probe
      u.reflection.value = out === hdr ? deck.texture : null
      if (out === hdr) pass(volume, haze)
      pass(light, out, face)
    }
    const cubeBuffer = buffers(256)
    const cube = new T.CubeCamera(0.045, 30, probe)
    cube.position.set(0, 1.63, 2.45)
    cube.coordinateSystem = renderer.coordinateSystem
    cube.updateCoordinateSystem()
    cube.updateMatrixWorld(true)
    for (let i = 0; i < 6; i++) {
      probe.texture.generateMipmaps = i === 5
      view(cube.children[i], cubeBuffer, probe, i)
    }
    cubeBuffer.dispose()
    light.uniforms.environment.value = probe.texture

    const mirror = new T.PerspectiveCamera()
    const lastPosition = new T.Vector3()
    const lastRotation = new T.Quaternion()
    let lastZoom = 0
    let lastFrame = -1,
      lastRevision = -1
    return (camera, t, lamp) => {
      // Still views only need to follow the instruments and indicator animation.
      if (
        lastRevision === revision &&
        t - lastFrame < 1 / 30 - 0.001 &&
        lastPosition.distanceToSquared(camera.position) < 1e-10 &&
        lastRotation.equals(camera.quaternion) &&
        Math.abs(lastZoom - camera.zoom) < 1e-5 &&
        light.uniforms.lamp.value === lamp
      )
        return
      lastPosition.copy(camera.position)
      lastRotation.copy(camera.quaternion)
      lastZoom = camera.zoom
      lastRevision = revision
      lastFrame = t
      screens.update(t)
      material.uniforms.time.value = t
      light.uniforms.lamp.value = lamp
      mirror.copy(camera)
      mirror.layers.set(1)
      mirror.position.y *= -1
      mirror.rotation.set(-camera.rotation.x, camera.rotation.y, 0, 'YXZ')
      if (camera.rotation.x < (camera.fov * Math.PI) / 360 + 0.07) view(mirror, small, deck)
      view(camera, g, hdr)
      composite(camera, t)
    }
  }
}
