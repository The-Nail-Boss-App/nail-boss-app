import { isArtworkColor } from './artworkColor';
import { applicationTracks, artworkApplications, detailApplication, validFootprint } from './creativeApplication';
export { MAX_POINTS } from './creativeApplication';
// One immutable Hero layer per completed stroke. Layer order is paint order.
// Undone layers retain their place until redo or a new edit on the same nail.
const fingers = ['thumb', 'index', 'middle', 'ring', 'pinky'];
const nails = ['left', 'right'].flatMap(hand => fingers.map(finger => hand + '-' + finger));
export const brushNailId = index => nails[index];
const MAX_STROKES_PER_NAIL = 256;
const ERASE = 'anitaset.detail-erase';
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

export function brushArtwork(layers, profiles = artworkApplications) {
  const byNail = {}, preceding = new Map(), counts = new Map();
  for (const layer of layers) counts.set(layer.id,(counts.get(layer.id)||0)+1);
  for (const layer of layers) {
    if (!layer.visible) continue;
    const profile = profiles.find(item => item.kind === layer.payload?.kind && item.version === layer.payload?.version);
    const tracks = profile ? layerTracks(layer, profile) : [];
    if (tracks.length) {
      const stroke = layer.payload;
      const record = { id: layer.id, stroke, tracks, transform: layer.transform, eligible: !layer.locked && counts.get(layer.id)===1, masks: [] };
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

const derivedTracks = new WeakMap();

function layerTracks(layer, profile) {
  const p = layer.payload;
  if (layer.type !== 'brush' || typeof layer.id !== 'string' || !layer.id ||
      p?.kind !== profile.kind || p.version !== profile.version || !nails.includes(p.nailId)) return [];
  const cached = derivedTracks.get(p);
  if (cached?.profile === profile) return cached.tracks;
  const tracks = applicationTracks(profile, p);
  derivedTracks.set(p, { profile, tracks });
  return tracks;
}

export function readStroke(layer) {
  const profile = artworkApplications.find(item => item.kind === layer.payload?.kind && item.version === layer.payload?.version);
  return profile && layerTracks(layer, profile).length ? layer.payload : null;
}

export function createStroke(nailId, stroke, id, profile = detailApplication) {
  if (typeof id !== 'string' || !id || !nails.includes(nailId) || !stroke) return null;
  const payload = { kind: profile.kind, version: profile.version, nailId, color: stroke.color, width: stroke.width, points: stroke.points };
  if (profile.validSettings && stroke.settings !== undefined && (!profile.optionalSettings || stroke.settings?.bristleTexture === true)) payload.settings = stroke.settings;
  if (!applicationTracks(profile, payload).length) return null;
  if (payload.settings) payload.settings = { ...payload.settings };
  return { id, name: profile.name, type: 'brush', opacity: 1, visible: true, locked: false,
    blendMode: 'normal', transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 }, payload };
}

export function initialBrushHistory(layers = []) {
  return { layers, past: {}, future: {}, placementPast: {}, placementFuture: {}, baseline: layers, notice: '' };
}

export function presentLayers(state) {
  const undone = new Set(Object.values(state.future).flat().map(layer => layer.id));
  return state.layers.filter(layer => !undone.has(layer.id));
}

const placementActions = new Set(['edit-artwork', 'remove-artwork', 'reorder-artwork', 'add-sticker', 'change-sticker', 'edit-sticker', 'reorder-sticker', 'remove-sticker']);

function stickerSnapshot(layers, ids) {
  return layers.flatMap((layer, index) => ids.includes(layer.id) ? [{ layer, index }] : []);
}

export function brushReducer(state, action) {
  if (action.type === 'undo-placement' || action.type === 'redo-placement') {
    const { nailId } = action;
    const undo = action.type === 'undo-placement';
    const past = state.placementPast[nailId] || [];
    const future = state.placementFuture[nailId] || [];
    const edit = (undo ? past : future).at(-1);
    if (!edit) return state;
    const layers = state.layers.filter(layer => !edit.ids.includes(layer.id));
    for (const { layer, index } of undo ? edit.before : edit.after) layers.splice(index, 0, layer);
    return {
      ...state,
      layers,
      placementPast: { ...state.placementPast, [nailId]: undo ? past.slice(0, -1) : [...past, edit] },
      placementFuture: { ...state.placementFuture, [nailId]: undo ? [...future, edit] : future.slice(0, -1) },
    };
  }

  const next = reduceLayers(state, action);
  if (!placementActions.has(action.type)) return next;
  const ids = action.layer ? [action.layer.id] : [action.id, action.neighborId].filter(Boolean);
  const before = stickerSnapshot(state.layers, ids);
  const after = stickerSnapshot(next.layers, ids);
  if (before.length === after.length && before.every(({ layer, index }, i) =>
    after[i].layer === layer && after[i].index === index)) return next;
  const nailId = (after[0] || before[0]).layer.payload.nailId;
  return {
    ...next,
    placementPast: { ...state.placementPast, [nailId]: [...(state.placementPast[nailId] || []), { ids, before, after }] },
    placementFuture: { ...state.placementFuture, [nailId]: [] },
  };
}

function reduceLayers(state, { type, nailId, layer, snapshot, notice, id, transform, flip, opacity, neighborId, gemColor, visible }) {
  const past = state.past[nailId] || [];
  const future = state.future[nailId] || [];
  switch (type) {
    case 'commit': {
      if (!layer || state.layers.some(item => item.id === layer.id))
        return { ...state, notice: notice || 'This stroke could not be recorded.' };
      const abandoned = new Set(future.map(item => item.id));
      const layers = state.layers.filter(item => !abandoned.has(item.id));
      if (layers.filter(item => item.type === 'brush' && item.payload?.kind === layer.payload.kind && item.payload.nailId === nailId).length >= MAX_STROKES_PER_NAIL)
        return { ...state, notice: layer.payload.kind === ERASE ? 'The erase limit for this nail has been reached.' : 'The ' + layer.name + ' stroke limit for this nail has been reached.' };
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
    case 'edit-artwork':
      return { ...state, layers: state.layers.map(item => item.id === id && item.payload?.nailId === nailId && !item.locked
        ? { ...item, visible: visible ?? item.visible, transform: { ...item.transform, ...transform } } : item) };
    case 'remove-artwork':
      return { ...state, layers: state.layers.filter(item => item.id !== id || item.payload?.nailId !== nailId || item.locked) };
    case 'reorder-artwork': {
      const index = state.layers.findIndex(item => item.id === id && item.payload?.nailId === nailId && !item.locked);
      const neighbor = state.layers.findIndex(item => item.id === neighborId && item.payload?.nailId === nailId && !item.locked);
      if (index < 0 || neighbor < 0 || state.layers[index].type !== state.layers[neighbor].type) return state;
      const first = Math.min(index, neighbor);
      const last = Math.max(index, neighbor);
      const lowerId = state.layers[first].id;
      if (state.layers.slice(first + 1, last).some(item => readErase(item)?.targets.includes(lowerId))) {
        return { ...state, notice: 'This layer cannot move past an erase that affects it.' };
      }
      const layers = [...state.layers];
      [layers[index], layers[neighbor]] = [layers[neighbor], layers[index]];
      return { ...state, layers };
    }
    case 'add-sticker':
      return { ...state, layers: [...state.layers, layer] };
    case 'change-sticker':
      return { ...state, layers: state.layers.map(item => item.id === id && item.type === 'sticker'
        ? { ...item, transform: { ...item.transform, ...transform } } : item) };
    case 'edit-sticker':
      return { ...state, layers: state.layers.map(item => {
        if (item.id !== id || item.type !== 'sticker') return item;
        if (flip === 'flipHorizontal' || flip === 'flipVertical') {
          return { ...item, payload: { ...item.payload, [flip]: item.payload[flip] !== true } };
        }
        if (gemColor === null && item.payload.gemColors) {
          const payload = { ...item.payload };
          delete payload.gemColors;
          return { ...item, payload };
        }
        if (['center', 'facets'].includes(gemColor?.region) && isArtworkColor(gemColor.value)) {
          const { region, value } = gemColor;
          return { ...item, payload: { ...item.payload, gemColors: { ...item.payload.gemColors, [region]: value } } };
        }
        if (Number.isFinite(opacity)) return { ...item, opacity: Math.min(1, Math.max(0, opacity)) };
        return item;
      }) };
    case 'reorder-sticker': {
      const index = state.layers.findIndex(item => item.id === id && item.type === 'sticker');
      const neighborIndex = state.layers.findIndex(item => item.id === neighborId && item.type === 'sticker');
      if (index < 0 || neighborIndex < 0 ||
          state.layers[index].payload.nailId !== state.layers[neighborIndex].payload.nailId) return state;
      const layers = [...state.layers];
      [layers[index], layers[neighborIndex]] = [layers[neighborIndex], layers[index]];
      return { ...state, layers };
    }
    case 'remove-sticker':
      return { ...state, layers: state.layers.filter(item => item.id !== id || item.type !== 'sticker') };
    case 'saved':
      return { ...state, baseline: snapshot };
    case 'new':
      return { ...initialBrushHistory(state.layers.filter(item => !readStroke(item) && !readErase(item))), baseline: state.baseline };
    default: return state;
  }
}
