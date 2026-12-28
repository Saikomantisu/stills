import * as THREE from 'three/webgpu'
import { WebGPUPathTracer, OIDNDenoiser } from 'three-gpu-pathtracer/webgpu'
import { PhysicalCamera } from 'three-gpu-pathtracer'
import { initUNetFromURL } from 'oidn-webgpu'
import weights from 'oidn-weights/rt_hdr_alb_nrm.tza?url'
import { buildDevice, type DeviceProps } from './devices'
import { buildSet, type SetProps } from './sets'
import { noise2 } from './geometry'
import { picture, validate } from './kit'

type V3 = [number, number, number]
export type LightProps = {
  /** Position of the light panel, in units of 10 cm. */
  at: V3
  aim?: V3
  /** Panel width and height. Small panels cast hard shadows. */
  size?: [number, number]
  color?: string
  power?: number
  /** Something to cast a patterned shadow. */
  gobo?: 'blinds' | 'window' | 'leaves'
}
export type CameraProps = {
  /** Degrees around the subject, then degrees above it. */
  orbit?: [number, number]
  /** Vertical field of view in degrees. Small is flat and calm, large is dramatic. */
  fov?: number
  roll?: number
  /** Share of the frame the subject spans, in whichever direction is tighter. Above 1 crops them. */
  fill?: number
  /** Where their centre lands, as fractions of the frame. */
  at?: [number, number]
  /** Lower blurs more. Omit for everything sharp. */
  fstop?: number
  focus?: V3
}
type Made = THREE.Object3D | Promise<THREE.Object3D>
export type SceneProps = {
  devices?: DeviceProps[]
  /** Your own objects, modelled with 'stills/3d'. The camera frames them along with any devices. */
  make?: () => Made
  /** A set from the kit, or your own. `around` is the box the subject fills. */
  set?: SetProps | ((around: THREE.Box3) => Made)
  lights?: LightProps[]
  camera?: CameraProps
  /** Light arriving from everywhere: [colour, strength]. */
  ambient?: [string, number]
  /** Colour behind the set. Omit for a transparent cutout. */
  background?: string
}

function panel({ at, aim = [0, 0.5, 0], size = [2, 2], color = '#fff', power = 60, gobo }: LightProps) {
  const g = new THREE.Group()
  // A pattern needs a near-pinpoint source, or its shadow blurs away.
  const [lw, lh] = gobo ? [0.05, 0.05] : size
  const light = new THREE.RectAreaLight(color, power / (lw * lh), lw, lh)
  light.position.set(...at)
  light.lookAt(...aim)
  g.add(light)
  if (gobo) {
    const from = new THREE.Vector3(...at), to = new THREE.Vector3(...aim), holder = new THREE.Group()
    const black = new THREE.MeshStandardMaterial({ color: '#000', roughness: 1, side: THREE.DoubleSide })
    const card = (w: number, h: number, x: number, y: number, rot = 0) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), black)
      m.position.set(x, y, 0); m.rotation.z = rot
      holder.add(m)
    }
    if (gobo === 'blinds') for (let i = -14; i <= 14; i++) card(12, 0.17, 0, i * 0.34)
    if (gobo === 'window') {
      for (const x of [-1.15, 0, 1.15]) card(0.13, 12, x, 0)
      for (const y of [-1.7, 0, 1.7]) card(12, 0.13, 0, y)
      for (const s of [-1, 1]) { card(6, 14, s * 5.2, 0); card(14, 6, 0, s * 6.2) }
    }
    if (gobo === 'leaves') for (let i = 0; i < 90; i++) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20).scale(1, 0.3, 1), black)
      m.position.set(noise2(i, 1.3) * 4.2, noise2(i, 5.7) * 4.2, noise2(i, 9.1) * 0.9)
      m.rotation.z = 0.6 + noise2(i, 3.3) * 1.1
      holder.add(m)
    }
    // Held close to the light, out of the picture, and scaled so the shadow lands at the size drawn here.
    const near = 0.8 / from.distanceTo(to)
    holder.position.lerpVectors(from, to, near)
    holder.scale.setScalar(near)
    holder.lookAt(from)
    g.add(holder)
  }
  return g
}

function solid(color: string, strength: number) {
  const c = new THREE.Color(color).multiplyScalar(strength), data = new Float32Array(8 * 4 * 4)
  // Dimmer below the horizon, as in a real room.
  for (let i = 0; i < 32; i++) { const k = i < 16 ? 0.35 : 1; data.set([c.r * k, c.g * k, c.b * k, 1], i * 4) }
  const t = new THREE.DataTexture(data, 8, 4, THREE.RGBAFormat, THREE.FloatType)
  t.mapping = THREE.EquirectangularReflectionMapping
  t.needsUpdate = true
  return t
}

/** Aim and place the camera so the subject spans `fill` of the frame, centred on `at`. */
function lens(c: CameraProps, subject: THREE.Vector3[], w: number, h: number) {
  const { orbit = [25, 15], fov = 28, roll = 0, fill = 0.85, at = [0.5, 0.5], fstop, focus } = c
  const cam = new PhysicalCamera(fov, w / h, 0.05, 200) as InstanceType<typeof PhysicalCamera> & THREE.PerspectiveCamera
  const [az, el] = orbit.map(THREE.MathUtils.degToRad), centre = new THREE.Box3().setFromPoints(subject).getCenter(new THREE.Vector3())
  const place = (distance: number) => {
    cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(distance).add(centre)
    cam.lookAt(centre)
    cam.rotateZ(THREE.MathUtils.degToRad(roll))
    cam.updateMatrixWorld()
    return new THREE.Box3().setFromPoints(subject.map(p => p.clone().project(cam)))
  }
  let lo = 1, hi = 150
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2, box = place(mid)
    // Points behind the camera project past z = 1.
    if (box.max.z > 1 || Math.max(box.max.x - box.min.x, box.max.y - box.min.y) / 2 > fill) lo = mid
    else hi = mid
  }
  const box = place(hi), cx = (box.min.x + box.max.x) / 4 + 0.5, cy = 0.5 - (box.min.y + box.max.y) / 4
  cam.setViewOffset(w, h, (cx - at[0]) * w, (cy - at[1]) * h, w, h)
  // The camera assumes metres; our units are 10 cm, so the f-number scales by 10.
  cam.fStop = fstop ? fstop / 10 : 1e6
  const depth = (v: THREE.Vector3) => -v.clone().applyMatrix4(cam.matrixWorldInverse).z
  cam.focusDistance = focus ? depth(new THREE.Vector3(...focus)) : depth(centre)
  return cam
}

/** A sample of vertices, enough to frame the subject. */
function outline(root: THREE.Object3D) {
  const pts: THREE.Vector3[] = []
  root.updateMatrixWorld(true)
  root.traverse(o => {
    const p = (o as THREE.Mesh).geometry?.attributes.position, many = (o as THREE.InstancedMesh).isInstancedMesh ? o as THREE.InstancedMesh : null
    const local = new THREE.Matrix4()
    if (p) for (let n = 0; n < (many?.count ?? 1); n++) {
      many?.getMatrixAt(n, local)
      for (let i = 0; i < p.count; i += Math.max(1, Math.floor(p.count / (many ? 12 : 150)))) pts.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(local).applyMatrix4(o.matrixWorld))
    }
  })
  return pts
}

/** Put everything in place. `own` holds what the post modelled itself. */
export async function buildScene(p: SceneProps) {
  await Promise.all(['Manrope Variable', 'Mona Sans Variable'].map(f => document.fonts.load(`500 42px "${f}"`)))
  const scene = new THREE.Scene(), main = new THREE.Group(), own: THREE.Object3D[] = []
  const matte = p.lights?.some(l => l.gobo)
  for (const d of p.devices ?? []) main.add(buildDevice({ matte, ...d }, d.screen ? await picture(d.screen) : null))
  const add = async (to: THREE.Object3D, made: Made) => { const o = await made; validate(o); own.push(o); to.add(o) }
  if (p.make) await add(main, p.make())
  const subject = outline(main)
  if (!subject.length) throw new Error('A Scene needs a device, or an object from `make`.')
  scene.add(main)
  const around = new THREE.Box3().setFromPoints(subject)
  if (typeof p.set === 'function') await add(scene, p.set(around))
  else if (p.set) scene.add(buildSet(p.set, around))
  for (const l of p.lights ?? [{ at: [-5, 7, 5], size: [3, 3], power: 260 } as LightProps]) scene.add(panel(l))
  scene.environment = solid(...(p.ambient ?? ['#ffffff', 0.08]))
  scene.background = p.background ? new THREE.Color(p.background) : null
  scene.updateMatrixWorld(true)
  return { scene, subject, own, camera: p.camera ?? {} }
}

/** Path trace a scene and resolve with a finished bitmap. */
export async function renderScene({ scene, subject, camera }: Awaited<ReturnType<typeof buildScene>>, w: number, h: number, samples: number): Promise<ImageBitmap> {
  if (!navigator.gpu) throw new Error('3D scenes need WebGPU. Use a current Chrome, or npm run render.')
  const canvas = new OffscreenCanvas(w, h)
  const renderer = new THREE.WebGPURenderer({ canvas: canvas as unknown as HTMLCanvasElement, alpha: true, antialias: false })
  renderer.setPixelRatio(1)
  renderer.setSize(w, h, false)
  renderer.setClearColor(0, 0)
  renderer.toneMapping = THREE.NeutralToneMapping
  await renderer.init()
  const tracer = new WebGPUPathTracer(renderer)
  tracer.maxBounces = 7
  tracer.maxSamples = samples
  tracer.dynamicLowRes = false
  tracer.fadeDuration = 0
  tracer.targetFrameTime = 60
  tracer.setDenoiser(new OIDNDenoiser({ initUNetFromURL, auxWeightsUrl: weights }))
  try {
    await tracer.setScene(scene, lens(camera, subject, w, h))
    let done = false, failed: unknown
    tracer.addEventListener('complete', () => { done = true })
    renderer.onDeviceLost = info => { failed = new Error(`GPU stopped: ${info.message}`) }
    while (!done) {
      if (failed) throw failed
      tracer.renderSample()
      await new Promise(r => setTimeout(r))
    }
    tracer.renderSample()
    return await createImageBitmap(canvas)
  } finally {
    tracer.dispose()
    renderer.dispose()
  }
}
