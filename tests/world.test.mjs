import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, parse, presets, size } from '../src/terrain.js';
for (const land of Object.keys(presets)) {
  test(land + ' is repeatable and contains both land and water', () => {
    const options = parse('#land=' + land);
    const world = generate(options);
    assert.deepEqual(world, generate(parse('#' + new URLSearchParams(options))));
    assert.ok(world.dry > 0 && world.dry < size ** 2);
    assert.equal(world.grid.length, size ** 2);
    assert.ok(world.grid.every((b) => Number.isInteger(b.height) && b.height >= 2 && b.height <= 55));
    const empty = generate({ ...options, trees: 0 });
    assert.ok(empty.grid.every((b) => !b.tree));
    assert.ok(world.grid.every((b, i) => b.height === empty.grid[i].height));
    assert.ok(generate({ ...options, water: 19 }).dry <= world.dry);
    const different = generate({ ...options, seed: 1234 });
    assert.ok(different.grid.some((b, i) => b.height !== world.grid[i].height));
  });
}
test('rejects invalid URL values and accepts zero', () => {
  assert.deepEqual(parse('#land=__proto__&seed=2.3&water=30&trees=nan&relief=-1'), parse(''));
  assert.equal(parse('#seed=0&trees=0').seed, 0);
  assert.equal(parse('#seed=0&trees=0').trees, 0);
});
