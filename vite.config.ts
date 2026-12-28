import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const root = import.meta.dirname

/** Keeps finished 3D pictures on disk. A change to src/scene starts a fresh set. */
const sceneCache = (): Plugin => ({
  name: 'scene-cache',
  configureServer(server) {
    const dir = resolve(root, '.cache')
    mkdirSync(dir, { recursive: true })
    server.middlewares.use('/__scene/', (req, res) => {
      const key = req.url!.slice(1)
      if (!/^[a-f0-9]{64}$/.test(key)) { res.statusCode = 400; return void res.end() }
      const code = createHash('sha256').update(key)
      for (const f of readdirSync(resolve(root, 'src/scene')).sort()) if (f.endsWith('.ts')) code.update(readFileSync(resolve(root, 'src/scene', f)))
      const file = resolve(dir, `${code.digest('hex')}.png`)
      if (req.method === 'PUT') {
        const parts: Buffer[] = []
        req.on('data', d => parts.push(d)).on('end', () => { writeFileSync(file, Buffer.concat(parts)); res.end() })
      } else if (existsSync(file)) {
        res.setHeader('content-type', 'image/png')
        res.end(readFileSync(file))
      } else { res.statusCode = 204; res.end() }
    })
  },
})

export default defineConfig({
  plugins: [react(), sceneCache()],
  assetsInclude: ['**/*.tza'],
  resolve: { alias: { 'stills/3d': resolve(root, 'src/scene/kit.ts'), stills: resolve(root, 'src/index.ts') } },
  optimizeDeps: { include: ['react', 'react-dom/client', 'three/webgpu', 'three/tsl', 'three-gpu-pathtracer', 'three-gpu-pathtracer/webgpu', 'oidn-webgpu', 'three/addons/utils/BufferGeometryUtils.js', 'three/addons/geometries/RoundedBoxGeometry.js', 'three/addons/loaders/SVGLoader.js'] },
  server: { watch: { ignored: ['**/out/**', '**/.cache/**'] } },
})
