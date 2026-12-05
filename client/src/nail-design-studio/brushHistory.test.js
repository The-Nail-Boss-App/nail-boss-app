import { createHeroDesignDocument } from '../hero-design/contracts';
import { HeroLocalStoragePersistenceAdapter } from '../hero-design/persistence';
import { artworkStacks, brushReducer, createStroke, initialBrushHistory, MAX_POINTS, presentLayers, readStroke } from './brushHistory';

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
