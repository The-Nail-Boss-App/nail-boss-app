// Skin-only grading in source space. Each silhouette is traced in its own
// reference frame, before the Studio tiles or branding are composited.
export const tones = [
  '#f6d7c6', '#efbfa7', '#e9ad89', '#e29c73', '#d78a5d',
  '#cf7842', '#ae6039', '#8c482e', '#693726', '#48251e',
];
export const defaultTone = 5;
export const models = {
  Slender: {
    offset: 0,
    path: 'M158 1015 C190 886 235 794 197 737 C157 674 74 592 55 562 Q35 535 54 487 C85 406 107 365 167 395 C198 328 229 226 245 144 Q269 10 326 18 Q390 14 378 178 Q407 27 466 42 Q546 48 491 222 Q524 97 580 121 Q644 137 589 289 Q640 205 687 263 Q705 277 687 324 Q662 491 614 590 Q573 676 469 837 Q442 890 424 1015 Z',
    anchors: [[304,658,110,-61,.95],[464,337,86,5,1],[577,413,95,17,1],[676,493,91,24,1],[770,577,73,33,.99]],
  },
  Medium: {
    path: 'M54 574 Q100 442 84 423 C71 388 10 328 10 299 Q15 243 68 223 Q112 144 126 71 Q137 3 181 5 Q229 2 221 68 Q244 1 287 30 Q313 47 299 98 Q319 48 358 76 Q382 97 368 148 Q405 126 417 179 Q416 225 397 266 Q394 331 298 481 L275 574 Z',
  },
  Full: {
    offset: 793,
    path: 'M104 1015 C132 907 173 803 154 761 C136 719 49 631 41 538 Q39 420 130 380 C145 323 207 258 218 176 C243 38 281 11 345 17 Q401 20 417 92 Q453 24 518 64 Q558 87 553 145 Q589 99 642 142 Q680 180 665 246 C735 229 775 319 733 446 Q716 604 545 851 L524 1015 Z',
    anchors: [[337,658,117,-59,.95],[466,330,101,8,1],[582,394,108,19,1],[718,482,103,26,1],[828,586,85,36,.99]],
  },
};

export function handPortrait(source, model, tone) {
  if (model === models.Medium && tone === defaultTone) return source;
  const canvas = document.createElement('canvas');
  const variant = model.offset !== undefined;
  const w = canvas.width = variant ? 793 : 1122;
  const h = canvas.height = variant ? 992 : 1402;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, model.offset ?? 0, 0, w, h, 0, 0, w, h);
  if (tone === defaultTone) return canvas;

  // Map the midtone, retaining shadow detail, skin texture and specular light.
  const pixels = ctx.getImageData(0, 0, w, h);
  const light = tone < defaultTone;
  const blend = Math.min(1, Math.abs(tone - defaultTone) * 0.6);
  const curves = [1, 3, 5].map((start, channel) => {
    const target = parseInt(tones[tone].slice(start, start + 2), 16);
    const base = parseInt(tones[defaultTone].slice(start, start + 2), 16);
    const mid = base + (target - base) / blend;
    const gamma = light ? [.56, .87, 1.08][channel] : [.82, .94, 1][channel];
    return Float32Array.from({ length: 256 }, (_, v) => {
      const shadow = v / 144;
      const highlight = (v - 144) / 111;
      return v < 144 ? mid * shadow ** gamma :
        mid + (255 - mid) * highlight ** (light ? 1 : [1.1, 1.3, 1.38][channel]);
    });
  });
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  if (!variant) ctx.scale(w / 450, h / 562);
  // Use a shadow for feathering, including browsers without Canvas filters.
  ctx.shadowColor = 'black';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetX = w * 2;
  ctx.translate(-w * 2 / ctx.getTransform().a, 0);
  ctx.fill(new Path2D(model.path));
  ctx.restore();
  const mask = ctx.getImageData(0, 0, w, h).data;
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    if (!mask[i + 3]) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    // Resolve the soft silhouette against the less saturated satin at its edges.
    const edge = mask[i + 3] / 255;
    const warmth = Math.min(1, Math.max(0, (0.73 - g / Math.max(1, r)) * 10));
    const amount = blend * Math.min(1, edge * 12, Math.max(warmth, (edge - .85) / .15));
    const luma = Math.round((r * 3 + g * 6 + b) / 10);
    for (let j = 0; j < 3; j++) {
      const v = data[i + j];
      data[i + j] = v + amount * (curves[j][luma] - v);
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}
