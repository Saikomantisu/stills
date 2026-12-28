import * as THREE from 'three/webgpu'
import { RoundedBoxGeometry, coverUV, mergeGeometries, plate, roundedRect, slab, surface } from './geometry'

// One unit is 10 cm.

export type DeviceProps = {
  kind: 'laptop' | 'phone' | 'crt'
  /** Image URL shown on the display. */
  screen?: string
  /** Laptop lid angle in degrees. */
  open?: number
  finish?: 'silver' | 'graphite' | 'black' | 'beige'
  position?: [number, number, number]
  /** Degrees. */
  rotation?: [number, number, number]
  /** Display brightness. 1 shows the image at its own values. */
  glow?: number
  /** Turn reflections on the glass off. Automatic when a light has a gobo, whose pinpoint source would glare. */
  matte?: boolean
}

const FINISH = { silver: '#c9cacd', graphite: '#5b5c60', black: '#17181a', beige: '#cfc6b0' }
const metal = (finish: DeviceProps['finish'] = 'silver') =>
  new THREE.MeshPhysicalMaterial({ color: FINISH[finish], metalness: finish === 'beige' ? 0 : 0.92, roughness: finish === 'beige' ? 0.55 : 0.36 })
const plain = (color: string, roughness: number, metalness = 0) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness })
const glass = (roughness: number, matte = false) => new THREE.MeshPhysicalMaterial({ color: '#020203', roughness, specularIntensity: matte ? 0 : 1 })
const add = (g: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y, z)
  g.add(m)
  return m
}

function display(texture: THREE.Texture | null, glow: number, matte = false, roughness = 0.12) {
  return new THREE.MeshPhysicalMaterial({
    color: '#000', roughness, specularIntensity: matte ? 0 : 0.45,
    emissive: texture ? '#fff' : '#0a0c10', emissiveMap: texture, emissiveIntensity: glow,
  })
}
const aspectOf = (t: THREE.Texture | null, fallback: number) => {
  const i = t?.image as { width: number; height: number } | undefined
  return i ? i.width / i.height : fallback
}

const ROWS: [string, number][][] = [
  [['esc', 1.5], ...Array.from({ length: 12 }, (_, i) => [`F${i + 1}`, 1] as [string, number]), ['', 1]],
  [...'`1234567890-='.split('').map(c => [c, 1] as [string, number]), ['delete', 1.5]],
  [['tab', 1.5], ...'QWERTYUIOP[]\\'.split('').map(c => [c, 1] as [string, number])],
  [['caps lock', 1.75], ..."ASDFGHJKL;'".split('').map(c => [c, 1] as [string, number]), ['return', 1.75]],
  [['shift', 2.25], ...'ZXCVBNM,./'.split('').map(c => [c, 1] as [string, number]), ['shift', 2.25]],
  [['fn', 1], ['control', 1], ['option', 1], ['command', 1.25], ['', 5], ['command', 1.25], ['option', 1], ['◀', 1], ['▲▼', 1], ['▶', 1]],
]

function keyboard(w: number, d: number) {
  const px = 2048, py = Math.round((px * d) / w)
  const c = new OffscreenCanvas(px, py), ctx = c.getContext('2d')!
  ctx.fillStyle = '#0b0b0c'
  ctx.fillRect(0, 0, px, py)
  ctx.fillStyle = '#d6d8dc'
  ctx.textBaseline = 'middle'
  const unit = w / 14.5, gap = unit * 0.14, keys: THREE.BufferGeometry[] = []
  const rowH = d / 6
  ROWS.forEach((row, r) => {
    let x = -w / 2
    for (const [label, u] of row) {
      const kw = u * unit - gap, kd = rowH - gap
      const cx = x + (u * unit) / 2, cz = -d / 2 + rowH * (r + 0.5)
      keys.push(slab(kw, kd, 0.022, 0.018, 0.004).translate(cx, 0, cz))
      const tx = ((cx + w / 2) / w) * px, ty = ((cz + d / 2) / d) * py
      const word = label.length > 1
      ctx.font = `500 ${word ? 25 : 42}px "Manrope Variable", sans-serif`
      ctx.textAlign = 'center'
      ctx.fillText(label, tx, ty + (word && r > 0 ? 22 : 0))
      x += u * unit
    }
  })
  const g = mergeGeometries(keys)!
  const p = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + w / 2) / w, 1 - (p.getZ(i) + d / 2) / d)
  const map = new THREE.CanvasTexture(c as unknown as HTMLCanvasElement)
  map.colorSpace = THREE.SRGBColorSpace
  return new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ map, roughness: 0.5 }))
}

function laptop({ finish, open = 108, glow = 1, matte }: DeviceProps, tex: THREE.Texture | null) {
  const g = new THREE.Group(), shell = metal(finish)
  const W = 3.12, D = 2.21, H = 0.105, R = 0.13
  const kb = { w: 2.76, d: 1.06, z: -0.42 }, tp = { w: 1.3, d: 0.79, z: 0.63 }
  // Bottom shell, then a top plate with real openings for the keyboard and trackpad.
  add(g, slab(W, D, H - 0.03, R, 0.028), shell)
  add(g, slab(W, D, 0.032, R, 0.005, [[0, -kb.z, kb.w + 0.03, kb.d + 0.03, 0.035], [0, -tp.z, tp.w, tp.d, 0.05]]), shell, 0, H - 0.032)
  add(g, slab(kb.w + 0.03, kb.d + 0.03, 0.004, 0.03, 0.001), plain('#060607', 0.7), 0, H - 0.03, kb.z)
  g.add(keyboard(kb.w, kb.d).translateY(H - 0.026).translateZ(kb.z))
  add(g, slab(tp.w - 0.008, tp.d - 0.008, 0.028, 0.048, 0.003), shell, 0, H - 0.0305, tp.z)
  // Opening notch at the front lip, and four feet.
  add(g, slab(0.46, 0.03, 0.02, 0.0149, 0.004), plain('#2b2c2f', 0.5), 0, H - 0.019, D / 2 - 0.008)
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(g, new THREE.CylinderGeometry(0.09, 0.09, 0.03, 40), plain('#0c0c0d', 0.8), x * (W / 2 - 0.3), -0.012, z * (D / 2 - 0.26))
  // Ports on the left and right edges.
  for (const [x, z, w] of [[-1, -0.72, 0.16], [-1, -0.46, 0.09], [-1, -0.28, 0.09], [1, -0.6, 0.15], [1, -0.36, 0.09]])
    add(g, new RoundedBoxGeometry(0.01, 0.03, w, 4, 0.0045), plain('#050505', 0.6), x * (W / 2 + 0.0005), 0.05, z)

  const lid = new THREE.Group(), LH = 2.17, LT = 0.045
  lid.position.set(0, H + 0.002, -D / 2 + 0.045)
  lid.rotation.x = -THREE.MathUtils.degToRad(open - 90)
  add(g, new THREE.CylinderGeometry(0.04, 0.04, W * 0.8, 32).rotateZ(Math.PI / 2), plain('#0a0a0b', 0.5), 0, H - 0.01, -D / 2 + 0.04)
  add(lid, plate(W, LH, LT, R, 0.012), shell, 0, LH / 2 + 0.02, -LT)
  const face = new THREE.ShapeGeometry(roundedRect(new THREE.Shape(), -W / 2 + 0.014, 0, W - 0.028, LH - 0.028, R - 0.014), 20)
  add(lid, face, glass(0.12, matte), 0, 0.034, 0.0012)

  const sw = W - 0.11, sh = sw / 1.545, r = 0.055, nw = 0.36, nh = 0.066, nr = 0.022
  const s = new THREE.Shape()
  s.moveTo(-sw / 2, 0).lineTo(sw / 2, 0).lineTo(sw / 2, sh - r)
  s.absarc(sw / 2 - r, sh - r, r, 0, Math.PI / 2, false)
  s.lineTo(nw / 2 + nr, sh)
  s.quadraticCurveTo(nw / 2, sh, nw / 2, sh - nr)
  s.lineTo(nw / 2, sh - nh + nr)
  s.quadraticCurveTo(nw / 2, sh - nh, nw / 2 - nr, sh - nh)
  s.lineTo(-nw / 2 + nr, sh - nh)
  s.quadraticCurveTo(-nw / 2, sh - nh, -nw / 2, sh - nh + nr)
  s.lineTo(-nw / 2, sh - nr)
  s.quadraticCurveTo(-nw / 2, sh, -nw / 2 - nr, sh)
  s.lineTo(-sw / 2 + r, sh)
  s.absarc(-sw / 2 + r, sh - r, r, Math.PI / 2, Math.PI, false)
  add(lid, coverUV(new THREE.ShapeGeometry(s, 16), aspectOf(tex, sw / sh)), display(tex, glow, matte), 0, LH - 0.028 - sh + 0.034 - 0.045, 0.0026)
  g.add(lid)
  return g
}

/** Lies on its back with the display facing up. */
function phone({ finish = 'graphite', glow = 1, matte }: DeviceProps, tex: THREE.Texture | null) {
  const g = new THREE.Group(), body = new THREE.Group(), W = 0.72, L = 1.5, T = 0.083, R = 0.125
  add(body, plate(W, L, T, R, 0.018), metal(finish))
  add(body, new THREE.ShapeGeometry(roundedRect(new THREE.Shape(), -W / 2 + 0.014, -L / 2 + 0.014, W - 0.028, L - 0.028, R - 0.014), 24), glass(0.06, matte), 0, 0, T + 0.0008)
  const sw = W - 0.055, sh = L - 0.055
  const s = roundedRect(new THREE.Shape(), -sw / 2, -sh / 2, sw, sh, R - 0.027)
  add(body, coverUV(new THREE.ShapeGeometry(s, 24), aspectOf(tex, sw / sh)), display(tex, glow, matte, 0.06), 0, 0, T + 0.0016)
  const island = roundedRect(new THREE.Shape(), -0.105, 0, 0.21, 0.062, 0.03)
  add(body, new THREE.ShapeGeometry(island, 16), plain('#000', 0.1), 0, sh / 2 - 0.1, T + 0.0024)
  for (const [x, y, l] of [[-1, 0.36, 0.09], [-1, 0.19, 0.13], [-1, 0.02, 0.13], [1, 0.16, 0.2]])
    add(body, new RoundedBoxGeometry(0.014, l, 0.036, 4, 0.006), metal(finish), x * (W / 2 + 0.002), y, T / 2)
  body.rotation.x = -Math.PI / 2
  g.add(body)
  return g
}

/** A 1990s monitor standing on its desktop case. */
function crt({ finish = 'beige', glow = 1, matte }: DeviceProps, tex: THREE.Texture | null) {
  const g = new THREE.Group(), shell = metal(finish), dark = plain('#1b1a18', 0.6)
  const box = (w: number, h: number, d: number, r: number, x: number, y: number, z: number, m: THREE.Material = shell) => add(g, new RoundedBoxGeometry(w, h, d, 6, r), m, x, y, z)
  // Case with drive bays, power button and vents.
  box(3.5, 0.92, 3.1, 0.07, 0, 0.46, 0)
  box(1.35, 0.3, 0.03, 0.012, -0.85, 0.53, 1.55)
  box(1.2, 0.018, 0.04, 0.006, -0.85, 0.53, 1.56, dark)
  box(1.0, 0.24, 0.03, 0.012, 0.62, 0.56, 1.55)
  box(0.86, 0.045, 0.05, 0.01, 0.62, 0.58, 1.55, dark)
  box(0.16, 0.1, 0.06, 0.02, 1.43, 0.56, 1.55)
  for (let i = 0; i < 22; i++) box(0.028, 0.16, 0.03, 0.006, -1.55 + i * 0.075, 0.2, 1.545, dark)
  // Swivel foot.
  add(g, new THREE.CylinderGeometry(0.95, 1.2, 0.16, 64), shell, 0, 1.0, 0)
  add(g, new THREE.SphereGeometry(0.85, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.32, 1), shell, 0, 1.05, 0)
  // Front bezel frame around the tube, then the tapering back.
  const W = 3.7, H = 3.1, y = 1.24 + H / 2
  add(g, plate(W, H, 0.62, 0.14, 0.05, [[0, 0.1, 2.94, 2.24, 0.16]]), shell, 0, y, 0.75)
  box(W - 0.3, H - 0.3, 1.3, 0.2, 0, y, 0.2)
  box(W - 0.95, H - 0.85, 1.6, 0.25, 0, y - 0.05, -0.7)
  box(0.3, 0.07, 0.05, 0.015, 1.35, y - H / 2 + 0.2, 1.37)
  box(0.05, 0.05, 0.05, 0.02, 1.05, y - H / 2 + 0.2, 1.37, plain('#2f7d3a', 0.4))
  // Bulging glass.
  const sw = 3.0, sh = 2.3
  const flat = surface(48, 40, (u, v) => {
    const a = u * 2 - 1, b = v * 2 - 1
    return [(a * sw) / 2, (b * sh) / 2, 0.16 * (1 - 0.5 * (a * a + b * b))]
  })
  add(g, coverUV(flat, aspectOf(tex, sw / sh)), display(tex, glow, matte, 0.08), 0, y + 0.1, 1.06)
  return g
}

export const buildDevice = (p: DeviceProps, tex: THREE.Texture | null) => {
  const g = { laptop, phone, crt }[p.kind](p, tex)
  g.position.set(...(p.position ?? [0, 0, 0]))
  g.rotation.set(...((p.rotation ?? [0, 0, 0]).map(THREE.MathUtils.degToRad) as [number, number, number]))
  return g
}
