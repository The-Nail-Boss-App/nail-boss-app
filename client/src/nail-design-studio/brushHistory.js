// One immutable Hero layer per completed stroke. Layer order is paint order.
// Undone layers retain their place until redo or a new edit on the same nail.
const fingers = ['thumb', 'index', 'middle', 'ring', 'pinky'];
const nails = ['left', 'right'].flatMap(hand => fingers.map(finger => hand + '-' + finger));
export const brushNailId = index => nails[index];
export const MAX_POINTS = 4096;
const MAX_STROKES_PER_NAIL = 256;
const KIND = 'anitaset.detail-brush';

function validFootprint(stroke) {
  return !!stroke && Number.isInteger(stroke.width) &&
    stroke.width >= 1 && stroke.width <= 12 && Array.isArray(stroke.points) &&
    stroke.points.length > 0 && stroke.points.length <= MAX_POINTS &&
    stroke.points.every(p => Number.isFinite(p?.x) && Number.isFinite(p.y) &&
      Math.abs(p.x) <= 65536 && Math.abs(p.y) <= 65536);
}

const ERASE = 'anitaset.detail-erase';
const validStroke = p => validFootprint(p) && /^#[\da-f]{6}$/i.test(p.color);
const validTargets = ids => Array.isArray(ids) && ids.length > 0 && ids.length <= 256 &&
  ids.every(id => typeof id === 'string' && id.length) && new Set(ids).size === ids.length;

export function readErase(layer) {
  const p = layer.payload;
  return layer.type === 'brush' && typeof layer.id === 'string' && layer.id.length && p?.kind === ERASE && p.version === 1 &&
    nails.includes(p.nailId) && validFootprint(p) && validTargets(p.targets) ? p : null;
}

export function createErase(nailId, footprint, id) {
  if (typeof id !== 'string' || !id || !nails.includes(nailId) || !validFootprint(footprint) || !validTargets(footprint.targets)) return null;
  return { id, name: 'Detail Eraser', type: 'brush', opacity: 1, visible: true, locked: false,
    blendMode: 'normal', transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 },
    payload: { kind: ERASE, version: 1, nailId, points: footprint.points, width: footprint.width, targets: footprint.targets } };
}

export function brushArtwork(layers) {
  const byNail = {}, preceding = new Map(), counts = new Map();
  for (const layer of layers) counts.set(layer.id,(counts.get(layer.id)||0)+1);
  for (const layer of layers) {
    if (!layer.visible) continue;
    const stroke = readStroke(layer);
    if (stroke) {
      const record = { id: layer.id, stroke, eligible: !layer.locked && counts.get(layer.id)===1, masks: [] };
      (byNail[stroke.nailId] ||= []).push(record);
      if (record.eligible) preceding.set(layer.id,record);
    } else {
      const erase = readErase(layer);
      if (!erase || layer.locked || counts.get(layer.id)!==1) continue;
      for (const id of erase.targets) {
        const record = preceding.get(id);
        if (record?.stroke.nailId === erase.nailId) record.masks.push(erase);
      }
    }
  }
  return byNail;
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

export function brushReducer(state, { type, nailId, layer, snapshot, notice }) {
  const past = state.past[nailId] || [];
  const future = state.future[nailId] || [];
  switch (type) {
    case 'commit': {
      if (!layer || state.layers.some(item => item.id === layer.id))
        return { ...state, notice: notice || 'This stroke could not be recorded.' };
      const abandoned = new Set(future);
      const layers = state.layers.filter(item => !abandoned.has(item));
      if (layers.filter(item => item.type === 'brush' && item.payload?.kind === layer.payload.kind && item.payload.nailId === nailId).length >= MAX_STROKES_PER_NAIL)
        return { ...state, notice: layer.payload.kind === ERASE ? 'The erase limit for this nail has been reached.' : 'The Detail Brush stroke limit for this nail has been reached.' };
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
      return { ...initialBrushHistory(state.layers.filter(item => !readStroke(item) && !readErase(item))), baseline: state.baseline };
    default: return state;
  }
}
