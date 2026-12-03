import { useRef, useState } from 'react';
import { STARTER_ASSETS, renderAssetShapes } from '../design-studio/assets';
import { CreativeSlider } from './StudioPrimitives';

const stickers = STARTER_ASSETS.filter(asset => asset.category === 'decals');
const stickerCatalog = new Map(stickers.map(asset => [asset.id, asset]));
const kind = 'anitaset.sticker';
const clampPosition = value => Math.round(Math.min(.98, Math.max(.02, value)) * 1000) / 1000;

export function createSticker(asset, nailId, id) {
  return {
    id, name: asset.name, type: 'sticker', visible: true, locked: false, blendMode: 'normal', opacity: 1,
    transform: { x: .5, y: .46, scaleX: .44, scaleY: .44, rotation: 0 },
    payload: { kind, version: 1, assetId: asset.id, nailId },
  };
}

export function stickerArtwork(layers) {
  const byNail = Object.create(null);
  for (const layer of layers) {
    const { payload, transform } = layer;
    if (layer.type !== 'sticker' || !layer.visible || payload?.kind !== kind || payload.version !== 1 ||
        !stickerCatalog.has(payload.assetId) || !transform ||
        ![transform.x, transform.y, transform.scaleX, transform.rotation].every(Number.isFinite)) continue;
    (byNail[payload.nailId] ||= []).push(layer);
  }
  return byNail;
}

export function StickerControls({ layers, selected, onAdd, onSelect, onChange, onRemove }) {
  return <section className="studio-stickers" aria-label="Sticker Studio">
    <div className="studio-sticker-tray">
      {stickers.map(asset => <button type="button" key={asset.id} aria-label={'Add ' + asset.name} onClick={() => onAdd(asset)}>
        <svg viewBox="-42 -42 84 84" aria-hidden="true">{renderAssetShapes(asset.id, asset.defaultColor)}</svg>
        <span>{asset.name}</span>
      </button>)}
    </div>
    {layers.length > 0 && <label className="studio-sticker-selection">Sticker on this nail
      <select value={selected?.id ?? ''} onChange={event => onSelect(event.target.value)}>
        <option value="">Select a sticker</option>
        {layers.map((layer, index) => <option key={layer.id} value={layer.id}>{index + 1}. {layer.name}</option>)}
      </select>
    </label>}
    {selected && <section className="studio-sticker-adjust" aria-label="Adjust sticker">
      <CreativeSlider label="Horizontal" aria-label="Sticker horizontal position" min={2} max={98} step={1} value={Math.round(selected.transform.x * 100)} onChange={event => onChange(selected.id, { x: event.target.valueAsNumber / 100 })} />
      <CreativeSlider label="Vertical" aria-label="Sticker vertical position" min={2} max={98} step={1} value={Math.round(selected.transform.y * 100)} onChange={event => onChange(selected.id, { y: event.target.valueAsNumber / 100 })} />
      <CreativeSlider label="Size" aria-label="Sticker size" min={10} max={120} step={1} value={Math.round(selected.transform.scaleX * 100)} onChange={event => onChange(selected.id, { scaleX: event.target.valueAsNumber / 100, scaleY: event.target.valueAsNumber / 100 })} />
      <CreativeSlider label="Rotation" aria-label="Sticker rotation" min={-180} max={180} step={1} value={selected.transform.rotation} onChange={event => onChange(selected.id, { rotation: event.target.valueAsNumber })} />
      <button className="studio-sticker-remove" type="button" onClick={() => onRemove(selected.id)}>Remove sticker</button>
    </section>}
  </section>;
}

function Sticker({ layer, bounds, editable, onSelect, onChange }) {
  const drag = useRef(null);
  const [preview, setPreview] = useState(null);
  const asset = stickerCatalog.get(layer.payload.assetId);
  const { x, y, scaleX, rotation } = { ...layer.transform, ...preview };
  const scale = scaleX * bounds.width / 84;
  const start = event => {
    if (!editable || event.button !== 0 || drag.current) return;
    const node = event.currentTarget;
    const matrix = node.ownerSVGElement.getScreenCTM();
    if (!matrix) return;
    const inverse = matrix.inverse();
    const origin = new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse);
    event.stopPropagation();
    event.preventDefault();
    node.setPointerCapture(event.pointerId);
    drag.current = { pointer: event.pointerId, inverse, origin, x, y };
    onSelect(layer.id);
  };
  const position = event => {
    const gesture = drag.current;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(gesture.inverse);
    return {
      x: clampPosition(gesture.x + (point.x - gesture.origin.x) / bounds.width),
      y: clampPosition(gesture.y + (point.y - gesture.origin.y) / bounds.height),
    };
  };
  const finish = (event, commit) => {
    if (drag.current?.pointer !== event.pointerId) return;
    event.stopPropagation();
    if (commit) {
      const next = position(event);
      if (next.x !== drag.current.x || next.y !== drag.current.y) onChange(layer.id, next);
    }
    drag.current = null;
    setPreview(null);
  };
  return <g data-sticker-id={layer.id} opacity={layer.opacity}
    className={editable ? 'studio-sticker-draggable' : undefined}
    transform={`translate(${bounds.x + x * bounds.width} ${bounds.y + y * bounds.height}) rotate(${rotation}) scale(${scale})`}
    pointerEvents={editable ? 'visiblePainted' : 'none'} onPointerDown={start}
    onPointerMove={event => {
      if (drag.current?.pointer !== event.pointerId) return;
      event.stopPropagation();
      setPreview(position(event));
    }}
    onPointerUp={event => finish(event, true)} onPointerCancel={event => finish(event, false)}
    onLostPointerCapture={event => finish(event, false)}>
    {renderAssetShapes(asset.id, asset.defaultColor)}
  </g>;
}

export function StickerLayer({ layers, clipId, ...props }) {
  if (!layers?.length) return null;
  return <g clipPath={`url(#${clipId})`} data-sticker-layer="">
    {layers.map(layer => <Sticker key={layer.id} layer={layer} {...props} />)}
  </g>;
}
