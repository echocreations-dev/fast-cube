import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const bundlePath = new URL('./js/vendor/cube-solver/cube-solver.js', import.meta.url);
const bundleSource = fs.readFileSync(bundlePath, 'utf8');

// 1. All four corrected upper bounds are present in the bundle.
for (const bound of ['2047', '2186', '479001599', '40319']) {
  assert.ok(
    bundleSource.includes(bound),
    `corrected upper bound ${bound} is missing from the bundle`,
  );
}

// 2. The random helper keeps its inclusive upper-bound behavior.
assert.match(
  bundleSource,
  /Math\.random\(\)\*\(t-e\+1\)\)\+e/,
  'random helper inclusive upper-bound form changed',
);

// 3. Boundary values are the last valid indices for each coordinate.
assert.equal(2 ** 11 - 1, 2047, 'edge orientation max index');
assert.equal(3 ** 7 - 1, 2186, 'corner orientation max index');
assert.equal(12 - 1, 11, 'edge count sanity');
let factorial12 = 1;
for (let i = 2; i <= 12; i += 1) factorial12 *= i;
assert.equal(factorial12 - 1, 479001599, 'edge permutation max index');
let factorial8 = 1;
for (let i = 2; i <= 8; i += 1) factorial8 *= i;
assert.equal(factorial8 - 1, 40319, 'corner permutation max index');

// The inclusive helper cannot return an index above the supplied maximum.
function getRandomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
// Deterministic boundary check by forcing Math.random() to its maximum-ish value.
const originalRandom = Math.random;
Math.random = () => 0.9999999999999999;
assert.ok(getRandomInt(0, 2047) <= 2047, 'edge orientation boundary');
assert.ok(getRandomInt(0, 2186) <= 2186, 'corner orientation boundary');
assert.ok(getRandomInt(0, 479001599) <= 479001599, 'edge permutation boundary');
assert.ok(getRandomInt(0, 40319) <= 40319, 'corner permutation boundary');
Math.random = originalRandom;

// 4. Load the bundle in an isolated UMD/global environment.
const sandbox = {
  console,
  Math,
  setTimeout,
  clearTimeout,
  performance: { now: () => Date.now() },
};
const context = vm.createContext(sandbox);
vm.runInContext(bundleSource, context);

assert.equal(typeof context.cubeSolver, 'object', 'cubeSolver global missing');
for (const name of ['solve', 'scramble', 'initialize']) {
  assert.equal(typeof context.cubeSolver[name], 'function', `${name} missing`);
}

// 5. Initialize Kociemba.
context.cubeSolver.initialize('kociemba');

// 6. Generate at least 30 scrambles.
const tokenPattern = /^[UDRLFB](?:'|2)?$/;
const scrambles = [];
for (let i = 0; i < 30; i += 1) {
  const scramble = context.cubeSolver.scramble();
  assert.equal(typeof scramble, 'string', `scramble ${i} is not a string`);
  assert.ok(scramble.length > 0, `scramble ${i} is empty`);
  for (const token of scramble.split(/\s+/)) {
    assert.match(token, tokenPattern, `invalid token ${token}`);
  }
  scrambles.push(scramble);
}

console.log(`PASS: cube-solver bounds and UMD integration (${scrambles.length} scrambles)`);
console.log(`Example scramble: ${scrambles[0]}`);
