# Stills

Social media posts for coding agents. Describe a post and the agent designs it, renders it, checks it at phone size and hands you PNGs with the code to change them.

<img src="docs/first-light.jpg" width="360" alt="First light, a white crescent over a glowing blue horizon">

Inspired by [Cinetic](https://github.com/Leonxlnx/cinetic), which does this for film.

## Use it

Open this folder in Claude Code, Codex or Cursor and try one of these prompts.

> Make a carousel launching our new site for Oak & Lily. Use the real site.

> Turn this into a post: your contact form is your night shift.

To use it from any folder, run these commands in the repository root.

```sh
mkdir -p ~/.agents/skills ~/.claude/skills
ln -s "$PWD" ~/.agents/skills/stills
ln -s "$PWD" ~/.claude/skills/stills
```

## Run it yourself

Use Node 22 or newer. The renderer runs Chromium with Metal on macOS. The 3D scenes need WebGPU. We tested on an Apple silicon Mac.

```sh
npm install && npx playwright install chromium
npm run dev                                  # live preview of every post
npm run render -- first-light --draft        # draft and phone preview
npm run render -- first-light                # final 2x PNG in out/first-light/
npm run shot -- https://example.com posts/my-post/home.png
```

## How it works

Each post is a React file in `posts/`. The [First light example](posts/first-light/post.tsx) uses type, a crescent drawn in CSS and a shader for the horizon. You can also build 3D scenes with the included laptop, phone and sets or model your own objects. Stills path traces scenes on your GPU. Rendering runs locally without API keys.

`npm run render` also checks each slide for text that is cut off, overlapping, hidden, too small or too low in contrast.

- [SKILL.md](SKILL.md): what the agent follows
- [Objects](references/objects.md): modelling new things
- [Components](references/components.md) and [scenes](references/scenes.md): every prop

## Your brand

Edit `brand/brand.ts` and replace `brand/mark.svg` and `brand/lockup.svg`. Keep client work in a private copy of the repository. Git tracks the posts and brand files by default.

## Credits

[three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer) by Garrett Johnson, [three.js](https://threejs.org), [Open Image Denoise](https://www.openimagedenoise.org) through oidn-webgpu, [Mona Sans](https://github.com/github/mona-sans) and [Manrope](https://github.com/sharanda/manrope).

## Licence

Stills is available under the [MIT licence](LICENSE).
