import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { group, box, panel, cyl, bolt, hose, halfPi, sides, m } from './geometry.js'
import { ceiling, deck, cabinet, workstation, umbilicals } from './hull.js'
import { screen, label } from './instruments.js'

export async function buildScene() {
  const loader = new GLTFLoader()
  const models = {}
  await Promise.all(
    ['bulkhead', 'case', 'chair', 'console'].map(async (name) => {
      const gltf = await loader.loadAsync(import.meta.env.BASE_URL + 'models/' + name + '.glb')
      models[name] = gltf.scene
    }),
  )
  const root = new T.Group(),
    lamps = [],
    obstacles = []
  function light(pos, color, intensity, range, aim = null, fov = 120, radius = 0.105) {
    const rgb = new T.Color(color).multiplyScalar(intensity).toArray()
    lamps.push({ pos, rgb, range, aim, fov, radius })
  }
  function block(x, z, w, d) {
    obstacles.push({ x, z, w: w / 2, d: d / 2 })
  }
  function add(p, name, x, y, z, yaw = 0) {
    const obj = group(p, x, y, z, yaw)
    obj.add(models[name].clone())
    return obj
  }

  deck(root)
  ceiling(root, light)
  umbilicals(root)
  for (const [i, z] of [-0.22, -4.54].entries()) {
    add(root, 'bulkhead', 0, 0, z)
    for (const s of sides) {
      block(s * 1.62, z, 1.52, 0.43)
      const face = group(root, 0, 0, z, s === 1 ? 0 : Math.PI)
      label(face, i, -1.917, 2.386, 0.093, 0.417, 0.152)
      label(face, 9, 1.985, 2.262, 0.093, 0.239)
      light([s * 1.297, 0.555, z + 0.233], 0xff521a, 3.58, 2.51, [s * 1.334, 0.064, z + 0.998], 131)
      light([s * 1.23, 2.206, z + 0.276], 0xff8a40, 2.18, 2.3, [s * 1.701, 1.72, z + 0.23], 138)
      light([s * 1.28, 1.66, z - 0.294], 0xff521e, 1.63, 2.17)
    }
  }
  function station(s, z, second) {
    const p = group(root, 2.389 * s, 0, z, -s * halfPi)
    add(p, 'console', 0, 0, 0)
    const panels = [
      [0.183, 1.25, 0.4835, 0.976, 0.504],
      [-0.674, 1.165, 0.3995, 0.518, 0.307],
      [-0.025, 2.09, 0.3615, 0.623, 0.326],
      [0.122, 1.718, 0.3365, 0.284, 0.192],
      [0.73, 1.952, 0.3535, 0.326, 0.564],
    ]
    const programs = second ? ['wave', 'ring', 'spec', 'aux', 'log'] : ['radar', 'bus', 'orbit', 'aux', 'log']
    panels.forEach((panel, i) => screen(p, programs[i], ...panel))
    block(s * 1.96, z, 1.09, 2.15)
    add(root, 'chair', s * 0.966, 0.012, z - 0.292, s * halfPi - 0.24)
    block(s * 0.966, z - 0.292, 0.757, 0.764)
    light([s * 1.746, 1.322, z + 0.271], 0x70caff, 2.11, 2.64)
    light([s * 1.557, 1.136, z - 0.537], 0xff210b, 2.2, 2.332)
    light([s * 1.446, 0.316, z + 0.184], 0xff3814, 3.7, 3.1, [s * 0.55, 0.02, z + 0.811], 138)
    for (let i = 0; i < 3; i++) {
      const a = i * 0.059
      hose(p, i === 1 ? m.iron : m.rubber, 0.021, [
        [0.694 + a, 0.3, 0.689],
        [0.697 + a, 0.19, 0.884],
        [0.519 + a, 0.042, 0.986],
        [0.2 + a, 0.04, 1.101],
        [-0.315, 0.04, 1.043 + a],
        [-1.043, 0.036, 0.951 + a],
        [-1.237, 0.05, 0.68 + a],
        [-1.322, 0.12, 0.217],
      ])
      cyl(p, m.steel, 0.694 + a, 0.3, 0.788, 0.043, 0.059)
    }
  }
  station(1, 2.47, false)
  station(-1, -2.23, true)
  for (const s of sides) {
    const side = group(root, 2.395 * s, 0, 0, -s * halfPi)
    const rack = (z, w, id) => cabinet(side, z * s, w, id)
    const monitor = (z, w, mode) => {
      workstation(side, z * s, w, mode)
      block(s * 2.023, z, 0.897, w)
      light([s * 1.712, 1.733, z], 0x65d5ff, 1.79, 2.75)
      light([s * 1.479, 0.211, z], 0xff7420, 2.3, 2.73, [s * 0.57, 0.033, z - 0.236], 131)
    }
    if (s === 1) {
      rack(0.608, 1.49, 2)
      rack(4.169, 1.218, 0)
      monitor(5.776, 1.948, 'orbit')
      rack(-1.039, 1.077, 0)
      monitor(-2.415, 1.66, 'bus')
      rack(-3.766, 1.023, 1)
      rack(-5.445, 1.27, 0)
      rack(-6.854, 1.524, 1)
    } else {
      rack(0.632, 1.133, 1)
      rack(1.736, 1.065, 0)
      monitor(3.34, 2.111, 'wave')
      rack(4.943, 1.05, 2)
      rack(6.071, 1.164, 1)
      rack(-0.803, 0.69, 2)
      rack(-3.813, 0.966, 0)
      monitor(-5.929, 2.23, 'radar')
      rack(-7.456, 0.814, 1)
    }
    block(2.27 * s, -0.7, 0.597, 15.5)
  }
  for (const [x, z, yaw, n] of [
    [-1.168, 1.55, 0.085, 2],
    [-1.163, 2.37, -0.23, 1],
    [-1.152, 4.49, 0.12, 1],
    [1.334, -1.173, -0.31, 1],
    [1.364, -3.485, 0.12, 1],
    [1.4, -5.599, -0.08, 2],
    [-1.216, -7.182, 0.04, 1],
    [1.513, 5.42, 0.23, 2],
  ]) {
    block(x, z, 0.777, 0.604)
    for (let j = 0; j < n; j++) {
      const g = add(root, 'case', x, 0.009 + 0.43 * j, z, yaw - 0.12 * j)
      label(g, 3, 0, 0.427, 0, 0.148, 0.076).rotation.x = -halfPi
    }
  }
  hose(
    root,
    m.black,
    0.018,
    [
      [-1.803, 0.231, 0.678],
      [-1.327, 0.042, 0.321],
      [-0.811, 0.032, 0.678],
      [0.16, 0.034, 0.749],
      [0.785, 0.035, 1.183],
      [1.6, 0.035, 0.873],
      [2, 0.154, 0.756],
    ],
    34,
  )
  hose(
    root,
    m.rubber,
    0.022,
    [
      [1.688, 0.176, -3.87],
      [0.777, 0.047, -3.713],
      [-0.264, 0.04, -3.872],
      [-1.832, 0.066, -3.587],
    ],
    18,
  )
  endWall(root, -8.205, false, light)
  endWall(root, 6.964, true, light)
  light([0.39, 2.65, 3.53], 0x94d6ff, 4.95, 3.73, [1.03, 1.21, 2.57], 137, 0.22)
  light([-0.88, 1.78, 4.21], 0x88ccff, 2.43, 3.72, [-1.12, 0.12, 2.19], 130, 0.22)
  light([0.18, 1.9, -1.61], 0x99dfff, 3.37, 3.9, [-0.69, 0.72, -2.11], 132, 0.22)
  light([-0.6, 0.44, -2.27], 0xff2a12, 2.36, 2.6)
  light([0.36, 2.94, -0.789], 0xff611f, 1.48, 2.33)
  light([-0.14, 2.86, 1.44], 0xff6c2e, 1.31, 2.36)
  light([-0.75, 0.38, 3.21], 0xff511b, 0.96, 2.02)
  light([-0.46, 0.85, 6.01], 0xff450f, 2.67, 3.56)
  lamps.sort((a, b) => Number(!!b.aim) - Number(!!a.aim))
  return { root, lamps, obstacles }
}

function endWall(root, z, aft, light) {
  const p = group(root, 0, 0, z, aft ? Math.PI : 0)
  box(p, m.black, 0, 1.8, -0.136, 4.91, 3.61, 0.249)
  for (const s of sides) {
    cabinet(p, s * 1.69, 1.081, s + 1)
    for (let i = 0; i < 3; i++) {
      const x = s * (1.049 + 0.049 * i)
      hose(p, [m.rubber, m.iron, m.copper][i], 0.025, [
        [x, 0.05, 0.237],
        [x, 2.561, 0.237],
        [x * 0.82, 2.78, 0.241],
        [x * 0.68, 2.861, 0.237],
        [x * 0.68, 3.6, 0.248],
      ])
    }
    for (let i = 0; i < 6; i++) box(p, m.dark, s * 1.095, 0.25 + i * 0.45, 0.221, 0.198, 0.056, 0.152)
    panel(p, m.iron, s * 1.72, 2.847, 0.119, 1.177, 0.472, 0.196, 0.06)
    for (let i = 0; i < 12; i++)
      box(p, m.black, s * 1.72 + (i - 5.5) * 0.081, 2.847, 0.228, 0.046, 0.28, 0.021)
  }
  panel(p, m.slate, 0, 1.276, 0.048, 1.961, 2.49, 0.167, 0.226)
  panel(p, m.black, 0, 1.271, 0.171, 1.85, 2.353, 0.086, 0.24)
  panel(p, m.iron, 0, 1.334, 0.204, 1.733, 2.144, 0.097, 0.19)
  for (const s of sides) {
    panel(p, aft ? m.slate : m.ash, s * 0.42, 1.331, 0.229, 0.804, 2.058, 0.073, 0.14)
    box(p, m.amber, s * 0.922, 1.226, 0.18, 0.026, 1.502, 0.012)
    box(p, m.mustard, s * 0.695, 0.801, 0.286, 0.093, 0.492, 0.022)
    for (let j = 0; j < 9; j++)
      box(p, m.black, s * 0.695, 0.613 + 0.047 * j, 0.302, 0.107, 0.023, 0.015).rotation.z = -0.43
    for (let j = 0; j < 5; j++) box(p, m.gasket, s * 0.368, 0.45 + 0.044 * j, 0.28, 0.51, 0.019, 0.042)
    for (let j = 0; j < 5; j++) bolt(p, s * 0.817, 0.596 + 0.348 * j, 0.266, 0.025)
  }
  if (!aft) {
    panel(p, m.black, 0, 1.49, 0.332, 1.536, 1.174, 0.142, 0.21)
    panel(p, m.copper, 0, 1.49, 0.401, 1.406, 1.035, 0.089, 0.166)
    panel(p, m.iron, 0, 1.49, 0.455, 1.323, 0.94, 0.078, 0.154)
    panel(p, m.black, 0, 1.49, 0.502, 1.203, 0.826, 0.047, 0.117)
    panel(p, m.space, 0, 1.49, 0.535, 1.144, 0.748, 0.018, 0.103, 0.003)
    for (const s of sides) {
      for (let j = 0; j < 8; j++) bolt(p, (j - 3.5) * 0.139, 1.49 + s * 0.433, 0.501, 0.013)
    }
    light([0, 1.488, z + 0.62], 0x599eff, 3.35, 3.7)
  } else {
    label(p, 1, -0.428, 1.576, 0.281, 0.523, 0.225)
    label(p, 5, -0.434, 1.342, 0.282, 0.53)
    label(p, 9, 0.401, 1.475, 0.282, 0.44)
    panel(p, m.black, 0.224, 1.151, 0.286, 0.25, 0.263, 0.098, 0.039)
    for (let j = 0; j < 3; j++) box(p, m.signal, 0.224, 1.106 + j * 0.05, 0.343, 0.174, 0.023, 0.012)
  }
  box(p, m.gasket, 0, 2.278, 0.344, 1.301, 0.137, 0.183, 0.021)
  box(p, m.signal, 0, 2.28, 0.441, 1.222, 0.081, 0.047, 0.018)
  for (let i = -2; i <= 2; i++) box(p, m.black, i * 0.26, 2.28, 0.443, 0.014, 0.123, 0.067)
  box(p, m.dark, 0, 2.603, 0.208, 1.29, 0.232, 0.199, 0.024)
  label(p, aft ? 5 : 15, 0, 2.603, 0.31, 0.761, 0.14)
  light(
    [0, 2.204, z + (aft ? -0.574 : 0.574)],
    0xff280e,
    9.1,
    4.11,
    [0, 0.011, z + (aft ? -1.407 : 1.407)],
    126,
    0.29,
  )
  light([0.212, 0.47, z + (aft ? -0.572 : 0.572)], 0xff3314, 5.4, 3.71)
}
