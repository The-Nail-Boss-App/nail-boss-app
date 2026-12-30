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
  const targets = [ctx.canvas, finish].filter(Boolean).map(source => {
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

function fitTile(sheet, bed, index, short, light, matte, finish) {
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
  const base = matte ? 0 : 1;
  for (let p = 0; p < 480 * 960; p++) {
    const k = p * 4;
    if (!d[k + 3]) continue;
    const edge = Math.min(1, Math.abs((((p % 480) + 0.5 - cx) * 2) / width));
    const shade = 1 - 0.26 * edge ** 4;
    const gloss = coverage ? base + (coverage[k] / 255 - base) * (coverage[k + 3] / 255) : base;
    const spec = gloss * Math.max(0, (lighting[k] - 133) / 240);
    for (let j = k; j < k + 3; j++) d[j] = d[j] * shade + (255 - d[j]) * spec;
  }
  c.putImageData(img, 0, 0);
  return c.canvas;
}

export function prepareHand(art, options, nails, light) {
  if (art.image.width !== 2400 || art.image.height !== 1920) throw Error('Incomplete set');
  return placements(options, nails).map((slot) => {
    const { index, short } = slot;
    const bed = art.geometry[index];
    const tile = fitTile(art.image, bed, index, short, light, nails[index].polish?.finish === 'Matte', art.finishes?.[index]);

    return { ...slot, tile, bed, raised: art.raised[index] };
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
    for (const { x, y, angle, tile, bed, width, height, short, raised } of tiles) {
      c.save();
      const distance = canvas.width * 2;
      if (shadow) c.translate(-distance / 4, 0);
      c.translate(x, y);
      c.rotate((angle * Math.PI) / 180);
      // Offset only the broad shadow back onto the canvas. The color pass
      // must paint exactly once even when the lacquer is translucent.
      c.shadowColor = shadow ? 'rgba(50,12,3,.45)' : 'rgba(39,4,0,.38)';
      c.shadowBlur = shadow ? (short ? 10 : 24) : 6;
      c.shadowOffsetX = shadow ? distance + 4 : 0;
      c.shadowOffsetY = shadow ? (short ? 6 : 22) : 3;
      c.drawImage(
        tile,
        bed.cx - bed.width / 2,
        bed.top,
        bed.width,
        bed.height,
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
  // Fit the dark-slogan mark in the existing light footer, including its descenders.
  c.drawImage(logo, 10, 780, 1968, 648, 855, 2628, 534, 176);
}
