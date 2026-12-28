import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { brand } from '../brand/brand'
import { status } from './frame'

type HeadlineProps = {
  children: ReactNode
  size?: number
  /** Size the text so its longest line is exactly this many pixels wide. Break lines with <br />. */
  fit?: number
  weight?: number
  /** Letter width, 75 condensed to 125 expanded. */
  width?: number
  tracking?: number
  leading?: number
  /** Any CSS colour or gradient. */
  fill?: string
  font?: string
  style?: CSSProperties
}

export function Headline({ children, size = 96, fit, weight = 400, width = 112, tracking = -0.03, leading = 1, fill, font = brand.fonts.display, style }: HeadlineProps) {
  const ref = useRef<HTMLHeadingElement>(null), [px, setPx] = useState(size)
  useLayoutEffect(() => {
    if (!fit) return setPx(size)
    const token = {}
    status.pending.add(token)
    void document.fonts.load(`${weight} 100px ${font}`).then(() => document.fonts.ready).then(() => {
      const el = ref.current
      if (el) {
        const probe = el.cloneNode(true) as HTMLElement
        Object.assign(probe.style, { position: 'absolute', visibility: 'hidden', fontSize: '200px', whiteSpace: 'nowrap', width: 'max-content' })
        el.parentElement!.append(probe)
        setPx((200 * fit) / probe.offsetWidth)
        probe.remove()
      }
    }).finally(() => requestAnimationFrame(() => status.pending.delete(token)))
    return () => { status.pending.delete(token) }
  }, [children, fit, size, weight, width, tracking, font])
  const painted: CSSProperties = fill?.includes('gradient')
    // The padding keeps descenders inside the painted box.
    ? { backgroundImage: fill, backgroundClip: 'text', WebkitBackgroundClip: 'text', color: 'transparent', paddingBottom: '0.16em', marginBottom: '-0.16em' }
    : { color: fill }
  return (
    <h1 ref={ref} style={{ margin: 0, fontFamily: font, fontSize: px, fontWeight: weight, fontStretch: `${width}%`, letterSpacing: `${tracking}em`, lineHeight: leading, whiteSpace: fit ? 'nowrap' : undefined, textWrap: fit ? undefined : 'balance', width: fit ? 'max-content' : undefined, ...painted, ...style }}>{children}</h1>
  )
}

/** Hairline letters that can fade out toward the bottom, as if rising from behind something. */
export function OutlineText({ children, size, w, h, stroke = 5, weight = 300, width = 125, tracking = -0.04, from = '#fff', to = 'transparent', fade = [0.5, 1], style }: {
  children: string; size: number; w: number; h: number; stroke?: number; weight?: number; width?: number; tracking?: number
  from?: string; to?: string; fade?: [number, number]; style?: CSSProperties
}) {
  const id = useId()
  const text = { x: '50%', y: '50%', dominantBaseline: 'central', textAnchor: 'middle', style: { fontFamily: brand.fonts.display, fontSize: size, fontWeight: weight, fontStretch: `${width}%`, letterSpacing: `${tracking}em` } } as const
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={children} style={{ display: 'block', overflow: 'visible', ...style }}>
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2={h} gradientUnits="userSpaceOnUse">
          <stop offset={fade[0]} stopColor={from} /><stop offset={fade[1]} stopColor={to} />
        </linearGradient>
        {/* Stroke, then knock the letter back out, so overlapping contours inside a variable font stay hidden. */}
        <mask id={`m${id}`} maskUnits="userSpaceOnUse" x={-w} y={-h} width={w * 3} height={h * 3}>
          <text {...text} fill="#fff" stroke="#fff" strokeWidth={stroke * 2} strokeLinejoin="round">{children}</text>
          <text {...text} fill="#000">{children}</text>
        </mask>
      </defs>
      <rect x={-w} y={-h} width={w * 3} height={h * 3} fill={`url(#g${id})`} mask={`url(#m${id})`} />
    </svg>
  )
}
