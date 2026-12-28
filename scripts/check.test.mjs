import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { chromium } from 'playwright'
import { inspect } from './check.mjs'

let browser
before(async () => { browser = await chromium.launch() })
after(() => browser.close())

const check = async (html, height = 1350) => {
  const page = await browser.newPage({ viewport: { width: 1080, height } })
  await page.setContent(`<body style="margin:0"><div data-post style="position:relative;width:1080px;height:${height}px;background:#000;color:#fff;font:600 60px sans-serif">${html}</div>`)
  const found = await page.evaluate(inspect, (await page.screenshot()).toString('base64'))
  await page.close()
  return found.join('\n')
}
const at = (x, y, text, css = '') => `<div style="position:absolute;left:${x}px;top:${y}px;white-space:nowrap;${css}">${text}</div>`

test('a clean slide has no problems', async () => assert.equal(await check(at(80, 80, 'Hello') + at(80, 300, 'World')), ''))
test('finds text off the post', async () => assert.match(await check(at(900, 80, 'Far too long')), /runs off/))
test('finds text near the edge', async () => assert.match(await check(at(10, 80, 'Hello')), /of the edge/))
test('finds tiny text', async () => assert.match(await check(at(80, 80, 'Hello', 'font-size:18px')), /unreadable/))
test('finds overlapping text', async () => assert.match(await check(at(80, 80, 'Hello') + at(120, 100, 'World')), /overlaps "World"/))
test('finds weak contrast', async () => assert.match(await check(at(80, 80, 'Hello', 'color:#444')), /contrast/))
test('finds covered text', async () => assert.match(await check(at(80, 80, 'Hello') + at(60, 60, '', 'width:400px;height:200px;background:#111')), /hidden/))
test('finds text under story controls', async () => assert.match(await check(at(80, 100, 'Hello'), 1920), /story controls/))
test('ignores decoration', async () => assert.equal(await check(`<div data-decor>${at(-50, 80, 'Hello')}</div>`), ''))
