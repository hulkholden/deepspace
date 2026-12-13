import { box, group, panel, cyl, hose, bolt, finish, m, rand, pick, halfPi, sides } from './geometry.js'
import { screen, label } from './instruments.js'

const plates = [finish(0x646a75, 0.65, 0.31), finish(0x525e68, 0.72, 0.28), finish(0x565865, 0.74, 0.34)]
export function deck(root) {
  box(root, m.void, 0, -0.125, -0.7, 4.9, 0.1, 15.5)
  for (let index = 0; index < 14; index++) {
    const floor = group(root, 0, 0, 6.4 - 1.1 * index)
    floor.rotation.x = -halfPi
    for (const s of sides) {
      panel(floor, pick(plates), s * 1.76, 0, -0.029, 1.28, 1.072, 0.036, 0.036)
      panel(floor, pick(plates), s * 0.82, 0, -0.028, 0.548, 1.076, 0.038, 0.037)
      box(floor, m.black, s * 0.98, 0, -0.001, 0.092, 0.81, 0.006)
      for (let j = 0; j < 22; j++) box(floor, m.steel, s * 0.98, j * 0.036 - 0.38, 0.004, 0.079, 0.011, 0.007)
      for (const t of sides) {
        box(floor, m.black, s * 0.678, t * 0.43, 0.001, 0.162, 0.073, 0.009, 0.004)
        box(floor, m.steel, s * 0.678, t * 0.43, 0.008, 0.099, 0.03, 0.01, 0.003)
        bolt(floor, s * 1.05, t * 0.48, 0.002, 0.022)
        bolt(floor, s * 0.461, t * 0.48, 0.002, 0.017)
      }
      box(floor, m.dark, s * 1.102, 0, -0.006, 0.024, 1.1, 0.018)
      if (index % 3 !== 0)
        box(floor, index % 3 === 1 ? m.mustard : m.ash, s * 0.59, 0, -0.001, 0.022, 0.66, 0.004)
      if (index % 2 === 0) {
        box(floor, m.iron, s * 0.76, 0.52, 0.002, 0.21, 0.04, 0.012, 0.004)
        box(floor, m.amber, s * 0.76, 0.52, 0.01, 0.068, 0.02, 0.006)
      }
    }
    panel(floor, pick(plates), 0, 0, -0.034, 1.045, 1.073, 0.053, 0.069, 0.006)
    if (index % 2 === 1) {
      panel(floor, m.black, 0, 0, 0.001, 0.91, 0.865, 0.003, 0.074, 0.002)
      panel(floor, m.steel, 0, 0, 0.003, 0.881, 0.837, 0.004, 0.071, 0.002)
      panel(floor, m.void, 0, 0, 0.007, 0.849, 0.802, 0.004, 0.064, 0.002)
      panel(floor, m.holes, 0, 0, 0.012, 0.842, 0.797, 0.001, 0.064, 0.001)
      for (const s of sides) for (const t of sides) bolt(floor, s * 0.393, t * 0.38, 0.012, 0.014)
    } else {
      for (const side of sides) {
        panel(floor, m.iron, side * 0.288, 0, 0.002, 0.335, 0.901, 0.001, 0.038, 0.001)
        panel(floor, pick(plates), side * 0.288, 0, 0.005, 0.312, 0.878, 0.002, 0.034, 0.001)
        panel(floor, m.black, side * 0.22, 0, 0.008, 0.061, 0.448, 0.004, 0.022, 0.001)
        box(floor, m.steel, side * 0.22, 0, 0.012, 0.031, 0.33, 0.014, 0.006)
        for (const t of sides) bolt(floor, side * 0.38, t * 0.38, 0.006, 0.015)
      }
      label(floor, 10, 0, -0.36, 0.003, 0.162)
    }
  }
}

function conduit(root, x, y, r, mat, rib = false) {
  cyl(root, mat, x, y, -0.7, r, 15.5, 'z', 28)
  if (rib) for (let i = 0; i < 485; i++) cyl(root, m.iron, x, y, -8.4 + i * 0.032, r + 0.004, 0.008, 'z', 22)
  for (let i = 0; i < 13; i++) {
    const z = -8 + i * 1.2
    cyl(root, m.gasket, x, y, z, r + 0.019, 0.112, 'z', 24)
    cyl(root, i % 3 === 1 ? m.brass : m.dark, x, y, z, r + 0.021, 0.065, 'z', 24)
    for (const s of sides) cyl(root, m.steel, x, y, z + s * 0.044, r + 0.022, 0.007, 'z', 24)
  }
}
function tubeLight(p, z, len, mat) {
  box(p, m.black, 0, 0.026, z, 0.22, 0.08, len + 0.24, 0.023)
  box(p, m.steel, 0, -0.021, z, 0.146, 0.019, len + 0.13)
  cyl(p, mat, 0, -0.097, z, 0.036, len, 'z', 18)
  for (const side of sides) {
    const a = z + side * len * 0.5
    cyl(p, m.iron, 0, -0.097, a, 0.068, 0.18)
    cyl(p, m.nickel, 0, -0.097, a - side * 0.072, 0.071, 0.018)
    cyl(p, m.black, 0, -0.097, a + side * 0.061, 0.079, 0.035)
    box(p, m.dark, 0, -0.061, a, 0.183, 0.1, 0.14, 0.016)
    box(p, m.red, 0, -0.164, a, 0.026, 0.018, 0.036)
  }
}
export function ceiling(root, light) {
  box(root, m.black, 0, 3.68, -0.7, 4.86, 0.16, 15.6)
  for (const s of sides) {
    box(root, m.navy, s * 2.46, 1.8, -0.7, 0.12, 3.6, 15.6)
    const edge = group(root, s * 2.08, 2.935, 0)
    edge.rotation.z = s < 0 ? 0.785 : -0.785
    for (let i = 0; i < 15; i++) {
      const z = -7.87 + i * 1.02
      box(edge, m.iron, 0, 0.054, z, 1.08, 0.19, 1.003, 0.032)
      box(edge, m.black, 0.25 * s, -0.045, z, 0.372, 0.058, 0.887, 0.02)
      box(edge, m.mesh, 0.25 * s, -0.081, z, 0.319, 0.02, 0.769)
      for (let j = 0; j < 11; j++)
        box(edge, m.dark, 0.25 * s, -0.108, z - 0.345 + j * 0.068, 0.293, 0.056, 0.015)
      box(edge, pick([m.slate, m.iron, m.dark]), -0.21 * s, -0.067, z, 0.442, 0.1, 0.92, 0.025)
      for (const t of sides) box(edge, m.nickel, -0.21 * s, -0.121, z + t * 0.35, 0.318, 0.012, 0.025)
      if (i % 2) box(edge, m.amber, -0.09 * s, -0.124, z + 0.265, 0.036, 0.018, 0.069)
      else
        for (let j = 0; j < 3; j++)
          box(edge, m.dark, -0.22 * s, -0.126, z - 0.22 + j * 0.062, 0.245, 0.025, 0.035)
    }
    for (const z of s === 1 ? [5.7, 2.07, -2.24, -6.49] : [4.01, 1.04, -3.03, -6.01]) {
      const lamp = group(edge, 0, -0.123, 0)
      tubeLight(lamp, z, 1.19, m.white)
      light([s * 1.665, 2.73, z], 0x8dd9ff, 8.75, 4.2, [s * 0.9, 0.9, z - 0.35], 126, 0.23)
      light([s * 1.741, 2.82, z], 0x89dfff, 1.95, 2.49, null, 120, 0.27)
    }
    conduit(root, s * 1.465, 3.31, 0.093, m.dark)
    conduit(root, s * 1.193, 3.238, 0.147, s > 0 ? m.pipe : m.iron)
    conduit(root, s * 0.413, 3.245, 0.18, s > 0 ? m.rubber : m.pipe, s > 0)
    for (let i = 0; i < 4; i++)
      cyl(root, [m.dark, m.copper, m.black, m.steel][i], s * (0.687 + i * 0.097), 3.22, -0.7, 0.04, 15.5)
    for (let k = 0; k < 18; k++) {
      const z = k * 0.86 - 8
      box(root, m.iron, s * 0.835, 3.312, z, 0.52, 0.273, 0.061, 0.013)
      box(root, m.steel, s * 0.835, 3.171, z, 0.399, 0.019, 0.037)
      for (let j = 0; j < 4; j++)
        box(root, j === 2 ? m.mustard : m.black, s * (0.687 + j * 0.097), 3.147, z, 0.027, 0.031, 0.064)
    }
  }
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.053
    const points = Array.from({ length: 44 }, (_, k) => [
      x + 0.026 * Math.sin(k + i),
      3.192 + rand() * 0.058,
      k * 0.36 - 8.43,
    ])
    hose(root, [m.red, m.rubber, m.copper, m.mustard, m.red, m.rubber, m.dark][i], 0.023, points, 120)
  }
  for (let j = 0; j < 23; j++) {
    const z = j * 0.695 - 8.28
    box(root, m.black, 0, 3.23, z, 0.43, 0.227, 0.068, 0.016)
    box(root, m.dark, 0, 3.115, z, 0.401, 0.036, 0.057)
    box(root, j % 3 ? m.amber : m.signal, 0, 3.095, z, 0.072, 0.009, 0.035)
    for (const s of sides) {
      cyl(root, m.iron, s * 0.207, 3.161, z, 0.021, 0.704)
      cyl(root, m.steel, s * 0.164, 3.089, z, 0.021, 0.017, 'y', 6)
    }
  }
  for (const z of [-6.66, -2.33, 5.89]) {
    const lamp = group(root, 0, 3.04, z)
    box(lamp, m.iron, 0, 0, 0, 1.58, 0.18, 0.79, 0.044)
    box(lamp, m.dark, 0, -0.08, 0, 1.44, 0.083, 0.604, 0.039)
    for (let i = -1; i <= 1; i++) {
      box(lamp, m.ice, 0, -0.13, i * 0.138, 1.21, 0.016, 0.085, 0.008)
      for (const s of sides) box(lamp, m.steel, s * 0.5, -0.146, i * 0.138, 0.026, 0.031, 0.1)
    }
    light([0, 2.798, z], 0x9fcfff, 7.1, 4, [0, 0.25, z - 0.1], 120, 0.38)
  }
}
function fan(p, x, y, z, r) {
  cyl(p, m.nickel, x, y, z, r, 0.073, 'z', 36)
  cyl(p, m.black, x, y, z + 0.018, r * 0.94, 0.065, 'z', 36)
  cyl(p, m.void, x, y, z + 0.053, r * 0.86, 0.012, 'z', 36)
  for (let j = 0; j < 12; j++) {
    const f = group(p, x, y, z + 0.063)
    f.rotation.z = (j * Math.PI) / 6
    box(f, m.dark, 0.12 * r, 0.49 * r, 0.002, 0.15 * r, 0.69 * r, 0.036).rotation.y = 0.53
  }
  cyl(p, m.steel, x, y, z + 0.075, r * 0.31, 0.045)
  cyl(p, m.black, x, y, z + 0.097, r * 0.25, 0.018)
  for (let j = -3; j <= 3; j++)
    box(p, m.iron, x + j * r * 0.242, y, z + 0.111, 0.014, r * (1.85 - 0.095 * j * j), 0.015)
}
// Service cabinets, breaker panels and sensor readouts between stations.
export function cabinet(p, x, w, id) {
  const b = group(p, x, 0, 0)
  box(b, m.black, 0, 1.28, 0.087, w - 0.02, 2.56, 0.17, 0.022)
  for (const side of sides) {
    const a = side * (w * 0.5 - 0.048)
    box(b, m.steel, a, 1.27, 0.194, 0.027, 2.51, 0.042)
    cyl(b, m.rubber, a, 1.35, 0.24, 0.033, 2.29, 'y')
    for (let j = 0; j < 5; j++) cyl(b, m.brass, a, 0.29 + j * 0.5, 0.24, 0.034, 0.049, 'y')
  }
  for (const y of [0.52, 1.365, 2.134]) {
    panel(b, m.iron, 0, y, 0.186, w - 0.195, 0.721, 0.102, 0.044)
    for (const s of sides) for (const t of sides) bolt(b, s * (w * 0.5 - 0.16), y + t * 0.3, 0.244)
  }
  if (id % 3 === 0) {
    panel(b, m.slate, 0, 1.38, 0.218, w - 0.207, 1.89, 0.114, 0.042)
    panel(b, m.black, 0, 1.69, 0.277, w - 0.312, 0.465, 0.085, 0.032)
    screen(b, 'env', 0, 1.69, 0.33, w - 0.39, 0.348)
    for (const s of sides) fan(b, s * w * 0.19, 0.97, 0.28, 0.175)
    label(b, 6, 0, 2.11, 0.284, 0.447)
  } else {
    fan(b, 0, 2.13, 0.25, 0.265)
    box(b, m.black, 0, 1.33, 0.254, w - 0.278, 0.543, 0.043)
    for (let j = 0; j < 9; j++) {
      box(b, m.dark, 0, 1.106 + j * 0.055, 0.292, w - 0.359, 0.047, 0.06, 0.006)
      for (let k = 0; k < 6; k++)
        box(
          b,
          pick([m.green, m.black, m.black, m.red, m.signal, m.amber, m.ice]),
          -0.184 + k * 0.034,
          1.11 + j * 0.055,
          0.326,
          0.021,
          0.014,
          0.009,
        )
      box(b, m.iron, 0.121, 1.106 + j * 0.055, 0.327, 0.14, 0.026, 0.018)
    }
    label(b, pick([3, 4, 9, 11]), 0, 0.872, 0.246, 0.326)
  }
  box(b, m.void, 0, 0.48, 0.246, w - 0.303, 0.424, 0.021)
  for (let j = 0; j < 10; j++) box(b, m.dark, 0, 0.298 + 0.04 * j, 0.275, w - 0.335, 0.018, 0.04)
  box(b, m.iron, 0, 0.092, 0.255, w - 0.072, 0.141, 0.322, 0.027)
}
export function workstation(p, x, w, mode) {
  const g = group(p, x, 0, 0)
  const front = w - 0.138
  box(g, m.black, 0, 1.28, 0.117, w - 0.04, 2.56, 0.23, 0.039)
  panel(g, m.iron, 0, 1.659, 0.239, front + 0.056, 1.355, 0.19, 0.037)
  panel(g, m.black, 0, 1.697, 0.366, front, 0.925, 0.147, 0.068)
  panel(g, m.steel, 0, 1.697, 0.449, front - 0.051, 0.867, 0.038, 0.04)
  panel(g, m.gasket, 0, 1.697, 0.469, front - 0.07, 0.84, 0.035, 0.033)
  screen(g, mode, 0, 1.697, 0.5, front - 0.142, 0.778)
  for (const s of sides) {
    for (const t of sides) bolt(g, s * (front * 0.5 - 0.043), 1.697 + t * 0.393, 0.484)
    panel(g, m.dark, s * front * 0.25, 1.075, 0.361, front * 0.49, 0.229, 0.163, 0.021)
    for (let j = 0; j < 4; j++) {
      const offset = j * 0.029
      hose(g, [m.black, m.rubber, m.red, m.dark][j], 0.014, [
        [s * 0.067, 1.102 - offset, 0.442],
        [s * 0.142, 1.096 - offset, 0.505],
        [s * (front * 0.39), 1.103 - offset, 0.489],
        [s * (front * 0.41), 1.098 - offset, 0.432],
      ])
    }
    cyl(g, m.iron, s * (front * 0.5 + 0.012), 1.59, 0.31, 0.052, 1.82, 'y')
  }
  for (let j = 0; j < 2; j++) {
    cyl(g, j ? m.pipe : m.black, 0, 2.27 + j * 0.165, 0.369, 0.078, front, 'x')
    for (const s of sides) {
      cyl(g, m.black, s * front * 0.408, 2.27 + j * 0.165, 0.369, 0.095, 0.097, 'x')
      cyl(g, m.brass, s * front * 0.389, 2.27 + j * 0.165, 0.369, 0.097, 0.024, 'x')
    }
  }
  box(g, m.slate, 0, 0.343, 0.327, w - 0.031, 0.641, 0.649, 0.04)
  const slope = group(g, 0, 0.734, 0.513)
  slope.rotation.x = -0.784
  box(slope, m.iron, 0, 0, 0, w - 0.03, 0.652, 0.232, 0.035)
  for (const s of sides) {
    const a = s * (w * 0.25 - 0.026)
    panel(slope, m.slate, a, 0, 0.116, w * 0.5 - 0.083, 0.562, 0.049, 0.036)
    panel(slope, m.void, a, 0.037, 0.145, w * 0.5 - 0.197, 0.321, 0.021, 0.026)
    for (let k = 0; k < 11; k++)
      box(slope, m.dark, a + (k - 5) * (w - 0.51) * 0.045, 0.077, 0.168, 0.019, 0.207, 0.038)
    for (let j = 0; j < 7; j++)
      box(
        slope,
        pick([m.amber, m.iron, m.red, m.signal, m.ice]),
        a + (j - 3) * 0.06,
        -0.065,
        0.169,
        0.042,
        0.032,
        0.029,
        0.006,
      )
    label(slope, s === 1 ? 2 : 3, a, -0.19, 0.15, 0.23)
    panel(g, m.dark, s * front * 0.25, 0.311, 0.645, front * 0.49, 0.412, 0.055, 0.029)
    box(g, m.black, s * front * 0.25, 0.37, 0.681, 0.25, 0.032, 0.036)
  }
  cyl(g, m.dark, 0, 0.166, 0.719, 0.085, w - 0.056, 'x')
  cyl(g, m.amber, 0, 0.13, 0.796, 0.027, w - 0.18, 'x')
  for (let k = 0; k < 8; k++) cyl(g, m.iron, (k / 7 - 0.5) * (w - 0.166), 0.13, 0.796, 0.034, 0.016, 'x')
}

// Flexible cable looms leave the central overhead trunk, turn along the
// pressure frame and terminate in locking couplers on the side cabinets.
export function umbilicals(root) {
  for (const [s, z] of [
    [1, 0.31],
    [1, -4.1],
    [1, 3.94],
    [-1, -1.15],
    [-1, 4.85],
  ]) {
    const wall = group(root, s * 2.38, 0, z, -s * halfPi)
    const sag = z > 3 ? 0.05 : 0.245
    box(wall, m.black, 0, 2.29, 0.396, 0.346, 0.22, 0.33, 0.029)
    box(wall, m.slate, 0, 2.389, 0.411, 0.315, 0.051, 0.316, 0.009)
    for (let i = 0; i < 4; i++) {
      const u = (i - 1.5) * 0.069
      const v = 0.447 + i * 0.025
      cyl(wall, m.brass, u, 2.433, v, 0.033, 0.049, 'y', 8)
      cyl(wall, m.black, u, 2.471, v, 0.03, 0.044, 'y', 12)
      cyl(wall, m.steel, u, 2.483, v, 0.031, 0.014, 'y', 10)
      const offset = i * 0.032
      hose(
        wall,
        [m.black, m.rubber, m.copper, m.iron][i],
        0.021,
        [
          [u, 2.48, v],
          [u, 2.537, v + 0.015],
          [u, 2.613, v + 0.114],
          [u + s * 0.053, 2.696 - sag * 0.42 + offset, 0.842],
          [u + s * 0.073, 2.88 - sag + offset, 1.213],
          [u + s * 0.11, 3.028 - sag * 0.37 + offset, 1.485],
          [u + s * 0.128, 3.215, 1.534],
        ],
        24,
        9,
      )
    }
    box(wall, m.dark, 0.065 * s, 2.743 - sag * 0.48, 0.884, 0.321, 0.162, 0.037, 0.016).rotation.x = -0.19
    label(wall, 14, 0, 2.286, 0.564, 0.204)
  }
}
