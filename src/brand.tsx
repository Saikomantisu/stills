import type { CSSProperties } from 'react'
import mark from '../brand/mark.svg?raw'
import lockup from '../brand/lockup.svg?raw'
import { brand } from '../brand/brand'

// Your own files from brand/, drawn in the current text colour.
const Art = ({ svg, height, label, style }: { svg: string; height: number; label: string; style?: CSSProperties }) =>
  <span role="img" aria-label={label} style={{ display: 'inline-block', height, lineHeight: 0, ...style }} dangerouslySetInnerHTML={{ __html: svg.replace('<svg ', '<svg height="100%" ') }} />

export const Mark = ({ height = 48, style }: { height?: number; style?: CSSProperties }) => <Art svg={mark} height={height} label={brand.name} style={style} />
export const Lockup = ({ height = 72, style }: { height?: number; style?: CSSProperties }) => <Art svg={lockup} height={height} label={brand.name} style={style} />

/** Round avatar with the handle beside it. */
export const Handle = ({ size = 56, style }: { size?: number; style?: CSSProperties }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.26, fontSize: size * 0.52, fontWeight: 600, ...style }}>
    <span style={{ width: size, height: size, borderRadius: '50%', background: brand.color, color: '#fff', display: 'grid', placeItems: 'center' }}><Mark height={size * 0.46} /></span>
    {brand.handle}
  </span>
)
