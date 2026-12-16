import { FRENCH_TIP_TARGET } from './FrenchTip';
import { stickerTool } from './StickerStudio';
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
export const BASE_POLISH_ETCH = '@base-polish';
const validTargets = ids => Array.isArray(ids) && ids.length > 0 && ids.length <= 256 &&
  ids.every(id => typeof id === 'string' && id.length) && new Set(ids).size === ids.length;

export function readErase(layer) {
  const p = layer.payload;
  return layer.type === 'brush' && typeof layer.id === 'string' && layer.id.length && p?.kind === ERASE && p.version === 1 &&
    nails.includes(p.nailId) && validFootprint(p) && validTargets(p.targets) ? p : null;
}

export function createErase(nailId, footprint, id, name = 'Detail Eraser') {
  if (typeof id !== 'string' || !id || !nails.includes(nailId) || !validFootprint(footprint) || !validTargets(footprint.targets)) return null;
  return { id, name, type: 'brush', opacity: 1, visible: true, locked: false,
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

// New nail artwork uses a versioned payload with artwork: true, a nailId,
// and a renderer in the shared stack. Ordering stays in stackOrder.
export function artworkStacks(layers) {
  const stacks = Object.create(null);
  for (const layer of layers) {
    const nailId = layer.payload?.nailId;
    if (nails.includes(nailId) && (layer.payload.artwork === true || layer.type === 'sticker' || readStroke(layer))) {
      (stacks[nailId] ||= []).push(layer);
    }
  }
  for (const stack of Object.values(stacks)) {
    const ranked = stack.some(layer => Number.isSafeInteger(layer.payload.stackOrder));
    const order = layer => ranked
      ? (Number.isSafeInteger(layer.payload.stackOrder) ? layer.payload.stackOrder : layer.payload.kind === FRENCH_TIP_TARGET ? -1 : Infinity)
      : layer.payload.kind === FRENCH_TIP_TARGET ? -1 : layer.type === 'brush' ? 1 : stickerTool(layer) === 'sticker-studio' ? 0 : 2;
    stack.sort((a, b) => order(a) - order(b));
  }
  return stacks;
}

export function createStroke(nailId, stroke, id, profile = detailApplication) {
  if (typeof id !== 'string' || !id || !nails.includes(nailId) || !stroke) return null;
  const payload = { kind: profile.kind, version: profile.version, nailId, color: stroke.color, width: stroke.width, points: stroke.points };
  if (stroke.target === FRENCH_TIP_TARGET) payload.target = FRENCH_TIP_TARGET;
  if (profile.validSettings && stroke.settings !== undefined && (!profile.optionalSettings || stroke.settings?.bristleTexture === true)) payload.settings = stroke.settings;
  if (!applicationTracks(profile, payload).length) return null;
  if (payload.settings) payload.settings = { ...payload.settings };
  return { id, name: profile.name, type: 'brush', opacity: 1, visible: true, locked: false,
    blendMode: 'normal', transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 }, payload };
}

export function initialBrushHistory(layers = []) {
  return { layers, slots: layers.map((_, index) => index), nextSlot: layers.length,
    editOrder: 0, past: {}, future: {}, placementPast: {}, placementFuture: {}, baseline: layers, notice: '' };
}

export function presentLayers(state) {
  const undone = new Set(Object.values(state.future).flat().map(layer => layer.id));
  return state.layers.filter(layer => !undone.has(layer.id));
}

const placementActions = new Set(['upsert-artwork', 'edit-artwork', 'remove-artwork', 'reorder-artwork', 'add-sticker', 'change-sticker', 'edit-sticker', 'remove-sticker']);

// A slot belongs to a position in the document, not to a nail or a layer ID.
// Only history keeps these increasing numbers. Removing a layer never renumbers
// the others, and a reorder changes the contents of slots, not the slots.
function appendLayers(state, added) {
  const slots = added.map((_, i) => state.nextSlot + i);
  return { ...state, layers: state.layers.concat(added), slots: state.slots.concat(slots),
    nextSlot: state.nextSlot + added.length };
}

function removeLayers(state, remove) {
  const slots = [];
  const layers = state.layers.filter((layer, index) => {
    if (remove(layer)) return false;
    slots.push(state.slots[index]);
    return true;
  });
  return { ...state, layers, slots };
}

function layerSnapshot({ layers, slots }, ids) {
  const selected = new Set(ids);
  return layers.flatMap((layer, i) => selected.has(layer.id) ? [{ layer, slot: slots[i] }] : []);
}

function restoreLayers(state, ids, snapshot) {
  const replaced = new Set(ids);
  const layers = [], slots = [];
  let cursor = 0;
  // Merge the ordered snapshot with surviving layers, including pending Redo.
  const restoreUntil = limit => {
    while (cursor < snapshot.length && snapshot[cursor].slot < limit) {
      const { layer, slot } = snapshot[cursor++];
      layers.push(layer);
      slots.push(slot);
    }
  };
  state.layers.forEach((layer, i) => {
    if (replaced.has(layer.id)) return;
    restoreUntil(state.slots[i]);
    layers.push(layer);
    slots.push(state.slots[i]);
  });
  restoreUntil(Infinity);
  return { ...state, layers, slots };
}

// Undone strokes keep their positions in the layer array for exact cross-nail redo.
function discardStrokeRedo(state, nailId) {
  const abandoned = state.future[nailId];
  if (!abandoned?.length) return state;
  const ids = new Set(abandoned.map(layer => layer.id));
  return { ...removeLayers(state, layer => ids.has(layer.id)),
    future: { ...state.future, [nailId]: [] } };
}

// A group is a single entry shared by every target. Never step past newer
// work on another nail, even when replay starts from a different member.
function availableEdit(stacks, id) {
  const edit = stacks[id]?.at(-1);
  return edit?.polishGroup?.some(item => stacks[item.nailId]?.at(-1) !== edit) ? undefined : edit;
}

function discardGroups(state, ids) {
  const abandoned = new Set(ids.flatMap(id => state.placementFuture[id] || []).filter(edit => edit.polishGroup));
  if (!abandoned.size) return state;
  const placementFuture = { ...state.placementFuture };
  for (const id of Object.keys(placementFuture)) {
    placementFuture[id] = placementFuture[id].filter(edit => !abandoned.has(edit));
  }
  return { ...state, placementFuture };
}

// The design name is document-wide. Only that scope and the active nail
// participate in choosing the next toolbar entry.
export const designNameScope = 'design-name';

export function toolbarEdit(state, nailId, direction) {
  const undo = direction === 'undo';
  const stacks = undo ? state.placementPast : state.placementFuture;
  const nail = availableEdit(stacks, nailId);
  const rename = stacks[designNameScope]?.at(-1);
  if (!rename) return nail;
  if (!nail) return rename;
  return (undo ? rename.order > nail.order : rename.order < nail.order) ? rename : nail;
}

export function brushReducer(state, action) {
  const nailId = action.nailId ?? action.layer?.payload.nailId;
  if (action.type === 'undo' || action.type === 'redo' ||
      action.type === 'undo-placement' || action.type === 'redo-placement') {
    const undo = action.type.startsWith('undo');
    const past = state.placementPast[nailId] || [];
    const future = state.placementFuture[nailId] || [];
    const edit = availableEdit(undo ? state.placementPast : state.placementFuture, nailId);
    if (!edit) return state;
    if (edit.polishGroup) {
      const placementPast = { ...state.placementPast };
      const placementFuture = { ...state.placementFuture };
      const [from, to] = undo ? [placementPast, placementFuture] : [placementFuture, placementPast];
      for (const { nailId: id } of edit.polishGroup) {
        from[id] = from[id].slice(0, -1);
        to[id] = [...(to[id] || []), edit];
      }
      return { ...state, placementPast, placementFuture };
    }
    let next = state;
    if (edit.stroke) {
      next = reduceLayers(state, { type: undo ? 'undo' : 'redo', nailId });
    } else if (edit.ids) {
      next = restoreLayers(state, edit.ids, undo ? edit.before : edit.after);
    }
    return { ...next,
      placementPast: { ...state.placementPast, [nailId]: undo ? past.slice(0, -1) : [...past, edit] },
      placementFuture: { ...state.placementFuture, [nailId]: undo ? [...future, edit] : future.slice(0, -1) } };
  }
  if (action.type === 'polish-group') {
    const ids = action.items.map(item => item.nailId);
    if (!ids.length || new Set(ids).size !== ids.length) return state;
    const next = ids.reduce(discardStrokeRedo, discardGroups(state, ids));
    const order = state.editOrder + 1;
    const entry = { order, polishGroup: action.items };
    const placementPast = { ...next.placementPast };
    const placementFuture = { ...next.placementFuture, [designNameScope]: [] };
    for (const id of ids) {
      placementPast[id] = [...(placementPast[id] || []), entry];
      placementFuture[id] = [];
    }
    return { ...next, editOrder: order, placementPast, placementFuture };
  }
  if (['polish-edit', 'rename-edit', 'marble-edit'].includes(action.type)) {
    const next = discardStrokeRedo(discardGroups(state, [nailId]), nailId);
    const scope = action.rename ? designNameScope : nailId;
    const order = state.editOrder + 1;
    const field = { 'polish-edit': 'polish', 'rename-edit': 'rename', 'marble-edit': 'marble' }[action.type];
    const entry = { order, [field]: action[field] };
    return { ...next, editOrder: order,
      placementPast: { ...next.placementPast, [scope]: [...(next.placementPast[scope] || []), entry] },
      placementFuture: { ...next.placementFuture, [nailId]: [], [designNameScope]: [] } };
  }
  // A failed edit must leave its redo branch intact. Validate first, then replay
  // against the pruned layers so replacements never capture abandoned strokes.
  const next = applyEdit(state, action);
  if (next.placementPast === state.placementPast) return next;
  const changed = Object.keys(next.placementPast).filter(id => next.placementPast[id] !== state.placementPast[id]);
  if (!changed.length) return next;
  let prepared = discardGroups(state, changed);
  for (const id of changed) {
    if (next.future[id]?.length) prepared = discardStrokeRedo(prepared, id);
  }
  const committed = prepared === state ? next : applyEdit(prepared, action);
  return { ...committed, editOrder: state.editOrder + 1,
    placementFuture: { ...committed.placementFuture, [designNameScope]: [] } };
}

function applyEdit(state, action) {
  if (action.type === 'edit-artwork-group') {
    const changed = new Map(action.changes.map(change => [change.id, change]));
    const idsByNail = new Map();
    const layers = state.layers.map(layer => {
      const change = changed.get(layer.id);
      if (!change || change.nailId !== layer.payload?.nailId || layer.locked) return layer;
      const next = { ...layer, payload: { ...layer.payload, ...change.stroke } };
      if (!readStroke(next)) return layer;
      const ids = idsByNail.get(change.nailId) ?? [];
      ids.push(layer.id);
      idsByNail.set(change.nailId, ids);
      return next;
    });
    if (!idsByNail.size) return state;
    const placementPast = { ...state.placementPast };
    const placementFuture = { ...state.placementFuture };
    for (const [nailId, ids] of idsByNail) {
      placementPast[nailId] = [...(placementPast[nailId] ?? []), {
        order: state.editOrder + 1, ids, before: layerSnapshot(state, ids), after: layerSnapshot({ layers, slots: state.slots }, ids),
      }];
      placementFuture[nailId] = [];
    }
    return { ...state, layers, placementPast, placementFuture };
  }
  if (action.type === 'replace-nail') {
    const { nailId, nailCopy } = action;
    const removed = state.layers.filter(layer => layer.payload?.nailId === nailId);
    const ids = [...removed, ...action.layers].map(layer => layer.id);
    const next = appendLayers(removeLayers(state, layer => layer.payload?.nailId === nailId), action.layers);
    return {
      ...next,
      placementPast: { ...state.placementPast, [nailId]: [...(state.placementPast[nailId] || []), {
        order: state.editOrder + 1, ids, before: layerSnapshot(state, ids), after: layerSnapshot(next, ids), nailCopy,
      }] },
      placementFuture: { ...state.placementFuture, [nailId]: [] },
    };
  }
  const next = reduceLayers(state, action);
  if (!placementActions.has(action.type)) return next;
  const ids = action.type === 'reorder-artwork'
    ? next.layers.filter((layer, index) => layer !== state.layers[index]).map(layer => layer.id)
    : action.layer ? [action.layer.id] : [action.id, action.neighborId].filter(Boolean);
  const before = layerSnapshot(state, ids);
  const after = layerSnapshot(next, ids);
  if (before.length === after.length && before.every(({ layer, slot }, i) =>
    after[i].layer === layer && after[i].slot === slot)) return next;
  const nailId = (after[0] || before[0]).layer.payload.nailId;
  return {
    ...next,
    placementPast: { ...state.placementPast, [nailId]: [...(state.placementPast[nailId] || []), { order: state.editOrder + 1, ids, before, after }] },
    placementFuture: { ...state.placementFuture, [nailId]: [] },
  };
}

function reduceLayers(state, { type, nailId, layer, snapshot, notice, id, transform, flip, opacity, neighborId, gemColor, visible, stroke, tint }) {
  const past = state.past[nailId] || [];
  const future = state.future[nailId] || [];
  switch (type) {
    case 'commit': {
      if (!layer || state.layers.some(item => item.id === layer.id))
        return { ...state, notice: notice || 'This stroke could not be recorded.' };
      const prepared = discardStrokeRedo(state, nailId);
      if (prepared.layers.filter(item => item.type === 'brush' && item.payload?.kind === layer.payload.kind && item.payload.nailId === nailId).length >= MAX_STROKES_PER_NAIL)
        return { ...state, notice: layer.payload.kind === ERASE ? 'The erase limit for this nail has been reached.' : 'The ' + layer.name + ' stroke limit for this nail has been reached.' };
      return { ...appendLayers(prepared, [layer]), past: { ...state.past, [nailId]: [...past, layer] },
        future: { ...state.future, [nailId]: [] },
        placementPast: { ...state.placementPast, [nailId]: [...(state.placementPast[nailId] || []), { order: state.editOrder + 1, stroke: layer.id }] },
        placementFuture: { ...state.placementFuture, [nailId]: [] },
        notice: '' };
    }
    case 'undo':
      if (!past.length) return state;
      return { ...state, past: { ...state.past, [nailId]: past.slice(0, -1) },
        future: { ...state.future, [nailId]: [...future, past[past.length-1]] } };
    case 'redo':
      if (!future.length) return state;
      return { ...state, past: { ...state.past, [nailId]: [...past, future[future.length-1]] },
        future: { ...state.future, [nailId]: future.slice(0, -1) } };
    case 'upsert-artwork': {
      const existing = state.layers.find(item => item.id === layer.id);
      if (!existing) return appendLayers(state, [layer]);
      if (existing.locked) return state;
      return { ...state, layers: state.layers.map(item => item === existing
        ? { ...item, payload: { ...item.payload, ...layer.payload } }
        : item) };
    }
    case 'edit-artwork':
      return { ...state, layers: state.layers.map(item => {
        if (item.id !== id || item.payload?.nailId !== nailId || item.locked) return item;
        const payload = stroke ? { ...item.payload, ...stroke } : item.payload;
        const updated = { ...item, payload, visible: visible ?? item.visible, transform: { ...item.transform, ...transform } };
        return stroke && !readStroke(updated) ? item : updated;
      }) };
    case 'remove-artwork':
      return removeLayers(state, item => item.id === id && item.payload?.nailId === nailId && !item.locked);
    case 'reorder-artwork': {
      const stack = artworkStacks(presentLayers(state))[nailId] ?? [];
      const index = stack.findIndex(layer => layer.id === id && !layer.locked);
      const neighbor = stack.findIndex(layer => layer.id === neighborId && !layer.locked);
      if (index < 0 || neighbor < 0 || index === neighbor) return state;
      const firstLayer = stack[index];
      const secondLayer = stack[neighbor];
      if (firstLayer.type === 'sticker' && secondLayer.type === 'sticker' &&
          (stickerTool(firstLayer) === 'sticker-studio') === (stickerTool(secondLayer) === 'sticker-studio') &&
          !stack.some(item => Number.isSafeInteger(item.payload.stackOrder))) {
        const layers = [...state.layers];
        const firstIndex = layers.indexOf(firstLayer);
        const secondIndex = layers.indexOf(secondLayer);
        [layers[firstIndex], layers[secondIndex]] = [secondLayer, firstLayer];
        return { ...state, layers, notice: '' };
      }
      [stack[index], stack[neighbor]] = [stack[neighbor], stack[index]];
      const ranks = new Map(stack.map((layer, position) => [layer.id, position]));
      const layers = state.layers.map(item => {
        const rank = ranks.get(item.id);
        return rank === undefined || item.payload.stackOrder === rank
          ? item : { ...item, payload: { ...item.payload, stackOrder: rank } };
      });
      return { ...state, layers, notice: '' };
    }
    case 'add-sticker':
      return appendLayers(state, [layer]);
    case 'change-sticker':
      return { ...state, layers: state.layers.map(item => item.id === id && item.type === 'sticker'
        ? { ...item, transform: { ...item.transform, ...transform } } : item) };
    case 'edit-sticker':
      return { ...state, layers: state.layers.map(item => {
        if (item.id !== id || item.type !== 'sticker') return item;
        if (tint === null || isArtworkColor(tint)) {
          if (item.locked || stickerTool(item) !== 'sticker-studio' || (item.payload.tint ?? null) === tint) return item;
          const payload = { ...item.payload };
          if (tint === null) delete payload.tint;
          else payload.tint = tint;
          return { ...item, payload };
        }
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
    case 'remove-sticker':
      return removeLayers(state, item => item.id === id && item.type === 'sticker');
    case 'saved':
      return { ...state, baseline: snapshot };
    case 'new':
      return { ...initialBrushHistory(state.layers.filter(item => !readStroke(item) && !readErase(item))), baseline: state.baseline };
    default: return state;
  }
}
