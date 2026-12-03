import { sweepSegments } from './fanBrush';

const NIB_ANGLE = 35 * Math.PI / 180;
const TRACKS = 8;

// A fixed bevel on a sweep-aligned nib. The transported cross-sweep axis
// preserves which edge carries which color, even when the hand reverses.
function mixColor(left, right, fraction) {
  const channels = [1, 3, 5].map(i => {
    const start = parseInt(left.slice(i, i + 2), 16);
    const end = parseInt(right.slice(i, i + 2), 16);
    return Math.round(start + (end - start) * fraction).toString(16).padStart(2, '0');
  });
  return '#' + channels.join('').toUpperCase();
}

function angledTracks({ points, color, width, settings }) {
  const { aspect, secondColor, bristleTexture } = settings;
  const segments = sweepSegments(points, aspect);
  const length = segments.at(-1)?.to ?? 0;
  const stations = segments.length
    ? [...segments.map(({ start, join, from }) => ({ point: start, axis: join, distance: from })),
      { point: segments.at(-1).end, axis: segments.at(-1).normal, distance: length }]
    : [{ point: points[0], axis: { x: 1, y: 0 }, distance: 0 }];
  // Add a midpoint on a straight swipe so it can open up between tapered ends.
  if (stations.length === 2) {
    const [first, last] = stations;
    stations.splice(1, 0, { point: {
      x: (first.point.x + last.point.x) / 2,
      y: (first.point.y + last.point.y) / 2,
    }, axis: first.axis, distance: length / 2 });
  }
  return Array.from({ length: TRACKS }, (_, lane) => {
    const across = (lane - (TRACKS - 1) / 2) * width / (100 * TRACKS);
    const blend = Math.max(0, Math.min(1, (lane - 2) / 3));
    return {
      width: width / TRACKS * 1.25,
      color: bristleTexture === true && blend > 0 && blend < 1 ? mixColor(color, secondColor, blend) : lane < TRACKS / 2 ? color : secondColor,
      opacity: 1,
      points: stations.map(({ point, axis, distance }) => {
        const taperLength = Math.min(length / 2, width / 100);
        const taper = length ? .25 + .75 * Math.min(1, distance / taperLength, (length - distance) / taperLength) : 1;
        const x = axis.x * Math.cos(NIB_ANGLE) - axis.y * Math.sin(NIB_ANGLE);
        const y = axis.x * Math.sin(NIB_ANGLE) + axis.y * Math.cos(NIB_ANGLE);
        return { x: point.x + x * across * taper, y: point.y + y * across * taper / aspect };
      }),
    };
  });
}

export const angledApplication = {
  kind: 'anitaset.angled-brush',
  name: 'Angled Brush',
  version: 1,
  fractionalTracks: true,
  maxSamples: 384,
  maxWidth: 24,
  validSettings: ({ aspect, secondColor }) => Number.isFinite(aspect) &&
    aspect >= .1 && aspect <= 20 && typeof secondColor === 'string' && /^#[\da-f]{6}$/i.test(secondColor),
  tracks: angledTracks,
};
