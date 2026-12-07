import { marbleRibbonOutline } from './marbleBrushGeometry';

function ribbonSections(track, bounds, { rows, top, height }) {
  const vertices = marbleRibbonOutline(track, bounds);
  return Array.from({ length: rows }, (_, row) => {
    const y = top + (row + .5) * height / rows;
    const crossings = [];
    vertices.forEach((point, index) => {
      const next = vertices[(index + 1) % vertices.length];
      if ((point.y > y) !== (next.y > y)) crossings.push(point.x + (next.x - point.x) * (y - point.y) / (next.y - point.y));
    });
    crossings.sort((a, b) => a - b);
    const intervals = [];
    for (let index = 0; index + 1 < crossings.length; index += 2) {
      intervals.push([crossings[index], crossings[index + 1]]);
    }
    return intervals;
  });
}

// A round-ended segment is the union of its oriented rectangle and two disks.
// Intersect each swept segment with a horizontal line in actual Hero SVG units.
function sections({ points, width }, bounds, scan) {
  const { rows, top, height } = scan;
  const radius = bounds.width * width / 200;
  const result = Array.from({ length: rows }, () => []);
  const local = points.map(p => ({ x: bounds.x + p.x * bounds.width, y: bounds.y + p.y * bounds.height }));
  for (let i = 0; i < local.length; i++) {
    const a = local[i], b = local[i + 1] || a;
    const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);
    const nx = length ? -dy * radius / length : 0, ny = length ? dx * radius / length : 0;
    const corners = [[a.x + nx,a.y + ny],[b.x + nx,b.y + ny],[b.x - nx,b.y - ny],[a.x - nx,a.y - ny]];
    const first = Math.max(0, Math.floor((Math.min(a.y,b.y)-radius-top)*rows/height));
    const last = Math.min(rows-1, Math.ceil((Math.max(a.y,b.y)+radius-top)*rows/height));
    for (let row = first; row <= last; row++) {
      const y = top + (row + .5) * height / rows;
      const xs = [];
      for (const p of [a,b]) {
        const square = radius*radius - (y-p.y)**2;
        if (square > 0) xs.push(p.x-Math.sqrt(square),p.x+Math.sqrt(square));
      }
      for (let j = 0; j < 4; j++) {
        const [x1,y1] = corners[j], [x2,y2] = corners[(j+1)%4];
        if ((y1 > y) !== (y2 > y)) xs.push(x1+(y-y1)*(x2-x1)/(y2-y1));
      }
      if (xs.length) result[row].push([Math.min(...xs), Math.max(...xs)]);
    }
  }
  return result.map(row => {
    const merged = [];
    for (const range of row.sort((a,b)=>a[0]-b[0])) {
      const prev = merged[merged.length-1];
      if (prev && prev[1]>=range[0]) prev[1]=Math.max(prev[1],range[1]);
      else merged.push(range);
    }
    return merged;
  });
}

// The closest pair on two segments is either a crossing or an endpoint
// projected onto the other segment. The weighted point between them is inside
// both round footprints whenever their separation is strictly below r1 + r2.
function localSegments(shape, bounds) {
  const points = shape.points.map(({x,y}) => ({x:bounds.x+x*bounds.width, y:bounds.y+y*bounds.height}));
  return points.slice(0, Math.max(1,points.length-1)).map((point,i) => [point,points[i+1] || point]);
}

function nearest(point, a, b) {
  const dx = b.x-a.x, dy = b.y-a.y;
  const t = Math.max(0, Math.min(1, ((point.x-a.x)*dx+(point.y-a.y)*dy)/(dx*dx+dy*dy || 1)));
  return {x:a.x+t*dx,y:a.y+t*dy};
}

function contactWitness(stroke, eraser, bounds, inside) {
  const radius = bounds.width * stroke.width / 200;
  const total = radius + bounds.width * eraser.width / 200;
  function overlaps(p,q) {
    if (Math.hypot(p.x-q.x,p.y-q.y) >= total-1e-9) return false;
    return inside(p.x+(q.x-p.x)*radius/total,p.y+(q.y-p.y)*radius/total);
  }
  const sweep = localSegments(eraser,bounds);
  for (const [a,b] of localSegments(stroke,bounds)) {
    for (const [c,d] of sweep) {
      if (overlaps(a,nearest(a,c,d)) || overlaps(b,nearest(b,c,d)) ||
          overlaps(nearest(c,a,b),c) || overlaps(nearest(d,a,b),d)) return true;
      const dx=b.x-a.x, dy=b.y-a.y, ex=d.x-c.x, ey=d.y-c.y;
      const determinant=dx*ey-dy*ex;
      if (!determinant) continue;
      const t=((c.x-a.x)*ey-(c.y-a.y)*ex)/determinant;
      const u=((c.x-a.x)*dy-(c.y-a.y)*dx)/determinant;
      if (t>=0 && t<=1 && u>=0 && u<=1 && inside(a.x+t*dx,a.y+t*dy)) return true;
    }
  }
  return false;
}

export function eraseTargets(records, eraser, bounds, inside) {
  const resolution = 512;
  // Refine the sampling domain for grazing contact. Disk and capsule sections
  // are analytic; only a positive-width interval with an interior Hero witness counts.
  function footprintBounds(shape) {
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const point of shape.points) {
      const x = bounds.x + point.x * bounds.width;
      const y = bounds.y + point.y * bounds.height;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    const radius = bounds.width * shape.width / 200;
    return { left: left - radius, right: right + radius, top: top - radius, bottom: bottom + radius };
  }
  const sweepBounds = footprintBounds(eraser);
  const maskBounds = new Map();
  function overlapsSweep(mask) {
    if (!maskBounds.has(mask)) maskBounds.set(mask, footprintBounds(mask));
    const box = maskBounds.get(mask);
    return box.right > sweepBounds.left && box.left < sweepBounds.right &&
      box.bottom > sweepBounds.top && box.top < sweepBounds.bottom;
  }
  function hit(stroke, masks) {
    const ink = footprintBounds(stroke);
    if (ink.right <= sweepBounds.left || sweepBounds.right <= ink.left) return false;
    const top = Math.max(bounds.y, sweepBounds.top, ink.top);
    const height = Math.min(bounds.y + bounds.height, sweepBounds.bottom, ink.bottom) - top;
    if (height <= 1e-8) return false;
    // Fan bristles benefit from the analytic witness when existing masks
    // cannot touch this sweep. Keep the established Detail path unchanged.
    if (stroke.opacity !== undefined) masks = masks.filter(overlapsSweep);
    const rows = Math.max(8,Math.ceil(resolution*height/bounds.height));
    if (!stroke.widths && !masks.length && stroke.points.length*eraser.points.length <= 4096 &&
        contactWitness(stroke,eraser,bounds,inside)) return true;
    const scan = { top, height, rows };
    const sweep = sections(eraser,bounds,scan);
    const inkSections = stroke.widths ? ribbonSections(stroke, bounds, scan) : sections(stroke, bounds, scan);
    const cache = new Map();
    const section = mask => {
      if (!cache.has(mask)) cache.set(mask,sections(mask,bounds,scan));
      return cache.get(mask);
    };
    for (let row = 0; row < rows; row++) {
      for (const [a,b] of sweep[row]) for (const [c,d] of inkSections[row]) {
        let left = Math.max(a,c,bounds.x);
        const right = Math.min(b,d,bounds.x+bounds.width);
        if (left >= right) continue;
        const y = top + (row+.5)*height/rows;
        function visible(end) {
          if (end-left < 1e-8) return false;
          const count = Math.max(1,Math.ceil((end-left)*resolution/bounds.width));
          for (let i=0;i<count;i++) if (inside(left+(i+.5)*(end-left)/count,y)) return true;
          return false;
        }
        const cuts = masks.flatMap(mask=>section(mask)[row]).sort((x,y)=>x[0]-y[0]);
        for (const [from,to] of cuts) {
          if (visible(Math.min(right,from))) return true;
          left=Math.max(left,to);
          if (left>=right) break;
        }
        if (visible(right)) return true;
      }
    }
    return false;
  }
  return records.filter(record=>record.eligible && record.tracks.some(track => hit(track, record.masks))).map(record=>record.id);
}
