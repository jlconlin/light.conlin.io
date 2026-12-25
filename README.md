# The long way to your eye

An interactive journey that follows light from the core of the Sun to a human eye, in thirteen live scenes. Each chapter has controls to play with, an experiment to solve and the physical law at work. It runs at [light.conlin.io](https://light.conlin.io).

![The aurora chapter](docs/aurora.jpg)

Every picture is computed in the browser from the physics it explains. There are no photographs, no libraries and no build step, just WebGL2 and plain JavaScript. The only outside request is for Google Fonts, and solved experiments are remembered in the visitor's own browser.

## Run it locally

Open `site/index.html` in a browser that supports WebGL2.

## What's here

- `site/` is the whole website, exactly as it is deployed.
- `site/js/physics.js`, `air.js` and `aurorae.js` hold the shared physics.
- `site/js/engine.js` is the renderer, `app.js` the interface and guided tour, and `sound.js` the sound.
- `site/js/ch/` has one file per chapter. Chapters appear in the order `site/index.html` loads them.
- `test/` has the physics tests, plus checks that run inside the page.
- `tools/` has the headless Chrome helpers (macOS, with Chrome in its usual place).
- `wrangler.jsonc` is the Cloudflare configuration.

## Test it

Run everything from the top folder. The physics tests need only Node:

```bash
node --test test/physics.test.mjs
```

This checks that every experiment starts unsolved and that its intended answer solves it:

```bash
node tools/shot.mjs /tmp/light.png --js "$(cat test/quests.js)"
```

`test/tour.js` (plays the whole journey at high speed) and `tools/perf.js` (frame rate per chapter) run the same way. `test/halo.js` needs `--hash halo` as well.

## Deploy it

The site is a Cloudflare Worker named `light` that only serves static files. Pushing to GitHub does not deploy it. To publish changes, sign in to Cloudflare once with `npx wrangler login`, then run:

```bash
npx wrangler deploy
```

## Known limits

- It has been checked in Chrome on a Mac, but not yet in Safari, in Firefox or on a real phone.
- The electron-depth coefficients and the solar wind to Kp formula in the aurora chapter were written from memory and not checked against the original papers. The first accounts for 93–104% of the energy put in; the second has no such check.

## License

[MIT](LICENSE)
