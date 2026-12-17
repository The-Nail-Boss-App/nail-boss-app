// Build visible edges from the actual alpha contours. Interior pixels,
// including translucent finishes and holes in hoops, stay transparent to
// any surface beneath them rather than being painted once per depth step.
function bevel(tile, bed, lateral, depth, metal) {
  const w = tile.width, h = tile.height;
  const ctx = tile.getContext('2d');
  const image = ctx.getImageData(0, 0, w, h);
  const data = image.data;
  const offset = (x, y) => (y * w + x) * 4;
  const edge = (x, y) => data[offset(x, y) + 3] || 0;
  const reach = Math.ceil(depth * Math.abs(lateral));
  // Work from the free edge back to the cuticle, so a new rim never
  // becomes source material for the next row.
  for (let y = h - 1; y >= depth; y--) {
    const exposed = Math.min(1, Math.max(0, (y - bed.top) / bed.width - .84));
    if (!metal && !exposed) break;
    const steps = metal ? depth : Math.round(exposed * depth);
    for (let x = reach; x < w - reach; x++) {
      const j = offset(x, y);
      if (data[j + 3] > 4) continue;
      for (let z = 1; z <= steps; z++) {
        const px = x - Math.round(lateral * z);
        const k = offset(px, y - z);
        if (data[k + 3] < 32) continue;
        // Sample just inside the edge to avoid extruding anti-aliasing
        // coverage as a row of alternating dark and light vertical lines.
        const inside = k - w * 4;
        const opacity = Math.max(data[k + 3], data[inside + 3] || 0);
        const f = z / steps;
        const sheen = metal ? .23 + .62 * Math.sin(Math.PI * f) ** 6 : .7 - .39 * f;
        for (let channel = 0; channel < 3; channel++)
          data[j + channel] = data[k + channel] * sheen + [19, 10, 8][channel];
        data[j + 3] = opacity * Math.min(1, (steps - z + 1) * .55);
        break;
      }
    }
  }
  if (metal) {
    // Light the bevel on the upper-left lip and deepen its opposite rim.
    const r = Math.max(1, Math.round(bed.width * .014));
    for (let y = r; y < h - r; y++) {
      for (let x = r; x < w - r; x++) {
        const j = offset(x, y);
        if (!data[j + 3]) continue;
        const slope = (edge(x + r, y + r) - edge(x - r, y - r)) / 255;
        const spec = Math.max(0, slope) * 94;
        const gain = 1.17 + .32 * Math.min(0, slope);
        for (let k = j; k < j + 3; k++) data[k] = (data[k] - 105) * gain + 108 + spec;
      }
    }
  }
  ctx.putImageData(image, 0, 0);
}

// A stud follows the local tangent plane, not the bend of the underlying
// extension. Only use a single tangent for compact, isolated pieces.
export function rigidAccent(source, plate, compression) {
  let l = source.width, r = -1, t = source.height, b = -1;
  for (let j = 3; j < source.data.length; j += 4) {
    if (source.data[j] < 5) continue;
    const x = (j >> 2) % source.width, y = Math.floor((j >> 2) / source.width);
    l = Math.min(l, x);
    r = Math.max(r, x);
    t = Math.min(t, y);
    b = Math.max(b, y);
  }
  const { width, height, top, cx } = plate.bed;
  if (r < l || Math.max(r - l, b - t) > width * .8) return null;
  const tile = document.createElement('canvas');
  tile.width = plate.tile.width;
  tile.height = plate.tile.height;
  const face = document.createElement('canvas');
  face.width = r - l + 1;
  face.height = b - t + 1;
  face.getContext('2d').putImageData(source, -l, -t);
  const x = (l + r + tile.width - source.width) / 2 - cx;
  const y = (t + b + tile.height - source.height) / 2 - top;
  const along = Math.max(0, Math.min(1, y / height));
  const side = Math.min(1, Math.abs(2 * x / width));
  const ctx = tile.getContext('2d');
  ctx.translate(cx + x * (1 - .094 * along), top + y +
    width * (.148 * (1 - side ** 2) * along + .108 * side ** 2 * (1 - along)));
  ctx.scale(1 - .12 * side, 1 / Math.sqrt(compression));
  ctx.drawImage(face, -face.width / 2, -face.height / 2);
  return { tile };
}

export function finishNail(plate, accents, finger) {
  const { tile, bed } = plate;
  const lateral = [-.56, .28, .39, .48, .6][finger];
  bevel(tile, bed, lateral, Math.max(2, Math.round(.059 * bed.width)), false);
  if (accents) {
    const lift = Math.max(2, Math.round(bed.width * .045));
    bevel(accents.tile, bed, lateral, lift, true);
    const ctx = tile.getContext('2d');
    ctx.save();
    ctx.shadowColor = 'rgba(25, 9, 10, .83)';
    ctx.shadowBlur = lift * .86;
    ctx.shadowOffsetY = lift * 1.38;
    ctx.shadowOffsetX = lift * .51;
    ctx.drawImage(accents.tile, -lateral * lift, -lift);
    ctx.restore();
  }
  return { ...plate, x1: 0, y1: 0, w: tile.width, h: tile.height };
}
