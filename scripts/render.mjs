// npm run render -- <post> [--slide 2] [--draft]
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { inspect } from './check.mjs'

const { values, positionals: [slug] } = parseArgs({ allowPositionals: true, options: { slide: { type: 'string' }, draft: { type: 'boolean' } } })
if (!slug) { console.error('Usage: npm run render -- <post> [--slide 2] [--draft]'); process.exit(1) }
if (!existsSync(`posts/${slug}/post.tsx`)) { console.error(`There is no posts/${slug}/post.tsx`); process.exit(1) }

const server = await createServer({ logLevel: 'error', server: { port: 0, hmr: false } })
await server.listen()
const base = `http://localhost:${server.httpServer.address().port}`
const browser = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu'] })
let failed = false
try {
  const page = await browser.newPage({ deviceScaleFactor: values.draft ? 1 : 2 })
  page.on('console', m => { if (m.type() === 'error') console.error('  page:', m.text()) })
  page.on('pageerror', e => { failed = true; console.error('  page:', e.message) })
  await page.goto(`${base}/?post=${slug}&slide=-1`).catch(() => {})
  const { slides, size: [width, height] } = await (await page.waitForFunction(() => window.__post, null, { timeout: 60000 })).jsonValue()
  if (values.slide && !(+values.slide >= 1 && +values.slide <= slides)) throw new Error(`${slug} has ${slides} slide(s), so --slide ${values.slide} does not exist.`)
  await page.setViewportSize({ width, height })
  const dir = `out/${slug}`
  mkdirSync(dir, { recursive: true })
  const made = []
  for (let i = 0; i < slides; i++) {
    if (values.slide && +values.slide !== i + 1) continue
    const t = Date.now()
    await page.goto(`${base}/?post=${slug}&slide=${i}${values.draft ? '' : '&final'}`)
    await page.waitForSelector('[data-post]')
    await page.evaluate(() => document.fonts.ready)
    await page.waitForFunction(() => window.__stills.pending.size === 0 && [...document.images].every(x => x.complete), null, { timeout: 1200000, polling: 200 })
    for (const e of await page.evaluate(() => window.__stills.errors)) { failed = true; console.error('  error:', e) }
    const file = `${dir}/${i + 1}${values.draft ? '-draft' : ''}.png`
    const shot = await page.screenshot()
    writeFileSync(file, shot)
    made.push(shot)
    console.log(`${file}  ${((Date.now() - t) / 1000).toFixed(1)}s`)
    for (const p of await page.evaluate(inspect, shot.toString('base64'))) console.log(`  check: ${p}`)
  }
  // How the post looks in the feed on a phone, and cropped to 3:4 in the profile grid.
  const pics = made.map(b => `data:image/png;base64,${b.toString('base64')}`), sheet = await browser.newPage({ viewport: { width: made.length * 414 + 24, height: 400 }, deviceScaleFactor: 1.5 })
  await sheet.setContent(`<body style="margin:0;padding:24px;background:#0c0f14;display:flex;gap:24px;align-items:start;width:max-content">${pics.map((p, i) => `<div><img src="${p}" width=390 style="display:block">${i ? '' : `<img src="${p}" style="display:block;margin-top:24px;width:130px;height:173px;object-fit:cover">`}</div>`).join('')}`)
  await sheet.evaluate(() => Promise.all([...document.images].map(i => i.decode())))
  if (!values.slide) { await sheet.screenshot({ path: `${dir}/phone.png`, fullPage: true }); console.log(`${dir}/phone.png`) }
} finally {
  await browser.close()
  await server.close()
}
process.exit(failed ? 1 : 0)
