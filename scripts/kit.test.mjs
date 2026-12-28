import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({ logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] } })
after(() => server.close())
const { THREE, fingerprint, mesh, skin, validate } = await server.ssrLoadModule('/src/scene/kit.ts')
const box = ({ w = 1, x = 0, color = '#a00', rough = 0.5, shade = 1 } = {}) =>
  mesh(new THREE.BoxGeometry(w, 1, 1), new THREE.MeshPhysicalMaterial({ ...skin(color, 8, () => ({ shade, rough })), sheen: 0.1 }), [x, 0, 0])

test('the same object keeps its cached picture', async () => {
  assert.equal(await fingerprint([box()]), await fingerprint([box()]))
})
test('any visible change makes a new picture', async () => {
  const base = await fingerprint([box()])
  for (const change of [{ w: 2 }, { x: 1 }, { color: '#0a0' }, { rough: 0.9 }, { shade: 0.5 }]) assert.notEqual(await fingerprint([box(change)]), base, JSON.stringify(change))
  const glossy = box(); glossy.material.clearcoat = 1
  assert.notEqual(await fingerprint([glossy]), base)
})
test('things the renderer cannot draw stop with a reason', () => {
  assert.throws(() => validate(new THREE.Line(new THREE.BufferGeometry())), /cannot draw a Line/)
  assert.throws(() => validate(mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())), /MeshPhysicalMaterial/)
  assert.throws(() => validate(mesh(new THREE.BoxGeometry(NaN), new THREE.MeshPhysicalMaterial())), /NaN/)
  validate(box())
})
