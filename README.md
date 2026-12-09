# fast-cube — Rubik's CFOP Academy

A 3D Rubik's Cube trainer with the CFOP, Beginner (LBL) and Roux curricula.
The app is plain HTML, CSS and JavaScript (ES modules). It has no build step.
Three.js, OrbitControls, Tailwind and the fonts come from CDNs.

## Run locally

```bash
python3 -m http.server 3000
```

Then open `http://localhost:3000`.

A local server is needed because the JavaScript uses ES modules. Opening
`index.html` from the file system does not work.

## Project layout

```
index.html                 page markup (same design as the first version)
css/
  tokens.css               colors, reset, holographic backdrop
  layout.css               page frame and 3-column workspace
  navbar.css               top bar
  sidebar.css              left column: curriculum stages
  stage.css                center column: 3D viewport
  hud.css                  floating step-by-step solver card
  panel.css                right column: algorithm library and logs
  controls.css             bottom notation strip, action bar, toast
  responsive.css           tablet and phone breakpoints
js/
  main.js                  start point: DOM listeners, events, init
  config/
    faces.js               face colors and axes
    curricula.js           CFOP, LBL and Roux stages
    algorithms.js          algorithm drill library
    speed.js               animation timings
  core/
    state.js               shared application state
    dom.js                 element lookups
    bus.js                 small event bus between engine and UI
    storage.js             settings and solve logs saved in the browser
    notation.js            move names, parser, notation compressor
    solver.js              stage detector and reverse-path solution
    turns.js               layer rotation engine and move queue
  scene/
    stage.js               Three.js scene, camera, renderer, lights
    cube.js                the 27 cubies
    guide.js               ring that shows the next turn
    loop.js                render loop and resize handling
  ui/
    sidebar.js             curriculum cards
    hud.js                 smart step suggestions
    algorithms.js          algorithm cards
    logs.js                live session and solve logs
    render.js              status pills and button states
    autorotate.js          auto-rotate toggle
  interaction/
    pointer.js             3D raycast swipes
vercel.json                Vercel static config
```

## Deploy: Vercel

1. Import the GitHub repository `echocreations-dev/fast-cube` in Vercel.
2. Framework preset: **Other**. Build command: none. Output directory: `.`
3. Deploy. `vercel.json` already sets the static output.

Command line option:

```bash
npx vercel --prod
```

## Deploy: Cloudflare Pages

1. In the Cloudflare dashboard open **Workers & Pages → Create → Pages →
   Connect to Git** and pick the repository.
2. Build command: none. Build output directory: `/`.
3. Save and deploy.

Command line option:

```bash
npx wrangler pages deploy . --project-name fast-cube
```

## Next step: Supabase

The app has no backend yet. Method, speed, auto-rotate and the solve log are
saved in the browser with `localStorage` (`js/core/storage.js`), so they stay
after a refresh on the same device. When the training accounts, saved solves
and leaderboards are added, the Supabase client and the data calls go into a
new `js/data/` folder. The UI files stay as they are.
