# Model your own objects

`make` is a function that returns any three.js object. It gets the same light, shadows, reflections and framing as the built-in devices. Units are 10 cm, Y is up, and the camera starts on the positive Z side.

```tsx
import { Post, Scene } from 'stills'
import { RoundedBoxGeometry, THREE, fbm, mesh, paint, skin } from 'stills/3d'

const label = (to: string) => paint(1200, 800, c => {
  c.fillStyle = '#f6f3ea'; c.fillRect(0, 0, 1200, 800)
  c.fillStyle = '#111'; c.font = '700 150px "Mona Sans Variable"'; c.fillText(to, 70, 220)
})
const parcel = (to: string) => {
  const g = new THREE.Group()
  const card = new THREE.MeshPhysicalMaterial(skin('#b98a58', 512, (u, v) => ({ shade: 1 + 0.1 * fbm(u * 40, v * 40), rough: 0.85 })))
  g.add(mesh(new RoundedBoxGeometry(2.6, 1.6, 2, 4, 0.03), card, [0, 0.8, 0]))
  g.add(mesh(new THREE.PlaneGeometry(1.2, 0.8), new THREE.MeshPhysicalMaterial({ map: label(to), roughness: 0.5 }), [0.55, 0.8, 1.003]))
  return g
}

<Scene make={() => parcel('Kandy')} set={{ kind: 'studio', color: '#c9d3e8' }} camera={{ orbit: [24, 18], fill: 0.7 }} />
```

`make` and `devices` work together, so a phone can lie next to your object. Put long models in their own file, such as `posts/<slug>/parcel.ts`.

## Your own set

`set` also takes a function. It gets the box your subject fills, and the camera does not frame what it returns. Use it for floors, walls, scattered things and anything out of frame that should cast a shadow. `buildSet({ kind: 'studio' }, around)` returns a built-in set to add to.

```tsx
set={around => mesh(surface(200, 200, (u, v) => [(u - 0.5) * 24, around.min.y, (v - 0.5) * 24]), sand)}
```

## What `stills/3d` gives you

| Name | Use |
| --- | --- |
| `THREE` | All of three.js: `LatheGeometry` for bowls and bottles, `TubeGeometry` for wire and rope, `ExtrudeGeometry` for cut shapes, `InstancedMesh` for hundreds of copies |
| `mesh(geometry, material, position, degrees)` | A mesh in one line |
| `paint(w, h, ctx => {})` | Any texture, drawn with the 2D canvas API. Print, labels, stamps, wood, pages. Add `true` for bump, roughness and alpha maps |
| `picture(url)` | An imported image as a texture. It is async, so `make` can be `async` |
| `skin(color, size, (u, v) => ({ shade, rough }))` | Colour and roughness that vary across a surface |
| `cloth(color, sheen, roughness, scale)` | Woven cloth |
| `surface(nu, nv, (u, v) => [x, y, z])` | A curved sheet: folded paper, waves, hills, fabric |
| `plate`, `slab`, `RoundedBoxGeometry` | Flat and boxy things with soft edges |
| `SVGLoader` | Logos and icons as shapes to extrude. SVG has Y down, so scale Y by -1 and use `side: THREE.DoubleSide` |
| `fbm`, `noise2` | Repeatable noise |
| `buildDevice`, `buildSet` | The built-in devices and sets, to place inside your own group |

## Make it look real

- **Soften every edge.** Real things have a bevel that catches light. A sharp box looks fake.
- **Give paper thickness and a curve.** 0.01 to 0.03 is enough. Never leave a sheet perfectly flat.
- **Vary the surface.** Use `skin`, `paint` or a `bumpMap`. One flat colour looks like plastic.
- **Use real sizes and proportions.** Look up the dimensions if you are not sure.
- **Add the detail people recognise it by:** the perforation, the stitching, the staple.
- **Let things touch.** Rest objects on the surface or each other, slightly turned.
- **Model only what the camera sees.** Put the detail there.

Build the silhouette first and draft it. Add materials when the shape reads, then small details.

## Limits

- Use `MeshPhysicalMaterial` or `MeshStandardMaterial`. Glass is `transmission: 1` with a `thickness`. Light comes from `emissive`. Node materials, lines, points and sprites stop with an error.
- Holes come from `alphaMap` with `alphaTest: 0.5`.
- Use `noise2` in place of `Math.random`, or every render is different and nothing is cached.
- For a sheet seen from both sides, set `side: THREE.DoubleSide`.
- System fonts work in `paint`. They tie the post to that computer.
