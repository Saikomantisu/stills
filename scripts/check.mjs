// Finds layout mistakes in a rendered slide. Runs inside the page, so it must not use anything from outside.
export async function inspect(png) {
  const post = document.querySelector('[data-post]'), box = post.getBoundingClientRect(), W = box.width, H = box.height
  const img = new Image()
  img.src = `data:image/png;base64,${png}`
  await img.decode()
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d', { willReadFrequently: true })
  c.drawImage(img, 0, 0, W, H)
  const lum = (r, g, b) => [r, g, b].map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0)
  const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)

  const texts = []
  const walk = document.createTreeWalker(post, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) {
    const el = walk.currentNode.parentElement, text = walk.currentNode.data.trim()
    if (!text || el.closest('svg, style, [data-decor]')) continue
    const range = document.createRange()
    range.selectNodeContents(walk.currentNode)
    const style = getComputedStyle(el), size = parseFloat(style.fontSize)
    // One box per line, trimmed from line height down to the letters.
    for (const r of range.getClientRects()) {
      const mid = r.top + r.height / 2 - box.top
      texts.push({ el, text: text.length > 32 ? `${text.slice(0, 32)}…` : text, size, color: style.color, x: r.left - box.left, right: r.right - box.left, y: mid - size * 0.36, bottom: mid + size * 0.36 })
    }
  }
  const problems = new Set(), say = (t, m) => problems.add(`"${t.text}" ${m}`)
  const edge = W * 0.037, min = Math.ceil((9.5 * W) / 390)
  for (const t of texts) {
    if (t.x < -1 || t.y < -1 || t.right > W + 1 || t.bottom > H + 1) say(t, 'runs off the post.')
    else if (Math.min(t.x, t.y, W - t.right, H - t.bottom) < edge) say(t, `sits within ${Math.round(edge)}px of the edge.`)
    if (t.size < min) say(t, `is ${Math.round(t.size)}px. Below ${min}px it is unreadable on a phone.`)
    if (H / W > 1.7 && (t.y < 250 || t.bottom > H - 340)) say(t, 'is under the story controls. Keep text between 250px from the top and 340px from the bottom.')

    const x = Math.max(0, t.x | 0), y = Math.max(0, t.y | 0), w = Math.min(W, t.right) - x | 0, h = Math.min(H, t.bottom) - y | 0
    const ink = t.color.match(/[\d.]+/g)?.map(Number)
    if (w < 4 || h < 4 || !ink || ink[3] === 0) continue // gradient text has no single colour to measure
    const d = c.getImageData(x, y, w, h).data, own = lum(...ink), behind = []
    for (let i = 0; i < d.length; i += 4) if (Math.hypot(d[i] - ink[0], d[i + 1] - ink[1], d[i + 2] - ink[2]) > 60) behind.push(ratio(own, lum(d[i], d[i + 1], d[i + 2])))
    const cover = 1 - behind.length / (d.length / 4)
    behind.sort((a, b) => a - b)
    const seen = behind[Math.floor(behind.length * 0.3)] ?? 1, need = t.size >= 60 ? 3 : 4.5
    if (cover < 0.04) say(t, 'is hidden behind something.')
    else if (cover > 0.7 || seen < need) say(t, `has contrast ${cover > 0.7 ? 'near 1' : seen.toFixed(1)}. It needs ${need}.`)
  }
  for (const [i, a] of texts.entries()) for (const b of texts.slice(i + 1)) {
    if (a.el === b.el || Math.min(a.right, b.right) - Math.max(a.x, b.x) < 2 || Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y) < 2) continue
    say(a, `overlaps "${b.text}".`)
  }
  return [...problems]
}
