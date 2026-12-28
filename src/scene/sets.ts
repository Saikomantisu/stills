import * as THREE from 'three/webgpu'
import { fbm, mergeGeometries, noise2, surface } from './geometry'

export type SetProps = {
  kind: 'corduroy' | 'silk' | 'concrete' | 'mirror' | 'bars' | 'studio'
  color?: string
  /** Turn the set around the device, in degrees. */
  turn?: number
}

const smooth = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp

/** Bake a colour map and a roughness map from a function of (u, v), so no surface reads as flat plastic. */
export function skin(color: string, size: number, f: (u: number, v: number) => { shade: number; rough: number }) {
  const base = new THREE.Color(color).convertLinearToSRGB()
  const map = new Uint8Array(size * size * 4), rough = new Uint8Array(size * size * 4)
  for (let j = 0, k = 0; j < size; j++) for (let i = 0; i < size; i++, k += 4) {
    const p = f(i / size, j / size)
    for (const [c, v] of [base.r, base.g, base.b].entries()) map[k + c] = clamp(v * p.shade, 0, 1) * 255
    rough[k + 1] = clamp(p.rough, 0, 1) * 255
    map[k + 3] = rough[k + 3] = 255
  }
  const tex = (data: Uint8Array) => {
    const t = new THREE.DataTexture(data as Uint8Array<ArrayBuffer>, size, size)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.magFilter = t.minFilter = THREE.LinearFilter
    t.needsUpdate = true
    return t
  }
  const t = tex(map)
  t.colorSpace = THREE.SRGBColorSpace
  return { map: t, roughnessMap: tex(rough), roughness: 1, side: THREE.DoubleSide }
}
/** Woven cloth. `sheen` 0 to 1 is the soft edge glow; `scale` sets how fine the mottling is. */
export const cloth = (color: string, sheen: number, roughness: number, scale: number) => new THREE.MeshPhysicalMaterial({
  ...skin(color, 768, (u, v) => ({ shade: 1 + 0.14 * fbm(u * scale, v * scale, 5), rough: roughness })),
  sheen, sheenRoughness: 0.45, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#fff'), 0.35),
})
const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => new THREE.Mesh(g, m)

/** Wide-rib sofa: a rolled seat and a back cushion. */
function corduroy(color: string) {
  const g = new THREE.Group(), mat = cloth(color, 0.6, 0.85, 60)
  const W = 13, wale = 0.075, ribs = Math.round(W / wale)
  const rib = (x: number, along: number) => 0.021 * Math.pow(Math.abs(Math.sin((Math.PI * (x + 0.012 * noise2(along * 1.4, x * 0.7))) / wale)), 0.7)
  const seat = surface(ribs * 8, 130, (u, v) => {
    const x = (u - 0.5) * W, back = -2.35, front = 2.35, r = 0.75
    const flat = front - back - r, len = flat + (r * Math.PI) / 2 + 2.2, s = v * len
    let y = 0, z = 0, ny = 1, nz = 0
    if (s < flat) z = back + s
    else if (s < flat + (r * Math.PI) / 2) {
      const a = (s - flat) / r
      z = back + flat + Math.sin(a) * r; y = -r + Math.cos(a) * r; ny = Math.cos(a); nz = Math.sin(a)
    } else { z = front; y = -r - (s - flat - (r * Math.PI) / 2); ny = 0; nz = 1 }
    const away = smooth(Math.hypot(x, z * 1.2), 1.7, 4)
    const puff = away * 0.1 * fbm(x * 0.7, s * 0.7) - 0.22 * smooth(-z, 1.5, 2.35)
    const h = rib(x, s) - 0.021 + puff
    return [x, y + ny * h, z + nz * h]
  })
  const rest = surface(ribs * 8, 130, (u, v) => {
    const x = (u - 0.5) * W, y = -0.7 + v * 8.5
    const bulge = 0.32 * Math.sin(Math.PI * Math.min(1, v * 0.95 + 0.04)) + 0.09 * fbm(x * 0.5 + 4, y * 0.6)
    return [x, y, -2.75 - 0.2 * y + bulge + rib(x + 0.03, y + 9)]
  })
  g.add(mesh(seat, mat), mesh(rest, mat))
  return g
}

/** Draped cloth: folds rise around the device and lie flat beneath it. */
function silk(color: string, around: THREE.Box3) {
  const c = around.getCenter(new THREE.Vector3()), half = around.getSize(new THREE.Vector3()).multiplyScalar(0.5)
  const m = cloth(color, 0.35, 0.34, 9)
  // Smaller things get smaller folds.
  const k = clamp(1.7 / Math.max(half.x, half.z), 1, 2.3)
  const drape = surface(620, 620, (u, v) => {
    const x = c.x + (u - 0.5) * 13, z = c.z + (v - 0.5) * 13, X = x * k, Z = z * k
    const wx = X + 1.1 * fbm(X * 0.35, Z * 0.35 + 9, 3), wz = Z + 1.1 * fbm(X * 0.35 + 21, Z * 0.35, 3)
    const a = wx * 0.8 + wz * 1.15
    const fold = Math.pow(0.5 + 0.5 * Math.sin(a * 1.7), 2.2) * 0.62 + Math.pow(0.5 + 0.5 * Math.sin(a * 3.7 + wx), 2) * 0.2
    const clear = smooth(Math.hypot((x - c.x) / (half.x + 0.12), (z - c.z) / (half.z + 0.12)), 1.05, 2.1)
    return [x, ((fold + 0.25 * fbm(X * 0.3, Z * 0.3 + 3, 2)) / k) * clear - 0.012 * (1 - clear), z]
  })
  const g = new THREE.Group()
  g.add(mesh(drape, m))
  return g
}

function concrete(color: string) {
  const m = new THREE.MeshPhysicalMaterial(skin(color, 1536, (u, v) => {
    const stain = 0.5 + 0.5 * fbm(u * 9, v * 6, 5) + 0.12 * fbm(u * 120, v * 70, 2)
    const pit = smooth(noise2(u * 340 + 3 * v, v * 200 - 5 * u) + 0.5 * noise2(u * 90, v * 53), 1.02, 1.2)
    return { shade: (0.62 + 0.55 * stain) * (1 - 0.45 * pit), rough: 0.5 + 0.45 * stain }
  }))
  const relief = (a: number, b: number) => 0.022 * fbm(a * 2.2, b * 2.2, 5) - 0.02 * Math.max(0, noise2(a * 9, b * 9) - 0.72) - 0.012
  const g = new THREE.Group()
  g.add(mesh(surface(520, 520, (u, v) => { const x = (u - 0.5) * 16, z = 5 - v * 9.5; return [x, relief(x, z), z] }), m))
  g.add(mesh(surface(520, 320, (u, v) => { const x = (u - 0.5) * 16, y = -0.1 + v * 9; return [x, y, -4.4 + 3 * relief(x + 40, y)] }), m))
  return g
}

function mirror(color: string) {
  const m = new THREE.MeshPhysicalMaterial(skin(color, 768, (u, v) => ({ shade: 1, rough: 0.2 + 0.12 * fbm(u * 90, v * 90, 4) })))
  const g = new THREE.Group()
  g.add(mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), m))
  return g
}

/** Brushed metal rods laid side by side. */
function bars(color: string) {
  const m = new THREE.MeshPhysicalMaterial({ ...skin(color, 512, (u, v) => ({ shade: 1, rough: 0.34 + 0.16 * noise2(u * 180, v * 5) })), metalness: 0.9 })
  const rods = Array.from({ length: 19 }, (_, i) =>
    new THREE.CylinderGeometry(0.3, 0.3, 14, 72).rotateX(Math.PI / 2).translate((i - 9) * 0.68, -0.3, 0.35 * noise2(i * 3.1, 7)))
  const g = new THREE.Group()
  g.add(mesh(mergeGeometries(rods)!, m))
  return g
}

/** Seamless paper sweep. */
function studio(color: string) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.75, side: THREE.DoubleSide })
  const sweep = surface(4, 90, (u, v) => {
    const x = (u - 0.5) * 40, r = 2.5, floor = 9, arc = (r * Math.PI) / 2, s = v * (floor + arc + 10), z0 = 6
    if (s < floor) return [x, 0, z0 - s]
    if (s < floor + arc) { const a = (s - floor) / r; return [x, r - Math.cos(a) * r, z0 - floor - Math.sin(a) * r] }
    return [x, r + s - floor - arc, z0 - floor - r]
  })
  const g = new THREE.Group()
  g.add(mesh(sweep, m))
  return g
}

const DEFAULT = { corduroy: '#a3202b', silk: '#2348d8', concrete: '#77757c', mirror: '#050507', bars: '#8d9098', studio: '#d9d6cf' }
export const buildSet = ({ kind, color, turn = 0 }: SetProps, around: THREE.Box3) => {
  const g = { corduroy, silk, concrete, mirror, bars, studio }[kind](color ?? DEFAULT[kind], around)
  g.rotation.y = THREE.MathUtils.degToRad(turn)
  // Hard floors meet the lowest point, a laptop's feet. Cloth gives way under them.
  if (kind !== 'corduroy' && kind !== 'silk') g.position.y = around.min.y
  return g
}
