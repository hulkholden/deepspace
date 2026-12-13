// Tileable packed texture: tangent-space normal XY, base colour variation, roughness.
import { deflateSync, crc32 } from 'node:zlib'
import { writeFileSync } from 'node:fs'
const size = 1024
const field = () => new Float32Array(size * size)
const idx = (x, y) => (x & 1023) + ((y & 1023) << 10)
let seed = 3919
const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const ease = (n) => n * n * (3 - 2 * n)
function noise(nx, ny = nx) {
  const a = field(),
    lattice = Float32Array.from({ length: nx * ny }, () => rand() - 0.5)
  for (let j = 0; j < size; j++) {
    const y = (j * ny) / size,
      b = Math.floor(y) * nx,
      t = (b + nx) % lattice.length,
      v = ease(y % 1)
    for (let i = 0; i < size; i++) {
      const x = (i * nx) / size,
        l = Math.floor(x),
        r = (l + 1) % nx,
        u = ease(x % 1)
      a[idx(i, j)] =
        ((1 - u) * lattice[b + l] + u * lattice[b + r]) * (1 - v) +
        ((1 - u) * lattice[t + l] + u * lattice[t + r]) * v
    }
  }
  return a
}
const scuff = field(),
  scratch = field()
for (let l = 0; l < 1300; l++) {
  const sx = rand() * size,
    sy = rand() * size,
    width = rand() ** 4 * 3,
    len = 6 + rand() ** 5 * 240
  const angle = rand() * Math.PI * 2,
    dx = Math.cos(angle),
    dy = Math.sin(angle)
  for (let n = 0, count = rand() ** 3 * 20; n < count; n++) {
    const off = rand() * 22,
      start = rand() * len,
      strength = rand()
    for (let j = 0; j < len; j++) {
      const t = j + start,
        fade = Math.sin((Math.PI * j) / len) * (0.4 + 0.6 * rand()) * strength
      for (let w = 0; w <= width; w++) {
        const id = idx(Math.floor(sx + t * dx + (off + w) * dy), Math.floor(sy + t * dy - (off + w) * dx))
        if (width >= 1.2) scuff[id] += fade
        else scratch[id] += fade
      }
    }
  }
}
const oil = field(),
  tarnish = field()
for (let k = 0; k < 8; k++) {
  const n = noise(4 << k),
    n2 = noise(5 << k)
  for (let i = 0; i < n.length; i++) {
    oil[i] += n[i] * Math.pow(0.8, k)
    tarnish[i] += n2[i] * Math.pow(0.84, k)
  }
}
const brush = noise(9, 1024),
  grain = noise(512),
  fine = noise(1024)
const h = field(),
  col = field(),
  rough = field()
for (let i = 0; i < h.length; i++) {
  const m = tarnish[i],
    pits = Math.max(0, m + fine[i] * 0.4 - 0.74),
    rub = Math.max(0, oil[i] + 0.25 * grain[i] - 0.1)
  h[i] =
    m * 0.19 +
    oil[i] * 0.22 +
    grain[i] * 0.033 +
    fine[i] * 0.019 +
    brush[i] * 0.021 -
    pits * 0.39 -
    scratch[i] * 0.13
  col[i] =
    0.5 +
    m * 0.14 +
    fine[i] * 0.1 +
    brush[i] * 0.047 -
    pits * 0.98 +
    rub * 0.09 +
    scratch[i] * 0.43 +
    scuff[i] * 0.14
  rough[i] =
    0.48 +
    oil[i] * 0.34 +
    grain[i] * 0.175 +
    fine[i] * 0.15 +
    brush[i] * 0.09 +
    pits * 0.67 -
    scuff[i] * 0.32 -
    scratch[i] * 0.24
}
const byte = (val) => Math.min(255, Math.max(0, Math.round(val * 255)))
const raw = Buffer.alloc(size * (1 + size * 4))
for (let j = 0, k = 0; j < size; j++) {
  k++
  for (let i = 0; i < size; i++) {
    raw[k++] = byte(0.5 + (h[idx(i - 1, j)] - h[idx(i + 1, j)]) * 0.82)
    raw[k++] = byte(0.5 + (h[idx(i, j - 1)] - h[idx(i, j + 1)]) * 0.82)
    raw[k++] = byte(col[idx(i, j)])
    raw[k++] = byte(rough[idx(i, j)])
  }
}
const uint = (v) => {
  const b = Buffer.alloc(4)
  b.writeUInt32BE(v)
  return b
}
function chunk(name, data = Buffer.alloc(0)) {
  const buf = Buffer.concat([Buffer.from(name), data])
  return Buffer.concat([uint(data.length), buf, uint(crc32(buf))])
}
writeFileSync(
  'public/textures/alloy.png',
  Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([uint(size), uint(size), Buffer.from([8, 6, 0, 0, 0])])),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND'),
  ]),
)
