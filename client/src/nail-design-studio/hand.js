// Coordinates in the 1122 x 1402 source portrait. Cuticle centre, bed width,
// axis rotation, foreshortening. Studio order starts with the thumb.
const anchors = [
  [297, 688, 124, -54, 0.95],
  [448, 319, 99, 8, 1],
  [592, 381, 109, 17, 1],
  [719, 476, 102, 24, 1],
  [819, 579, 83, 32, 0.99],
];
export const widths = {
  Narrow: 0.89,
  Standard: 1,
  Wide: 1.09,
  'Extra Wide': 1.17,
};
function trim(sheet, i, mask) {
  const tile = document.createElement('canvas');
  tile.width = 480;
  tile.height = 960;
  const c = tile.getContext('2d');
  c.drawImage(sheet, i * 480, 0, 480, 960, 0, 0, 480, 960);
  const a = c.getImageData(0, 0, 480, 960).data;
  let x1 = 480,
    y1 = 960,
    x2 = -1,
    y2 = -1;
  for (let k = 3; k < a.length; k += 4)
    if (a[k] > 4) {
      const p = k >> 2,
        x = p % 480,
        y = Math.floor(p / 480);
      x1 = Math.min(x1, x);
      x2 = Math.max(x2, x);
      y1 = Math.min(y1, y);
      y2 = Math.max(y2, y);
    }
  if (x2 < x1) throw Error('Missing nail artwork');
  const bed = mask || {
    cx: (x1 + x2 + 1) / 2,
    top: y1,
    width: x2 - x1 + 1,
    height: y2 - y1 + 1,
  };
  // Soft sidewall shading stays within the original alpha mask.
  c.globalCompositeOperation = 'source-atop';
  const shade = c.createLinearGradient(
    bed.cx - bed.width / 2,
    0,
    bed.cx + bed.width / 2,
    0,
  );
  shade.addColorStop(0, 'rgba(35,7,12,.33)');
  shade.addColorStop(0.2, 'rgba(35,7,12,0)');
  shade.addColorStop(0.72, 'rgba(35,7,12,0)');
  shade.addColorStop(1, 'rgba(35,7,12,.35)');
  c.fillStyle = shade;
  c.fillRect(0, 0, 480, 960);
  return { bed, tile, x1, y1, w: x2 - x1 + 1, h: y2 - y1 + 1 };
}
export function prepareHand(sheet, geometry) {
  if (sheet.width !== 2400 || sheet.height !== 1920)
    throw Error('Select a transparent full-set Original PNG.');
  return anchors.map((_, i) => trim(sheet, i, geometry?.[i]));
}
export function drawHand(canvas, photo, tiles, width = 'Standard', logo) {
  canvas.width = 2244;
  canvas.height = 2804;
  const c = canvas.getContext('2d');
  c.scale(2, 2);
  c.imageSmoothingQuality = 'high';
  c.drawImage(photo, 0, 0, 1122, 1402);
  if (!tiles) return;
  // Let long extensions follow a more parallel direction and project
  // into the palm. The thumb sits behind the four curled fingers.
  const longAngles = [-49, 11, 15, 12, 15];
  const placed = anchors.map(([x, y, base, start, f], i) => {
    const { tile, bed, x1, y1, w, h } = tiles[i];
    const sx = (base * widths[width]) / bed.width;
    const pitch = Math.min(1, Math.max(0, (bed.height / bed.width - 2.35) / 1.75));
    const sy = ((base * f) / bed.width) * (1 - 0.27 * pitch);
    const angle = start + pitch * (longAngles[i] - start);
    const left = (x1 - bed.cx) * sx,
      top = (y1 - bed.top) * sy;
    return { tile, x1, y1, w, h, x, y, left, top, W: w * sx, H: h * sy, angle };
  });
  for (const shadow of [true, false])
    for (const { tile, x1, y1, w, h, x, y, left, top, W, H, angle } of placed) {
      c.save();
      // Cast the broad shadow from outside the output. Canvas shadow offsets
      // use output pixels, independent of the placement transform.
      const shadowDistance = canvas.width * 2;
      if (shadow) c.translate(-shadowDistance / 2, 0);
      c.translate(x, y);
      c.rotate((angle * Math.PI) / 180);
      if (shadow) {
        c.shadowColor = 'rgba(50,12,3,.54)';
        c.shadowBlur = 24;
        c.shadowOffsetY = 22;
        c.shadowOffsetX = shadowDistance + 4;
      } else {
        c.shadowColor = 'rgba(39,4,0,.42)';
        c.shadowBlur = 6;
        c.shadowOffsetY = 3;
      }
      c.drawImage(tile, x1, y1, w, h, left, top, W, H);
      c.restore();
    }
  if (logo) {
    const h = 210,
      w = (logo.width / logo.height) * h;
    c.drawImage(logo, 561 - w / 2, 1210, w, h);
  }
}
