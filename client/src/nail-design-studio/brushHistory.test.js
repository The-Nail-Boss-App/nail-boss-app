import { createHeroDesignDocument } from '../hero-design/contracts';
import { HeroLocalStoragePersistenceAdapter } from '../hero-design/persistence';
import { artworkStacks, brushArtwork, createErase, brushReducer, designNameScope, toolbarEdit, createStroke, initialBrushHistory, MAX_POINTS, presentLayers, readStroke } from './brushHistory';

const line = { color: '#123ABC', width: 4, points: [{ x: -.25, y: .2 }, { x: 1.25, y: .45 }] };
const left = 'left-middle';
const right = 'right-middle';
const stroke = (nail, id) => createStroke(nail, line, id);
const edit = (state, type, nailId, layer) => brushReducer(state, { type, nailId, layer });

test('per-finger branch history retains identity and global ordering across interleaved redo', () => {
  const a = stroke(left, 'a'), b = stroke(right, 'b'), c = stroke(left, 'c');
  let state = initialBrushHistory([]);
  for (const layer of [a,b,c]) state = edit(state, 'commit', layer.payload.nailId, layer);
  state = edit(state, 'undo', left);
  state = edit(state, 'undo', right);
  expect(presentLayers(state)).toEqual([a]);
  state = edit(state, 'redo', left);
  state = edit(state, 'redo', right);
  expect(presentLayers(state)).toEqual([a,b,c]);
  state = edit(edit(state, 'undo', left), 'undo', right);
  const d = stroke(left,'d');
  state = edit(state, 'commit', left, d);
  expect(state.future[left]).toEqual([]);
  expect(presentLayers(edit(state, 'redo', right))).toEqual([a,b,d]);
});

test('adapter round-trip preserves other payloads, skips invalid/future input and retains crossing samples', async () => {
  const valid = stroke(left,'valid');
  const unknown = { ...valid, id: 'future', payload: { ...valid.payload, version: 7, extra: [3] } };
  const legacy = { ...valid, id: 'legacy', payload: { strokes: [line] } };
  const invalid = { ...valid, id: 'oversize', payload: { ...valid.payload, points: Array(MAX_POINTS+1).fill(line.points[0]) } };
  const state = edit(initialBrushHistory([unknown,legacy,invalid]), 'commit', left, valid);
  const document = createHeroDesignDocument({ id: 'fiction', name: 'Fixture', shapeId: 'Almond', maskId: 'almond-mask' });
  const adapter = new HeroLocalStoragePersistenceAdapter(localStorage);
  await adapter.save({ ...document, layers: presentLayers(state) });
  const loaded = await adapter.load('fiction');
  expect(loaded.layers).toEqual([unknown,legacy,invalid,valid]);
  expect(loaded.layers.map(readStroke)).toEqual([null,null,null,valid.payload]);
  expect(initialBrushHistory(loaded.layers).past).toEqual({});
  expect(readStroke({ ...valid, payload: { ...valid.payload, points: [{ x: Infinity, y: 0 }] } })).toBeNull();
  expect(createStroke(left,{ ...line,color:'red' },'bad')).toBeNull();
  expect(createStroke(left,{ ...line,width:0 },'bad')).toBeNull();
});

test('save acknowledgement records the snapshot without replacing later edits', () => {
  const a = stroke(left,'a'), b = stroke(left,'b');
  let state = edit(initialBrushHistory([]),'commit',left,a);
  const snapshot = presentLayers(state);
  state = edit(state,'commit',left,b);
  state = brushReducer(state,{ type:'saved',snapshot });
  expect(state.baseline).toEqual([a]);
  expect(presentLayers(state)).toEqual([a,b]);
  expect(presentLayers(edit(state,'undo',left))).toEqual(state.baseline);
});

test('layer edits apply to an earlier stroke without undoing later artwork', () => {
  const earlier = stroke(left, 'earlier');
  const later = stroke(left, 'later');
  let state = initialBrushHistory([earlier, later]);
  state = brushReducer(state, { type: 'edit-artwork', nailId: left, id: earlier.id, visible: false, transform: { x: .1 } });
  expect(presentLayers(state)).toEqual([
    { ...earlier, visible: false, transform: { ...earlier.transform, x: .1 } }, later,
  ]);
  state = brushReducer(state, { type: 'reorder-artwork', nailId: left, id: earlier.id, neighborId: later.id });
  expect(artworkStacks(presentLayers(state))[left].map(layer => layer.id)).toEqual(['later', 'earlier']);
  state = brushReducer(state, { type: 'remove-artwork', nailId: left, id: earlier.id });
  expect(presentLayers(state)).toEqual([{ ...later, payload: { ...later.payload, stackOrder: 0 } }]);
  state = brushReducer(state, { type: 'undo-placement', nailId: left });
  expect(artworkStacks(presentLayers(state))[left].map(layer => layer.id)).toEqual(['later', 'earlier']);
});

test('toolbar steps through stroke, foil and placement in commit order and branches per nail', () => {
  const a = stroke(left, 'pen'), foil = stroke(left, 'foil'), charm = { ...a, id: 'charm', type: 'sticker' };
  const other = stroke(right, 'other');
  let s = edit(initialBrushHistory(), 'commit', right, other);
  s = edit(s, 'undo', right);
  s = edit(edit(s, 'commit', left, a), 'commit', left, foil);
  s = edit(s, 'add-sticker', left, charm);
  for (const expected of [[a, foil], [a], []]) {
    s = edit(s, 'undo', left);
    expect(presentLayers(s)).toEqual(expected);
  }
  for (const expected of [[a], [a, foil], [a, foil, charm]]) {
    s = edit(s, 'redo', left);
    expect(presentLayers(s)).toEqual(expected);
  }
  s = edit(s, 'undo', left);
  const rejected = edit(s, 'commit', left, a);
  expect(rejected.placementFuture[left]).toEqual(s.placementFuture[left]);
  s = edit(s, 'commit', left, stroke(left, 'new'));
  expect(edit(s, 'redo', left)).toBe(s);
  expect(presentLayers(edit(s, 'redo', right))[0]).toBe(other);
});

test.each(['paste', 'clear'])('%s and a subsequent stroke survive undo and redo in order', mode => {
  const old = stroke(left, 'old'), pen = stroke(left, 'new');
  const replacement = mode === 'paste' ? [stroke(left, 'copied')] : [];
  let s = edit(initialBrushHistory(), 'commit', left, old);
  s = brushReducer(s, { type: 'replace-nail', nailId: left, layers: replacement, nailCopy: { before: {}, after: {} } });
  s = edit(s, 'commit', left, pen);
  for (const [action, expected] of [['undo', replacement], ['undo', [old]], ['redo', replacement], ['redo', [...replacement, pen]]]) {
    s = edit(s, action, left);
    expect(presentLayers(s)).toEqual(expected);
  }
});


test.each([true, false])('document rename and active nail follow commit order, rename first: %s', renameFirst => {
  const pen = stroke(left, 'pen');
  const rename = { type: 'rename-edit', nailId: left, rename: { before: 'Original', after: 'New name' } };
  const paint = { type: 'commit', nailId: left, layer: pen };
  const actions = renameFirst ? [rename, paint] : [paint, rename];
  let state = actions.reduce(brushReducer, initialBrushHistory());
  for (const direction of ['undo', 'redo']) {
    for (const expected of direction === 'undo' ? [...actions].reverse() : actions) {
      const entry = toolbarEdit(state, left, direction);
      expect(entry.rename ?? entry.stroke).toEqual(expected.rename ?? pen.id);
      state = edit(state, direction, entry.rename ? designNameScope : left);
    }
  }
  expect(presentLayers(state)).toEqual([pen]);
});

test('a rename is accessible on another nail; branching preserves other nails’ redo', () => {
  let state = edit(initialBrushHistory(), 'commit', right, stroke(right, 'other'));
  state = edit(state, 'undo', right);
  state = brushReducer(state, { type: 'rename-edit', nailId: left, rename: { before: 'A', after: 'B' } });
  expect(toolbarEdit(state, right, 'undo').rename.after).toBe('B');
  state = edit(state, 'undo', designNameScope);
  state = edit(state, 'commit', left, stroke(left, 'new'));
  expect(toolbarEdit(state, left, 'redo')).toBeUndefined();
  expect(toolbarEdit(state, right, 'redo').stroke).toBe('other');
});

const index = 'left-index';
const thumb = 'left-thumb';
const thumbSticker = { ...stroke(thumb, 'sticker'), type: 'sticker' };
const branchOnThumb = state => edit(edit(state, 'undo', thumb), 'add-sticker', thumb, thumbSticker);

test.each([
  ['move', { transform: { x: .15 } }],
  ['hide', { visible: false }],
])('%s then undo after a thumb branch keeps index paint below its eraser through save and open', async (label, change) => {
  const paint = stroke(index, 'paint');
  const mask = createErase(index, { ...line, targets: [paint.id] }, 'erase');
  let state = edit(initialBrushHistory(), 'commit', thumb, stroke(thumb, 'discard'));
  state = edit(edit(state, 'commit', index, paint), 'commit', index, mask);
  state = brushReducer(state, { type: 'edit-artwork', nailId: index, id: paint.id, ...change });
  const edited = presentLayers(state).slice(1);
  state = branchOnThumb(state);
  expect(toolbarEdit(state, thumb, 'redo')).toBeUndefined();
  state = edit(state, 'undo', index);
  expect(presentLayers(state)).toEqual([paint, mask, thumbSticker]);
  expect(brushArtwork(presentLayers(state))[index][0].masks).toEqual([mask.payload]);

  const adapter = new HeroLocalStoragePersistenceAdapter(localStorage);
  const doc = createHeroDesignDocument({ id: 'mask-' + label, name: 'Mask', shapeId: 'Oval', maskId: 'oval-mask' });
  await adapter.save({ ...doc, layers: presentLayers(state) });
  const reopened = await adapter.load(doc.metadata.id);
  expect(reopened.layers).toEqual([paint, mask, thumbSticker]);
  expect(brushArtwork(reopened.layers)[index][0].masks).toEqual([mask.payload]);
  expect(presentLayers(edit(state, 'redo', index))).toEqual([...edited, thumbSticker]);
});

test('restoring a removed stroke keeps overlapping paint in order across a thumb branch', () => {
  const a = stroke(index, 'bottom'), b = stroke(index, 'top');
  let state = edit(initialBrushHistory(), 'commit', thumb, stroke(thumb, 'discard'));
  state = edit(edit(state, 'commit', index, a), 'commit', index, b);
  state = brushReducer(state, { type: 'remove-artwork', nailId: index, id: a.id });
  state = edit(branchOnThumb(state), 'undo', index);
  expect(artworkStacks(presentLayers(state))[index]).toEqual([a, b]);
  expect(presentLayers(edit(state, 'redo', index))).toEqual([b, thumbSticker]);
});

test('undoing a nail replacement restores interleaved layers after another nail loses an earlier layer', () => {
  const a = stroke(index, 'a'), b = stroke(index, 'b'), other = stroke(right, 'keep');
  const replacement = stroke(index, 'copy');
  let state = edit(initialBrushHistory(), 'commit', thumb, stroke(thumb, 'discard'));
  for (const layer of [a, other, b]) state = edit(state, 'commit', layer.payload.nailId, layer);
  state = brushReducer(state, { type: 'replace-nail', nailId: index, layers: [replacement], nailCopy: { before: {}, after: {} } });
  state = edit(branchOnThumb(state), 'undo', index);
  expect(presentLayers(state)).toEqual([a, other, b, thumbSticker]);
  expect(presentLayers(edit(state, 'redo', index))).toEqual([other, replacement, thumbSticker]);
});

test('group replay waits for newer artwork and drops abandoned redo on every member', () => {
  const items = [left, right].map(nailId => ({ nailId }));
  let state = brushReducer(initialBrushHistory([]), { type: 'polish-group', items });
  const group = toolbarEdit(state, left, 'undo');
  expect(group.polishGroup).toEqual(items);
  expect(toolbarEdit(state, right, 'undo')).toBe(group);
  state = edit(state, 'commit', right, stroke(right, 'later'));
  expect(toolbarEdit(state, left, 'undo')).toBeUndefined();
  expect(edit(state, 'undo', left)).toBe(state);
  state = edit(state, 'undo', right);
  state = edit(state, 'undo', left);
  expect(toolbarEdit(state, right, 'redo')).toBe(group);
  const replay = edit(state, 'redo', right);
  expect(toolbarEdit(replay, left, 'undo')).toBe(group);
  expect(toolbarEdit(replay, right, 'redo').stroke).toBeTruthy();
  const branch = edit(state, 'commit', left, stroke(left, 'branch'));
  expect(toolbarEdit(branch, right, 'redo').stroke).toBeTruthy();
  expect(toolbarEdit(branch, left, 'redo')).toBeUndefined();
});

test('group redo waits for earlier work on every target', () => {
  const items = [left, right].map(nailId => ({ nailId }));
  const start = edit(initialBrushHistory([]), 'commit', left, stroke(left, 'prior'));
  const group = brushReducer(start, { type: 'polish-group', items });
  const undone = edit(edit(group, 'undo', right), 'undo', left);
  expect(toolbarEdit(undone, right, 'redo')).toBeUndefined();
  expect(edit(undone, 'redo', right)).toBe(undone);
  expect(toolbarEdit(edit(undone, 'redo', left), right, 'redo').polishGroup).toEqual(items);
});
