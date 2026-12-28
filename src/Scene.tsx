import { useRef, type CSSProperties } from 'react'
import { useFrame, useTask } from './frame'
import type { SceneProps } from './scene/render'

const hex = async (b: BufferSource) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('')

/** A path-traced picture of devices, or anything you model, on a set. Fills the post unless given a size. */
export function Scene({ width, height, samples, style, ...scene }: SceneProps & { width?: number; height?: number; samples?: number; style?: CSSProperties }) {
  const frame = useFrame(), ref = useRef<HTMLCanvasElement>(null)
  const w = width ?? frame.w, h = height ?? frame.h
  const plan = JSON.stringify(scene), { make } = scene, stage = typeof scene.set === 'function' ? scene.set : undefined
  useTask(async alive => {
    const spec: SceneProps = { ...JSON.parse(plan), make, ...(stage && { set: stage }) }
    const screens = await Promise.all((spec.devices ?? []).map(async d => d.screen ? hex(await (await fetch(d.screen)).arrayBuffer()) : ''))
    const paint = (img: ImageBitmap) => {
      const c = ref.current
      if (!c || !alive()) return
      c.width = img.width; c.height = img.height
      c.getContext('2d')!.drawImage(img, 0, 0)
      c.dispatchEvent(new Event('painted', { bubbles: true }))
    }
    // Code cannot be hashed safely, so build the post's own objects first and hash what came out.
    const built = make || stage ? await (await import('./scene/render')).buildScene(spec) : null
    // Hash the picture's inputs, but not image URLs, which change between runs.
    const inputs = JSON.stringify({ ...spec, devices: spec.devices?.map((d, i) => ({ ...d, screen: screens[i] })) })
      + (built ? await (await import('./scene/kit')).fingerprint(built.own) : '')
    const at = async (scale: number, n: number) => ({ scale, n, url: `/__scene/${await hex(new TextEncoder().encode(`${inputs}|${w}x${h}@${scale}|${n}`))}` })
    const best = await at(2, samples ?? 100), draft = await at(1, 40)
    for (const q of frame.final ? [best] : [best, draft]) {
      const hit = await fetch(q.url)
      if (hit.status === 200) return paint(await createImageBitmap(await hit.blob()))
    }
    const q = frame.final ? best : draft
    const { buildScene, renderScene } = await import('./scene/render')
    if (!alive()) return
    const img = await renderScene(built ?? await buildScene(spec), Math.round(w * q.scale), Math.round(h * q.scale), q.n)
    paint(img)
    const out = new OffscreenCanvas(img.width, img.height)
    out.getContext('2d')!.drawImage(img, 0, 0)
    await fetch(q.url, { method: 'PUT', body: await out.convertToBlob() })
  }, [plan, make, stage, w, h, samples, frame.final])
  return <canvas ref={ref} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, ...style }} />
}
