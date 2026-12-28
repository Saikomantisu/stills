# Components

Import from `'stills'`. Sizes are post pixels. Anything that fills the post sits at its top left, so order in the file is order in depth.

## Frame

| Component | Props |
| --- | --- |
| `Post` | `ground` background colour, `ink` text colour, `style` |
| `At` | `x` `y` `right` `bottom` `w` `h` `z` `style`. Absolute placement. |
| `Handle` | `size`. Avatar and handle. |
| `Mark`, `Lockup` | `height`. Drawn in the current text colour. |

## Type

**`Headline`**: `size`, or `fit` to make the longest line exactly that many pixels wide (break lines with `<br />`). `weight` 200 to 900. `width` 75 condensed to 125 expanded. `tracking` in em, `leading`, `fill` as a colour or gradient, `font`.
The house look is `weight={330..430} width={104..118} tracking={-0.045}`. Text wraps to the width of its `At`.

**`OutlineText`**: hairline letters that fade out downward. Needs `size`, `w`, `h`. `stroke`, `from`, `to`, `fade={[start, end]}` as fractions of `h`. Put it above a `Horizon` so it appears to rise.

Text defaults to Manrope. Plain elements inside `At` with a `style` are fine for details.

## Light

| Component | What it paints | Main props |
| --- | --- | --- |
| `Horizon` | Light over the edge of a planet | `y` crest, `x` 0..1 brightest point, `radius`, `color`, `hot`, `height`, `spread` |
| `Aurora` | Folds of colour | `colors` ground first, `seed`, `scale`, `contrast` |
| `Rays` | Beams from a point | `from={[x, y]}`, `angle` 90 is down, `cone`, `color`, `reach`, `strength`, `seed` |
| `Grain` | Film grain over what is below | `amount`, `size` |
| `Shader` | Anything | `code`, `colors` |

`Rays` paints over what is below it. Fade it out above a device with `style={{ maskImage: 'linear-gradient(#000 25%, transparent 48%)' }}`.

`Shader` is the escape hatch. Define `vec4 paint(vec2 p, vec2 uv)`: `p` is pixels from the top left, `uv` is 0..1. Return linear colour. You get `C[0]` to `C[7]` from `colors`, `res`, `seed`, `hash`, `noise` and `fbm`. Output is dithered, so dark gradients do not band. Use it instead of CSS gradients for large dark areas.

```tsx
<Shader colors={['#02030a', '#1436c9']} code={`vec4 paint(vec2 p, vec2 uv){
  float a = exp(-pow(length((p - vec2(760., 960.)) / 600.), 2.));
  return vec4(C[0] + C[1] * a * .5, 1.);
}`} />
```

## Shape and print

- **`GlowCard`** `w` `h` `radius` `color` `hot` `strength`. Dark glass lit from its edges. Works as a poster-size panel or a pill.
- **`Folder`** `w` `h` `tab` 0..1 `step` `side` `stroke` `line` `fill`. A panel with a tab. Let an object break its edge.
- **`Reeded`** `rib` `strength` `from` `to`. Fluted glass over its children, text included. Leave part of the frame clear so there is something to compare.
- **`Halftone`** `kind` dots, lines or dither, `cell`, `angle`, `ink`, `paper`, `gamma`, `cutline`. Wraps one `<img>`, `Scene` or canvas. A `Scene` with no `set` or `background` is cut out, and `cutline` adds a sticker edge. Cells of 4 to 6 keep a screen readable. Text on that screen must be huge.

Mark text that is only decoration with `data-decor`, and the checker skips it.
