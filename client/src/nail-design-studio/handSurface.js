// The Nail Check looks across the nail plate toward its free edge.
// Project the original texture once, in tile space, before hand placement.
const clamp = n => Math.min(1, Math.max(0, n));
const bell = n => Math.exp(-n * n);
const pad = 48;

export function projectSurface(source, bed, bounds, finger, matte, accent = false) {
  const { cx, top, width, height } = bed;
  const { x1, y1, x2, y2 } = bounds;
  const tile = document.createElement('canvas');
  tile.width = source.width + 2 * pad;
  tile.height = source.height + 2 * pad;
  const ctx = tile.getContext('2d');
  const output = ctx.createImageData(tile.width, tile.height);
  const pixels = output.data;
  const src = source.data;
  const long = clamp((height / width - 2) / 1.7);
  // Find the cuticle on the actual outline, including rounded corners.
  const first = new Int16Array(source.width).fill(-1);
  for (let x = x1; x <= x2; x++) {
    for (let y = Math.max(0, Math.floor(top)); y <= Math.min(y2, top + width * .48); y++) {
      if (src[(y * source.width + x) * 4 + 3] > 15) {
        first[x] = y;
        break;
      }
    }
  }
  const roll = [-.16, -.06, .02, .08, .14][finger];
  const left = Math.max(-pad, x1 - pad);
  const right = Math.min(source.width + pad - 1, x2 + pad);
  const end = Math.min(source.height + pad - 1, y2 + pad);

  for (let y = y1; y <= end; y++) {
    const t = clamp((y - top) / height);
    const taper = 1 - long * .094 * t;
    const ridge = Math.sin(Math.PI * t);
    const strip = -.38 + roll + .15 * ridge + .04 * t + .018 * Math.sin(14 * t + finger);
    const shine = bell((t - .24 - .05 * finger) / .21) * clamp((t - .027) * 13);
    for (let x = left; x <= right; x++) {
      // Inverse map the convex cross section. Continue beyond both sidewalls
      // so an overhanging stone or hoop is never cut off at the polish mask.
      const u = (x - cx) * 2 / (width * taper);
      const side = Math.min(1, u * u);
      const sx = cx + u * width * .5 * (.94 + .06 * side);
      const sy = y - width * (.148 * (1 - side) * t + .108 * side * (1 - t));
      const ix = Math.floor(sx), iy = Math.floor(sy);
      if (ix < -1 || ix >= source.width || iy < -1 || iy >= source.height) continue;
      const fx = sx - ix, fy = sy - iy;
      let alpha = 0, red = 0, green = 0, blue = 0;
      // Interpolate in premultiplied alpha to avoid black cuticle fringes.
      for (let k = 0; k < 4; k++) {
        const px = ix + (k & 1), py = iy + (k >> 1);
        if (px < 0 || px >= source.width || py < 0 || py >= source.height) continue;
        const offset = (py * source.width + px) * 4;
        const weight = src[offset + 3] * (k & 1 ? fx : 1 - fx) * (k & 2 ? fy : 1 - fy);
        alpha += weight;
        red += weight * src[offset];
        green += weight * src[offset + 1];
        blue += weight * src[offset + 2];
      }
      if (alpha < .5) continue;
      if (accent) {
        // Keep the raised material out of the polish lighting and cuticle fade.
        const at = ((y + pad) * tile.width + x + pad) * 4;
        pixels[at] = red / alpha;
        pixels[at + 1] = green / alpha;
        pixels[at + 2] = blue / alpha;
        pixels[at + 3] = alpha;
        continue;
      }
      const distance = (sy - top) / width;
      const root = clamp(1 - (distance - .17 * side) / .27);
      const surface = clamp((1.04 - Math.abs(u)) * 6);
      // Shade the rim, not the parts of an embellishment that overhang it.
      const rim = clamp((1.14 - Math.abs(u)) * 7);
      const free = clamp((distance - 1.1) * .8);
      const light = 1 - rim * (.09 - .055 * free + .36 * side + .075 * u + .24 * root);
      const glint = .65 * bell((u - strip) / .052) * shine;
      const tipLight = .49 * bell((u - strip + .09) / .047) * bell((t - .82) / .115);
      const reflection = matte ? 0 : surface * (
        glint + tipLight + .41 * bell((u - strip - .07) / .025) * bell((t - .16 - .04 * finger) / .064) +
        .16 * bell((u - strip) / .24) * ridge +
        .13 * bell((u - .68 + roll) / .037) * bell((t - .53) / .39));
      const fold = first[ix] >= 0 ? clamp(1 - (sy - first[ix]) / (width * .075)) : 0;
      const j = ((y + pad) * tile.width + x + pad) * 4;
      const gain = light * (1 - reflection) * (1 - .23 * fold) / alpha;
      pixels[j] = red * gain + 255 * reflection + rim * (13 + 12 * root + 5 * side);
      pixels[j + 1] = green * gain + 250 * reflection + rim * 1.5;
      pixels[j + 2] = blue * gain + 244 * reflection;
      pixels[j + 3] = alpha * (1 - .21 * root * root) * (1 - .48 * fold ** 2);
    }
  }
  ctx.putImageData(output, 0, 0);
  return {
    tile, bed: { ...bed, cx: cx + pad, top: top + pad },
    x1: left + pad, y1: y1 + pad, w: right - left + 1, h: end - y1 + 1,
  };
}
