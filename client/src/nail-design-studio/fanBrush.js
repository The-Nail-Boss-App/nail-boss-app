const MAX_SAMPLES = 384;
const MAX_RUNS = 12;
const MAX_VERTICES = 3584;
const TOLERANCE = .0025;

function distanceFromSegment(point, start, end, aspect) {
  const dx = end.x - start.x;
  const dy = (end.y - start.y) * aspect;
  const x = point.x - start.x;
  const y = (point.y - start.y) * aspect;
  const t = Math.max(0, Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - t * dx, y - t * dy);
}

export function canonicalFanPoints(points, aspect) {
  const unique = points.filter((point, i) => !i || point.x !== points[i - 1].x || point.y !== points[i - 1].y);
  if (unique.length < 3) return unique;
  const keep = [0];
  for (let i = 1; i < unique.length - 1; i++) {
    const [a,b,c] = [unique[i - 1], unique[i], unique[i + 1]];
    const dx = b.x - a.x, dy = (b.y - a.y) * aspect;
    const ex = c.x - b.x, ey = (c.y - b.y) * aspect;
    if (dx * ex + dy * ey < .5 * Math.hypot(dx,dy) * Math.hypot(ex,ey)) keep.push(i);
  }
  keep.push(unique.length - 1);
  const pending = keep.slice(1).map((end, i) => [keep[i], end]);
  while (pending.length) {
    const [start, end] = pending.pop();
    let farthest = TOLERANCE, split = -1;
    for (let i = start + 1; i < end; i++) {
      const distance = distanceFromSegment(unique[i], unique[start], unique[end], aspect);
      if (distance > farthest) { farthest = distance; split = i; }
    }
    if (split < 0) continue;
    keep.push(split);
    if (keep.length > MAX_SAMPLES) return [];
    pending.push([start, split], [split, end]);
  }
  return keep.length <= MAX_SAMPLES ? keep.sort((a,b) => a-b).map(i => unique[i]) : [];
}

function variation(seed, index) {
  return (Math.imul(seed ^ Math.imul(index + 1, 0x9e3779b1), 0x85ebca6b) >>> 0) / 4294967296;
}

export function sweepSegments(points, aspect) {
  let axis, previous, length = 0;
  return points.slice(1).map((end, i) => {
    const start = points[i];
    const dx = end.x - start.x, dy = (end.y - start.y) * aspect;
    const span = Math.hypot(dx, dy);
    if (!span) return null;
    const tangent = { x: dx / span, y: dy / span };
    const normal = { x: -tangent.y, y: tangent.x };
    if (axis && normal.x * axis.x + normal.y * axis.y < 0) {
      normal.x *= -1;
      normal.y *= -1;
    }
    const dot = previous ? previous.x * tangent.x + previous.y * tangent.y : 1;
    const split = dot < 0;
    const join = axis && !split ? {
      x: (axis.x + normal.x) / 2, y: (axis.y + normal.y) / 2,
    } : normal;
    const segment = { start, end, from: length, to: length + span, normal, join, split };
    axis = normal;
    previous = tangent;
    length += span;
    return segment;
  }).filter(Boolean);
}

const broadSpread = spread => .78 + .67 * spread / 100;
const fullSplay = spread => 2.22 + .65 * spread / 100;

export function fanCursorWidth(width, spread) {
  return (6 / 7 * broadSpread(spread) * fullSplay(spread) + .44) * width / 100;
}

function tracks({ points, width, color, settings }) {
  const { aspect, seed, spread, opacity, anchoredGaps, splayed, broad, frayed } = settings;
  const segments = sweepSegments(points, aspect);
  const length = segments.at(-1)?.to || 0;
  const result = [];
  let vertices = 0;
  for (let lane = 0; lane < 7; lane++) {
    const weight = 1 - Math.abs(lane - 3) * .15;
    const offset = (lane - 3 + (variation(seed,lane) - .5) * .26) * width / 700 * (broad ? broadSpread(spread) : .35 + .95 * spread / 100);
    const pigment = opacity / 100 * (.55 + .4 * variation(seed,lane + 7)) * weight;
    const bristle = width * (broad ? .25 + .19 * weight : .05 + .035 * weight);
    // Give new sweeps an opening footprint measured from the start, so
    // extending the gesture never changes how far earlier bristles spread.
    const openingLength = .04 + width / 100;
    const openAt = [openingLength * .25, openingLength * .5, openingLength];
    const project = (point, normal, distance = 0, filamentOffset = 0) => {
      const opening = Math.min(1, distance / openingLength);
      const splay = splayed ? .52 + (fullSplay(spread) - .52) * opening * (2 - opening) : 1;
      // Compress the fan footprint slightly along the curved sidewalls.
      const curvature = 1 - .22 * Math.min(1, Math.abs(point.x - .5) * 2) ** 2;
      const lateral = offset * splay + filamentOffset;
      return { x: point.x + normal.x * lateral * curvature, y: point.y + normal.y * lateral / aspect };
    };
    if (!length) {
      result.push({ points: [project(points[0], { x: 1, y: 0 })], width: bristle, color, opacity: pigment });
      continue;
    }
    const reach = Math.min(length * .16, width / 100);
    const startReach = splayed ? width / 400 : anchoredGaps ? width / 100 : reach;
    const start = Math.min(length * .8, startReach * variation(seed,lane + 14));
    const end = length - reach * variation(seed,lane + 21);
    const fade = Math.min((end - start) / 5, .035);
    // Anchor the dry gap to distance travelled from the start of the swipe.
    // Previously authored draft strokes retain their original geometry.
    const gapOffset = variation(seed,lane + 28);
    const gapStart = anchoredGaps ? .16 + .14 * gapOffset : start + (end - start) * (.25 + .45 * gapOffset);
    const gapEnd = gapStart + (anchoredGaps ? .035 + .02 * gapOffset : Math.min((end - start) * .16, .055));
    let intervals = anchoredGaps ? [
      [start, Math.min(start + fade, gapStart), .55],
      [start + fade, Math.min(gapStart, end - fade), 1],
      [gapEnd, end - fade, 1],
      [Math.max(start, end - fade), Math.min(end, gapStart), .4],
      [Math.max(end - fade, gapEnd), end, .4],
    ] : [
      [start, start + fade, .55],
      [start + fade, gapStart, 1],
      [gapEnd, end - fade, 1],
      [end - fade, end, .4],
    ];
    if (frayed) {
      const bodyStart = Math.min(end, start + fade);
      const bodyEnd = Math.max(bodyStart, end - fade);
      const taper = fade * .45;
      intervals = [
        [bodyStart, Math.min(gapStart, bodyEnd), 1],
        [Math.max(gapEnd, bodyStart), bodyEnd, 1],
      ];
      // Split each painted end into two independently staggered bristles.
      for (const side of [-1, 1]) {
        const jitter = variation(seed, lane * 2 + 48 + Number(side > 0));
        const lateral = side * bristle / 360;
        const lead = start + fade * .55 * jitter;
        const tail = end - fade * .62 * (1 - jitter);
        intervals.push(
          [lead, Math.min(bodyStart + taper, gapStart), .12 + .1 * jitter, lateral],
          [Math.max(bodyEnd - taper, gapEnd), tail, .12 + .1 * (1 - jitter), lateral],
        );
      }
      // A short stroke may end before or inside its dry gap.
      if (bodyEnd - taper < gapStart) {
        intervals.push(
          [bodyEnd - taper, Math.min(end - fade * .22, gapStart), .31, -bristle / 440],
          [bodyEnd - taper, Math.min(end - fade * .52, gapStart), .16, bristle / 440],
        );
      }
    }
    let runs = 0;
    for (const [from,to,load,filamentOffset] of intervals) {
      let run = [];
      function flush() {
        if (!run.length) return;
        result.push({ points: run, width: bristle * load, color, opacity: pigment * load });
        vertices += run.length;
        runs++;
        run = [];
      }
      for (let i = 0; i < segments.length; i++) {
        const segment = segments[i];
        const left = Math.max(from, segment.from), right = Math.min(to, segment.to);
        if (right <= left) continue;
        if (segment.split) flush();
        const at = (s, normal) => {
          const t = (s - segment.from) / (segment.to - segment.from);
          return project({ x: segment.start.x + (segment.end.x - segment.start.x) * t,
            y: segment.start.y + (segment.end.y - segment.start.y) * t }, normal, s, filamentOffset);
        };
        if (!run.length) run.push(at(left, left === segment.from ? segment.join : segment.normal));
        if (splayed) for (const distance of openAt) {
          if (left < distance && distance < right) run.push(at(distance, segment.normal));
        }
        const next = segments[i + 1];
        run.push(at(right, right === segment.to && next && !next.split ? next.join : segment.normal));
      }
      flush();
    }
    if (runs > MAX_RUNS + (frayed ? 4 : 0) || vertices > MAX_VERTICES) return [];
  }
  return result;
}

export const fanApplication = {
  kind: 'anitaset.fan-brush',
  version: 1,
  name: 'Signature Fan Brush',
  fractionalTracks: true,
  maxSamples: MAX_SAMPLES,
  validSettings: ({ aspect, seed, spread, opacity, anchoredGaps, splayed, broad, frayed }) =>
    (frayed === undefined || (frayed === true && broad === true)) &&
    (broad === undefined || (broad === true && splayed === true)) &&
    (splayed === undefined || (splayed === true && anchoredGaps === true)) &&
    (anchoredGaps === undefined || anchoredGaps === true) &&
    Number.isFinite(aspect) && aspect >= .1 && aspect <= 20 &&
    Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff &&
    Number.isInteger(spread) && spread >= 0 && spread <= 100 &&
    Number.isInteger(opacity) && opacity >= 1 && opacity <= 100,
  tracks,
};
