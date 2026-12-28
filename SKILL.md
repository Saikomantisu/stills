---
name: stills
description: Design and render original social media posts, carousels and stories as finished PNGs. Models and path traces any object in code, from a parcel to a laptop with a real screen, on real-looking sets. Also halftone, fluted glass, planet-edge light and expressive type. Use for launch posts, client work, announcements, tips, greetings and any request for a cool-looking post.
license: MIT
---

# Stills

Deliver finished PNGs and the code that made them. Every post is one React file. The components are examples and raw material, not a menu. If the picture needs something that does not exist here, build it. You can model any object in 3D, paint any texture and write any shader.

The workspace is the folder this file is in, with symlinks resolved. Run every command there. If `node_modules` is missing, run `npm install && npx playwright install chromium`.

## Make a post

1. **Find the point.** Write one sentence the viewer should remember. Take facts from the brief, the product or the site. Never invent numbers, awards, quotes, prices or client claims.
2. **Think of three pictures** before you open `references/` or `posts/`. Write one line for each, as if you had a photographer, a prop maker and a printer. What object, shape, place or moment belongs to this subject and nobody else? An idea may use something this kit does not have. If it works for any company, replace it. A slow site is a 1990s computer still loading.
3. **Pick the clearest one.** If two are equally strong, take the simpler picture. For a client site launch, start from the house look below. Then look at the last few posts in `posts/` and make sure yours has a different subject, set, colour and layout.
4. **Capture real screens** when a site or app is in the picture: `npm run shot -- <url> posts/<slug>/home.png`. Add `--phone` for a phone screen, `--click "Accept"` to close a cookie banner, `--scroll 800` for further down. Look at the capture before you use it. Never show private data.
5. **Write** `posts/<slug>/post.tsx`. Now read the references you need: [objects](references/objects.md) to model your own things, [scenes](references/scenes.md) for sets, light and camera, [components](references/components.md) for type, light effects and print.
6. **Draft:** `npm run render -- <slug> --draft`. It takes seconds. Add `--slide 2` to redo one slide.
7. **Look at the drafts.** Open each PNG, then `out/<slug>/phone.png`, which shows feed size and the profile grid crop. Fix every `check:` line, or say why it is intended. Then judge what the checker cannot see, using the list below. Expect two or three rounds, and more for an object you modelled. If it still looks wrong after five, simplify the object or take your second idea.
8. **Finish:** `npm run render -- <slug>`. This gives 2x PNGs. Each new 3D scene takes about a minute, then comes from the cache. Look at the final files too.
9. **Write** `posts/<slug>/caption.md`: a first line that works before "more", the useful detail, one action, up to five hashtags, and alt text for each slide.

Show the user the PNGs first, then the caption.

## The file

```tsx
import { At, Headline, Horizon, Lockup, Post, type Size } from 'stills'

export const size: Size = 'portrait' // portrait 1080x1350, tall 1080x1440, square, story, wide, link

const Cover = () => (
  <Post ground="#000">
    <Horizon y={860} />
    <At x={72} y={72}><Lockup height={74} /></At>
    <At x={72} y={980}><Headline size={110}>One clear line.</Headline></At>
  </Post>
)
export default [Cover] // one component per slide
```

Place things with `At` and plain CSS. Units are post pixels. Import images from the post's own folder.

## Art direction

- **One subject.** One object, number or word owns the frame. Everything else is small.
- **Keep it simple.** One object, a plain ground and one big shape beat a detailed scene. Build a custom object when it makes the picture clearer, not to fill the frame.
- **Two sizes of type.** A headline of 90 to 200px and details of 27 to 34px. Nothing between, nothing below 27. Keep the headline under eight words.
- **A real margin.** 72px, held by every small element. Large type and objects may break it on purpose.
- **Dark is not the default.** Pick the ground from the subject.
- **Colour comes from the light.** Two hues at most, often one light hue against a neutral. Take one from the client's brand.
- **Depth.** Let something overlap: an object breaking a frame, type rising behind a horizon.
- **Texture.** Add `Grain` at 0.08 to 0.14 over smooth gradients.
- **Quiet branding.** One mark or handle per slide.

Skip centred stacks of badge, title, subtitle and button. Skip emoji, fake UI, stock phrases, rows of icon cards and gradient blobs with nothing in them.

**Client site launches.** The house look is the real site on a laptop or phone, a plain ground, and one big flat shape or letter taken from the client's logo or subject. Keep the headline short and leave empty space. Every slide may show a device. Change the shape, colour, angle or screen between slides. Leave this look only when the brief asks for something else.

**Carousels.** Slide 1 makes a promise that needs slide 2. Each slide says one thing with its own picture. One idea runs through all of them. Keep the headline position and the footer fixed, so swiping feels like one piece. End on the result or the action.

**Stories.** Keep text between 250px from the top and 340px from the bottom.

## Before you call it done

- Does the picture still work with the text hidden?
- At 390px wide, can you read everything in two seconds?
- Is any object cut off by accident, or touching text?
- Is the screen content sharp, real and free of cookie banners and cursors?
- Does every object cast a shadow where it meets the surface?
- Can someone name each object you modelled within a second, at phone size?
- Would someone recognise the subject without the logo?

## What you build

New objects, textures and shaders live in the post's own folder. Move one to `src/` only when a second post needs it. Fix the kit if it blocks a good idea, and tell the user what you changed.

Modelling in code suits things with clear shapes: paper, packaging, tools, signs, furniture, buildings, food with simple forms. It cannot do convincing people, animals or messy nature. For those, use a photo the user owns, or choose another idea.

To rebrand everything, edit `brand/brand.ts`, `brand/mark.svg` and `brand/lockup.svg`. SVGs should use `currentColor`.
