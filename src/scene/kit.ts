// What a post imports from 'stills/3d' to model its own objects.
import * as THREE from 'three/webgpu'

export { THREE }
export { SVGLoader } from 'three/addons/loaders/SVGLoader.js'
export { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
export { RoundedBoxGeometry, coverUV, fbm, mergeGeometries, noise2, plate, roundedRect, slab, surface } from './geometry'
export { buildSet, cloth, skin } from './sets'
export { buildDevice } from './devices'

const RAD = Math.PI / 180

/** A mesh in one line. Rotation is in degrees. */
export function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, position: [number, number, number] = [0, 0, 0], rotation: [number, number, number] = [0, 0, 0]) {
  const m = new THREE.Mesh(geometry, material)
  m.position.set(...position)
  m.rotation.set(rotation[0] * RAD, rotation[1] * RAD, rotation[2] * RAD)
  return m
}

/** Draw a texture with the 2D canvas API. Pass `data` for bump, roughness and alpha maps, which are not colours. */
export function paint(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, data = false) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h })
  draw(c.getContext('2d', { willReadFrequently: true })!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace
  t.anisotropy = 16
  return t
}

/** Load an image from the post's folder as a texture. */
export async function picture(url: string) {
  const t = await new THREE.TextureLoader().loadAsync(url)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 16
  return t
}

const meshes = (root: THREE.Object3D) => {
  const all: THREE.Mesh[] = []
  root.updateMatrixWorld(true)
  root.traverse(o => { if ((o as THREE.Mesh).isMesh) all.push(o as THREE.Mesh) })
  return all
}

/** Stop on anything the path tracer would hang on, or leave out without a word. */
export function validate(root: THREE.Object3D) {
  root.traverse(o => { if ('isLine' in o || 'isPoints' in o || 'isSprite' in o) throw new Error(`The renderer cannot draw a ${o.type}. Use a thin mesh, such as a TubeGeometry.`) })
  for (const m of meshes(root)) {
    for (const mat of [m.material].flat()) if ('isNodeMaterial' in mat || !('isMeshStandardMaterial' in mat)) throw new Error(`The renderer cannot use a ${mat.type}. Use MeshPhysicalMaterial, with paint() or skin() for patterns.`)
    const p = m.geometry.attributes.position
    if (!p?.count || !(p.array as Float32Array).every(Number.isFinite)) throw new Error(`A ${m.geometry.type} has no points, or has a NaN in its positions.`)
    if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals()
  }
}

const pixels = (image: unknown): ArrayBufferView | null => {
  if (!image) return null
  const i = image as { data?: ArrayBufferView; width: number; height: number }
  if (i.data) return i.data
  const c = new OffscreenCanvas(i.width, i.height), ctx = c.getContext('2d')!
  ctx.drawImage(image as CanvasImageSource, 0, 0)
  return ctx.getImageData(0, 0, i.width, i.height).data
}

/** Everything that decides how objects look, as text, so a cached picture is reused only when nothing changed. */
export async function fingerprint(roots: THREE.Object3D[]) {
  const seen = new Map<object, Promise<string>>()
  const digest = (a: ArrayBufferView) => {
    if (!seen.has(a)) seen.set(a, crypto.subtle.digest('SHA-256', new Uint8Array(a.buffer as ArrayBuffer, a.byteOffset, a.byteLength)).then(b => new Uint8Array(b).join()))
    return seen.get(a)!
  }
  const looks = async (o: object, skip: string[]) => {
    const out: unknown[] = []
    for (const [k, v] of Object.entries(o)) {
      if (skip.includes(k) || typeof v === 'function') continue
      if (v?.isTexture) out.push(k, v.colorSpace, v.wrapS, v.wrapT, v.flipY, v.channel, v.rotation, ...v.repeat, ...v.offset, ...v.center, await digest(pixels(v.image) ?? new Uint8Array()))
      else if (v?.toArray) out.push(k, v.toArray())
      else if (v === null || typeof v !== 'object') out.push(k, v)
    }
    return out
  }
  const out: unknown[] = []
  for (const root of roots) {
    for (const m of meshes(root)) {
      out.push(m.visible, m.matrixWorld.elements)
      for (const [name, a] of Object.entries(m.geometry.attributes)) out.push(name, await digest(a.array as ArrayBufferView))
      if (m.geometry.index) out.push(await digest(m.geometry.index.array as ArrayBufferView))
      const many = m as unknown as THREE.InstancedMesh
      if (many.isInstancedMesh) for (const a of [many.instanceMatrix, many.instanceColor]) if (a) out.push(many.count, await digest(a.array as ArrayBufferView))
      for (const mat of [m.material].flat()) out.push(await looks(mat, ['uuid', 'id', 'version', 'name']))
    }
    const lights: THREE.Object3D[] = []
    root.traverse(o => { if ('isLight' in o) lights.push(o) })
    for (const l of lights) out.push(l.matrixWorld.elements, await looks(l, ['uuid', 'id', 'name']))
  }
  return JSON.stringify(out)
}
