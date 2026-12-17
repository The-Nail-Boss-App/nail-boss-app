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

export async function nailPng(nodes, background, onGeometry, raised = null) {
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
    // Only lift the final raised group. Flattened custom stacks must retain
    // their original occlusion, and all other export formats stay untouched.
    const layer = svg.lastElementChild;
    if (raised && index < 5 && layer?.hasAttribute('data-raised-stickers')) {
      const separate = svg.cloneNode(false);
      for (const defs of svg.querySelectorAll(':scope > defs')) separate.append(defs.cloneNode(true));
      separate.append(layer);
      // A dome reflects the large softbox and the darker palm below it.
      for (const gradient of layer.querySelectorAll('[data-hardware="Dome Stud"] radialGradient')) {
        gradient.setAttribute('cx', '.34');
        gradient.setAttribute('cy', '.28');
        gradient.setAttribute('r', '.74');
        gradient.replaceChildren();
        for (const [offset, color] of [
          [0, '#ffffff'], [.13, '#fffdf6'], [.18, '#e9dccc'], [.31, '#a49b96'],
          [.49, '#4d3a39'], [.60, '#26191d'], [.72, '#806d67'],
          [.86, '#fff0dc'], [1, '#443333'],
        ]) {
          const stop = document.createElementNS(gradient.namespaceURI, 'stop');
          stop.setAttribute('offset', String(offset));
          stop.setAttribute('stop-color', color);
          gradient.append(stop);
        }
      }
      for (const el of layer.querySelectorAll('[filter^="drop-shadow"]')) el.removeAttribute('filter');
      const surface = canvas(WIDTH, HEIGHT).getContext('2d');
      await rasterize(separate, surface, 0, 0);
      raised[index] = {
        pixels: surface.getImageData(0, 0, WIDTH, HEIGHT),
        single: layer.querySelectorAll('[data-sticker-id]').length === 1,
      };
    }
    await rasterize(svg, ctx, (index % 5) * WIDTH, Math.floor(index / 5) * HEIGHT);
  }
  async function rasterize(svg, context, x, y) {
    const xml = new XMLSerializer().serializeToString(svg);
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }));
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      paintTiles(context, image, x, y);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  return new Promise((resolve, reject) => result.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed')), 'image/png'));
}

