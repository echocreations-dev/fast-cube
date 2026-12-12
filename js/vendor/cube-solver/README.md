# cube-solver (vendored, corrected build)

This directory contains a locally corrected, vendored copy of the
`torjusti/cube-solver` UMD bundle used by Fast Cube.

## Origin

- Original repository: https://github.com/torjusti/cube-solver
- Branch: master
- Commit: e1321181af604477229dd5730a4e7e9ae18b1bd2
- Upstream version: 2.4.1
- License: MIT
- Copyright: Copyright (c) 2017 - 2023 Torjus Iveland

The full original MIT license is preserved in `LICENSE`.

## Corrections

This is a locally corrected vendored build, not the untouched upstream
artifact. Only the following four random bounds in the 3x3 random-state
generator (`src/scramblers/3x3.js`) were changed. The random integer
helper's inclusive upper-bound behavior was not changed, and no other
algorithm, solver, notation, or API behavior was changed.

| Purpose | Incorrect range | Corrected range |
| --- | --- | --- |
| Edge orientation | 0-2048 | 0-2047 |
| Corner orientation | 0-2187 | 0-2186 |
| Edge permutation | 0-479001600 | 0-479001599 |
| Corner permutation | 0-40320 | 0-40319 |

## Build

- Build method: upstream project's existing Rollup configuration (`rollup.config.js`).
- Build command: `npm run build` (runs `rollup -c`).
- Build environment:
  - Node.js v24.22.1
  - npm 11.19.1
  - rollup 3.29.1
  - @rollup/plugin-babel 6.0.3
  - @rollup/plugin-terser 0.4.3
- Build input: `src/index.js`
- Output format: UMD
- Global name: `cubeSolver`

## Bundle

- Filename: `cube-solver.js`
- Size: 13509 bytes
- SHA-256: 155e2c3726ce3c86bf48d487dbea3d48da139b7125d3f3b223ee17fcc3c0ff31

## Public API

The bundle exposes `cubeSolver` with `solve`, `scramble`, and `initialize`.
`initialize('kociemba')` must be called before solving or scrambling.

This corrected bundle is vendored only. It is not yet connected to the
Fast Cube application runtime.
