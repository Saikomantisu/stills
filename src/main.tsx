import { useEffect, useState, type ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/mona-sans/wdth.css'
import '@fontsource-variable/manrope'
import { FrameProvider, SIZES, type Size } from './frame'

type PostFile = { default: ComponentType[]; size?: Size }
const files = import.meta.glob<PostFile>('/posts/*/post.tsx')
const slugs = Object.keys(files).map(p => p.split('/')[2]).sort()
const q = new URLSearchParams(location.search), slug = q.get('post'), slide = q.get('slide')

function Slide({ post, i, final }: { post: PostFile; i: number; final: boolean }) {
  const [w, h] = SIZES[post.size ?? 'portrait'], Body = post.default[i] ?? (() => null)
  return <FrameProvider value={{ w, h, final }}><Body /></FrameProvider>
}

/** Every slide of one post, scaled to fit. */
function Viewer({ post }: { post: PostFile }) {
  const [w, h] = SIZES[post.size ?? 'portrait'], scale = Math.min(1, 540 / w)
  return (
    <main style={{ display: 'flex', flexWrap: 'wrap', gap: 24, padding: 32 }}>
      {post.default.map((_, i) => (
        <a key={i} href={`?post=${slug}&slide=${i}`} aria-label={`Open slide ${i + 1} at full size`} style={{ width: w * scale, height: h * scale, overflow: 'hidden' }}>
          <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0', width: w }}><Slide post={post} i={i} final={false} /></div>
        </a>
      ))}
    </main>
  )
}

function App() {
  const [post, setPost] = useState<PostFile>()
  useEffect(() => {
    if (!slug) return
    const load = files[`/posts/${slug}/post.tsx`]
    if (load) void load().then(p => { Object.assign(window, { __post: { slides: p.default.length, size: SIZES[p.size ?? 'portrait'] } }); setPost(p) })
  }, [])
  if (slug && !files[`/posts/${slug}/post.tsx`]) return <p style={{ padding: 32 }}>There is no posts/{slug}/post.tsx.</p>
  if (slug) return post ? slide === null ? <Viewer post={post} /> : <Slide post={post} i={+slide} final={q.has('final')} /> : null
  return (
    <main style={{ padding: 32, lineHeight: 2 }}>
      <h1 style={{ fontSize: 20 }}>Posts</h1>
      {slugs.map(s => <div key={s}><a href={`?post=${s}`} style={{ color: 'inherit' }}>{s}</a></div>)}
    </main>
  )
}

Object.assign(document.body.style, { margin: '0', background: slide === null ? '#1c1c1e' : '#000', color: '#fff', fontFamily: '"Manrope Variable", sans-serif' })
document.head.append(Object.assign(document.createElement('style'), { textContent: '*{box-sizing:border-box}h1,h2,p{margin:0}' }))
createRoot(document.getElementById('root')!).render(<App />)
