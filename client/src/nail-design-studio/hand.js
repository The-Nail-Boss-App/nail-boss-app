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
function trim(sheet, i) {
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
  // Soft sidewall shading stays within the original alpha mask.
  c.globalCompositeOperation = 'source-atop';
  const shade = c.createLinearGradient(x1, 0, x2, 0);
  shade.addColorStop(0, 'rgba(35,7,12,.33)');
  shade.addColorStop(0.2, 'rgba(35,7,12,0)');
  shade.addColorStop(0.72, 'rgba(35,7,12,0)');
  shade.addColorStop(1, 'rgba(35,7,12,.35)');
  c.fillStyle = shade;
  c.fillRect(0, 0, 480, 960);
  return { tile, x1, y1, w: x2 - x1 + 1, h: y2 - y1 + 1 };
}
export function prepareHand(sheet) {
  if (sheet.width !== 2400 || sheet.height !== 1920)
    throw Error('Select a transparent full-set Original PNG.');
  return anchors.map((_, i) => trim(sheet, i));
}
export function drawHand(canvas, photo, tiles, width = 'Standard', logo) {
  canvas.width = 2244;
  canvas.height = 2804;
  const c = canvas.getContext('2d');
  c.scale(2, 2);
  c.imageSmoothingQuality = 'high';
  c.drawImage(photo, 0, 0, 1122, 1402);
  if (!tiles) return;
  const placed = anchors.map(([x, y, bed, angle, f], i) => {
    const { tile, x1, y1, w, h } = tiles[i];
    const W = bed * widths[width],
      H = ((bed * h) / w) * f;
    return { tile, x1, y1, w, h, x, y, W, H, angle };
  });
  // Keep long designs in frame without cutting off the tip.
  let scale = 1;
  for (const { x, y, H, W, angle } of placed) {
    const rad = (angle * Math.PI) / 180,
      dx = -Math.sin(rad),
      dy = Math.cos(rad);
    scale = Math.min(
      scale,
      (1402 - y - W / 2 - 20) / (H * dy),
      ((dx < 0 ? x : 1122 - x) - W / 2 - 20) / (H * Math.abs(dx)),
    );
  }
  for (const shadow of [true, false])
    for (const { tile, x1, y1, w, h, x, y, W, H, angle } of placed) {
      c.save();
      c.translate(x, y);
      c.rotate((angle * Math.PI) / 180);
      if (shadow) {
        c.shadowColor = 'rgba(50,12,3,.54)';
        c.shadowBlur = 24;
        c.shadowOffsetY = 22;
        c.shadowOffsetX = 4;
      } else {
        c.shadowColor = 'rgba(39,4,0,.42)';
        c.shadowBlur = 6;
        c.shadowOffsetY = 3;
      }
      c.drawImage(tile, x1, y1, w, h, -W / 2, 0, W, H * scale);
      c.restore();
    }
  if (logo) {
    const h = 210,
      w = (logo.width / logo.height) * h;
    c.drawImage(logo, 561 - w / 2, 1210, w, h);
  }
}
