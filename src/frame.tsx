import { createContext, useContext, useEffect, type CSSProperties, type ReactNode } from 'react'
import { brand } from '../brand/brand'

/** Pixels, as each platform asks for them. */
export const SIZES = {
  portrait: [1080, 1350],
  tall: [1080, 1440],
  square: [1080, 1080],
  story: [1080, 1920],
  wide: [1600, 900],
  link: [1200, 627],
} as const
export type Size = keyof typeof SIZES

const Frame = createContext({ w: 1080, h: 1350, final: false })
export const FrameProvider = Frame.Provider
export const useFrame = () => useContext(Frame)

// The renderer waits for every task to finish before it takes the picture.
export const status = { pending: new Set<object>(), errors: [] as string[] }
Object.assign(window, { __stills: status })

/** Run async drawing work and hold the picture until it settles. */
export function useTask(run: (alive: () => boolean) => Promise<void> | void, deps: unknown[]) {
  useEffect(() => {
    const token = {}
    let live = true
    status.pending.add(token)
    Promise.resolve().then(() => run(() => live))
      .catch(e => { if (live) { console.error(e); status.errors.push(String(e?.message ?? e)) } })
      .finally(() => status.pending.delete(token))
    return () => { live = false; status.pending.delete(token) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

type Box = { style?: CSSProperties; className?: string; children?: ReactNode }

/** The canvas. Everything in a slide goes inside one Post. */
export function Post({ ground = '#000', ink = '#fff', style, children }: Box & { ground?: string; ink?: string }) {
  const { w, h } = useFrame()
  return (
    <div data-post style={{
      position: 'relative', width: w, height: h, overflow: 'hidden', isolation: 'isolate',
      background: ground, color: ink, fontFamily: brand.fonts.text, ...style,
    }}>{children}</div>
  )
}

/** Place something by its distance from the edges, in post pixels. */
export function At({ x, y, right, bottom, w, h, z, style, children }: Box & { x?: number; y?: number; right?: number; bottom?: number; w?: number; h?: number; z?: number }) {
  return <div style={{ position: 'absolute', left: x, top: y, right, bottom, width: w, height: h, zIndex: z, ...style }}>{children}</div>
}
