// One immutable Hero layer per completed stroke. Layer order is paint order.
// Undone layers retain their place until redo or a new edit on the same nail.
const fingers = ['thumb', 'index', 'middle', 'ring', 'pinky'];
const nails = ['left', 'right'].flatMap(hand => fingers.map(finger => hand + '-' + finger));
export const brushNailId = index => nails[index];
export const MAX_POINTS = 4096;
const MAX_STROKES_PER_NAIL = 256;
const KIND = 'anitaset.detail-brush';

function validStroke(stroke) {
  return /^#[\da-f]{6}$/i.test(stroke?.color) && Number.isInteger(stroke.width) &&
    stroke.width >= 1 && stroke.width <= 12 && Array.isArray(stroke.points) &&
    stroke.points.length > 0 && stroke.points.length <= MAX_POINTS &&
    stroke.points.every(p => Number.isFinite(p?.x) && Number.isFinite(p.y) &&
      Math.abs(p.x) <= 65536 && Math.abs(p.y) <= 65536);
}

export function readStroke(layer) {
  const p = layer.payload;
  if (layer.type === 'brush' && typeof layer.id === 'string' && layer.id.length > 0 && p?.kind === KIND && p.version === 1 &&
      nails.includes(p.nailId) && validStroke(p)) return p;
  return null;
}

export function createStroke(nailId, stroke, id) {
  if (typeof id !== 'string' || !id.length || !nails.includes(nailId) || !validStroke(stroke)) return null;
  return { id, name: 'Detail Brush', type: 'brush', opacity: 1, visible: true, locked: false,
    blendMode: 'normal', transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 },
    payload: { kind: KIND, version: 1, nailId, color: stroke.color, width: stroke.width, points: stroke.points } };
}

export function initialBrushHistory(layers = []) {
  return { layers, past: {}, future: {}, baseline: layers, notice: '' };
}

export function presentLayers(state) {
  const undone = new Set(Object.values(state.future).flat());
  return state.layers.filter(layer => !undone.has(layer));
}

export function brushReducer(state, { type, nailId, layer, snapshot }) {
  const past = state.past[nailId] || [];
  const future = state.future[nailId] || [];
  switch (type) {
    case 'commit': {
      if (!layer || state.layers.some(item => item.id === layer.id))
        return { ...state, notice: 'This stroke could not be recorded.' };
      const abandoned = new Set(future);
      const layers = state.layers.filter(item => !abandoned.has(item));
      if (layers.filter(item => item.type === 'brush' && item.payload?.kind === KIND && item.payload.nailId === nailId).length >= MAX_STROKES_PER_NAIL)
        return { ...state, notice: 'The Detail Brush stroke limit for this nail has been reached.' };
      return { ...state, layers: [...layers, layer], past: { ...state.past, [nailId]: [...past, layer] },
        future: { ...state.future, [nailId]: [] }, notice: '' };
    }
    case 'undo':
      if (!past.length) return state;
      return { ...state, past: { ...state.past, [nailId]: past.slice(0, -1) },
        future: { ...state.future, [nailId]: [...future, past[past.length-1]] } };
    case 'redo':
      if (!future.length) return state;
      return { ...state, past: { ...state.past, [nailId]: [...past, future[future.length-1]] },
        future: { ...state.future, [nailId]: future.slice(0, -1) } };
    case 'saved':
      return { ...state, baseline: snapshot };
    case 'new':
      return { ...initialBrushHistory(state.layers.filter(item => !readStroke(item))), baseline: state.baseline };
    default: return state;
  }
}
