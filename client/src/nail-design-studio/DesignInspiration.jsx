import { useState } from 'react';
import { artworkImageFormats, isStickerImage, loadArtworkImage } from './artworkImage';
import { uid } from '../design-studio/blueprint';

const maxPins = 6;
const maxPinSize = 240000;

export function readInspirationPins(value) {
  if (!Array.isArray(value)) return [];
  const ids = new Set();
  return value.filter(pin => {
    if (typeof pin?.id !== 'string' || !pin.id || ids.has(pin.id) ||
        typeof pin.name !== 'string' || !isStickerImage(pin.src) || pin.src.length > maxPinSize) return false;
    ids.add(pin.id);
    return true;
  }).slice(0, maxPins);
}

export function DesignInspiration({ pins, onAdd, onRemove }) {
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const [previewId, setPreviewId] = useState('');
  const preview = pins.find(pin => pin.id === previewId);

  async function addImages(event) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = '';
    if (!files.length) return;
    setAdding(true);
    setError('');
    const available = maxPins - pins.length;
    const results = await Promise.allSettled(files.slice(0, available).map(file => loadArtworkImage(file, {
      maxEdge: 768, quality: .8, maxEncodedSize: maxPinSize,
    })));
    const added = results.flatMap(result => result.status === 'fulfilled'
      ? [{ id: uid('inspiration'), ...result.value, name: result.value.name || 'Reference image' }] : []);
    if (added.length) onAdd(added);
    const failed = results.find(result => result.status === 'rejected');
    if (failed) setError(failed.reason?.message || 'An image could not be opened.');
    else if (files.length > available) setError(`This design can hold up to ${maxPins} reference images.`);
    setAdding(false);
  }

  return <details className="nail-design-studio__inspiration-board" open={pins.length ? true : undefined}>
    <summary>Design Inspiration</summary>
    <label>Add reference images
      <input type="file" accept={artworkImageFormats.join(',')} multiple
        disabled={adding || pins.length >= maxPins} onChange={addImages} />
    </label>
    {!pins.length && <p>Pin photos and client references for this design.</p>}
    {adding && <p role="status">Adding images…</p>}
    {error && <p role="alert">{error}</p>}
    {preview && <figure>
      <img src={preview.src} alt={preview.name} />
      <button type="button" onClick={() => setPreviewId('')}>Close preview</button>
    </figure>}
    {pins.length > 0 && <ul aria-label="Pinned reference images">{pins.map(pin => <li key={pin.id}>
      <button type="button" aria-label={`Preview ${pin.name}`} onClick={() => setPreviewId(pin.id)}>
        <img src={pin.src} alt="" /><span>{pin.name}</span>
      </button>
      <button type="button" aria-label={`Remove ${pin.name}`} onClick={() => onRemove(pin.id)}>Remove</button>
    </li>)}</ul>}
  </details>;
}
