import { useId, useRef, type CSSProperties, type ReactNode } from 'react'
import { useFrame, useTask } from './frame'

type Kids = { children?: ReactNode; style?: CSSProperties }

/** A dark glass panel lit from its own edges, hottest at the bottom. */
export function GlowCard({ w, h, radius = 72, color = '#2f5bff', hot = '#e4fbff', strength = 1, children, style }: Kids & { w: number; h: number; radius?: number; color?: string; hot?: string; strength?: number }) {
  const c = (a: number) => `color-mix(in srgb, ${color} ${Math.min(100, a * strength * 100)}%, transparent)`
  return (
    <div style={{ position: 'relative', width: w, height: h, borderRadius: radius, isolation: 'isolate', ...style }}>
      <div style={{ position: 'absolute', inset: 0, borderRadius: radius, boxShadow: `0 30px 120px -10px ${c(0.32)}, 0 0 40px ${c(0.2)}` }} />
      <div style={{ position: 'absolute', inset: 0, borderRadius: radius, overflow: 'hidden', background: `radial-gradient(75% 38% at 72% 0%, ${c(0.62)}, transparent), linear-gradient(#070a16, #04060d 60%)` }}>
        <div style={{ position: 'absolute', inset: 0, borderRadius: radius, boxShadow: `inset 0 0 46px ${c(0.5)}, inset 0 -46px 90px -30px ${c(1)}, inset 0 -16px 38px -8px ${c(1)}` }} />
        <div style={{ position: 'absolute', inset: 0, borderRadius: radius, boxShadow: `inset 0 -9px 20px -5px ${hot}`, opacity: Math.min(1, 0.9 * strength) }} />
      </div>
      <div style={{ position: 'absolute', inset: 0, borderRadius: radius, padding: 2, background: `linear-gradient(${c(0.75)}, ${c(0.35)} 45%, ${hot})`, mask: 'linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)' }} />
      <div style={{ position: 'absolute', inset: 0 }}>{children}</div>
    </div>
  )
}

/** A panel with a folder tab along its top edge. `tab` is where the step sits, 0 to 1. */
export function Folder({ w, h, tab = 0.45, step = 60, side = 'right', radius = 28, stroke = 'rgba(190,205,255,.65)', line = 2, fill = 'none', children, style }: Kids & { w: number; h: number; tab?: number; step?: number; side?: 'left' | 'right'; radius?: number; stroke?: string; line?: number; fill?: string }) {
  const r = radius, x = w * tab, s = step * 0.7, k = Math.min(r, step / 2)
  const d = `M${r},${step} H${x - s / 2 - k} Q${x - s / 2},${step} ${x - s / 2 + k * 0.45},${step - k * 0.8} L${x + s / 2 - k * 0.45},${k * 0.8} Q${x + s / 2},0 ${x + s / 2 + k},0 H${w - r} Q${w},0 ${w},${r} V${h - r} Q${w},${h} ${w - r},${h} H${r} Q0,${h} 0,${h - r} V${step + r} Q0,${step} ${r},${step} Z`
  return (
    <div style={{ position: 'relative', width: w, height: h, ...style }}>
      <svg width={w} height={h} aria-hidden style={{ position: 'absolute', inset: 0, overflow: 'visible', transform: side === 'left' ? 'scaleX(-1)' : undefined }}><path d={d} fill={fill} stroke={stroke} strokeWidth={line} /></svg>
      <div style={{ position: 'absolute', inset: 0 }}>{children}</div>
    </div>
  )
}

/** Fluted glass over whatever it wraps, text included. `from` and `to` are fractions of the width. */
export function Reeded({ rib = 36, strength = 1, from = 0, to = 1, w, h, children, style }: Kids & { rib?: number; strength?: number; from?: number; to?: number; w?: number; h?: number }) {
  const frame = useFrame(), id = useId().replace(/\W/g, ''), W = w ?? frame.w, H = h ?? frame.h, ref = useRef<SVGFEImageElement>(null)
  const x0 = Math.round((from * W) / rib) * rib, x1 = to === 1 ? W : Math.round((to * W) / rib) * rib, bend = rib * 1.7 * strength
  useTask(async () => {
    const c = document.createElement('canvas')
    c.width = W; c.height = 1
    const ctx = c.getContext('2d')!, row = ctx.createImageData(W, 1)
    for (let x = 0; x < W; x++) {
      const t = ((x - x0) % rib) / rib * 2 - 1
      // Never look past the picture's edge, where there is nothing to bend.
      const shift = x >= x0 && x < x1 ? Math.min(W - 2 - x, Math.max(-x, 0.5 * bend * Math.sign(t) * Math.abs(t) ** 1.6)) : 0
      row.data.set([127.5 + (255 * shift) / bend, 127.5, 0, 255], x * 4)
    }
    ctx.putImageData(row, 0, 0)
    const url = c.toDataURL(), img = new Image()
    img.src = url
    await img.decode()
    ref.current?.setAttribute('href', url)
    await new Promise(r => setTimeout(r, 120)) // the filter picks its image up a frame later
  }, [W, rib, x0, x1, bend])
  return (
    <div style={{ position: 'relative', width: W, height: H, overflow: 'hidden', ...style }}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
        <filter id={id} x="0" y="0" width={W} height={H} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feImage ref={ref} x="0" y="0" width={W} height={H} preserveAspectRatio="none" result="m" />
          <feDisplacementMap in="SourceGraphic" in2="m" scale={bend} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <div style={{ width: W, height: H, position: 'relative', filter: `url(#${id})` }}>{children}</div>
      <div style={{ position: 'absolute', top: 0, bottom: 0, left: x0, width: x1 - x0, mixBlendMode: 'soft-light', background: `repeating-linear-gradient(90deg, rgba(0,0,0,.6) 0, rgba(255,255,255,.28) ${rib * 0.3}px, rgba(255,255,255,.12) ${rib * 0.7}px, rgba(0,0,0,.5) ${rib - 1}px, rgba(255,255,255,.7) ${rib}px)` }} />
    </div>
  )
}

const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21]

/** Reprint one picture (an <img>, a Scene, any canvas) in dots, lines or dither. Transparent areas stay empty. */
export function Halftone({ kind = 'dots', cell = 6, angle = 45, ink = '#0a0a0c', paper = '#f1f1ee', gamma = 1, cutline = 0, w, h, children, style }: Kids & {
  kind?: 'dots' | 'lines' | 'dither'; cell?: number; angle?: number; ink?: string; paper?: string
  /** Above 1 prints darker. */
  gamma?: number
  /** Width of a paper border around the subject, like a cut-out sticker. */
  cutline?: number; w?: number; h?: number
}) {
  const frame = useFrame(), box = useRef<HTMLDivElement>(null), out = useRef<HTMLCanvasElement>(null)
  const W = w ?? frame.w, H = h ?? frame.h, S = frame.final ? 2 : 1
  useTask(async alive => {
    const src = box.current!.querySelector<HTMLCanvasElement | HTMLImageElement>('canvas,img')
    if (!src) throw new Error('Halftone needs an <img>, a Scene or a canvas inside it.')
    if (src instanceof HTMLImageElement) await src.decode()
    // A fresh canvas is 300 by 150 until its picture arrives.
    else if (src.width === 300 && src.height === 150) await new Promise<void>(done => {
      src.addEventListener('painted', () => done(), { once: true })
      const poll = setInterval(() => { if (!alive()) { clearInterval(poll); done() } }, 500)
      src.addEventListener('painted', () => clearInterval(poll), { once: true })
    })
    if (!alive()) return
    const pw = W * S, ph = H * S
    const sheet = (paint: (c: CanvasRenderingContext2D) => void) => {
      const c = document.createElement('canvas')
      c.width = pw; c.height = ph
      const ctx = c.getContext('2d', { willReadFrequently: true })!
      paint(ctx)
      return c
    }
    const iw = src instanceof HTMLImageElement ? src.naturalWidth : src.width, ih = src instanceof HTMLImageElement ? src.naturalHeight : src.height
    const fit = Math.max(pw / iw, ph / ih)
    const pic = sheet(c => c.drawImage(src, (pw - iw * fit) / 2, (ph - ih * fit) / 2, iw * fit, ih * fit))
    const px = pic.getContext('2d')!.getImageData(0, 0, pw, ph).data
    const dark = (x: number, y: number) => {
      const i = (Math.min(ph - 1, Math.max(0, y | 0)) * pw + Math.min(pw - 1, Math.max(0, x | 0))) * 4, a = px[i + 3] / 255
      return a < 0.5 ? 0 : (1 - (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11) / 255 / 1) ** (1 / gamma)
    }
    // Mean of a few points, so thin strokes survive the grid.
    const tone = (x: number, y: number, r: number) => (dark(x, y) * 2 + dark(x - r, y) + dark(x + r, y) + dark(x, y - r) + dark(x, y + r)) / 6
    const flat = sheet(c => { c.drawImage(pic, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = paper; c.fillRect(0, 0, pw, ph) })
    const inks = sheet(c => {
      const g = cell * S
      c.fillStyle = ink
      if (kind === 'dither') {
        for (let y = 0, j = 0; y < ph; y += g, j++) for (let x = 0, i = 0; x < pw; x += g, i++)
          if (tone(x + g / 2, y + g / 2, g / 3) > (BAYER[(j % 8) * 8 + (i % 8)] + 0.5) / 64) c.fillRect(x, y, g, g)
      } else {
        const a = (angle * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a), R = Math.hypot(pw, ph) / 2 + g
        for (let v = -R; v < R; v += g) for (let u = -R; u < R; u += kind === 'lines' ? S : g) {
          const x = pw / 2 + u * cos - v * sin, y = ph / 2 + u * sin + v * cos
          if (x < -g || y < -g || x > pw + g || y > ph + g) continue
          const t = tone(x, y, g / 3)
          if (t < 0.03) continue
          c.beginPath()
          c.arc(x, y, kind === 'lines' ? (t * g) / 1.9 : Math.sqrt(t) * g * 0.72, 0, 7)
          c.fill()
        }
      }
      c.globalCompositeOperation = 'destination-in'
      c.drawImage(pic, 0, 0)
    })
    const o = out.current!
    o.width = pw; o.height = ph
    const c = o.getContext('2d')!
    for (let i = 0; cutline && i < 48; i++) c.drawImage(flat, Math.cos(i / 7.64) * cutline * S, Math.sin(i / 7.64) * cutline * S)
    c.drawImage(flat, 0, 0)
    c.drawImage(inks, 0, 0)
  }, [kind, cell, angle, ink, paper, gamma, cutline, W, H, S, children])
  return (
    <div style={{ position: 'relative', width: W, height: H, ...style }}>
      <div ref={box} style={{ position: 'absolute', inset: 0, opacity: 0 }}>{children}</div>
      <canvas ref={out} style={{ position: 'absolute', inset: 0, width: W, height: H }} />
    </div>
  )
}
