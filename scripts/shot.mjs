// npm run shot -- <url> <file.png> [--phone] [--dark] [--scroll 800] [--click "Accept"]
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium, devices } from 'playwright'

const { values, positionals: [url, file] } = parseArgs({ allowPositionals: true, options: { phone: { type: 'boolean' }, dark: { type: 'boolean' }, scroll: { type: 'string' }, click: { type: 'string' } } })
if (!url || !file) { console.error('Usage: npm run shot -- <url> <file.png> [--phone] [--dark] [--scroll 800] [--click "Accept"]'); process.exit(1) }

const browser = await chromium.launch()
try {
  // Sizes match the display cutouts in src/scene/devices.ts.
  const view = values.phone ? { ...devices['iPhone 15 Pro'], viewport: { width: 393, height: 795 } } : { viewport: { width: 1512, height: 979 }, deviceScaleFactor: 2 }
  const page = await browser.newPage({ ...view, colorScheme: values.dark ? 'dark' : 'light' })
  const res = await page.goto(url, { waitUntil: 'load', timeout: 45000 })
  if (res && !res.ok()) throw new Error(`${url} answered ${res.status()}`)
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {})
  if (values.click) await page.getByText(values.click, { exact: true }).first().evaluate(el => el.click()) // cookie banners, without waking custom cursors
  if (values.scroll) await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), +values.scroll)
  await page.waitForTimeout(2500) // entrance animations
  mkdirSync(dirname(file), { recursive: true })
  const shot = await page.screenshot({ path: values.phone ? undefined : file })
  if (values.phone) {
    // Add a status bar in the page's own top colour, so the camera cutout covers nothing.
    const bar = await browser.newPage({ viewport: { width: 393, height: 854 }, deviceScaleFactor: 3 })
    await bar.setContent(`<body style="margin:0;font:600 17px -apple-system,sans-serif"><div id=b style="height:59px;display:flex;justify-content:space-between;align-items:center;padding:6px 34px 0 48px;box-sizing:border-box"><span>9:41</span><svg width="27" height="13" fill="none" stroke="currentColor"><rect x=".5" y=".5" width="23" height="12" rx="3.8" opacity=".4"/><rect x="2" y="2" width="20" height="9" rx="2.5" fill="currentColor" stroke="none"/><path d="M25.5 4.5v4" stroke-width="1.5" opacity=".5"/></svg></div><img src="data:image/png;base64,${shot.toString('base64')}" width=393 style="display:block">`)
    await bar.evaluate(async () => {
      const img = document.querySelector('img'), c = document.createElement('canvas').getContext('2d')
      await img.decode()
      c.drawImage(img, -8, 0)
      const [r, g, b] = c.getImageData(0, 0, 1, 1).data
      Object.assign(document.querySelector('#b').style, { background: `rgb(${r},${g},${b})`, color: r * 0.3 + g * 0.6 + b * 0.1 > 140 ? '#000' : '#fff' })
    })
    await bar.screenshot({ path: file })
  }
  console.log(file)
} finally { await browser.close() }
