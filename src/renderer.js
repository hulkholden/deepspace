import * as T from 'three'
import surfaceVert from './glsl/surface.vert?raw'
import surfaceFrag from './glsl/surface.frag?raw'
import lightFrag from './glsl/light.frag?raw'
import ssaoFrag from './glsl/ssao.frag?raw'
import volumeFrag from './glsl/volume.frag?raw'
import finalFrag from './glsl/final.frag?raw'
import fxaaFrag from './glsl/fxaa.frag?raw'
import { instruments } from './instruments.js'
import { batch } from './geometry.js'

const uniform = (value) => ({ value })
const target = (w = 1, h = 1, opts = {}) =>
  new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, ...opts })
const rgbFloatTarget = (w = 1, h = 1, opts = {}) =>
  new T.WebGLRenderTarget(w, h, {
    format: T.RGBFormat,
    type: T.UnsignedInt101111Type,
    depthBuffer: false,
    ...opts,
  })
function buffers(size = 1) {
  return new T.WebGLRenderTarget(size, size, {
    count: 3,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
    depthTexture: new T.DepthTexture(size, size),
  })
}
const quadVert = `
  out vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.);
  }`
function shader(fragmentShader, uniforms, defines = {}) {
  return new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    vertexShader: quadVert,
    fragmentShader,
    uniforms,
    defines,
    depthWrite: false,
    depthTest: false,
  })
}
const downsample = `
  in vec2 vUv;
  out vec4 fragColor;
  uniform vec2 stepUV;
  uniform sampler2D src;
  vec3 tap(vec2 off) {
    vec3 c = texture(src, vUv + off * stepUV).rgb;
#ifdef PREFILTER
    float b = max(c.r, max(c.g, c.b));
    return c * smoothstep(.33, 1.55, b);
#else
    return c;
#endif
  }
  void main() {
    vec3 a = tap(vec2(-1., -1.)) + tap(vec2(1., -1.)) + tap(vec2(-1., 1.)) + tap(vec2(1., 1.));
    vec3 b = tap(vec2(-2., 0.)) + tap(vec2(2., 0.)) + tap(vec2(0., 2.)) + tap(vec2(0., -2.));
    fragColor = vec4(a * .15 + b * .06 + tap(vec2(0.)) * .16, 1.);
  }`
const bloomWideFrag = `
  in vec2 vUv;
  out vec4 fragColor;
  uniform sampler2D glow2, glow3, glow4;
  uniform float streakStep;
  void main() {
    vec3 wide = texture(glow2, vUv).rgb * .162 + texture(glow3, vUv).rgb * .23 + texture(glow4, vUv).rgb * .293;
    vec3 streak = vec3(0.);
    for (int i = 1; i <= 4; i++) {
      vec2 d = vec2(streakStep * float(i * i), 0.);
      streak += (texture(glow2, vUv + d).rgb + texture(glow2, vUv - d).rgb) / float(i);
    }
    fragColor = vec4(wide * vec3(.263, .231, .219) + streak * vec3(.0028, .0034, .0046), 1.);
  }`

// The rigid hull allows us to bake the depth maps once. The moving camera,
// specular highlights, monitor emissions and deck reflections stay live.
function shadowMaps(renderer, scene, lamps) {
  const size = 3072
  const atlas = target(size, size, {
    format: T.RedFormat,
    type: T.UnsignedByteType,
    depthBuffer: true,
    depthTexture: new T.DepthTexture(size, size),
  })
  const depthTexture = atlas.depthTexture
  depthTexture.compareFunction = T.LessEqualCompare
  depthTexture.minFilter = depthTexture.magFilter = T.LinearFilter
  const center = [],
    power = [],
    basePower = [],
    spotCone = [],
    shadowMatrices = [],
    shadowFrustums = []
  let shadowCount = 0
  for (const l of lamps) if (l.aim) shadowCount++
  // Store shadow transforms in a texture to fit mobile WebGL uniform limits.
  const matrices = new Float32Array(Math.max(1, shadowCount) * 16)
  const depthMaterial = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide })
  scene.overrideMaterial = depthMaterial
  renderer.setRenderTarget(atlas)
  renderer.clear()
  renderer.autoClear = false
  const dir = new T.Vector3()
  lamps.forEach(({ pos, rgb, range, radius, aim, fov }, i) => {
    center.push(new T.Vector4(...pos, range * range))
    power.push(new T.Vector4(...rgb, aim ? radius : -radius))
    basePower.push(rgb)
    if (!aim) return
    if (i >= 36) throw Error('Shadow atlas is full')
    const camera = new T.PerspectiveCamera(fov, 1, 0.05, range)
    camera.position.set(...pos)
    camera.lookAt(...aim)
    camera.updateMatrixWorld(true)
    atlas.viewport.set((i % 6) * 512, Math.floor(i / 6) * 512, 512, 512)
    renderer.setRenderTarget(atlas)
    renderer.render(scene, camera)
    const matrix = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    matrix.toArray(matrices, i * 16)
    shadowMatrices[i] = matrix
    shadowFrustums[i] = new T.Frustum().setFromProjectionMatrix(matrix)
    dir.set(...aim).sub(camera.position).normalize()
    const halfDiag = Math.atan(Math.SQRT2 * Math.tan((fov * Math.PI) / 360))
    spotCone.push(new T.Vector4(dir.x, dir.y, dir.z, Math.cos(Math.min(Math.PI, halfDiag + 0.05))))
  })
  scene.overrideMaterial = null
  renderer.autoClear = true
  depthMaterial.dispose()
  // Free the temporary color attachment and FBO while keeping the baked depth atlas.
  atlas.depthTexture = null
  atlas.dispose()
  const shadowData = new T.DataTexture(matrices, 4, Math.max(1, shadowCount), T.RGBAFormat, T.FloatType)
  shadowData.needsUpdate = true
  return {
    atlas: uniform(depthTexture),
    center: uniform(center),
    power: uniform(power),
    spotCone: uniform(spotCone),
    shadowData: uniform(shadowData),
    shadowCount,
    basePower,
    shadowMatrices,
    shadowFrustums,
  }
}

// Bake a static 3D grid of light indices (4 indices per RGBA8UI texel, 255 = end)
// so deferred shading only evaluates fixtures whose range and frustum overlap the cell.
function buildLightGrid(scene, lamps, shadowFrustums) {
  const bounds = new T.Box3().setFromObject(scene)
  bounds.expandByScalar(0.1)
  const nx = 4,
    ny = 3,
    nz = 24
  const min = bounds.min.clone()
  const size = bounds.getSize(new T.Vector3())
  const scale = new T.Vector3(nx / size.x, ny / size.y, nz / size.z)
  const dx = size.x / nx,
    dy = size.y / ny,
    dz = size.z / nz
  const cellLists = []
  let maxLen = 0
  const cellBox = new T.Box3()
  const sphere = new T.Sphere()
  for (let iz = 0; iz < nz; iz++) {
    for (let iy = 0; iy < ny; iy++) {
      for (let ix = 0; ix < nx; ix++) {
        cellBox.min.set(min.x + ix * dx - 0.05, min.y + iy * dy - 0.05, min.z + iz * dz - 0.05)
        cellBox.max.set(min.x + (ix + 1) * dx + 0.05, min.y + (iy + 1) * dy + 0.05, min.z + (iz + 1) * dz + 0.05)
        const list = []
        for (let i = 0; i < lamps.length; i++) {
          const { pos, range } = lamps[i]
          sphere.center.set(pos[0], pos[1], pos[2])
          sphere.radius = range
          if (!cellBox.intersectsSphere(sphere)) continue
          if (shadowFrustums[i] && !shadowFrustums[i].intersectsBox(cellBox)) continue
          list.push(i)
        }
        cellLists.push(list)
        if (list.length > maxLen) maxLen = list.length
      }
    }
  }
  const stride = Math.max(1, Math.ceil((maxLen + 1) / 4))
  const cells = nx * ny * nz
  const data = new Uint8Array(stride * 4 * cells)
  data.fill(255)
  for (let c = 0; c < cells; c++) {
    const list = cellLists[c]
    const base = c * stride * 4
    for (let j = 0; j < list.length; j++) data[base + j] = list[j]
  }
  const texture = new T.DataTexture(data, stride, cells, T.RGBAIntegerFormat, T.UnsignedByteType)
  texture.minFilter = texture.magFilter = T.NearestFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true
  return {
    lightGrid: uniform(texture),
    gridMin: uniform(min),
    gridScale: uniform(scale),
    defines: { GRID_NX: nx, GRID_NY: ny, GRID_NZ: nz, GRID_STRIDE: stride },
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
  let activeOwner = null
  // Oversized single fullscreen triangle avoids diagonal 2x2 helper overshading.
  const tri = new T.BufferGeometry()
  tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  tri.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))
  const quad = new T.Mesh(tri)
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
  const deck = rgbFloatTarget(1, 1, mip)
  const haze = target()
  const aoTarget = target(1, 1, {
    format: T.RGFormat,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  })
  const ssao = shader(ssaoFrag, {
    surface: uniform(g.textures[1]),
    depth: uniform(g.depthTexture),
    viewRot: uniform(new T.Matrix3()),
    viewProj: uniform(new T.Vector4()),
    clipParams: uniform(new T.Vector3()),
    fullViewport: uniform(new T.Vector2()),
    lens: uniform(1),
  })
  const levels = Array.from({ length: 5 }, () => rgbFloatTarget())
  const bloomWideTarget = rgbFloatTarget()
  const blurUniforms = {
    src: uniform(null),
    stepUV: uniform(new T.Vector2()),
  }
  const blurPrefilter = shader(downsample, blurUniforms, { PREFILTER: 1 })
  const blurDown = shader(downsample, blurUniforms)
  const bloomWide = shader(bloomWideFrag, {
    glow2: uniform(levels[2].texture),
    glow3: uniform(levels[3].texture),
    glow4: uniform(levels[4].texture),
    streakStep: uniform(0),
  })
  const finish = shader(finalFrag, {
    src: uniform(hdr.texture),
    glow0: uniform(levels[0].texture),
    glow1: uniform(levels[1].texture),
    bloomWide: uniform(bloomWideTarget.texture),
    depth: uniform(g.depthTexture),
    focus: uniform(1),
    clipParams: uniform(new T.Vector3()),
    invSize: uniform(new T.Vector2()),
  })
  // FXAA detects edges in the tone-mapped image using luma packed into alpha.
  const color = target(1, 1, { type: T.UnsignedByteType })
  const fxaa = shader(fxaaFrag, {
    tDiffuse: uniform(color.texture),
    resolution: uniform(new T.Vector2()),
    phase: uniform(0),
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
    finish.uniforms.invSize.value.set(1 / w, 1 / h)
    fxaa.uniforms.resolution.value.set(1 / w, 1 / h)
    bloomWide.uniforms.streakStep.value = 0.006 * (h / w)
    haze.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
    aoTarget.setSize(Math.ceil(w / 2), Math.ceil(h / 2))
    deck.setSize(Math.ceil(w * 0.3), Math.ceil(h * 0.3))
    small.setSize(deck.width, deck.height)
    levels.forEach((level, i) => level.setSize(Math.ceil(w / 2 ** (1 + i)), Math.ceil(h / 2 ** (1 + i))))
    bloomWideTarget.setSize(levels[2].width, levels[2].height)
  }
  resize()
  window.addEventListener('resize', resize)
  function composite(camera, t) {
    let input = hdr
    for (let i = 0; i < levels.length; i++) {
      const level = levels[i]
      blurUniforms.src.value = input.texture
      blurUniforms.stepUV.value.set(1 / input.width, 1 / input.height)
      pass(i === 0 ? blurPrefilter : blurDown, level)
      input = level
    }
    pass(bloomWide, bloomWideTarget)
    finish.uniforms.focus.value = 1 / camera.zoom
    finish.uniforms.clipParams.value.set(camera.near * camera.far, camera.far, camera.near - camera.far)
    pass(finish, color)
    fxaa.uniforms.phase.value = t % 30
    pass(fxaa, null)
  }

  return function prepare({ root, lamps, trenchLights, gallery = false }) {
    const screens = instruments(gallery)
    const defines = gallery ? { GALLERY: 1 } : {}
    const sharedSurfaceUniforms = {
      alloy: uniform(textures.alloy),
      decals: uniform(textures.decals),
      markings: uniform(textures.markings),
      displays: uniform(screens.displays),
      time: uniform(0),
    }
    const kindKey = (kind) => (kind === 4 || kind === 6 ? 4 : kind)
    const kindDefine = { 0: 'KIND_OPAQUE', 2: 'KIND_MESH', 3: 'KIND_SCREEN', 4: 'KIND_DECAL', 5: 'KIND_SPACE' }
    const surfaceMats = new Map()
    const mirrorMats = new Map()
    const mirrorClipMats = new Map()
    function getSurfaceMaterial(kind, mode = 0) {
      const k = kindKey(kind)
      const map = mode === 2 ? mirrorClipMats : mode === 1 ? mirrorMats : surfaceMats
      if (!map.has(k)) {
        const defs = { ...defines, [kindDefine[k]]: 1 }
        if (mode >= 1) defs.MIRROR_PASS = 1
        if (mode === 2) defs.REFLECTED = 1
        map.set(
          k,
          new T.ShaderMaterial({
            glslVersion: T.GLSL3,
            defines: defs,
            vertexShader: surfaceVert,
            fragmentShader: surfaceFrag,
            uniforms: sharedSurfaceUniforms,
          }),
        )
      }
      return map.get(k)
    }

    const scene = new T.Scene()
    const worldGroup = batch(root, (kind) => getSurfaceMaterial(kind, 0))
    scene.add(worldGroup)
    scene.updateMatrixWorld(true)
    const mirrorSwapMeshes = []
    const screenMeshes = []
    for (const mesh of worldGroup.children) {
      if (mesh.userData.kind === 3) screenMeshes.push(mesh)
      if (mesh.userData.reflect) {
        const mode = mesh.userData.minY < 0.025 ? 2 : 1
        mirrorSwapMeshes.push([mesh, mesh.material, getSurfaceMaterial(mesh.userData.kind, mode)])
      }
    }

    const shadows = shadowMaps(renderer, scene, lamps)
    const grid = buildLightGrid(scene, lamps, shadows.shadowFrustums)
    const probe = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType, depthBuffer: false, ...mip })
    const lightUniforms = {
      atlas: shadows.atlas,
      center: shadows.center,
      power: shadows.power,
      spotCone: shadows.spotCone,
      shadowData: shadows.shadowData,
      lightGrid: grid.lightGrid,
      gridMin: grid.gridMin,
      gridScale: grid.gridScale,
      trench: uniform(trenchLights ? trenchTable(trenchLights) : null),
      haze: uniform(haze.texture),
      aoTex: uniform(aoTarget.texture),
      paint: uniform(null),
      surface: uniform(null),
      lights: uniform(null),
      depth: uniform(null),
      reflection: uniform(null),
      environment: uniform(null),
      invVP: uniform(new T.Matrix4()),
      clipParams: uniform(new T.Vector3()),
      eye: uniform(new T.Vector3()),
      forward: uniform(new T.Vector3()),
      lamp: uniform(0),
      hasHaze: uniform(true),
    }
    const lightDefines = {
      ...defines,
      COUNT: lamps.length,
      SHADOW_COUNT: shadows.shadowCount,
      ...grid.defines,
    }
    const lightMain = shader(lightFrag, lightUniforms, lightDefines)
    const lightMirror = shader(lightFrag, lightUniforms, { ...lightDefines, MIRROR: 1 })
    const lightProbe = shader(lightFrag, lightUniforms, { ...lightDefines, PROBE: 1 })

    // Pre-collect warm flickering lights so flicker is evaluated on CPU once per frame.
    const flickerLights = []
    for (let i = 0; i < lamps.length; i++) {
      const rgb = shadows.basePower[i]
      if (rgb[0] > rgb[2] * 1.5) flickerLights.push(i)
    }

    // The beams share the light pass's camera, depth and shadow atlas. Only
    // fixtures with suspended dust in their cone need volumetric integration.
    const beamDefs = lamps.flatMap(({ pos, rgb, range, scatter }, i) =>
      scatter
        ? [
            {
              index: i,
              pos,
              range2: range * range * 0.54,
              sphere: new T.Sphere(new T.Vector3(...pos), Math.sqrt(range * range * 0.54)),
              color: new T.Vector3(rgb[0] * scatter, rgb[1] * scatter, rgb[2] * scatter),
              tileX: (i % 6) / 6,
              tileY: Math.floor(i / 6) / 6,
              matrix: shadows.shadowMatrices[i],
            },
          ]
        : [],
    )
    const maxBeams = Math.max(1, beamDefs.length)
    const beamOrigin = Array.from({ length: maxBeams }, () => new T.Vector4())
    const beamQ0 = Array.from({ length: maxBeams }, () => new T.Vector4())
    const beamMeta = Array.from({ length: maxBeams }, () => new T.Vector4())
    const beamColor = Array.from({ length: maxBeams }, () => new T.Vector3())
    const volumeUniforms = {
      atlas: shadows.atlas,
      shadowData: shadows.shadowData,
      depth: lightUniforms.depth,
      invVP: lightUniforms.invVP,
      eye: lightUniforms.eye,
      beamOrigin: uniform(beamOrigin),
      beamQ0: uniform(beamQ0),
      beamMeta: uniform(beamMeta),
      beamColor: uniform(beamColor),
      activeBeams: uniform(0),
    }
    const volume = shader(volumeFrag, volumeUniforms, { BEAMS: maxBeams })

    const frustum = new T.Frustum()
    const vpMatrix = new T.Matrix4()
    const worldSphere = new T.Sphere()
    function anyScreenVisible(cam) {
      vpMatrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
      frustum.setFromProjectionMatrix(vpMatrix)
      for (const mesh of screenMeshes) {
        worldSphere.copy(mesh.geometry.boundingSphere).applyMatrix4(mesh.matrixWorld)
        if (frustum.intersectsSphere(worldSphere)) return true
      }
      return false
    }

    function updateBeams(camera) {
      const eye = lightUniforms.eye.value
      vpMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      frustum.setFromProjectionMatrix(vpMatrix)
      let active = 0
      for (const b of beamDefs) {
        if (!frustum.intersectsSphere(b.sphere)) continue
        const ox = b.pos[0] - eye.x,
          oy = b.pos[1] - eye.y,
          oz = b.pos[2] - eye.z
        beamOrigin[active].set(ox, oy, oz, ox * ox + oy * oy + oz * oz - b.range2)
        beamQ0[active].set(eye.x, eye.y, eye.z, 1).applyMatrix4(b.matrix)
        beamMeta[active].set(b.index, b.range2, b.tileX, b.tileY)
        beamColor[active].copy(b.color)
        active++
      }
      volumeUniforms.activeBeams.value = active
      return active
    }

    const owner = {}
    let hazeRevision = -1
    let hazeValid = false
    function view(camera, buffer, out, face = 0, cameraMoved = true) {
      const isMirror = out === deck
      const isProbe = out === probe
      if (isMirror) {
        for (const [mesh, , mirrorMat] of mirrorSwapMeshes) mesh.material = mirrorMat
      }
      renderer.setRenderTarget(buffer)
      renderer.render(scene, camera)
      if (isMirror) {
        for (const [mesh, origMat] of mirrorSwapMeshes) mesh.material = origMat
      }
      const u = lightUniforms
      u.invVP.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
      u.clipParams.value.set(camera.near * camera.far, camera.far, camera.near - camera.far)
      u.eye.value.setFromMatrixPosition(camera.matrixWorld)
      camera.getWorldDirection(u.forward.value)
      u.paint.value = buffer.textures[0]
      u.surface.value = buffer.textures[1]
      u.lights.value = buffer.textures[2]
      u.depth.value = buffer.depthTexture
      u.reflection.value = out === hdr ? deck.texture : null
      if (out === hdr) {
        if (cameraMoved || !hazeValid || hazeRevision !== revision || activeOwner !== owner) {
          const su = ssao.uniforms
          const p00 = camera.projectionMatrix.elements[0]
          const p11 = camera.projectionMatrix.elements[5]
          su.viewRot.value.setFromMatrix4(camera.matrixWorldInverse)
          su.viewProj.value.set(2 / p00, 2 / p11, -1 / p00, -1 / p11)
          su.clipParams.value.copy(u.clipParams.value)
          su.fullViewport.value.set(buffer.width, buffer.height)
          su.lens.value = p11 * 0.5
          pass(ssao, aoTarget)
          const active = updateBeams(camera)
          u.hasHaze.value = active > 0
          if (active > 0) pass(volume, haze)
          hazeValid = true
          hazeRevision = revision
          activeOwner = owner
        }
      }
      pass(isProbe ? lightProbe : isMirror ? lightMirror : lightMain, out, face)
    }

    const cubeBuffer = buffers(256)
    const cube = new T.CubeCamera(0.045, 30, probe)
    cube.position.set(0, 1.63, 2.45)
    cube.coordinateSystem = renderer.coordinateSystem
    cube.updateCoordinateSystem()
    cube.updateMatrixWorld(true)
    for (let i = 0; i < 6; i++) {
      probe.texture.generateMipmaps = i === 5
      view(cube.children[i], cubeBuffer, probe, i, true)
    }
    cubeBuffer.dispose()
    lightUniforms.environment.value = probe.texture

    const mirror = new T.PerspectiveCamera()
    const lastPosition = new T.Vector3()
    const lastRotation = new T.Quaternion()
    let lastZoom = 0
    let lastFrame = -1,
      lastRevision = -1,
      lastMirrorTick = -1
    return (camera, t, lamp) => {
      const cameraMoved =
        activeOwner !== owner ||
        lastRevision !== revision ||
        lastPosition.distanceToSquared(camera.position) >= 1e-10 ||
        !lastRotation.equals(camera.quaternion) ||
        Math.abs(lastZoom - camera.zoom) >= 1e-5
      // Still views only need to follow the instruments and indicator animation.
      if (!cameraMoved && t - lastFrame < 1 / 30 - 0.001 && lightUniforms.lamp.value === lamp) return false
      const lampChanged = lightUniforms.lamp.value !== lamp
      lastPosition.copy(camera.position)
      lastRotation.copy(camera.quaternion)
      lastZoom = camera.zoom
      lastRevision = revision
      lastFrame = t

      camera.updateMatrixWorld()
      mirror.copy(camera)
      mirror.layers.set(1)
      mirror.position.y *= -1
      mirror.rotation.set(-camera.rotation.x, camera.rotation.y, 0, 'YXZ')
      const halfFov = Math.atan(Math.tan((camera.fov * Math.PI) / 360) / camera.zoom)
      const mirrorTick = Math.floor(t * 15)
      const needMirror =
        camera.rotation.x < halfFov + 0.07 && (cameraMoved || lampChanged || mirrorTick !== lastMirrorTick)
      if (needMirror) {
        mirror.updateMatrixWorld()
        lastMirrorTick = mirrorTick
      }

      if (anyScreenVisible(camera) || (needMirror && anyScreenVisible(mirror))) {
        screens.update(t)
      }

      // Evaluate warm fixture flicker on CPU once per frame.
      const powerArr = lightUniforms.power.value
      for (const i of flickerLights) {
        const rgb = shadows.basePower[i]
        const f = 0.96 + 0.105 * Math.sin(t * 2.3 + i)
        powerArr[i].set(rgb[0] * f, rgb[1] * f, rgb[2] * f, powerArr[i].w)
      }

      sharedSurfaceUniforms.time.value = t
      lightUniforms.lamp.value = lamp
      if (needMirror) view(mirror, small, deck, 0, cameraMoved)
      view(camera, g, hdr, 0, cameraMoved)
      composite(camera, t)
      return true
    }
  }
}
