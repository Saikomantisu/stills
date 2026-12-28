# Scenes

`<Scene>` path traces your objects, devices or both on a set, and fills the post. Units are 10 cm. The camera frames the subject for you. To model the subject or the set yourself, read [objects](objects.md).

```tsx
<Scene
  set={{ kind: 'concrete', color: '#7b7f92' }}
  devices={[{ kind: 'laptop', screen: home, rotation: [0, -16, 0] }]}
  camera={{ orbit: [14, 9], fov: 27, fill: 0.95, at: [0.5, 0.66] }}
  lights={[{ at: [-6, 7, 5], power: 1700, color: '#ffd7a6', gobo: 'window', aim: [0.6, 1.1, -2] }]}
  ambient={['#8fa6ff', 0.07]}
/>
```

## Devices

`kind` is `laptop`, `phone` (lies on its back) or `crt` (a 1990s desktop). `screen` is an image. `finish` is silver, graphite, black or beige. `rotation` is in degrees, and Y turns it on the table. `position` moves it. `open` is the lid angle. `glow` brightens the screen; try 1.3 to 1.7 for dark sites. Pass several devices to group them.

## Sets

| `kind` | Looks like | Good with |
| --- | --- | --- |
| `corduroy` | Wide-rib sofa, seat and back | Laptop, low camera, `orbit` elevation 8 to 14 |
| `concrete` | Pitted floor and wall | Hard light with `gobo: 'window'` |
| `studio` | Seamless paper, any colour | Bright posts, `gobo: 'leaves'` or `'blinds'` |
| `mirror` | Dark polished floor in the void | Coloured rim lights, a `background` near black |
| `silk` | Draped cloth, folds around the device | Phone from above, one small side light |
| `bars` | Brushed metal rods | Phone from above, `turn` 30 to 40 |

Leave `set` out for a transparent cutout.

## Camera

- `orbit={[around, above]}` in degrees. Phones want 50 to 65 above. Laptops want 3 to 14.
- `fill` is the share of the frame the subject spans. `at` is where its centre lands, as fractions. For a headline on top use `at={[0.5, 0.64]}`.
- `fov` 24 to 30 looks like a product photo. Above 40 exaggerates.
- `roll` tilts. `fstop` blurs: 2.8 is soft, 8 is slight. `focus` is a point.

Turn the device one way and orbit the other for a three-quarter view. Around 25 to 40 degrees between them keeps the screen readable.

## Light

Each light is a panel: `at`, `aim`, `size`, `color`, `power`. Start with one key light at 300 to 600 power, up and to one side. Add a second at a tenth of that from the other side.

- **Moody:** one key, `ambient` 0.03 to 0.07 in the shadow's colour.
- **Bright:** `ambient` 0.2 to 0.35 white.
- **Rim:** panels behind the device (negative Z), tall and thin, saturated, 400 to 700.
- **Pattern:** `gobo` window, blinds or leaves. Use 900 to 1700 power. The source becomes a pinpoint, so `size` is ignored and glass reflections are off.

If metal looks black, it has nothing to reflect. Add a large weak panel on the camera's side. If the screen looks washed out, move the light off its reflection or set `matte: true`.

Put a gradient over the picture behind white type:
`<At x={0} y={0} w={1080} h={560} style={{ background: 'linear-gradient(rgba(7,9,18,.8), transparent)' }} />`
