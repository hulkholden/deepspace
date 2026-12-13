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
function globe(c, x, y, r, t, col) {
  c.save()
  c.translate(x, y)
  c.rotate(0.32)
  ring(c, col, 0, 0, r, 2)
  c.lineWidth = 0.8
  for (let i = -8; i <= 8; i++) {
    const lat = Math.sin(i * 0.175) * r,
      wid = Math.cos(i * 0.175) * r
    line(c, col, -wid, lat, wid, lat)
    c.beginPath()
    c.ellipse(0, 0, Math.abs(Math.sin(i * 0.185 + t * 0.15)) * r, r, 0, -1.57, 1.57)
    c.stroke()
  }
  c.restore()
}
function dial(c, x, y, r, t, orange = false) {
  const main = orange ? warm : aqua,
    mid = orange ? '#b54626' : muted
  c.save()
  c.translate(x, y)
  for (let i = 0; i < 6; i++) ring(c, i === 5 ? main : mid, 0, 0, r * (1 - i * 0.178), i === 5 ? 1 : 0.95)
  for (let i = 0; i < 120; i++) {
    c.rotate(tau / 120)
    line(c, main, 0, -r, 0, -r + (i % 5 === 0 ? 11 : 4), i % 5 === 0 ? 2 : 1)
    if (i % 10 === 0) line(c, mid, 0, -r + 15, 0, -14)
  }
  for (let i = 0; i < 5; i++) {
    const a = t * (i % 2 ? -0.2 : 0.13) + i * 16.9
    ring(c, i === 3 ? red : main, 0, 0, r - 14 - i * 5, 2.4, a, a + 0.62)
  }
  if (!orange) {
    c.save()
    c.rotate(t * 0.84)
    for (let i = 0; i < 44; i++) {
      c.rotate(-0.015)
      line(c, 'rgba(86,219,255,' + 0.35 * (1 - i / 44) + ')', 0, 0, r - 9, 0, 2.8)
    }
    c.restore()
    for (let i = 0; i < 17; i++) {
      const a = 16.913 * i + t * 0.012,
        dist = (0.25 + 0.043 * i) * r,
        u = Math.cos(a) * dist,
        v = Math.sin(a) * dist
      rect(c, i % 5 ? aqua : warm, u, v, 3, 3)
      if (i % 5 === 0) {
        ring(c, warm, u + 1, v + 1, 7 + Math.sin(t * 3) * 2)
        text(c, u + 10, v + 5, 'B.' + (12 + i), warm, 9)
      }
    }
  } else {
    c.rotate(0.6 * Math.sin(t * 0.5))
    c.fillStyle = warm
    c.beginPath()
    c.moveTo(0, -r * 0.53)
    c.lineTo(15, 16)
    c.lineTo(0, 8)
    c.lineTo(-15, 16)
    c.closePath()
    c.fill()
    line(c, warm, 0, 0, 0, r - 8, 2)
  }
  c.restore()
}
function traces(c, x, y, w, h, t, rows) {
  for (let j = 0; j < rows; j++) {
    const mid = y + ((j + 0.5) * h) / rows
    line(c, muted, x, mid, x + w, mid)
    c.beginPath()
    for (let i = 0; i < w; i += 1.5) {
      const u = i * 0.087 + t * 4,
        a = Math.sin(u * 0.19 + j * 3.7) + 0.38 * Math.sin(u * 1.69) + 0.27 * Math.sin(u * 5)
      const f = Math.sin(i * 0.012 + t * 0.9 + j * 1.65)
      c.lineTo(x + i, mid + (a * (0.03 + 0.25 * f * f) * h) / rows)
    }
    c.lineWidth = 1.8
    c.strokeStyle = [green, '#fd5279', warm, aqua][j % 4]
    c.stroke()
  }
}
function telemetry(c, x, y, w, lines, t, col = aqua) {
  for (let j = 0; j < lines; j++) {
    const v = Math.abs(Math.sin(j * 10.731 + t * 0.38))
    const yy = y + j * 14,
      h = (j * 10391 + Math.floor(t * 3)) % 65536
    text(
      c,
      x,
      yy,
      h.toString(16).toUpperCase().padStart(4, '0') + '  ' + (v * 36.74).toFixed(3),
      j % 9 ? col : warm,
      11,
    )
    rect(c, muted, x + 92, yy - 7, w - 96, 5)
    rect(c, j % 7 ? col : red, x + 92, yy - 7, (w - 96) * (0.18 + 0.82 * v), 5)
  }
}
const panels = {
  radar: [0, 0, 768, 384],
  wave: [0, 384, 768, 384],
  orbit: [768, 0, 480, 256],
  bus: [768, 256, 480, 276],
  log: [1248, 0, 288, 496],
  aux: [1248, 496, 288, 198],
  spec: [768, 532, 480, 236],
  env: [0, 768, 768, 256],
  ring: [768, 768, 512, 256],
}
export function screen(p, name, x, y, z, w, h) {
  const [a, b, c, d] = panels[name]
  return plane(p, m.screen, x, y, z, w, h, [(a + 2) / 1536, (b + 2) / 1024, (c - 4) / 1536, (d - 4) / 1024])
}
export function instruments() {
  const [c, displays] = canvas(1536, 1024)
  const names = {
    radar: '01   /   ORBITAL NAVIGATION',
    wave: 'THERMAL  /  SPECTRAL ANALYSIS',
    orbit: 'TRACKING   //   43-S',
    bus: 'SYSTEM BUS    /   DATA',
    log: 'EVENT  LOG',
    aux: 'ATM  /  O2',
    spec: 'AUDIO  /  115.80 MHz',
    env: 'ENVIRONMENT   /   PRESSURE',
    ring: 'TRAFFIC   /   INBOUND',
  }
  let last = -1
  function update(t) {
    if (Math.floor(t * 15) === last) return
    last = Math.floor(t * 15)
    for (const [key, [x, y, w, h]] of Object.entries(panels)) {
      const col = key === 'log' ? red : key === 'orbit' || key === 'env' ? green : aqua
      c.save()
      c.translate(x, y)
      c.beginPath()
      c.rect(0, 0, w, h)
      c.clip()
      rect(
        c,
        key === 'log' ? '#260e0a' : key === 'aux' ? '#126886' : key === 'env' ? '#094133' : '#03131e',
        0,
        0,
        w,
        h,
      )
      for (let i = 12; i < w; i += 18) line(c, '#3a98b548', i, 0, i, h)
      for (let i = 6; i < h; i += 18) line(c, '#4b85a84c', 0, i, w, i)
      rect(c, col, 5, 6, 10, 16)
      rect(c, col + '36', 18, 6, w - 24, 16)
      text(c, 24, 19, names[key], col, 15)
      text(c, w - 90, 19, 'SYS.' + (1700 + (Math.floor(t * 2) % 100)), pale, 13)
      if (key === 'radar') {
        dial(c, 216, 190, 146, t)
        dial(c, 556, 190, 145, t, true)
        for (let j = 0; j < 8; j++) {
          rect(c, j % 3 === 0 ? warm : muted, 12, j * 37 + 42, 34, 14)
          text(c, 12, j * 37 + 74, (23 * Math.sin(t * 0.66 + j)).toFixed(2), pale, 10)
          rect(c, muted, 722, j * 37 + 42, 36, 20)
          rect(c, j % 3 ? green : red, 725, j * 37 + 46, (Math.sin(t + j) + 1) * 13 + 3, 12)
        }
        for (let i = 0; i < 4; i++) {
          rect(c, '#19404e', 10 + 189 * i, 348, 181, 27)
          text(
            c,
            16 + i * 189,
            368,
            [
              'ALT  123.87 KM',
              'REL  +0.34 M/S',
              'TGT  EUROPA',
              'HDG  ' + (45 + 3 * Math.sin(t * 0.27)).toFixed(2),
            ][i],
            i === 2 ? warm : pale,
            15,
          )
        }
      } else if (key === 'orbit' || key === 'ring') {
        globe(c, 133, 137, 77, t, col)
        ring(c, muted, 133, 137, 95)
        ring(c, warm, 133, 137, 102, 3, t * 0.2, t * 0.2 + 1)
        telemetry(c, 256, 46, 195, 10, t, col)
        traces(c, 255, 197, 184, 50, t, 1)
      } else if (key === 'wave' || key === 'spec') {
        const wide = key === 'wave'
        traces(c, wide ? 165 : 15, 28, wide ? 585 : 448, h - 111, t, wide ? 3 : 2)
        if (wide) {
          dial(c, 83, 110, 64, t * 0.5)
          telemetry(c, 12, 204, 143, 10, t)
        }
        for (let j = 0; j < 97; j++) {
          const a = 6 + Math.sin(j * 1.69 + t * 2) ** 2 * 14 + Math.sin(j * 0.095 - t * 0.85) ** 8 * 43
          rect(
            c,
            j % 17 === 0 ? warm : col,
            (wide ? 166 : 16) + j * (wide ? 6 : 4.6),
            h - 10 - a,
            wide ? 4 : 3,
            a,
          )
        }
      } else if (key === 'env') {
        dial(c, 115, 141, 92, t * 0.25)
        text(c, 246, 83, '101.3', pale, 48)
        text(c, 408, 83, 'kPa', green, 22)
        for (let j = 0; j < 3; j++) {
          const y = 123 + j * 47
          const v = [0.87, 0.52, 0.42][j] + Math.sin(t * 1.31 + j) * 0.02
          text(c, 246, y, ['O2    20.9%', 'CO2   341 ppm', 'H2O    43%'][j], green, 16)
          for (let k = 0; k < 21; k++) rect(c, k / 21 < v ? green : muted, 398 + k * 6, y - 12, 4, 14)
        }
        telemetry(c, 561, 51, 187, 13, t, green)
      } else if (key === 'log') {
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
        for (let j = 0; j < 20; j++) {
          const tick = Math.floor(t * 0.8) + j
          const y = 50 + j * 18
          text(c, 10, y, '7.' + (1740 + tick), warm, 14)
          text(c, 78, y, events[(tick * 7) % 10], tick % 6 === 0 ? pale : '#ff8261', 14)
          text(c, 219, y, ((tick * 719) % 65536).toString(16).toUpperCase(), pale, 14)
        }
        for (let i = 0; i < 6; i++)
          for (let j = 0; j < 3; j++) {
            rect(
              c,
              (Math.floor(t * 0.7) + i + j * 3) % 8 < 6 ? red : muted,
              13 + i * 44,
              415 + j * 19,
              39,
              14,
            )
          }
        text(c, 13, 486, 'RX    /    CH 04     11.36 kB', pale, 13)
      } else if (key === 'aux') {
        text(c, 16, 90, (20.9 + 0.08 * Math.sin(t)).toFixed(2) + '%', pale, 61)
        traces(c, 16, 107, 250, 68, t, 1)
      } else {
        const n = Math.floor((h - 66) / 14)
        telemetry(c, 13, 42, w * 0.55, n, t, col)
        telemetry(c, w * 0.59, 42, w * 0.4, n, t * 0.74, green)
        for (let j = 0; j < 16; j++)
          rect(
            c,
            j < 7 + 2 * Math.sin(t) ? col : muted,
            14 + (j * (w - 24)) / 16,
            h - 30,
            (w - 32) / 16 - 3,
            17,
          )
      }
      c.restore()
    }
    displays.needsUpdate = true
  }
  update(0)
  return { displays, update }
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
