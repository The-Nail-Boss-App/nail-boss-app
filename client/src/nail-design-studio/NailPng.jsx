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

export async function nailPng(nodes, background, onGeometry, raised, finishes) {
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
  // Map the actual nail mask into the centred SVG viewport. A raised piece
  // may enlarge or offset a frame but must never move the cuticle.
  if (onGeometry) {
    const scale = Math.min(WIDTH / width, HEIGHT / height);
    onGeometry(nodes.map((node, i) => {
      const mask = node.querySelector('clipPath[id^="hero-effect-mask-"] path');
      const bounds = mask?.getBBox();
      if (!bounds?.width || !bounds.height) return null;
      const box = frames[i];
      return {
        // Keep the actual Studio outline separate from artwork alpha. An
        // erased area or a translucent coat is not a new nail edge.
        outline: raised && { path: mask.getAttribute('d'), x: bounds.x, y: bounds.y, scale },
        cx: WIDTH / 2 + (bounds.x + bounds.width / 2 - box.x - box.width / 2) * scale,
        top: HEIGHT / 2 + (bounds.y - box.y - box.height / 2) * scale,
        width: bounds.width * scale, height: bounds.height * scale,
      };
    }));
  }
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
    if (raised) raised[index] = await hardware(svg, nodes[index]);
    await rasterize(svg, ctx, (index % 5) * WIDTH, Math.floor(index / 5) * HEIGHT);
    if (finishes) finishes[index] = await finishMap(svg);
  }
  return new Promise((resolve, reject) => result.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed')), 'image/png'));
}

// Reuse the disposable export SVG after the artwork has been painted. Keep
// the actual stroke order, eraser masks, transforms and French tip clips.
// Black suppresses extra gloss, white restores it, clear inherits the base.
async function finishMap(svg) {
  const keep = new Set();
  for (const mark of svg.querySelectorAll('[data-artwork-layer] :is(polyline, circle)')) {
    const attr = mark.localName === 'circle' ? 'fill' : 'stroke';
    const coat = mark.getAttribute(attr)?.match(/-top-coat-(matte|gloss)\)$/);
    if (!coat) continue;
    mark.setAttribute(attr, coat[1] === 'matte' ? 'black' : 'white');
    for (let el = mark; el && el !== svg; el = el.parentElement) keep.add(el);
  }
  if (!keep.size) return null;
  // Retain definitions even inside otherwise unrelated groups.
  for (const def of svg.querySelectorAll('defs, clipPath, mask')) {
    for (let el = def; el && el !== svg; el = el.parentElement) keep.add(el);
  }
  for (const el of svg.querySelectorAll('*')) {
    if (!keep.has(el) && !el.closest('defs, clipPath, mask')) el.remove();
  }
  const map = canvas(WIDTH, HEIGHT);
  await rasterize(svg, map.getContext('2d'), 0, 0);
  return map;
}

// Use a bounded sprite sheet per nail. A round crystal must stay round even
// when the polish underneath is projected onto a much shorter nail bed.
async function hardware(svg, node) {
  const pieces = [...svg.querySelectorAll('[data-sticker-id]')].filter(el => !el.closest('[clip-path]'));
  if (!pieces.length) return null;
  const original = new Map([...node.querySelectorAll('[data-sticker-id]')].map(el => [el.dataset.stickerId, el]));
  const bed = node.querySelector('clipPath[id^="hero-effect-mask-"] path').getBBox();
  const cols = Math.ceil(Math.sqrt(pieces.length));
  const size = Math.min(320, Math.floor(1536 / cols));
  const edge = size * cols;
  const overlay = svg.cloneNode(false);
  overlay.setAttribute('viewBox', '0 0 ' + edge + ' ' + edge);
  overlay.setAttribute('width', edge);
  overlay.setAttribute('height', edge);
  overlay.append(...[...svg.children].filter(el => el.tagName === 'defs').map(el => el.cloneNode(true)));
  const sprites = pieces.map((piece, i) => {
    const rect = original.get(piece.dataset.stickerId).getBBox();
    const cx = rect.x + rect.width / 2, cy = rect.y + rect.height / 2;
    const extent = Math.max(rect.width, rect.height, 1) * 1.45;
    const x = i % cols * size, y = Math.floor(i / cols) * size;
    const group = document.createElementNS(svg.namespaceURI, 'g');
    group.setAttribute('transform', 'translate(' + (x + size/2) + ' ' + (y + size/2) + ') scale(' +
      (size/extent) + ') translate(' + -cx + ' ' + -cy + ')');
    group.append(piece);
    overlay.append(group);
    return { x, y, u: (cx - bed.x) / bed.width, v: (cy - bed.y) / bed.height, ratio: extent / bed.width };
  });
  const sheet = canvas(edge, edge);
  await rasterize(overlay, sheet.getContext('2d'), 0, 0);
  return { sheet, sprites, size };
}

async function rasterize(svg, ctx, x, y) {
  const xml = new XMLSerializer().serializeToString(svg);
  const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    paintTiles(ctx, image, x, y);
  } finally {
    URL.revokeObjectURL(url);
  }
}
