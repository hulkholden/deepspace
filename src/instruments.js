import * as T from 'three'
import { plane, m } from './geometry.js'

function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const texture = new T.CanvasTexture(c)
  texture.anisotropy = 4
  return [c.getContext('2d'), texture]
}
const aqua = '#68e7ff',
  muted = '#35798e',
  pale = '#b9f9fb',
  green = '#71ffa8',
  warm = '#ff9e43',
  red = '#ff452c'
const tau = Math.PI * 2
const text = (ctx, x, y, s, color = pale, size = 12) => {
  ctx.fillStyle = color
  ctx.font = 'bold ' + size + 'px "Courier New", monospace'
  ctx.fillText(s, x, y)
}
const line = (ctx, c, x, y, X, Y, width = 1) => {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(X, Y)
  ctx.lineWidth = width
  ctx.strokeStyle = c
  ctx.stroke()
}
function rect(ctx, c, x, y, w, h) {
  ctx.fillStyle = c
  ctx.fillRect(x, y, w, h)
}
function ring(ctx, c, x, y, r, lw = 1, start = 0, end = tau) {
  ctx.beginPath()
  ctx.arc(x, y, r, start, end)
  ctx.strokeStyle = c
  ctx.lineWidth = lw
  ctx.stroke()
}
const panels = {
  radar: [0, 0, 768, 384, navigation, track],
  wave: [0, 384, 768, 384, analyzer, spectrum],
  orbit: [768, 0, 480, 256, astrometry, rotateOrbit],
  bus: [768, 256, 480, 276, bus, transmit],
  log: [1248, 0, 288, 496, messages, scroll],
  aux: [1248, 496, 288, 198, oxygen, sampleOxygen],
  spec: [768, 532, 480, 236, receiver, spectrum],
  env: [0, 768, 768, 256, atmosphere, pressure],
  ring: [768, 768, 512, 256, traffic, arrivals],
  standby: [1280, 768, 256, 256, repeater, beacon],
}
export function screen(p, name, x, y, z, w, h) {
  const [a, b, c, d] = panels[name]
  return plane(p, m.screen, x, y, z, w, h, [(a + 2) / 1536, (b + 2) / 1024, (c - 4) / 1536, (d - 4) / 1024])
}

export function instruments() {
  // Bake all the scales, star charts, bezels and type in a second canvas. Only
  // the live cursors, signal traces and changing values have to be drawn again.
  const [c, displays] = canvas(1536, 1024)
  const plate = document.createElement('canvas')
  plate.width = c.canvas.width
  plate.height = c.canvas.height
  const tiles = Object.values(panels)
  function paint(ctx, layer, t) {
    for (const [x, y, w, h, draw, animate] of tiles) {
      ctx.save()
      ctx.translate(x, y)
      ctx.beginPath()
      ctx.rect(0, 0, w, h)
      ctx.clip()
      if (layer === 'fixed') draw(ctx, w, h)
      else animate(ctx, t, w, h)
      ctx.restore()
    }
  }
  paint(plate.getContext('2d'), 'fixed')
  let last = -1
  function update(t) {
    const frame = Math.floor(t * 15)
    if (last === frame) return
    last = frame
    c.drawImage(plate, 0, 0)
    paint(c, 'live', t)
    displays.needsUpdate = true
  }
  update(0)
  return { displays, update }
}

const orange = '#ff671e',
  lime = '#bdfd32',
  pink = '#ff169e'
const dark = '#04141b',
  blue = '#47befa',
  gold = '#ffe363'
const hex = (n) => (n & 65535).toString(16).toUpperCase().padStart(4, '0')

function outline(c, color, x, y, w, h, lw = 1) {
  c.strokeStyle = color
  c.lineWidth = lw
  c.strokeRect(x, y, w, h)
}

function path(c, color, points, width = 1) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  if (width) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  } else {
    c.fillStyle = color
    c.fill()
  }
}

function oval(c, color, x, y, rx, ry, a = 0, lw = 1) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, a, 0, tau)
  c.lineWidth = lw
  c.strokeStyle = color
  c.stroke()
}

function grid(c, color, x, y, w, h, step) {
  for (let i = 0; i <= w; i += step) rect(c, color, x + i, y, 1, h)
  for (let i = 0; i <= h; i += step) rect(c, color, x, y + i, w, 1)
}

function glass(c, w, h, color, rim, spacing = 14) {
  const light = c.createRadialGradient(w * 0.45, h * 0.48, 0, w * 0.45, h * 0.48, w * 0.56)
  light.addColorStop(0, color)
  light.addColorStop(1, rim)
  rect(c, light, 0, 0, w, h)
  grid(c, '#79e5ff0d', 6, 6, w - 12, h - 12, spacing)
  outline(c, '#68e7ff80', 5, 5, w - 10, h - 10)
}

function meter(c, color, x, y, r, count, len, width = 1, major = 5) {
  c.save()
  c.translate(x, y)
  for (let i = 0; i < count; i++) {
    const long = i % major === 0
    rect(c, color, -width * 0.5, -r, width, long ? len * 1.8 : len)
    c.rotate(tau / count)
  }
  c.restore()
}

function stars(c, x, y, w, h, count) {
  let seed = 461
  const noise = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296
  for (let i = 0; i < count; i++) {
    const px = x + noise() * w,
      py = y + noise() * h,
      r = 0.55 + noise() ** 4 * 1.3
    rect(c, i % 9 ? '#85fffcb0' : pale, px, py, r, r)
    if (!(i % 43)) {
      line(c, '#aeffffa0', px - 4, py, px + 4, py)
      line(c, '#aeffffa0', px, py - 4, px, py + 4)
    }
  }
}

// Fine monospaced register banks are baked once at native atlas resolution.
function bank(c, x, y, w, h, color, title, cols = 2) {
  rect(c, color + '28', x, y, w, h)
  outline(c, color + '90', x, y, w, h)
  rect(c, color + '65', x, y, w, 11)
  text(c, x + 3, y + 9, title, pale, 9)
  for (let j = 0; j < cols; j++) {
    const left = x + 3 + (j * (w - 3)) / cols
    for (let i = 0; i < h - 21; i += 9) {
      const value = hex((j + 1) * 5233 + x * 3183 + y * 1337 + i * 1573)
      text(c, left, y + 20 + i, value, (i + j) % 7 === 0 ? pale : color, 8)
    }
  }
}

function navigation(c, w, h) {
  glass(c, w, h, '#071619', '#020c12', 10)
  grid(c, '#58bed521', 6, 5, 755, 320, 40)
  stars(c, 16, 22, 724, 285, 210)
  line(c, aqua, 10, 20, 757, 20)
  for (let i = 0; i < 124; i++) rect(c, i % 10 ? muted : pale, 14 + i * 6, 18, 1, i % 10 ? 5 : 10)
  text(c, 13, 16, 'N01  ORBITAL NAVIGATION   /   EUROPA    37.28°N   128.44°W', aqua, 10)
  text(c, 625, 16, 'PRIME  •  INRTL    1:200', pale, 9)

  // Projected orbital mesh and crossing ground tracks.
  const x = 198,
    y = 168
  for (const r of [38, 69, 108, 143]) ring(c, '#5abcb5a6', x, y, r, 1.2)
  for (const rx of [64, 125]) oval(c, '#69beb5ac', x, y, rx, 143, -0.19)
  for (const dy of [-86, 0, 86]) {
    const dx = Math.sqrt(143 * 143 - dy * dy)
    line(c, '#5dc7cfad', x - dx, y + dy, x + dx, y + dy)
  }
  line(c, '#67b4b9aa', x - 28, y - 141, x + 28, y + 141)
  line(c, '#67b4b9aa', 10, 243, x, y)
  meter(c, '#7be7d184', x, y, 144, 120, 3)
  c.setLineDash([4, 5])
  line(c, warm, 12, y, 690, y)
  line(c, pale, 21, 249, 363, 249)
  c.setLineDash([])
  path(c, '#73e0fa95', [156, 103, 178, 108, 221, 126, 232, 148, 214, 150, x, y], 1.5)
  path(c, '#e58c4899', [x, y, 177, 215, 158, 222, 149, 213], 1.5)
  for (let j = 0; j < 16; j++) {
    const a = (j * tau) / 16,
      u = x + 137 * Math.cos(a),
      v = y + 137 * Math.sin(a)
    text(c, u - 6, v + 3, String(j * 225).padStart(4, '0'), muted, 7)
  }
  // Two-dimensional ship silhouette indicating approach vector.
  path(c, aqua, [278, 285, 297, 278, 305, 267, 310, 277, 331, 287, 309, 285, 306, 290, 299, 285], 0)
  text(c, 273, 301, 'RCS / +3.8', pale, 9)
  for (let i = 0; i < 4; i++) {
    const a = 30 + i * 77,
      col = i === 2 ? gold : aqua
    rect(c, col + '49', 12, a, 39, 13)
    text(c, 14, a + 10, ['AZ +1', 'GND', 'REF', 'VEL'][i], col, 10)
    text(c, 14, a + 22, ['142.3', '1.06', '00.0', '+0.13'][i], pale, 9)
  }

  // Orange azimuth tape. Keep each band individually readable at oblique angles.
  const u = 520,
    v = 166
  for (const [r, col, lw] of [
    [141, orange, 3.5],
    [134, warm, 1.2],
    [118, red, 1.3],
    [107, '#11669d', 5],
    [91, red, 2.3],
    [65, '#b655374f', 1],
  ])
    ring(c, col, u, v, r, lw)
  meter(c, orange, u, v, 146, 72, 5, 3, 9)
  meter(c, '#ff391d', u, v, 116, 60, 9, 5, 10)
  meter(c, '#ffaa4c', u, v, 133, 180, 3, 1)
  meter(c, '#f76c3490', u, v, 98, 120, 2, 1)
  for (let j = 0; j < 12; j++) {
    const a = (j * tau) / 12 - Math.PI / 2
    text(
      c,
      u + 125 * Math.cos(a) - 7,
      v + 125 * Math.sin(a) + 3,
      String(j * 30).padStart(3, '0'),
      j % 3 ? warm : pale,
      8,
    )
    if (j % 3 === 0)
      line(
        c,
        '#f4915f91',
        u + 19 * Math.cos(a),
        v + 19 * Math.sin(a),
        u + 114 * Math.cos(a),
        v + 114 * Math.sin(a),
      )
  }
  ring(c, '#e74420', u, v, 104, 14, -0.17, 0.19)
  ring(c, gold, u, v, 107, 3, -0.1, 0.08)
  path(c, red, [398, 171, 439, 173, 470, 150, 488, 118], 1.5)
  for (let j = 0; j < 15; j++) {
    const x = 445 + j * 10
    rect(c, '#ff8c355e', x, 214, 3, 5 * Math.sin(j * 1.3))
    rect(c, '#ffb3679e', 500, 91 + j * 6, Math.cos(j) * 3, 2)
  }
  text(c, 463, 214, 'Z +19', orange, 8)
  text(c, 532, 100, 'P-01', warm, 9)
  bank(c, 685, 36, 68, 77, aqua, 'TRK / 01')
  bank(c, 685, 124, 68, 50, orange, 'AZ / 07')
  bank(c, 685, 243, 68, 66, '#67c9e9', 'INRTL')
  // Continuous strip of data, status lamps, caution flags and spectral histogram.
  line(c, blue, 7, 321, 760, 321, 2)
  for (const [left, width, name] of [
    [12, 155, 'VEC   /   RELATIVE'],
    [209, 143, 'RANGE    /    M'],
    [529, 106, 'DOPPLER'],
    [644, 110, 'PHASE   03'],
  ]) {
    bank(c, left, 327, width, 47, aqua, name, Math.floor(width / 24))
  }
  for (let i = 0; i < 5; i++) {
    rect(c, green, 177, 329 + i * 10, 6, 5)
    rect(c, aqua, 187, 329 + i * 10, 15, 5)
  }
  for (let i = 0; i < 2; i++) {
    rect(c, i ? orange : warm, 362 + i * 43, 328, 37, 45)
    rect(c, '#834221', 365 + i * 43, 330, 31, 28)
    text(c, 369 + i * 43, 350, i ? 'II' : 'I', pale, 18)
    text(c, 365 + i * 43, 370, i ? 'GYRO' : 'LOCK', dark, 10)
  }
  outline(c, green, 450, 328, 71, 45)
  text(c, 454, 339, 'SPECTRUM', green, 9)
}

function track(c, t) {
  c.beginPath()
  for (let j = 42; j < 451; j += 2) {
    const y = 168 + 47 * Math.sin((j - 186) * 0.009 + t * 0.055) + 1.3 * Math.sin(3.7 * j)
    c.lineTo(12 + j, y)
    if (!(j % 34)) rect(c, green, 10 + j, y - 2, 4, 4)
  }
  c.strokeStyle = '#7eff70b8'
  c.lineWidth = 1.3
  c.stroke()
  for (let i = 0; i < 9; i++) {
    const a = 2.4 * i + t * 0.024,
      r = 39 + 12 * i
    const x = 198 + r * Math.cos(a),
      y = 168 + r * Math.sin(a)
    const color = i % 2 ? aqua : warm
    rect(c, color, x - 2, y - 2, 4, 4)
    line(c, color, x, y, x - Math.sin(a) * 12, y + Math.cos(a) * 12)
    if (i % 3 === 0) {
      ring(c, color, x, y, 5 + Math.sin(t * 3 + i))
      text(c, x + 7, y - 4, '0' + (i + 1), color, 8)
    }
  }
  ring(c, warm, 198, 168, 7 + Math.sin(t * 4), 2)
  rect(c, pale, 195, 165, 6, 6)
  c.save()
  c.translate(520, 166)
  c.rotate(0.22 * Math.sin(t * 0.37) - 0.32)
  path(c, orange, [-160, -3, -72, 0, -20, -6, 0, 0, 56, 6, 161, 5], 2.4)
  path(c, warm, [0, 1, 21, -4, 93, -6, 144, 0], 1.4)
  for (let i = 0; i < 8; i++) rect(c, i % 2 ? red : orange, -2, 24 + i * 8, 5, 4)
  path(c, orange, [-17, 1, 0, -20, 18, 0, 0, 17], 0)
  path(c, warm, [-17, 1, 0, -20, 0, 17], 0)
  c.restore()
  for (let i = 0; i < 3; i++) {
    const a = t * (i % 2 ? -0.31 : 0.23) + i * 2.25
    ring(c, i === 0 ? orange : gold, 520, 166, 144, 4, a, a + 0.32)
    ring(c, red, 520, 166, 112, 6, -a, -a + 0.38)
  }
  for (let i = 0; i < 31; i++)
    rect(
      c,
      i % 5 ? green : lime,
      454 + 2 * i,
      370,
      1.4,
      -3 - 26 * Math.abs(Math.sin(i * 0.29 + t * 2) * Math.cos(i * 5 + t * 4)),
    )
  const heading = 179 + 9 * Math.sin(t * 0.37)
  text(c, 688, 207, heading.toFixed(1) + '°', warm, 16)
  text(c, 688, 224, 'HDG / REF', pale, 10)
  rect(c, red, 379 + Math.sin(t * 0.37) * 24, 8, 5, 16)
}

function analyzer(c, w, h) {
  glass(c, w, h, '#071724', '#01101c', 17)
  // Stacked filter bank, calibration wheels and patch status.
  rect(c, '#123747', 6, 7, 169, 371)
  rect(c, aqua, 8, 9, 65, 13)
  rect(c, lime, 8, 25, 65, 11)
  text(c, 82, 21, 'FT 07 / MIX', pale, 12)
  text(c, 14, 19, 'TRACK  A', dark, 11)
  text(c, 14, 34, 'GAIN  HI', dark, 10)
  for (let i = 0; i < 2; i++) {
    const y = 102 + i * 124
    ring(c, blue, 43, y, 31, 4)
    ring(c, aqua, 43, y, 22, 2)
    meter(c, pale, 43, y, 29, 36, 5, 2)
    ring(c, '#5fc2d785', 43, y, 14, 11)
    text(c, 25, y + 4, i ? '12.8' : '45.7', pale, 12)
    text(c, 17, y + 49, i ? 'CH 02-B' : 'CH 01-A', aqua, 11)
  }
  bank(c, 11, 286, 60, 85, aqua, 'FREQ')
  for (let j = 0; j < 29; j++) {
    const y = 35 + j * 10
    rect(c, aqua, 81, y, 5, 5)
    text(c, 93, y + 5, hex(5989 + j * 1297), j % 3 ? green : lime, 9)
    rect(c, j % 4 ? green : aqua, 119, y, 13 + ((j * 17) % 36), 4)
  }
  for (let i = 0; i < 4; i++) {
    const x = 126 + (i % 2) * 31,
      y = 95 + Math.floor(i / 2) * 103
    ring(c, dark, x, y, 14, 16)
    ring(c, [green, lime, warm, red][i], x, y, 12, 5, -1, 3.8)
  }
  text(c, 190, 21, 'SPECTRAL IMAGING    /    PASSBAND  432.00 – 450.00 MHz', pale, 14)
  text(c, 676, 21, 'FFT / 1024', aqua, 11)
  grid(c, '#4788aa38', 181, 32, 566, 316, 34)
  for (let i = 0; i < 72; i++) rect(c, muted, 184 + 8 * i, 34, 1, i % 5 ? 4 : 10)
  for (let i = 0; i < 5; i++) text(c, 186, 69 + i * 63, '-' + (12 + i * 18) + ' dB', muted, 9)
  for (let i = 0; i < 12; i++)
    oval(c, i % 3 ? '#4470988a' : '#709fb9aa', 605, 150, 66 + i * 6, 27 + i * 3, -0.23, 1.5)
  text(c, 547, 63, 'PHASE CONTOUR    /   Y-07', muted, 9)
  line(c, green, 503, 131, 727, 191)
  line(c, aqua, 602, 77, 617, 222)
  line(c, blue, 181, 222, 753, 222, 2)
  path(c, pale, [181, 226, 345, 227, 480, 231, 565, 221, 620, 220, 746, 233], 1.5)
  text(c, 552, 203, '1.617   /   POLAR', aqua, 10)
  for (let i = 0; i < 6; i++) {
    const x = 185 + i * 94
    rect(c, [aqua, pink, blue, green, lime, warm][i] + 'ab', x, 354, 88, 18)
    text(
      c,
      x + 4,
      367,
      ['CH.1  AVG', 'CH.2  PK', 'HOLD  -09', 'REF   A-4', 'OUT   02', 'LOW  CUT'][i],
      pale,
      11,
    )
  }
}

function receiver(c, w, h) {
  glass(c, w, h, '#142330', dark)
  grid(c, '#7ce7ff22', 12, 30, 458, 194, 21)
  text(c, 12, 21, 'AUDIO   115.80 MHz   /   RELAY  04', aqua, 14)
  text(c, 356, 21, 'VHF   STEREO', pale, 12)
  line(c, aqua, 12, 112, 468, 112)
  for (let i = 0; i < 12; i++) text(c, 14 + i * 38, 224, (i * 1.4).toFixed(1), muted, 10)
}

// Narrow harmonic bursts with separate carrier, noise and clipping envelopes.
function signal(c, x, y, w, amp, color, t) {
  c.beginPath()
  for (let i = 0; i <= w; i++) {
    const pos = i / w
    const phase = i * (0.09 + w * 0.00014) + t * 1.9
    const env = Math.sin(Math.PI * pos) ** 0.6 * (0.16 + 0.84 * Math.sin(phase * 0.23 + t * 0.7) ** 2)
    const carrier = 0.62 * Math.sin(phase) + 0.26 * Math.cos(phase * 3.63) + 0.18 * Math.sin(phase * 9.9)
    const spike = Math.sin(i * 0.119 - t * 1.1) ** 24 * Math.sin(i * 3 + t)
    const signal = env * carrier + spike * 0.54
    c.lineTo(x + i, y + amp * Math.max(-1, Math.min(1, signal)))
  }
  c.strokeStyle = color + '45'
  c.lineWidth = 6
  c.stroke()
  c.strokeStyle = color
  c.lineWidth = 2
  c.stroke()
}

function spectrum(c, t, w) {
  if (w === 768) {
    signal(c, 187, 155, 247, 65, pink, t)
    signal(c, 268, 148, 179, 45, green, t + 2)
    signal(c, 192, 293, 411, 42, gold, t + 3)
    signal(c, 219, 282, 236, 58, lime, t + 5)
    signal(c, 293, 288, 202, 58, pink, t + 1)
    signal(c, 456, 276, 238, 46, lime, t)
    for (let j = 0; j < 4; j++) {
      const x = 92 + j * 17
      rect(c, [blue, aqua, pink, green][j], x, 369, 11, -15 - 25 * Math.sin(t * 1.7 + j) ** 2)
    }
    for (let j = 0; j < 27; j++) {
      const v = Math.sin(j * 0.11)
      const a = v * (35 + 67 * Math.cos(t * 0.94 - j * 0.18) ** 2 + 40 * Math.sin(t * 3 + j * 0.4) ** 4)
      rect(c, [red, orange, warm, lime][Math.floor(j / 7)], 664 + j * 3, 193, 2.4, -a)
    }
    for (let i = 0; i < 10; i++) {
      const h = 4 + Math.floor(6 * Math.cos(t * 1.7 + i * 0.68) ** 2)
      for (let k = 0; k < h; k++)
        rect(c, k > 7 ? pale : k > 4 ? gold : orange, 602 + i * 14, 344 - k * 6, 10, 5)
    }
  } else {
    signal(c, 12, 74, 454, 38, green, t)
    signal(c, 12, 145, 454, 35, blue, t + 1)
    for (let i = 0; i < 113; i++)
      rect(
        c,
        i % 13 ? warm : green,
        15 + i * 4,
        209,
        3,
        -3 - 28 * Math.sin(i * 0.092 - t * 2) ** 4 * Math.abs(Math.cos(i * 8 + t)),
      )
  }
}

// Oblique wheel station, service gantries and illuminated docking spines.
function wheel(c, x, y, r) {
  c.save()
  c.translate(x, y)
  c.rotate(-0.53)
  c.scale(0.74, 1)
  for (let i = 0; i < 8; i++) {
    const u = -i * 1.35
    ring(c, [muted, pale, blue, aqua][i % 4], u, 0, r, 0.8)
    ring(c, '#488cb4', u, 0, r * 0.81, 0.8)
    meter(c, i % 2 ? muted : pale, u, 0, r, 44, 3, 1)
  }
  c.translate(-9, 0)
  for (let i = 0; i < 8; i++) {
    line(c, muted, 0, 0, r * 0.85, 0, 4)
    line(c, pale, 0, 0, r * 0.85, 0)
    rect(c, i % 3 ? warm : red, r * 0.74, -2, 4, 4)
    c.rotate(tau / 8)
  }
  ring(c, pale, 0, 0, r * 0.44, 3)
  ring(c, orange, 0, 0, r * 0.33, 4, 0, 4.6)
  ring(c, blue, 0, 0, r * 0.19, 6)
  c.restore()
  for (let i = 0; i < 9; i++) {
    const s = 1 - i * 0.072
    rect(c, i % 2 ? red : warm, x + i * 6, y - i * 0.86, 5, s * 11)
  }
  line(c, pale, x - 15, y + 4, x + 52, y - 8)
}

function astrometry(c, w, h) {
  glass(c, w, h, '#072322', '#001218', 8)
  stars(c, 10, 14, 309, 215, 675)
  rect(c, '#126144', 8, 8, 307, 12)
  text(c, 12, 18, 'TRACK   043-S      /    HERMES   •   RELATIVE ATTITUDE', green, 9)
  grid(c, '#72ffc714', 12, 26, 296, 154, 22)
  bank(c, 12, 28, 61, 32, warm, 'AOS 04')
  for (let i = 0; i < 5; i++) {
    rect(c, '#206535', 18 + 6 * i, 73, 4, 117)
    line(c, lime, 19 + 6 * i, 76, 19 + 6 * i, 188)
  }
  text(c, 12, 204, 'V 02.61', green, 9)
  text(c, 12, 218, 'H 12.38', pale, 9)
  text(c, 12, 232, 'P 47.07', green, 9)
  wheel(c, 177, 105, 42)
  c.setLineDash([3, 3])
  line(c, '#afe7ff86', 129, 27, 231, 183)
  line(c, '#a6eaff9c', 74, 138, 275, 78)
  c.setLineDash([])
  text(c, 228, 102, 'L4', orange, 10)
  text(c, 193, 159, '23.17°', pale, 9)
  // Dock profile along the bottom of the star chart.
  outline(c, green, 73, 190, 219, 50)
  grid(c, '#68ffc12f', 76, 193, 213, 44, 10)
  line(c, lime, 77, 216, 289, 216)
  for (let i = 0; i < 14; i++) {
    const x = 95 + 12 * i,
      h = 7 + 16 * Math.sin(i * 4) ** 2
    rect(c, '#236864', x, 216 - h / 2, 10, h)
    outline(c, i % 2 ? green : pale, x, 216 - h / 2, 10, h)
    if (i % 4 === 0) rect(c, warm, x + 4, 208, 3, 17)
  }
  text(c, 79, 201, 'DOCK  02   /   AXIS  Y', green, 8)
  text(c, 203, 237, 'ROLL  +0.35°', pale, 8)
  rect(c, '#7e3d22', 310, 12, 96, 58)
  bank(c, 310, 12, 96, 58, orange, 'LOCK  /  AUTO', 4)
  outline(c, warm, 306, 9, 104, 64, 2)
  rect(c, '#06afbd', 416, 56, 54, 13)
  text(c, 417, 24, 'D-072', gold, 12)
  text(c, 417, 39, 'U / V', pale, 11)
  text(c, 419, 66, 'INERTIAL', pale, 9)
  const x = 386,
    y = 158
  ring(c, muted, x, y, 72, 7)
  ring(c, orange, x, y, 71, 4.5)
  ring(c, aqua, x, y, 63)
  ring(c, '#41677e', x, y, 41, 3)
  meter(c, green, x, y, 73, 48, 5, 1.5)
  meter(c, pale, x, y, 56, 36, 4, 2)
  for (let i = 0; i < 5; i++) {
    const a = (tau * i) / 5
    ring(c, i % 2 ? blue : pale, x, y, 52, 5, a + 0.12, a + 0.95)
    ring(c, i % 2 ? gold : dark, x, y, 70, 7, a, a + 0.14)
  }
  ring(c, green, x, y, 20, 6, 1.1, 4.1)
  ring(c, '#4efff3', x, y, 8, 15)
  text(c, 329, 244, 'RANGE    0.1287 km', green, 10)
}

function rotateOrbit(c, t) {
  const a = t * 0.47
  ring(c, orange, 386, 158, 62, 5, a, a + 0.81)
  ring(c, pale, 386, 158, 43, 3, -a, -a + 0.46)
  ring(c, green, 386, 158, 23, 8, -a, -a + 0.57)
  const x = 174 + 88 * Math.cos(a),
    y = 104 + 55 * Math.sin(a)
  ring(c, gold, x, y, 5)
  rect(c, pale, x - 1, y - 1, 3, 3)
  line(c, green, 184 + 67 * Math.sin(t * 0.3), 192, 184 + 67 * Math.sin(t * 0.3), 239, 2)
  text(c, 416, 51, (21 + 0.05 * Math.sin(t)).toFixed(3), aqua, 11)
  for (let i = 0; i < 5; i++) rect(c, green, 18 + 6 * i, 188, 4, -64 + 45 * Math.sin(i * 0.5 + t))
}

function bus(c, w, h) {
  glass(c, w, h, '#09273c', '#00131b', 9)
  text(c, 9, 17, 'SYS BUS    /    I/O MATRIX    08.24.03  UTC', aqua, 11)
  text(c, 383, 16, 'CORE   2B', pale, 10)
  bank(c, 9, 22, 70, 77, green, 'PACKET 3', 3)
  bank(c, 84, 22, 110, 77, aqua, 'ADDRESS', 4)
  bank(c, 199, 22, 77, 77, blue, 'TRACE', 3)
  // Hardware interconnect. Individual routes run to the controller pins.
  grid(c, '#6fdef33c', 283, 22, 108, 153, 8)
  for (let i = 0; i < 12; i++) {
    const x = 283 + (i % 4) * 27,
      y = 22 + 51 * Math.floor(i / 4)
    const top = y + 13 + (i % 3) * 4
    path(c, blue, [x + 3, y, x + 3, top - 4, x + 13, top, x + 13, y + 45, x + 30, y + 51])
    rect(c, i % 4 ? '#316995' : '#338ac3', x + 4, top, 16, 21)
    outline(c, aqua, x + 4, top, 16, 21)
    for (let j = 0; j < 5; j++) line(c, pale, x + 1, top + j * 4 + 2, x + 7, top + j * 4 + 2)
    text(c, x + 8, top + 11, hex(i + 24).slice(-2), pale, 8)
  }
  rect(c, '#651b25', 397, 22, 73, 156)
  bank(c, 397, 22, 73, 55, red, 'CRC', 3)
  bank(c, 397, 83, 73, 95, '#ff563e', 'RETRY', 3)
  rect(c, '#2c6083', 9, 107, 267, 12)
  text(c, 12, 116, 'ROUTING   /   A   B   C   D   E   F   G   H', pale, 9)
  for (let j = 0; j < 3; j++) {
    text(c, 11, 134 + 17 * j, ['TX', 'RX', 'IO'][j], aqua, 11)
    for (let i = 0; i < 12; i++) {
      const x = 34 + i * 20,
        y = 121 + 17 * j
      rect(c, '#1b5c88', x, y, 17, 14)
      text(c, x + 2, y + 11, hex(i * 277 + j * 85).slice(-2), aqua, 10)
    }
  }
  for (let i = 0; i < 5; i++)
    bank(c, 9 + 93 * i, 184, 89, 84, i % 2 ? blue : aqua, ['LANE 1', 'LANE 2', 'DMA', 'FIFO', 'OUT'][i], 4)
}

function transmit(c, t) {
  const n = Math.floor(t * 5)
  for (let j = 0; j < 3; j++) {
    const x = 34 + ((n + 3 * j) % 12) * 20,
      y = 121 + 17 * j
    rect(c, j === 0 ? lime : pale, x, y, 17, 14)
    text(c, x + 2, y + 11, hex(n * 277 + j * 85).slice(-2), dark, 10)
    const i = (n + j) % 4
    rect(c, j === 0 ? warm : pale, 291 + i * 27, 38 + j * 51 + 4 * ((i + j * 4) % 3), 7, 5)
  }
  rect(c, '#8dfaf548', 9, 196 + (n % 7) * 9, 458, 9)
  text(c, 318, 16, hex(n), green, 10)
}

const events = [
  'PHASE SYNC',
  'LINK AOS',
  'ATT HOLD',
  'CORE CHECK',
  'DATA RELAY',
  'NAV UPDATE',
  'RANGE LOCK',
  'RX PACKET',
  'DATA SAVED',
  'ORBIT FIT',
]
function messages(c, w, h) {
  glass(c, w, h, '#102130', '#08131e', 16)
  rect(c, '#511308', 8, 9, 272, 201)
  outline(c, orange, 8, 9, 272, 201, 2)
  text(c, 35, 29, 'EVENT   /   SEQUENCE  03', warm, 15)
  text(c, 34, 232, 'LINK   /   UPLINK  02', aqua, 13)
  for (let i = 0; i < 21; i++) {
    const y = i < 11 ? 39 + 15 * i : 244 + 14 * (i - 11)
    rect(c, i < 11 ? red : muted, 12, y - 3, 17, 15)
    rect(c, aqua, 15, y, 11, 9)
  }
  line(c, muted, 12, 394, 273, 394, 2)
  text(c, 13, 486, 'RX    /    CH 04     11.36 kB', pale, 13)
}

function scroll(c, t) {
  for (let j = 0; j < 21; j++) {
    const tick = Math.floor(t * 0.8) + j
    const y = j < 11 ? 48 + j * 15 : 253 + (j - 11) * 14
    const color = j < 11 ? warm : aqua
    text(c, 36, y, '7.' + ((1740 + tick) % 10000), color, 12)
    text(c, 104, y, events[(tick * 7) % 10], tick % 5 ? pale : color, 12)
    text(c, 235, y, hex(tick * 719), color, 12)
  }
  for (let j = 0; j < 24; j++)
    rect(
      c,
      (Math.floor(t * 1.3) + j) % 8 === 0 ? '#522423' : red,
      38 + (j % 6) * 39,
      403 + Math.floor(j / 6) * 16,
      33,
      12,
    )
}

function oxygen(c, w, h) {
  glass(c, w, h, '#08afb8', '#047794', 13)
  for (let i = 0; i < 24; i++) line(c, '#5fffff68', 10, 9 + i * 8, 266, 9 + i * 8)
  text(c, 12, 18, 'ATM  //  O2   04', pale, 11)
  bank(c, 12, 28, 114, 54, '#55eaff', 'MANIFOLD', 4)
  bank(c, 209, 12, 66, 70, '#47efef', 'RESERVE')
  bank(c, 12, 91, 68, 95, aqua, 'INTAKE')
  bank(c, 215, 91, 60, 95, aqua, 'VENT')
  text(c, 135, 55, 'O2  %', pale, 11)
  c.save()
  c.translate(136, 80)
  c.rotate(-0.08)
  c.fillStyle = '#ecffff'
  c.font = 'bold italic 13px "Bradley Hand", "Segoe Print", cursive'
  c.fillText('ΔP +0.003', 0, 0, 67)
  c.restore()
  for (let i = 0; i < 2; i++) {
    const y = 91 + 52 * i
    rect(c, '#186c879e', 88, y, 119, 43)
    outline(c, '#53f8fd', 88, y, 119, 43)
    text(c, 93, y + 10, i ? 'PUMP B' : 'PUMP A', pale, 9)
    for (let j = 0; j < 7; j++) line(c, '#5dfaff91', 91, y + 14 + j * 4, 203, y + 14 + j * 4)
  }
}

function sampleOxygen(c, t) {
  c.save()
  c.transform(1, 0, -0.12, 1, 0, 0)
  text(c, 136, 41, (20.91 + 0.04 * Math.sin(t)).toFixed(2), '#ebffff', 21)
  c.restore()
  signal(c, 92, 119, 108, 11, '#baffff', t)
  signal(c, 92, 172, 108, 10, '#65feff', t + 1)
  rect(c, '#ccffff48', 10, 7 + ((t * 38) % 175), 265, 5)
}

function atmosphere(c, w, h) {
  glass(c, w, h, '#09503b', '#052b28', 18)
  text(c, 16, 26, 'ENVIRONMENT   /   PRESSURE   03', green, 15)
  const x = 118,
    y = 137
  meter(c, green, x, y, 94, 80, 9, 3)
  ring(c, green, x, y, 77, 2)
  ring(c, green, x, y, 68, 5, 0.7, 4.6)
  text(c, 57, 143, '101.3', pale, 39)
  text(c, 101, 167, 'kPa', green, 16)
  for (let j = 0; j < 3; j++)
    text(c, 245, 84 + j * 59, ['O2   20.9%', 'CO2  341 ppm', 'H2O  43%'][j], pale, 18)
  bank(c, 561, 17, 188, 115, green, 'PUMP STATUS   /   08', 7)
  bank(c, 561, 139, 188, 96, '#85ffac', 'PRESSURE  /  03', 7)
}

function pressure(c, t) {
  const a = t * 0.3
  ring(c, pale, 118, 137, 101, 5, a, a + 0.53)
  for (let j = 0; j < 3; j++) {
    const v = [0.87, 0.52, 0.42][j] + Math.sin(t * 1.31 + j) * 0.045
    for (let k = 0; k < 21; k++) rect(c, k / 21 < v ? green : muted, 391 + 7 * k, 67 + j * 59, 5, 19)
  }
}

function traffic(c, w, h) {
  glass(c, w, h, '#082535', '#020a11')
  stars(c, 8, 8, 240, 236, 340)
  text(c, 10, 19, 'TRAFFIC   /   INBOUND', aqua, 13)
  wheel(c, 126, 136, 49)
  for (let i = 0; i < 3; i++) oval(c, muted, 126, 136, 119, 48 + i * 21, -0.42)
  bank(c, 264, 14, 232, 101, aqua, 'INBOUND    /    VECTOR    01', 9)
  bank(c, 264, 125, 232, 68, green, 'DOCKING CLEARANCE', 9)
  text(c, 267, 226, 'RANGE   /   KM', pale, 15)
}

function arrivals(c, t) {
  for (let i = 0; i < 3; i++) {
    const a = i * 3 + t * 0.21
    c.save()
    c.translate(126, 136)
    c.rotate(-0.42)
    const x = 119 * Math.cos(a),
      y = (48 + i * 21) * Math.sin(a)
    ring(c, i % 2 ? green : warm, x, y, 7)
    rect(c, pale, x - 2, y - 2, 4, 4)
    c.restore()
  }
  text(c, 417, 227, (47.3 + 8 * Math.sin(t * 0.21)).toFixed(3), warm, 20)
}

function repeater(c, w, h) {
  glass(c, w, h, '#195566', '#0b3545', 11)
  for (let j = 0; j < 13; j++)
    rect(c, '#71c6b444', 48 + 9 * Math.sin(j), 42 + j * 5, 116 + 19 * Math.cos(j), 2)
  const yellow = '#deff5d'
  ring(c, gold, 124, 74, 13, 5)
  ring(c, yellow, 124, 74, 7, 5)
  path(
    c,
    yellow,
    [
      47, 152, 38, 139, 38, 125, 46, 117, 197, 117, 208, 124, 208, 137, 193, 164, 193, 189, 180, 204, 56, 204,
      43, 192, 43, 167,
    ],
    3,
  )
  path(c, yellow, [165, 116, 184, 122, 157, 165], 5)
  path(c, gold, [76, 193, 157, 193], 4)
  text(c, 70, 170, 'STANDBY', pale, 16)
  text(c, 78, 222, 'AUX  /  03', aqua, 10)
}

function beacon(c, t) {
  const phase = (t * 0.55) % 1
  ring(c, '#f6ff7999', 124, 74, 14 + 11 * phase, 2)
  rect(c, gold, 38, 159, 32, 7)
  rect(c, aqua, 78, 176, 87 * phase, 4)
}

const labels = [
  '07',
  '06',
  'CAUTION',
  'S-18  //  04',
  'ACCESS',
  'AIRLOCK',
  'OXYGEN',
  'DEEP SPACE',
  'MAINTENANCE',
  'DANGER',
  'NO STEP',
  'CARGO',
  'B-12',
  'OPS    /    07',
  'POWER',
  'OBSERVATION',
]
export function signage() {
  const [c, atlas] = canvas(1024, 1024)
  labels.forEach((s, i) => {
    c.save()
    c.translate((i % 2) * 512, Math.floor(i / 2) * 128)
    if (i < 2) {
      c.scale(1.9, 1)
      c.fillStyle = '#eeeecc'
      c.font = '900 141px Arial'
      c.fillText(s, 4, 114)
      for (let k = 0; k < 4; k++) rect(c, '#ee8626', 180 + k * 16, 20, 10, 90)
    } else {
      const danger = i === 2 || i === 9 || i === 10
      rect(c, danger ? '#da461e' : i === 6 ? '#43718a' : '#dcb873', 5, 5, 502, 118)
      rect(c, '#151923', 11, 10, 490, 108)
      c.fillStyle = danger ? '#ff6a26' : '#f2e4c8'
      c.font = '900 60px Arial'
      c.fillText(s, 25, 75, 457)
      for (let k = 0; k < 76; k++) rect(c, '#efe4c4', 25 + k * 4, 89, Math.random() * 3, 13)
      text(c, 353, 103, 'DS-0' + i + '  /  PR', pale, 15)
    }
    c.restore()
  })
  return atlas
}
export function label(p, idx, x, y, z, w, h = w / 4) {
  return plane(p, m.label, x, y, z, w, h, [(idx % 2) * 0.5, Math.floor(idx / 2) * 0.125, 0.5, 0.125])
}
