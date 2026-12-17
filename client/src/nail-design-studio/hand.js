import { projectSurface } from './handSurface';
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
function trim(sheet, i, mask, matte) {
  const tile = document.createElement('canvas');
  tile.width = 480;
  tile.height = 960;
  const c = tile.getContext('2d');
  c.drawImage(sheet, i * 480, 0, 480, 960, 0, 0, 480, 960);
  const source = c.getImageData(0, 0, 480, 960);
  const a = source.data;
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
  return projectSurface(source, bed, { x1, y1, x2, y2 }, i, matte);
}
export function prepareHand(sheet, geometry, nails) {
  if (sheet.width !== 2400 || sheet.height !== 1920)
    throw Error('Select a transparent full-set Original PNG.');
  return anchors.map((_, i) => trim(sheet, i, geometry?.[i], nails?.[i]?.polish?.finish === "Matte"));
}
export function drawHand(canvas, photo, tiles, width = 'Standard', logo, positions = anchors) {
  canvas.width = 2244;
  canvas.height = 2804;
  const c = canvas.getContext('2d');
  c.scale(2, 2);
  c.imageSmoothingQuality = 'high';
  c.drawImage(photo, 0, 0, 1122, 1402);
  if (!tiles) return;
  // Let long extensions follow a more parallel direction and project
  // into the palm. The thumb sits behind the four curled fingers.
  const longAngles = [-51, 9, 15, 17, 20];
  const placed = positions.map(([x, y, base, start, f], i) => {
    const { tile, bed, x1, y1, w, h } = tiles[i];
    const sx = (base * widths[width]) / bed.width;
    const pitch = Math.min(1, Math.max(0, (bed.height / bed.width - 2.35) / 1.75));
    const sy = ((base * f) / bed.width) * (1 - 0.27 * pitch);
    const angle = start + pitch * (longAngles[i] - start);
    const left = (x1 - bed.cx) * sx,
      top = (y1 - bed.top) * sy;
    return { tile, x1, y1, w, h, x, y, left, top, W: w * sx, H: h * sy, angle };
  });
  // Cast the silhouettes onto the palm first. Move the source outside
  // the destination in device space, leaving only its shadow on the hand.
  function paint(nail, color, blur, dx, dy, spread = 0) {
    const { tile, x1, y1, w, h, x, y, left, top, W, H, angle } = nail;
    const shift = color ? canvas.width : 0;
    c.save();
    c.translate(x - shift / 2, y);
    c.rotate((angle * Math.PI) / 180);
    c.transform(1, 0, spread, 1, 0, 0);
    if (color) {
      c.shadowColor = color;
      c.shadowBlur = blur;
      c.shadowOffsetY = dy;
      c.shadowOffsetX = shift + dx;
    }
    c.drawImage(tile, x1, y1, w, h, left, top, W, H);
    c.restore();
  }
  for (const nail of placed) {
    paint(nail, 'rgba(44,12,5,.52)', 53, 10, 36, .08);
    paint(nail, 'rgba(35,8,3,.46)', 19, 5, 13, .025);
  }
  for (const nail of placed) {
    paint(nail, 'rgba(53,16,11,.76)', 5, 2, 6);
    paint(nail);
  }
  if (logo) {
    const h = 210,
      w = (logo.width / logo.height) * h;
    c.drawImage(logo, 561 - w / 2, 1210, w, h);
  }
}
