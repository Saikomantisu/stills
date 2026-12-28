import * as THREE from 'three/webgpu'
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export { mergeGeometries, RoundedBoxGeometry }

export function roundedRect<T extends THREE.Path>(path: T, x: number, y: number, w: number, h: number, r: number): T {
  path.moveTo(x + r, y)
  path.lineTo(x + w - r, y)
  path.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false)
  path.lineTo(x + w, y + h - r)
  path.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false)
  path.lineTo(x + r, y + h)
  path.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false)
  path.lineTo(x, y + r)
  path.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false)
  return path
}

/** Rounded plate in XY, thickness along Z from 0 to t. Outer size includes the bevel. */
export function plate(w: number, h: number, t: number, r: number, bevel = 0.01, holes: [number, number, number, number, number][] = []) {
  const s = roundedRect(new THREE.Shape(), -w / 2 + bevel, -h / 2 + bevel, w - 2 * bevel, h - 2 * bevel, r - bevel)
  // A bevel grows a hole's edge inward, so cut it larger to land on the asked-for size.
  for (const [x, y, hw, hh, hr] of holes) s.holes.push(roundedRect(new THREE.Path(), x - hw / 2 - bevel, y - hh / 2 - bevel, hw + 2 * bevel, hh + 2 * bevel, hr + bevel))
  const g = new THREE.ExtrudeGeometry(s, { depth: t - 2 * bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 20 })
  g.translate(0, 0, bevel)
  return toCreasedNormals(g, 0.6)
}

/** Same plate lying flat, thickness along Y. */
export function slab(...args: Parameters<typeof plate>) {
  return plate(...args).rotateX(-Math.PI / 2)
}

/** Remap a flat shape's UVs so an image of the given aspect covers it, anchored to the top. */
export function coverUV(g: THREE.BufferGeometry, imageAspect: number) {
  g.computeBoundingBox()
  const { min, max } = g.boundingBox!
  const w = max.x - min.x, h = max.y - min.y
  const p = g.attributes.position, uv = new Float32Array(p.count * 2)
  const sx = Math.min(1, w / h / imageAspect), sy = Math.min(1, imageAspect / (w / h))
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = 0.5 + ((p.getX(i) - min.x) / w - 0.5) * sx
    uv[i * 2 + 1] = 1 - (1 - (p.getY(i) - min.y) / h) * sy
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return g
}

/** Grid surface from a function of (u, v) in 0..1. */
export function surface(nu: number, nv: number, f: (u: number, v: number) => [number, number, number]) {
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3), uv = new Float32Array((nu + 1) * (nv + 1) * 2)
  const index: number[] = []
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) {
    pos.set(f(i / nu, j / nv), k * 3)
    uv.set([i / nu, j / nv], k * 2)
    if (i < nu && j < nv) index.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** Repeatable value noise, so the same props always give the same picture. */
export function noise2(x: number, y: number): number {
  const h = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s) }
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(h(xi, yi), h(xi + 1, yi), u), THREE.MathUtils.lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v) * 2 - 1
}
export const fbm = (x: number, y: number, octaves = 4) => {
  let s = 0, a = 0.5
  for (let i = 0; i < octaves; i++, a /= 2) { s += a * noise2(x, y); x = x * 2.03 + 17; y = y * 2.03 + 31 }
  return s
}
