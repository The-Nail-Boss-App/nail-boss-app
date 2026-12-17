import { useEffect, useRef, useState } from 'react';

const WIDTH = 480;
const HEIGHT = 960;

function canvas(width, height) {
  const node = document.createElement('canvas');
  node.width = width;
  node.height = height;
  return node;
}

// Chromium rasterizes long, curved SVG paths differently in one large canvas
// and in compositor tiles. Keep a one-pixel overlap on each interior edge,
// copying each finished pixel exactly once (including translucent jelly).
export function paintTiles(context, image, left, top) {
  const size = 256;
  const stride = size - 2;
  const tile = canvas(size, size);
  const pen = tile.getContext('2d');
  for (let y = 0; y < image.height; y += stride) {
    for (let x = 0; x < image.width; x += stride) {
      const dx = x ? 1 : 0;
      const dy = y ? 1 : 0;
      const w = Math.min(stride + 1 - dx, image.width - x - dx);
      const h = Math.min(stride + 1 - dy, image.height - y - dy);
      if (w <= 0 || h <= 0) continue;
      pen.clearRect(0, 0, size, size);
      pen.drawImage(image, -x, -y);
      context.drawImage(tile, dx, dy, w, h, left + x + dx, top + y + dy, w, h);
    }
  }
}

async function imageData(src) {
  let result = src;
  if (!src.startsWith('data:image/')) {
    const response = await fetch(src, { mode: 'same-origin' });
    if (!response.ok) throw new Error('Missing artwork');
    const blob = await response.blob();
    if (!blob.type.startsWith('image/')) throw new Error('Invalid artwork');
    result = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
  const probe = new Image();
  probe.src = result;
  await probe.decode();
  return result;
}

// Measure only raised, unclipped pieces. A brush or foil pattern can extend
// far beyond its mask and should never shrink a nail in the output.
function frame(svg) {
  const box = svg.viewBox.baseVal;
  let left = box.x, top = box.y, right = left + box.width, bottom = top + box.height;
  for (const item of svg.querySelectorAll('[data-sticker-id]')) {
    if (item.closest('[clip-path]')) continue;
    const rect = item.getBBox();
    const margin = Math.max(rect.width, rect.height) * .2;
    left = Math.min(left, rect.x - margin);
    top = Math.min(top, rect.y - margin);
    right = Math.max(right, rect.x + rect.width + margin);
    bottom = Math.max(bottom, rect.y + rect.height + margin);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

export async function nailPng(nodes, background) {
  const set = nodes.length === 10;
  if (!set && nodes.length !== 1) throw new Error('Incomplete set');
  const result = canvas(WIDTH * (set ? 5 : 1), HEIGHT * (set ? 2 : 1));
  const ctx = result.getContext('2d');
  if (background !== 'transparent') {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, result.width, result.height);
  }
  const assets = new Map();
  const frames = nodes.map(frame);
  const width = Math.max(...frames.map(box => box.width));
  const height = Math.max(...frames.map(box => box.height));
  const copies = nodes.map((node, index) => {
    const svg = node.cloneNode(true);
    const box = frames[index];
    svg.removeAttribute('style');
    svg.setAttribute('width', WIDTH);
    svg.setAttribute('height', HEIGHT);
    svg.setAttribute('viewBox', [box.x + (box.width - width) / 2, box.y + (box.height - height) / 2, width, height].join(' '));
    svg.querySelectorAll('[data-foil-positioning-preview],[data-brush-preview],[data-brush-cursor],[data-fan-cursor],.studio-detail-brush-hit,[data-emboss-hit]').forEach(el => el.remove());
    svg.querySelectorAll('[data-artwork-selected],[data-artwork-layer]').forEach(el => {
      el.removeAttribute('filter');
      el.removeAttribute('data-artwork-selected');
    });
    return svg;
  });
  for (const [index, svg] of copies.entries()) {
    for (const el of svg.querySelectorAll('image')) {
      const src = el.href.baseVal;
      if (!assets.has(src)) assets.set(src, await imageData(src));
      el.setAttribute('href', assets.get(src));
    }
    const xml = new XMLSerializer().serializeToString(svg);
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }));
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      paintTiles(ctx, image, (index % 5) * WIDTH, Math.floor(index / 5) * HEIGHT);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  return new Promise((resolve, reject) => result.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed')), 'image/png'));
}

export function NailExport({ stage, name, activeIndex, onClose }) {
  const dialog = useRef(null);
  const [scope, setScope] = useState('set');
  const [background, setBackground] = useState('transparent');
  const [status, setStatus] = useState('');
  const busy = status === 'Rendering…';
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  async function download() {
    setStatus('Rendering…');
    try {
      const indices = scope === 'set' ? Array.from({ length: 10 }, (_, i) => i) : [activeIndex];
      const nodes = indices.map(i => stage.current.querySelector(`svg[data-export-index="${i}"]`));
      const blob = await nailPng(nodes, background);
      if (!dialog.current) return;
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.href = url;
      link.download = `AnitaSet-${name.replace(/[^a-z0-9]+/gi, '-')}-${scope === 'set' ? 'set' : activeIndex + 1}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      onClose();
    } catch {
      setStatus('Could not render all artwork. Check your connection and try again.');
    }
  }
  return <dialog ref={dialog} aria-label="Export PNG" className="studio-local-draft studio-local-draft--confirm"
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <h2>Export PNG</h2>
    <p><label>Artwork <select disabled={busy} value={scope} onChange={e => setScope(e.target.value)}>
      <option value="set">Full set · 2400 × 1920</option>
      <option value="single">Active nail · 480 × 960</option>
    </select></label></p>
    <p><label>Background <select disabled={busy} value={background} onChange={e => setBackground(e.target.value)}>
      <option value="transparent">Transparent</option>
      <option value="#ffffff">White</option>
      <option value="#808080">Gray</option>
      <option value="#000000">Black</option>
    </select></label></p>
    <p role="status">{status}</p>
    <button disabled={busy} type="button" onClick={download}>Download PNG</button>
    <button disabled={busy} type="button" onClick={onClose}>Cancel</button>
  </dialog>;
}
