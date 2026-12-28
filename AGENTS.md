Read [SKILL.md](SKILL.md) before making or changing a post.

- `src/` components, `src/scene/` the 3D renderer, `posts/` one folder per post, `brand/` name, colours and logos.
- After changing `src/` or `scripts/`: `npm run typecheck && npm test`, then draft one post that uses the change. Any edit in `src/scene/` clears the scene cache.
- `out/` and `.cache/` are generated.
