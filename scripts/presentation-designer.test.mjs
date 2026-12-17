// Run with Node 22.7+ using node --test scripts/presentation-designer.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  arrange, arrangements, changePose, dimensions, drawPresentation, hitTest,
  initialPresentation, layoutKey, middle, positions, readTemplates, templateSettings,
} from '../client/src/nail-design-studio/presentation.js';

function render(state, options) {
  const tiles = [], art = {}, logo = {};
  let outlines = 0;
  const ctx = new Proxy({
    drawImage(image, ...args) { if (image === art) tiles.push(args.slice(0,4)); },
    strokeRect() { outlines++; },
  }, { get: (obj, key) => obj[key] ?? (() => {}) });
  const canvas = { getContext: () => ctx };
  drawPresentation(canvas, art, logo, state, options);
  return { tiles, outlines, width: canvas.width, height: canvas.height };
}

test('all presets keep exactly ten independent source tiles in the correct order', () => {
  const fingerprints = new Set();
  for (const layout of arrangements.keys()) {
    const state = { ...initialPresentation(), ...arrange(layout) };
    const poses = positions(state);
    fingerprints.add(JSON.stringify(poses));
    poses.forEach((p, i) => assert.equal(hitTest(state, p.x, p.y), i));
    const expected = poses.map((_, i) => [480 * (i % 5), i < 5 ? 0 : 960, 480, 960]);
    for (const format of Object.keys(dimensions)) {
      const output = render({ ...state, format });
      assert.deepEqual(output.tiles, expected);
      assert.equal(output.outlines, 0);
      assert.equal(output.width, 2400);
      assert.equal(output.height, dimensions[format] * 2.5);
    }
    assert.equal(render(state, { selected: 1 }).outlines, 1);
  }
  assert.equal(fingerprints.size, 8);
});

test('any finger can be spotlighted without duplicating it', () => {
  for (let i = 0; i < 10; i++) {
    const state = { ...initialPresentation(), ...arrange(7, i) };
    assert.equal(hitTest(state, -253, 0), i);
    assert.equal(positions(state).filter(p => p.size === 340).length, 1);
  }
});

test('drag, scaling and rotation stay within the printable area even at extreme spacing', () => {
  for (const format of Object.keys(dimensions)) {
    for (const spacing of [65,100,140]) {
      for (let angle = -180; angle <= 180; angle += 5) {
        for (const side of [-1,1]) {
          const state = { ...initialPresentation(), format, spacing };
          const next = changePose(state, 0, { x: 1500 * side, y: 1500 * side, size: 370, angle });
          const p = positions(next)[0], a = angle * Math.PI / 180;
          for (const dx of [-92.5,92.5]) for (const dy of [-185,185]) {
            const x = p.x + dx * Math.cos(a) - dy * Math.sin(a);
            const y = middle(state) + p.y + dx * Math.sin(a) + dy * Math.cos(a);
            assert.ok(Math.abs(x) <= 461.001 && y >= 91.999 && y <= dimensions[format] - 81.999);
          }
          assert.deepEqual(state.poses, initialPresentation().poses);
        }
      }
    }
  }
});

test('saved layouts contain only validated presentation settings', () => {
  const state = changePose(initialPresentation(), 4, { size: 251, angle: 52 });
  const saved = templateSettings({ ...state, client: 'secret', image: 'pixels', artist: 'private' });
  assert.deepEqual(saved, state);
  assert.equal(templateSettings({ ...state, poses: [] }), null);
  assert.equal(templateSettings({ ...state, background: 'url(anything)' }), null);
  const storage = { getItem: () => JSON.stringify([{ name: 'Pearl', settings: saved }]) };
  assert.deepEqual(readTemplates(storage)[0].settings, state);
  assert.throws(() => readTemplates({ getItem: () => 'invalid' }));
});

test('single nail uses the only source tile and a separate template collection', () => {
  const single = changePose(initialPresentation(true), 0, { angle: 25, x: -62 });
  single.transparent = true;
  assert.deepEqual(render(single).tiles, [[0, 0, 480, 960]]);
  assert.equal(hitTest(single, -62, 0), 0);
  assert.equal(templateSettings(single), null);
  assert.equal(templateSettings(initialPresentation(), true), null);
  assert.deepEqual(templateSettings(single, true), single);
  assert.notEqual(layoutKey(true), layoutKey(false));
});

test('previous full-set templates retain their original colors and opaque background', () => {
  const old = { ...initialPresentation(), ...arrange(6), background: '#123456' };
  delete old.transparent;
  const storage = { getItem: key => key === 'anitaset.presentation.templates.v1'
    ? JSON.stringify([{ name: 'My set', settings: old }]) : null };
  assert.deepEqual(readTemplates(storage)[0].settings, { ...old, transparent: false });
  assert.deepEqual(readTemplates(storage, true), []);
});

test('caption and stamp sizes round-trip and older layouts use the new defaults', () => {
  const state = { ...initialPresentation(), titleSize: 122, artistSize: 131, logoSize: 94 };
  assert.deepEqual(templateSettings(state), state);
  const old = { ...state };
  for (const key of ['titleSize', 'artistSize', 'logoSize']) delete old[key];
  assert.deepEqual(templateSettings(old), initialPresentation());
  assert.equal(templateSettings({ ...state, logoSize: 0 }).logoSize, 80);
  assert.equal(templateSettings({ ...state, artistSize: Infinity }).artistSize, 100);
});

test('the stamp sits behind artwork, transparent exports omit it and caption sizes are independent', () => {
  const art = {}, logo = { width: 2000, height: 2000 }, calls = [];
  const ctx = new Proxy({
    drawImage(image, ...args) { calls.push([image, ...args]); },
    fillText(text) { calls.push([text, this.font]); },
  }, { get: (obj, key) => obj[key] ?? (() => {}) });
  const state = { ...initialPresentation(), showArtist: true, artistSize: 150, logoSize: 125 };
  const draw = () => drawPresentation({ getContext: () => ctx }, art, logo, state, { title: 'Set', artist: 'Artist' });
  draw();
  assert.equal(calls[0][0], logo);
  assert.equal(calls[0][7], 300);
  assert.equal(calls[1][0], art);
  assert.match(calls[11][1], /40px/);
  assert.match(calls[12][1], /42px/);
  calls.length = 0;
  state.transparent = true;
  draw();
  assert.ok(calls.every(([image]) => image !== logo));
});

test('Landscape reserves space only for captions with visible text', () => {
  const state = { ...initialPresentation(), showArtist: true, titleSize: 150, artistSize: 160 };
  for (const transparent of [false, true]) {
    state.transparent = transparent;
    assert.equal(middle(state, '  ', ''), 305);
    assert.equal(middle(state, 'Set', ' '), 307);
    assert.equal(middle(state, '', 'Artist'), 305);
    assert.equal(middle(state, 'Set', 'Artist'), 351.8);
    assert.equal(middle({ ...state, showTitle: false }, 'Set', 'Artist'), 305);
  }
});
