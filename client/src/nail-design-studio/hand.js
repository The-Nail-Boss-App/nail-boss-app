import { placements, plates, tones } from './mockups';

function surface(w, h) {
  const tile = document.createElement('canvas');
  tile.width = w;
  tile.height = h;
  return tile.getContext('2d');
}

// Each lazily loaded WebP pairs the approved unpainted pose with its skin
// matte below. Apply the HM-05 curve in linear light before adding the art.
export function portrait(photo, key, tone) {
  const w = photo.width,
    h = photo.height / 2;
  const c = surface(w, h * 2);
  c.drawImage(photo, 0, 0);
  const pixels = c.getImageData(0, 0, w, 2 * h),
    rgba = pixels.data;
  const linear = (x) => ((x / 255 + 0.055) / 1.055) ** 2.4;
  const tables = plates[key].skin.map((source, j) => {
    const src = linear(source),
      target = linear(tones[tone][j]);
    const gain = (target * (1 - src)) / (src * (1 - target));
    return Uint8ClampedArray.from({ length: 256 }, (_, i) => {
      const v = linear(i);
      return 255 * (1.055 * ((gain * v) / (1 + (gain - 1) * v)) ** (1 / 2.4) - 0.055);
    });
  });
  const offset = w * h * 4;
  for (let i = 0; i < offset; i += 4) {
    const weight = rgba[i + offset] / 255;
    for (let j = 0; j < 3; j++) {
      const value = rgba[i + j];
      rgba[i + j] = value + weight * (tables[j][value] - value);
    }
  }
  c.canvas.height = h;
  c.putImageData(pixels, 0, 0);
  return c.canvas;
}

// Fit short beds by sampling across the actual silhouette on each scanline.
// This transfers a pointed design without giving a toe or child an extension.
function shortBed(ctx, bed, finish) {
  const { width, height, top, cx } = bed;
  const { data } = ctx.getImageData(0, 0, 480, 960);
  const targets = [ctx.canvas, finish].filter(Boolean).map((source) => {
    const c = surface(480, 960);
    return { c, source };
  });
  const left = cx - width / 2;
  const outline = new Path2D();
  outline.roundRect(left, top, width, height, [
    { x: width * 0.37, y: height * 0.27 },
    { x: width * 0.37, y: height * 0.27 },
    { x: width * 0.13, y: height * 0.12 },
    { x: width * 0.13, y: height * 0.12 },
  ]);
  for (const { c } of targets) c.clip(outline);
  for (let y = Math.floor(top); y < top + height; y++) {
    let a = Math.max(0, Math.floor(left)),
      b = Math.min(479, Math.ceil(left + width));
    const visible = (x) => data[(480 * y + x) * 4 + 3] > 8;
    while (a < b && !visible(a)) a++;
    while (b > a && !visible(b)) b--;
    if (b > a) {
      // Sample the same span for every layer so a narrow coat stays narrow.
      for (const { c, source } of targets) c.drawImage(source, a, y, b - a + 1, 1, left, y, width, 1);
    }
  }
  return targets.map(({ c }) => c);
}

// Stroke the original clip path in projected units so a bevel has the
// same apparent width along a sidewall and across a foreshortened tip.
function contour(bed, slot) {
  const { cx, top, width, height, outline } = bed;
  const ratio = (width * slot.height) / (height * slot.width);
  const projected = new Path2D();
  projected.addPath(
    new Path2D(outline.path),
    new DOMMatrix().scale(outline.scale, outline.scale * ratio).translate(-outline.x, -outline.y),
  );
  const map = surface(480, 960);
  map.translate(cx - width / 2, top);
  map.scale(1, 1 / ratio);
  map.lineJoin = 'round';
  for (let i = 24; i > 0; i--) {
    const value = (255 * (25 - i)) / 24;
    map.strokeStyle = `rgb(${value},0,0)`;
    map.lineWidth = (width * i) / 100;
    map.stroke(projected);
  }
  return map.getImageData(0, 0, 480, 960).data;
}

function fitTile(sheet, bed, slot, light, matte, finish) {
  const { index, short } = slot;
  if (!bed?.width || !bed.height) throw Error('Missing nail geometry');
  const tile = surface(480, 960);
  tile.drawImage(sheet, (index % 5) * 480, Math.floor(index / 5) * 960, 480, 960, 0, 0, 480, 960);
  const [c, coat] = short ? shortBed(tile, bed, finish) : [tile, finish?.getContext('2d')];
  const coverage = coat?.getImageData(0, 0, 480, 960).data;
  const { cx, top, width, height } = bed;
  // A neutral lighting pass baked from the approved 3D surface. Only
  // change RGB, keeping the original alpha of jelly and negative space.
  const img = c.getImageData(0, 0, 480, 960),
    d = img.data;
  const map = surface(480, 960);
  map.drawImage(light, cx - width / 2, top, width, height);
  const lighting = map.getImageData(0, 0, 480, 960).data;
  const rim = short ? null : contour(bed, slot);
  // Compare points 5% of a projected nail width apart along the nail.
  // The bevel faces the tip only where the rim strengthens in that direction.
  const step = Math.max(1, Math.round((0.05 * height * slot.width) / slot.height)) * 480 * 4;
  const base = matte ? 0 : 1;
  for (let p = 0; p < 480 * 960; p++) {
    const k = p * 4;
    if (!d[k + 3]) continue;
    const u = ((p % 480) + 0.5 - cx) / width;
    const edge = Math.min(1, Math.abs(u * 2));
    let shade = 1 - 0.26 * edge ** 4;
    const gloss = coverage ? base + (coverage[k] / 255 - base) * (coverage[k + 3] / 255) : base;
    let spec = gloss * Math.max(0, (lighting[k] - 133) / 240);
    if (rim) {
      const t = Math.min(1, Math.max(0, (Math.floor(p / 480) + 0.5 - top) / height));
      const wall = rim[k] / 255;
      const root = Math.max(0, 1 - t * 4);
      const tip = Math.max(0, (t - 0.72) / 0.28);
      const end = tip * Math.min(1, Math.max(0, wall - (rim[k - step] || 0) / 255) * 3);
      // At the free edge, the top catches light just before it turns
      // down into the darker cross section. Long sidewalls stay smooth.
      const lip = Math.max(0, 1 - Math.abs(wall - 0.62) * 6);
      const arch = Math.max(0, 1 - ((t - 0.32) / 0.68) ** 2);
      shade *= 1 + 0.09 * (arch - 0.6) - 0.15 * u - 0.17 * edge ** 2;
      shade *= 1 - root * (0.16 * root + 0.32 * wall * wall);
      shade *= 1 - 0.16 * wall ** 2 * (1 + u);
      shade *= 1 - 0.32 * end * Math.min(1, Math.max(0, (wall - 0.65) * 8));
      spec *= (1 - root) * (1 - wall);
      // A tapered reflection from the softbox rolls off near the apex.
      const length = Math.max(0, 1 - ((t - 0.32) / 0.31) ** 2);
      const across = (u + 0.19 - 0.28 * (t - 0.31) ** 2) / 0.039;
      const strip = Math.max(0, length - across * across);
      spec += gloss * (1 - root) * (0.12 * lip * end + 0.33 * strip * (1 - wall));
      spec += (0.024 + 0.07 * gloss) * (1 - root) * wall * (1 - wall) * 4 * (0.5 - u);
    }
    for (let j = k; j < k + 3; j++) d[j] = d[j] * shade + (255 - d[j]) * spec;
  }
  c.putImageData(img, 0, 0);
  return c.canvas;
}

// The broad cast shadow grows away from the finger. Leave the cuticle
// seated in the close shadow, with the extension floating clear of the skin.
function shadowCaster(tile, bed) {
  // The large penumbra needs only a low-resolution opacity map.
  const c = surface(120, 240);
  c.scale(0.25, 0.25);
  const { top, height } = bed;
  const gradient = c.createLinearGradient(0, top, 0, top + height);
  gradient.addColorStop(0, 'transparent');
  gradient.addColorStop(0.3, 'rgba(0,0,0,.12)');
  gradient.addColorStop(0.74, 'black');
  c.fillStyle = gradient;
  c.fillRect(0, 0, 480, 960);
  c.globalCompositeOperation = 'source-in';
  c.drawImage(tile, 0, 0);
  return c.canvas;
}

export function prepareHand(art, options, nails, light) {
  if (art.image.width !== 2400 || art.image.height !== 1920) throw Error('Incomplete set');
  return placements(options, nails).map((slot) => {
    const { index } = slot;
    const bed = art.geometry[index];
    const matte = nails[index].polish?.finish === 'Matte';
    const tile = fitTile(art.image, bed, slot, light, matte, art.finishes?.[index]);

    return {
      ...slot,
      tile,
      bed,
      caster: slot.short ? tile : shadowCaster(tile, bed),
      raised: art.raised[index],
    };
  });
}

export function drawHand(canvas, photo, tiles, logo) {
  canvas.width = 2244;
  canvas.height = 2804;
  const c = canvas.getContext('2d');
  c.imageSmoothingQuality = 'high';
  // Reserve a separate stamp area. Long nails and toe close-ups stay clear.
  c.fillStyle = '#fff5ee';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.save();
  c.scale(4, 4);

  c.drawImage(photo, 0, 0, 561, 701);

  for (const shadow of [true, false]) {
    for (const { x, y, angle, tile, caster, bed, width, height, short, raised } of tiles) {
      c.save();
      const distance = canvas.width * 2;
      if (shadow) c.translate(-distance / 4, 0);
      c.translate(x, y);
      c.rotate((angle * Math.PI) / 180);
      // Offset only the broad shadow back onto the canvas. The color pass
      // must paint exactly once even when the lacquer is translucent.
      const lift = short ? 0 : Math.min(1, Math.max(0, (height / width - 1.28) / 1.15));
      c.shadowColor = shadow ? (short ? 'rgba(50,12,3,.45)' : 'rgba(45,13,7,.58)') : 'rgba(39,4,0,.38)';
      c.shadowBlur = shadow ? (short ? 10 : 24) : 6;
      c.shadowOffsetX = shadow ? distance + 4 + 6 * lift : 0;
      c.shadowOffsetY = shadow ? 6 + 28 * lift : short ? 3 : 1;
      const source = shadow ? caster : tile;
      const scale = source.width / tile.width;
      c.drawImage(
        source,
        (bed.cx - bed.width / 2) * scale,
        bed.top * scale,
        bed.width * scale,
        bed.height * scale,
        -width / 2,
        0,
        width,
        height,
      );
      if (!shadow && raised) {
        c.shadowColor = 'rgba(27,10,15,.55)';
        c.shadowBlur = 5;
        c.shadowOffsetY = 4;
        const { sheet, sprites, size } = raised;
        for (const { x: s, y: t, u, v, ratio } of sprites) {
          const d = Math.min(width * ratio * (short ? 0.68 : 0.87), short ? height : width * 1.45);
          const padding = Math.min(width * 0.48, d * 0.36);
          const dx = Math.max(padding, Math.min(width - padding, width * u)) - width / 2;
          const dy = Math.max(padding, Math.min(height - padding, height * v));
          c.drawImage(sheet, s, t, size, size, dx - d / 2, dy - d / 2, d, d);
        }
      }
      c.restore();
    }
  }
  c.restore();
  c.fillRect(0, 2628, 2244, 176);
  // Crop transparent padding around the secondary mark.
  c.drawImage(logo, 20, 650, 1960, 650, 855, 2628, 534, 176);
}
