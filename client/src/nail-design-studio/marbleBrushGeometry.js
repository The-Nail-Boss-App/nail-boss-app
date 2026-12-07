import { sweepSegments } from './fanBrush';

export const marbleStreaks = ['color', 'streak2', 'streak3', 'streak4', 'metal'];
export const defaultMarbleBrush = {
  width: 32, color: '#232331', streak2: '#FCF8F5', streak3: '#1C9294', streak4: '#DA829D', metal: '#D7A644',
};

const lanes = [
  { offset: -.28, width: .31, phase: .4 },
  { offset: -.03, width: .29, phase: 1.7 },
  { offset: .21, width: .23, phase: 3.2 },
  { offset: .37, width: .10, phase: 4.6 },
  { offset: .11, width: .058, phase: 5.8 },
];

function tracks({ points, width, color, settings }) {
  const { aspect, wetBlend, ...palette } = settings;
  const segments = sweepSegments(points, aspect);
  const length = segments.at(-1)?.to ?? 0;
  const stride = Math.max(.012, width / 1800, length / 300);
  const colors = { color, ...palette };
  return lanes.map(({ offset, width: ratio, phase }, index) => {
    const metallic = index === lanes.length - 1;
    const track = { color: colors[marbleStreaks[index]], metallic, opacity: 1, marble: true, wetBlend };
    if (!length) return {
      ...track, points: [{ x: points[0].x + offset * width / 100, y: points[0].y }],
      width: width * ratio * .65,
    };
    const centers = [], widths = [];
    const period = .10 + width / 100;
    const laneWidth = wetBlend && metallic ? ratio * .78 : ratio;
    const project = (point, normal, distance) => {
      const along = distance / period;
      const ripple = .087 * Math.sin(along * 5.1 + phase) + .045 * Math.sin(along * 11.9 + phase * 2);
      // Let the ribbons pull together through some bends and open up through others.
      const drift = wetBlend ? .09 * Math.sin(along * 3.6 + phase * 1.3) : 0;
      const gathering = wetBlend ? .69 + .29 * Math.sin(along * 5.4 + .7) : 1;
      const lateral = (offset * gathering + ripple + drift) * width / 100;
      centers.push({ x: point.x + normal.x * lateral, y: point.y + normal.y * lateral / aspect });
      const tapered = Math.min(1, Math.min(distance, length - distance) / Math.min(length / 2, period * .3));
      const variation = .76 + .23 * Math.sin(along * 8.2 + phase) + .13 * Math.cos(along * 18.4 + phase);
      const foilWave = Math.cos(along * 14.5 + .85 * Math.sin(along * 6.1) + phase);
      const fleck = foilWave < -.52 ? .21 * Math.max(0, (Math.sin(along * 43.2 + phase) - .79) / .21) : 0;
      const foilBreak = !metallic ? 1 : wetBlend ? Math.max(fleck, (foilWave + .36) / 1.36) :
        .19 + .81 * Math.max(0, Math.cos(along * 12.2 + phase));
      widths.push(width * laneWidth * variation * (.05 + .95 * Math.max(0, tapered) ** .64) * foilBreak);
    };
    project(segments[0].start, segments[0].normal, 0);
    segments.forEach((segment, index) => {
      const span = segment.to - segment.from;
      const steps = Math.ceil(span / stride);
      for (let step = 1; step <= steps; step++) {
        const t = step / steps;
        const next = segments[index + 1];
        const normal = step === steps && next ? next.join : segment.normal;
        project({ x: segment.start.x + t * (segment.end.x - segment.start.x),
          y: segment.start.y + t * (segment.end.y - segment.start.y) }, normal, segment.from + t * span);
      }
    });
    return { ...track, points: centers, widths, width: Math.max(width * laneWidth * .005, ...widths) };
  });
}

export const marbleBrushApplication = {
  kind: 'anitaset.marble-brush',
  version: 1,
  name: 'Marble Brush',
  maxWidth: 70,
  maxTrackWidth: 28,
  maxSamples: 384,
  fractionalTracks: true,
  validSettings: ({ aspect, wetBlend, ...colors }) => Number.isFinite(aspect) && aspect >= .1 && aspect <= 20 &&
    (wetBlend === undefined || wetBlend === true) && marbleStreaks.slice(1).every(key => /^#[\da-f]{6}$/i.test(colors[key])),
  tracks,
};

export function marbleRibbonOutline(track, bounds) {
  const points = track.points.map(point => ({
    x: bounds.x + point.x * bounds.width, y: bounds.y + point.y * bounds.height,
  }));
  const sides = [[], []];
  points.forEach((point, index) => {
    const a = points[Math.max(0, index - 1)];
    const b = points[Math.min(points.length - 1, index + 1)];
    const dx = b.x - a.x, dy = b.y - a.y;
    const radius = track.widths[index] * bounds.width / (200 * (Math.hypot(dx, dy) || 1));
    sides[0].push({ x: point.x - dy * radius, y: point.y + dx * radius });
    sides[1].push({ x: point.x + dy * radius, y: point.y - dx * radius });
  });
  return [...sides[0], ...sides[1].reverse()];
}
