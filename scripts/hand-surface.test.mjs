import test from 'node:test';
import assert from 'node:assert/strict';
import { projectSurface } from '../client/src/nail-design-studio/handSurface.js';

test('projected hand tiles preserve alpha, overhangs and matte finish', t => {
  const original = globalThis.document;
  t.after(() => {
    if (original === undefined) delete globalThis.document;
    else globalThis.document = original;
  });
  const image = (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) });
  globalThis.document = {
    createElement: () => ({
      getContext() {
        return { createImageData: image, putImageData: output => { this.output = output; } };
      },
    }),
  };
  const source = image(120, 240);
  const bed = { cx: 60, top: 10, width: 50, height: 210 };
  const bounds = { x1: 22, x2: 99, y1: 10, y2: 233 };
  for (let y = 10; y < 220; y++)
    for (let x = 35; x < 85; x++) source.data.set([120, 85, 90, 110], 4 * (120 * y + x));
  // Opaque stones beyond both sidewalls and below the square tip.
  for (const x of [22, 92])
    for (let y = 226; y <= 233; y++)
      for (let i = 0; i < 8; i++) source.data.set([40, 220, 90, 255], 4 * (120 * y + x + i));
  const before = source.data.slice();
  const matte = projectSurface(source, bed, bounds, 1, true);
  const glossy = projectSurface(source, bed, bounds, 1, false);
  assert.deepEqual(source.data, before);
  const a = matte.tile.output, b = glossy.tile.output;
  const stones = new Set();
  let brighter = 0;
  for (let j = 0; j < a.data.length; j += 4) {
    assert.equal(a.data[j + 3], b.data[j + 3]);
    if (a.data[j + 3] === 255) {
      const x = (j / 4) % a.width;
      assert.ok(x >= matte.x1 && x < matte.x1 + matte.w);
      stones.add(x < matte.bed.cx ? 'left' : 'right');
    }
    if (b.data[j] > a.data[j] + 10) brighter++;
  }
  assert.equal(stones.size, 2);
  assert.ok(brighter > 50);
  assert.equal(a.data[4 * (a.width * (matte.bed.top + 100) + matte.bed.cx) + 3], 110);
});

import { drawHand, widths } from '../client/src/nail-design-studio/hand.js';
import { models } from '../client/src/nail-design-studio/handModels.js';

test('short and long extensions follow the same five bed axes at every width', () => {
  for (const model of Object.values(models)) {
    const expected = model.anchors?.map(a => a[3]) ?? [-57, 10, 19, 26, 31];
    for (const width of Object.keys(widths)) {
      for (const height of [100, 450]) {
        const tiles = expected.map(() => ({
          tile: {}, bed: { cx: 50, top: 0, width: 100, height },
          x1: 0, y1: 0, w: 100, h: height,
        }));
        const angles = [];
        const colorPasses = [];
        const ctx = {
          scale() {}, save() {}, restore() {}, transform() {},
          translate(x) { this.at = x; },
          rotate(angle) { if (this.at >= 0) angles.push(Math.round(angle * 180 / Math.PI)); },
          drawImage(image) { if (image && this.at >= 0) colorPasses.push(image); },
        };
        drawHand({ getContext: () => ctx }, null, tiles, width, null, model.anchors);
        assert.deepEqual(colorPasses, tiles.map(t => t.tile));
        assert.deepEqual(angles, expected);
      }
    }
  }
});
