import * as T from 'three'
import { box, group, panel, cyl, hose, finish, m, halfPi, sides } from './geometry.js'
import { label } from './instruments.js'

const aluminium = finish(0x88929d, 0.77, 0.32)
const jacket = finish(0x3e444b, 0.39, 0.46)
const braid = finish(0x191d23, 0.29, 0.28)
const blackChrome = finish(0x3a424d, 0.91, 0.18)
const vermilion = finish(0xc23714, 0.26, 0.37)
const saffron = finish(0xd8902d, 0.22, 0.42)
const pilot = finish(0xffad3a, 0.12, 0.25, 8)
const phosphor = finish(0x5ddbff, 0.04, 0.31, 3.1)
const serviceTube = finish(0x7ac5f0, 0.03, 0.26, 1.42)
const ceramic = finish(0x9aaab3, 0.17, 0.38)
const enamel = finish(0x52606b, 0.35, 0.37)

// Machine the folds into the duct itself. Offset the normals at the shoulders
// so that a specular streak travels across the folds as the eye moves.
function bellows(p, radius, start, end) {
  const count = Math.round((end - start) / 0.028)
  const n = 20
  const g = new T.CylinderGeometry(radius, radius, end - start, n, count * 2, true)
  const { position, normal } = g.attributes
  for (let i = 0; i < position.count; i++) {
    const valley = Math.floor(i / (n + 1)) % 2
    const r = radius - valley * 0.005
    position.setXYZ(i, normal.getX(i) * r, position.getY(i), normal.getZ(i) * r)
    normal.setY(i, valley ? -0.42 : 0.25)
  }
  g.normalizeNormals()
  const duct = new T.Mesh(g, jacket)
  duct.rotation.x = halfPi
  duct.position.z = (start + end) / 2
  p.add(duct)
}

// Stepped compression fitting. The cylindrical sleeves are open at both ends.
function sleeve(p, mat, z, r, width, segments = 20) {
  const g = new T.CylinderGeometry(r, r, width, segments, 1, true)
  const o = new T.Mesh(g, mat)
  o.position.z = z
  o.rotation.x = halfPi
  p.add(o)
}
function trunk(root, x, y, r, material, bands, corrugated = false) {
  const p = group(root, x, y)
  if (corrugated) {
    for (const [a, b] of [
      [-8.3, -4.54],
      [-4.54, -0.22],
      [-0.22, 3.25],
      [3.25, 7],
    ])
      bellows(p, r, a, b)
  } else cyl(p, material, 0, 0, -0.65, r, 15.3, 'z', 32)

  for (const [i, z] of bands.entries()) {
    const broad = i % 3 === 0
    const width = broad ? 0.168 : 0.096
    cyl(p, m.gasket, 0, 0, z, r + 0.015, width, 'z', 24)
    sleeve(p, broad ? m.pipe : blackChrome, z, r + 0.017, width - 0.029, 24)
    sleeve(p, broad ? m.brass : m.steel, z + width * 0.31, r + 0.019, broad ? 0.038 : 0.011, 24)
    if (broad) {
      const clamp = group(p, 0, 0, z)
      clamp.rotation.z = x > 0 ? -1.06 : 1.06
      box(clamp, m.iron, 0, -r - 0.014, 0, 0.129, 0.032, 0.126)
      for (const s of sides) cyl(clamp, m.nickel, 0.043 * s, -r - 0.033, 0, 0.012, 0.017, 'y', 6)
      box(p, m.black, 0, 0.259, z, r * 1.08, 0.334, 0.103)
    }
  }
  return p
}

function ducts(root) {
  trunk(
    root,
    -0.385,
    3.11,
    0.16,
    aluminium,
    [-7.21, -5.57, -4.14, -2.38, -0.94, 0.34, 1.72, 2.85, 4.23, 5.83],
  )
  trunk(
    root,
    0.611,
    3.074,
    0.153,
    jacket,
    [-7.82, -6.26, -4.94, -3.66, -1.62, 0.23, 1.31, 2.55, 3.69, 5.46, 6.51],
    true,
  )

  // A lower pair of utility lines on the port side passes above the wall screens.
  const feed = trunk(
    root,
    -1.796,
    2.681,
    0.148,
    m.pipe,
    [-7.43, -5.66, -4.06, -2.77, -1.39, 0.21, 1.72, 2.27, 3.33, 4.82, 6.45],
  )
  sleeve(feed, m.mustard, 2.448, 0.149, 0.143, 32)
  sleeve(feed, m.iron, 2.319, 0.151, 0.074)
  sleeve(feed, m.gasket, 2.537, 0.15, 0.024, 32)
  for (const z of [1.04, 1.12, 1.19]) box(feed, m.brass, 0.15, 0, z, 0.009, 0.096, 0.019)
  const returnLine = group(root, -1.711, 2.472)
  // A capped tee at the instrument station with the branch turning back into the wall.
  cyl(returnLine, m.dark, 0, 0, -2.95, 0.094, 10.7, 'z', 24)
  for (const z of [-7, -5.73, -4.16, -2.8, -1.58, 0.18, 1.37, 2.28]) {
    cyl(returnLine, m.black, 0, 0, z, 0.105, 0.14)
    sleeve(returnLine, m.nickel, z + 0.038, 0.107, 0.033)
  }
  cyl(returnLine, m.iron, -0.27, 0, 2.263, 0.078, 0.53, 'x')
  cyl(returnLine, blackChrome, 0, 0, 2.384, 0.108, 0.07, 'z', 24)
  cyl(returnLine, m.steel, 0, 0, 2.418, 0.093, 0.022, 'z', 24)
  cyl(returnLine, m.gasket, 0, 0, 2.43, 0.084, 0.009, 'z', 24)
  cyl(returnLine, m.iron, 0, 0, 2.438, 0.046, 0.012, 'z', 8)
}

function indicator(p, x, y, z, pair) {
  box(p, m.black, x, y, z, 0.057, 0.031, 0.093)
  for (let j = 0; j < (pair ? 2 : 1); j++) {
    const a = z + (pair ? j - 0.5 : 0) * 0.039
    cyl(p, m.brass, x, y - 0.019, a, 0.019, 0.012, 'y', 8)
    cyl(p, pilot, x, y - 0.032, a, 0.014, 0.016, 'y', 8)
  }
}

// Feedthroughs on a terminal block, looking down the long axis of a cable tray.
function terminal(p, x, y, z, count, pitch, radius, dir) {
  const w = pitch * count + 0.05
  box(p, m.black, x, y, z, w, 0.144, 0.116, 0.015)
  box(p, m.steel, x, y, z + dir * 0.059, w - 0.024, 0.106, 0.013)
  for (let i = 0; i < count; i++) {
    const u = x + (i - (count - 1) / 2) * pitch
    cyl(p, i % 2 ? m.brass : m.nickel, u, y, z + dir * 0.085, radius + 0.008, 0.047, 'z', 6)
    cyl(p, m.gasket, u, y, z + dir * 0.121, radius + 0.003, 0.052, 'z', 10)
  }
}

function harness(root) {
  const p = group(root, 0.081, 3.081)
  box(p, m.void, 0, 0.253, -0.65, 0.528, 0.19, 15.3)
  for (const s of sides) {
    box(p, m.black, s * 0.247, 0.076, -0.65, 0.049, 0.331, 15.3)
    box(p, m.dark, s * 0.238, -0.072, -0.65, 0.047, 0.024, 15.3)
    cyl(p, s > 0 ? m.copper : braid, s * 0.193, 0.129, -0.65, 0.032, 15.3)
  }
  const clamps = [-8.03, -6.31, -5.11, -3.84, -2.76, -1.48, 0.14, 1.132, 1.789, 2.52, 3.283, 4.53, 5.87, 6.88]
  const live = [vermilion, m.red, saffron, m.copper, vermilion, saffron, braid]
  const cold = [m.iron, jacket, braid, m.pipe, m.dark, m.iron, braid]
  for (const [i, z] of clamps.entries()) {
    const warm = i % 3 === 1 || i === 8
    box(p, m.black, 0, 0.069, z, 0.463, 0.264, 0.067)
    box(p, m.dark, 0, -0.067, z, 0.524, 0.046, 0.082)
    box(p, m.steel, 0, -0.091, z, 0.462, 0.012, 0.019)
    if (i % 3 === 0) indicator(p, -0.065, -0.108, z, false)
    else indicator(p, i % 2 ? 0.24 : -0.24, -0.092, z + 0.116, i % 4 === 2)
    if (!i) continue
    const start = clamps[i - 1],
      length = z - start
    if (warm) terminal(p, 0, 0.04, z - 0.016, 7, 0.054, 0.019, -1)
    for (const [j, mat] of (warm ? live : cold).entries()) {
      const a = (j - 3) * 0.054
      // Each lead leaves its terminal parallel to the socket and takes up
      // a different amount of slack before returning to the next comb.
      const phase = j * 2.37 + i
      const bend = Math.sin(phase)
      const dip = -0.064 + 0.052 * Math.cos(phase)
      const twist = 0.03 * Math.sin(i - j * 0.79)
      hose(
        p,
        mat,
        j % 3 ? 0.019 : 0.023,
        [
          [a, 0.043, start],
          [a + twist, dip * 0.44, start + length * 0.23],
          [a + twist + 0.018 * bend, dip, start + length * (0.45 + 0.084 * bend)],
          [a - 0.024 * bend, dip * 0.37, z - length * 0.307],
          [a, 0.038, z - 0.132],
          [a, 0.04, z],
        ],
        12,
        7,
      )
    }
  }
  // Recorder wiring runs outside the loom for access to individual leads.
  const leads = [braid, m.copper, braid]
  for (const [i, mat] of leads.entries()) {
    const dx = i * 0.036
    hose(
      p,
      mat,
      0.014,
      [
        [0.274 + dx, 0.254, 4.178],
        [0.274 + dx, -0.05, 3.931],
        [0.243 + dx, -0.12, 3.336],
        [0.204 + dx, -0.143, 2.618],
        [0.27 + dx, -0.057, 2.098],
        [0.298 + dx, 0.184, 2.025],
      ],
      24,
      7,
    )
  }
  for (const z of [0.632, 1.41, 2.194, 3.091, 3.548]) {
    box(p, m.black, 0.283, -0.026, z, 0.081, 0.141, 0.102)
    indicator(p, 0.284, -0.102, z, z > 2.5)
  }
  // This loop turns across the axis of the ship, above the pressure frame.
  terminal(p, 0, -0.061, 1.093, 5, 0.054, 0.018, -1)
  for (const [i, mat] of [braid, m.red, m.iron, vermilion, braid].entries()) {
    const u = (i - 2) * 0.054
    hose(
      p,
      mat,
      0.017,
      [
        [u, -0.06, 1.008],
        [u, -0.074, 0.79],
        [u * 0.84 - 0.051, -0.241 + u * 0.42, 0.48],
        [-0.282, -0.301 + u * 0.22, 0.316 - u],
        [-0.67, -0.23 - u * 0.41, 0.268 - u],
        [-0.894, -0.032, 0.245 - u],
        [-0.894, 0.22, 0.245 - u],
      ],
      24,
      8,
    )
  }
}

// Secondary bundles on either side of the trunk turn up into the ceiling cassettes.
function sideTrays(root, s) {
  const x = s < 0 ? -0.792 : 0.991
  const p = group(root, x, 3.202)
  box(p, m.void, 0, 0.159, -0.65, 0.387, 0.157, 15.3)
  for (const t of sides) {
    box(p, m.iron, t * 0.17, 0.035, -0.65, 0.036, 0.194, 15.3)
    cyl(p, t === s ? m.copper : m.steel, t * 0.159, -0.052, -0.65, 0.013, 15.3, 'z', 8)
  }
  for (let i = 0; i < 4; i++) {
    const points = Array.from({ length: 47 }, (_, j) => [
      (i - 1.5) * 0.071 + 0.018 * Math.sin(j * 1.47 + i * 0.3),
      0.003 + 0.05 * Math.cos(j - i * 0.46) - (s > 0 && j === 33 ? 0.093 : 0),
      j * 0.333 - 8.3,
    ])
    hose(p, [braid, m.iron, s < 0 ? m.pipe : aluminium, braid][i], 0.031, points, 105, 8)
  }
  // Locking combs on the exposed end of the tray.
  const z0 = s < 0 ? 3.119 : 2.523
  terminal(p, 0, -0.064, z0, 4, 0.071, 0.026, 1)
  for (let j = 0; j < 4; j++) {
    const u = (j - 1.5) * 0.071
    const v = 0.018 * Math.sin(2 * j)
    hose(
      p,
      j === 1 ? m.dark : braid,
      0.023,
      [
        [u, -0.064, z0 + 0.119],
        [u + v, -0.089, z0 + 0.25],
        [u + v, -0.108 + v, z0 + 0.504],
        [u, -0.081, z0 + 0.692],
        [u, 0, z0 + 0.85],
      ],
      14,
      8,
    )
  }
  for (let i = 0; i < 16; i++) {
    const z = -7.95 + i * 0.952 + s * 0.086
    if (i % 3 === 0) {
      terminal(p, 0, -0.019, z, 4, 0.071, 0.031, i % 2 ? 1 : -1)
    } else {
      box(p, m.dark, 0, -0.086, z, 0.367, 0.036, 0.052)
      box(p, m.steel, 0, -0.106, z, 0.323, 0.007, 0.024)
      if (i % 4 === 0) indicator(p, 0.16 * s, -0.108, z, false)
    }
  }
}

// Recessed access hatch with cooling fins, turn fasteners and a sprung handle.
function hatch(parent, x, y, z) {
  const p = group(parent, x, y, z)
  panel(p, enamel, 0, 0, 0, 0.274, 0.448, 0.034, 0.024, 0.005)
  box(p, m.gasket, 0, 0.074, 0.023, 0.214, 0.212, 0.011)
  for (let i = 0; i < 10; i++) {
    box(p, i % 2 ? m.dark : aluminium, 0, -0.014 + i * 0.019, 0.036, 0.197, 0.007, 0.026).rotation.x = 0.41
  }
  box(p, m.iron, 0, -0.114, 0.03, 0.186, 0.088, 0.023)
  box(p, m.void, 0, -0.114, 0.043, 0.163, 0.064, 0.009)
  cyl(p, blackChrome, 0, -0.114, 0.078, 0.013, 0.161, 'x', 8)
  for (const s of sides) {
    box(p, m.steel, 0.079 * s, -0.114, 0.057, 0.019, 0.043, 0.061)
    for (const t of sides) {
      cyl(p, m.gasket, s * 0.114, t * 0.192, 0.023, 0.01, 0.011, 'z', 8)
      cyl(p, m.nickel, s * 0.114, t * 0.192, 0.031, 0.007, 0.007, 'z', 6)
    }
  }
}

// A broken sequence of fan and service panels closes the corner between wall and ceiling.
function cornice(root, s) {
  const edge = group(root, s * 2.071, 2.978, 0)
  edge.rotation.z = (-s * Math.PI) / 4
  box(edge, m.void, 0, 0.12, -0.65, 1.34, 0.24, 15.3)
  box(edge, m.dark, s * 0.471, -0.039, -0.65, 0.082, 0.078, 15.3)
  cyl(edge, m.steel, -s * 0.5, -0.071, -0.65, 0.032, 15.3, 'z', 10)
  box(root, m.black, 1.21 * s, 3.394, -0.65, 1.138, 0.22, 15.3)
  for (let i = 0; i < 15; i++) {
    const z = -7.78 + i * 1.014
    const service = (i + s) % 3 === 0
    const p = group(edge, 0, 0, z)
    p.rotation.x = halfPi
    panel(p, service ? m.slate : m.iron, 0, 0, 0.037, 0.887, 0.971, 0.088, 0.06)
    box(p, m.black, 0.205 * s, 0.036, 0.091, 0.37, 0.781, 0.021)
    if (service) {
      box(p, m.mesh, 0.205 * s, 0.036, 0.109, 0.329, 0.753, 0.017)
      for (let j = 0; j < 9; j++) {
        box(p, m.iron, 0.205 * s, -0.269 + j * 0.077, 0.137, 0.316, 0.022, 0.056).rotation.x = -0.4
      }
    } else {
      box(p, m.dark, 0.205 * s, -0.02, 0.119, 0.323, 0.591, 0.05)
      box(p, m.gasket, 0.205 * s, 0.061, 0.148, 0.225, 0.323, 0.021)
      for (let j = 0; j < 7; j++) box(p, m.steel, 0.205 * s, -0.073 + j * 0.044, 0.168, 0.204, 0.012, 0.024)
      box(p, m.black, 0.216 * s, -0.218, 0.156, 0.228, 0.068, 0.046)
      box(p, i % 2 ? m.signal : m.iron, 0.264 * s, -0.218, 0.181, 0.023, 0.044, 0.009)
    }
    box(p, m.black, -0.216 * s, -0.012, 0.11, 0.334, 0.872, 0.059)
    panel(p, service ? m.dark : m.iron, -0.216 * s, -0.012, 0.146, 0.293, 0.813, 0.033, 0.035)
    label(p, service ? 6 : 3, -0.216 * s, -0.293, 0.173, 0.21)
    for (const a of sides) box(p, m.steel, -0.216 * s, a * 0.259 + 0.059, 0.173, 0.227, 0.036, 0.019)
    if (i % 2 === 1) {
      box(p, m.gasket, -0.213 * s, 0.041, 0.172, 0.193, 0.38, 0.023)
      for (const t of sides) {
        box(p, m.iron, -0.213 * s, 0.041 + t * 0.146, 0.213, 0.068, 0.05, 0.101)
      }
      cyl(p, blackChrome, -0.213 * s, 0.041, 0.236, 0.03, 0.28, 'y', 10)
    } else hatch(p, -0.216 * s, 0.046, 0.186)
    const lid = group(root, s * 1.357, 3.275, z)
    box(lid, i % 2 ? m.navy : m.iron, 0, 0, 0, 0.612, 0.031, 1.003)
    box(lid, m.black, 0.149 * s, -0.03, 0, 0.201, 0.037, 0.797)
    box(lid, m.mesh, 0.149 * s, -0.054, 0, 0.173, 0.027, 0.727)
    box(lid, m.steel, -0.137 * s, -0.048, 0.456, 0.296, 0.041, 0.022)
    if (i % 3 === 1) {
      const hatchFrame = group(lid, -0.13 * s, -0.043, -0.218)
      hatchFrame.rotation.x = halfPi
      hatch(hatchFrame, 0, 0, 0)
    }
  }
}

// Glass tubes are held off the reflectors on pairs of ceramic sockets.
function fluorescent(root, light, s, x, y, z, length, yaw = 0) {
  const p = group(root, x, y, z, yaw)
  const workLight = z > 2 && z < 4
  p.rotation.z = -0.18 * s
  box(p, m.iron, 0, 0.163, 0, 0.227, 0.081, length + 0.46, 0.019)
  box(p, aluminium, 0, 0.116, 0, 0.196, 0.019, length + 0.258)
  cyl(p, workLight ? m.white : serviceTube, 0, 0, 0, 0.034, length, 'z', 20)
  for (const t of sides) {
    box(p, m.steel, 0.093 * t, 0.099, 0, 0.012, 0.036, length + 0.179).rotation.z = t * 0.28
    const a = group(p, 0, 0, t * length * 0.5, t > 0 ? 0 : Math.PI)
    box(a, m.black, 0, 0.126, 0.096, 0.119, 0.279, 0.094)
    cyl(a, blackChrome, 0, 0, 0.063, 0.066, 0.13)
    cyl(a, m.nickel, 0, 0, 0.016, 0.071, 0.027)
    cyl(a, m.steel, 0, 0, 0.127, 0.053, 0.036)
    cyl(a, m.gasket, 0, 0, 0.166, 0.044, 0.077, 'z', 10)
    cyl(a, m.copper, 0, 0, 0.183, 0.046, 0.023, 'z', 10)
    box(a, m.red, 0, -0.067, 0.077, 0.04, 0.019, 0.065)
    box(a, m.nickel, 0, -0.076, 0.089, 0.025, 0.012, 0.017)
    if (workLight) {
      cyl(a, ceramic, 0, 0, 0.003, 0.056, 0.017)
      sleeve(a, aluminium, 0.046, 0.068, 0.009, 16)
      sleeve(a, m.steel, 0.105, 0.068, 0.019, 16)
      for (const side of sides) {
        box(a, m.iron, side * 0.062, -0.026, 0.076, 0.027, 0.075, 0.084)
        cyl(a, m.nickel, side * 0.062, -0.065, 0.078, 0.013, 0.013, 'y', 6)
        box(a, vermilion, side * 0.056, 0.019, 0.119, 0.019, 0.033, 0.062)
      }
    }
    hose(
      a,
      braid,
      0.022,
      [
        [0, 0, 0.197],
        [0, 0, 0.224],
        [0.019, 0.023, 0.259],
        [0.034, 0.128, 0.254],
        [0.033, 0.329, 0.277],
      ],
      10,
      7,
    )
  }
  light([x - s * 0.028, y - 0.106, z], 0x95deff, 8.75, 4.2, [s * 0.9, 0.9, z - 0.35], 126, 0.23)
  if (workLight) {
    // Spill from the glass lights the backs of the sockets and reflector.
    // Keep the opposing highlight tight on the curved duct and looms.
    light([x + s * 0.143, y - 0.177, z], 0x8fdfff, 7.4, 1.26, null, 120, 0.132)
    light([x - s * 0.21, y - 0.094, z + 0.127], 0x8be2ff, 4.75, 0.77, null, 120, 0.051)
  } else light([x + s * 0.072, y - 0.051, z], 0x89dfff, 1.95, 2.49, null, 120, 0.27)
}

function bayLight(root, light, x, z, louvered = false) {
  const p = group(root, x, 2.888, z)
  p.rotation.x = halfPi
  panel(p, m.iron, 0, 0, 0, 1.49, 1.167, 0.169, 0.134, 0.013)
  panel(p, blackChrome, 0, 0, 0.104, 1.439, 1.117, 0.058, 0.163, 0.01)
  panel(p, m.steel, 0, 0, 0.142, 1.339, 1.056, 0.026, 0.159)
  panel(p, phosphor, 0, 0, 0.158, 1.299, 1.016, 0.013, 0.153)
  // Retaining ring and four locking dogs across the luminous diffuser.
  const ring = new T.Mesh(new T.RingGeometry(0.356, 0.375, 44), blackChrome)
  ring.position.z = 0.178
  p.add(ring)
  for (const t of sides) {
    for (const s of sides) {
      box(p, m.iron, 0.461 * s, 0.286 * t, 0.179, 0.372, 0.021, 0.018).rotation.z = 0.49 * s * t
      panel(p, m.black, s * 0.616, t * 0.369, 0.168, 0.117, 0.137, 0.042, 0.029)
      cyl(p, m.steel, s * 0.616, t * 0.369, 0.198, 0.022, 0.014, 'z', 6)
      box(p, m.dark, s * 0.539, t * 0.338, -0.213, 0.073, 0.087, 0.343)
    }
    box(p, m.dark, 0, t * 0.318, 0.183, 0.48, 0.027, 0.023)
    box(p, m.gasket, 0, t * 0.593, 0.013, 0.851, 0.029, 0.083)
    box(p, pilot, 0.312 * t, t * 0.612, 0.023, 0.037, 0.011, 0.023)
  }
  panel(p, m.iron, 0, 0, 0.174, 0.186, 0.186, 0.018, 0.038)
  panel(p, m.ice, 0, 0, 0.191, 0.138, 0.138, 0.011, 0.033)
  if (louvered) {
    for (let i = 0; i < 12; i++) {
      box(p, m.iron, 0, i * 0.093 - 0.511, 0.227, 1.307, 0.012, 0.114).rotation.x = -0.21
    }
  }
  light([x, 2.608, z], 0x9fcfff, 7.1, 4, [0, 0.25, z - 0.1], 120, 0.38)
}

export function ceiling(root, light) {
  box(root, m.black, 0, 3.68, -0.7, 4.86, 0.16, 15.6)
  for (const s of sides) {
    box(root, m.navy, s * 2.46, 1.8, -0.7, 0.12, 3.6, 15.6)
    cornice(root, s)
    sideTrays(root, s)
  }
  ducts(root)
  harness(root)
  fluorescent(root, light, -1, -1.098, 3.024, 3.191, 0.391, 0.138)
  fluorescent(root, light, 1, 1.277, 3.136, 2.912, 0.468)
  fluorescent(root, light, 1, 1.411, 3.095, 5.854, 0.922)
  fluorescent(root, light, -1, -1.811, 2.939, 0.913, 0.498)
  fluorescent(root, light, -1, -1.375, 3.091, -2.98, 0.858)
  fluorescent(root, light, 1, 1.363, 3.073, -1.784, 0.793)
  fluorescent(root, light, -1, -1.412, 3.045, -6.141, 0.957)
  fluorescent(root, light, 1, 1.408, 3.056, -6.565, 0.766)
  bayLight(root, light, -0.348, -0.434)
  bayLight(root, light, 0.153, 5.943)
  bayLight(root, light, -0.135, -6.218, true)
}

// The flexible leads take up slack in different directions. The longest loop
// hangs into the opening behind the first pressure frame, clear of the walkway.
function drop(root, side, z, outlet, sag, spread) {
  const p = group(root, side * 2.38, 0, z, -side * halfPi)
  const rise = side * (outlet - z)
  box(p, m.black, 0, 2.29, 0.396, 0.346, 0.22, 0.33, 0.029)
  box(p, m.slate, 0, 2.389, 0.411, 0.315, 0.051, 0.316, 0.009)
  label(p, 14, 0, 2.286, 0.564, 0.204)
  box(p, m.dark, rise, 3.173, 1.51, 0.329, 0.178, 0.214, 0.017)
  for (let i = 0; i < 4; i++) {
    const u = (i - 1.5) * 0.069
    const v = 0.453 + i * 0.023
    const a = 0.022 + (i % 2) * 0.006
    const slack = sag - spread * i
    cyl(p, m.brass, u, 2.433, v, 0.033, 0.049, 'y', 8)
    cyl(p, braid, u, 2.471, v, 0.03, 0.044, 'y', 12)
    cyl(p, m.steel, u, 2.483, v, 0.031, 0.014, 'y', 10)
    cyl(p, m.brass, rise + u, 3.059, 1.51, 0.033, 0.086, 'y', 8)
    hose(
      p,
      [braid, m.rubber, m.copper, blackChrome][i],
      a,
      [
        [u, 2.48, v],
        [u, 2.537, v + 0.015],
        [u + rise * 0.063, 2.591, 0.691],
        [u + rise * 0.282, 2.632 - slack * 0.53, 0.875 + u],
        [u + rise * 0.526, 2.725 - slack, 1.212 + u],
        [u + rise * 0.89, 2.787 - slack * 0.63, 1.457 + u * 0.66],
        [u + rise, 2.908, 1.51],
        [u + rise, 3.05, 1.51],
      ],
      26,
      8,
    )
  }
}
export function umbilicals(root) {
  drop(root, 1, -1.086, -0.581, 0.691, 0.132)
  drop(root, 1, 0.474, 0.172, 0.128, 0.026)
  drop(root, -1, -3.927, -4.219, 0.406, 0.098)
  drop(root, -1, 5.122, 4.59, 0.098, 0.035)
  drop(root, 1, 3.941, 4.224, 0.223, 0.04)
  drop(root, 1, -5.879, -5.022, 0.284, 0.074)
}
