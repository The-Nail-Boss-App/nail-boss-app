import { useId } from 'react';

export const AIRBRUSH_DWELL_LIMIT = 2400;
export const AIRBRUSH_TRAVEL_LIMIT = 120;

export const airbrushApplication = {
  kind: 'anitaset.airbrush',
  version: 1,
  name: 'Airbrush',
  maxWidth: 60,
  maxTrackWidth: 60,
  validSettings: ({ flow, timed }) => Number.isInteger(flow) && flow >= 1 && flow <= 100 &&
    (timed === undefined || timed === true),
  tracks: stroke => stroke.points.every(({ dwell, travel }) => (dwell === undefined ||
    (Number.isFinite(dwell) && dwell >= 0 && dwell <= AIRBRUSH_DWELL_LIMIT)) &&
    (travel === undefined || (Number.isFinite(travel) && travel >= 0 && travel <= AIRBRUSH_TRAVEL_LIMIT)))
    ? [{ ...stroke, airbrush: true, opacity: stroke.settings.flow / 100 }] : [],
};

// Distribute each segment's elapsed spray time over equal distances. Splitting
// a constant-speed drag into more pointer events deposits the same amount.
export function airbrushTravelDabs(points, bounds, width) {
  const segments = points.slice(1).map((point, index) => {
    const previous = points[index];
    const dx = (point.x - previous.x) * bounds.width;
    const dy = (point.y - previous.y) * bounds.height;
    return {
      x: bounds.x + previous.x * bounds.width,
      y: bounds.y + previous.y * bounds.height,
      dx, dy, length: Math.hypot(dx, dy), dose: point.travel ?? 0,
    };
  });
  const distance = segments.reduce((sum, segment) => sum + segment.length, 0);
  const spacing = Math.max(width * .19, distance / 512);
  const dabs = [];
  let remaining = spacing;
  let dose = 0;
  let weightedX = 0;
  let weightedY = 0;
  function flush() {
    if (dose > 0) dabs.push({ x: weightedX / dose, y: weightedY / dose, dose });
    remaining = spacing;
    dose = weightedX = weightedY = 0;
  }
  for (const segment of segments) {
    let length = 0;
    while (length < segment.length) {
      const step = Math.min(remaining, segment.length - length);
      const midpoint = (length + step / 2) / segment.length;
      const load = segment.dose * step / segment.length;
      dose += load;
      weightedX += (segment.x + segment.dx * midpoint) * load;
      weightedY += (segment.y + segment.dy * midpoint) * load;
      length += step;
      remaining -= step;
      if (remaining <= 1e-8) flush();
    }
  }
  flush();
  return dabs;
}

export function AirbrushMist({ track, bounds, id }) {
  const width = bounds.width * track.width / 100;
  const path = track.points.map(({ x, y }, index) =>
    `${index ? 'L' : 'M'}${bounds.x + x * bounds.width},${bounds.y + y * bounds.height}`).join(' ');
  const first = track.points[0];
  const tap = track.points.every(point => point.x === first.x && point.y === first.y);
  const mark = (diameter, color) => tap ?
    <circle cx={bounds.x + first.x * bounds.width} cy={bounds.y + first.y * bounds.height}
      r={diameter / 2} fill={color} /> :
    <path d={path} stroke={color} strokeWidth={diameter} strokeLinecap="round" strokeLinejoin="round" fill="none" />;
  const holds = track.points.filter(point => point.dwell > 0);
  const dabs = track.settings.timed && !tap ? airbrushTravelDabs(track.points, bounds, width) : [];
  const padding = width / 2;
  const region = {
    x: bounds.x - padding,
    y: bounds.y - padding,
    width: bounds.width + width,
    height: bounds.height + width,
  };
  return <g data-airbrush-mist="" data-airbrush-flow={track.settings.flow}>
    <defs>
      <filter id={id + '-soft'} filterUnits="userSpaceOnUse" {...region} colorInterpolationFilters="sRGB">
        <feGaussianBlur stdDeviation={width * .105} />
      </filter>
      {(holds.length > 0 || dabs.length > 0) && <radialGradient id={id + '-hold'}>
        <stop stopColor={track.color} />
        <stop offset=".31" stopColor={track.color} stopOpacity=".83" />
        <stop offset=".63" stopColor={track.color} stopOpacity=".30" />
        <stop offset="1" stopColor={track.color} stopOpacity="0" />
      </radialGradient>}
      {/* A mask uses the painted stroke. An SVG clip path uses the closed path silhouette. */}
      <mask id={id + '-spray'} maskUnits="userSpaceOnUse" {...region}>{mark(width, '#fff')}</mask>
    </defs>
    <g mask={`url(#${id}-spray)`} opacity={track.opacity * (track.settings.timed && !tap ? .12 : .76)}>
      <g filter={`url(#${id}-soft)`}>{mark(width * .51, track.color)}</g>
    </g>
    {dabs.map(({ x, y, dose }, index) => <circle key={index} data-airbrush-travel=""
      cx={x} cy={y} r={padding} fill={`url(#${id}-hold)`}
      opacity={1 - Math.exp(-dose * track.opacity / 540)} />)}
    {holds.map(({ x, y, dwell }, index) => <circle key={index} data-airbrush-dwell=""
      cx={bounds.x + x * bounds.width} cy={bounds.y + y * bounds.height} r={padding}
      fill={`url(#${id}-hold)`} opacity={1 - Math.exp(-dwell * track.opacity / 540)} />)}
  </g>;
}

export function AirbrushCursor({ point, bounds, width, color }) {
  const id = useId();
  const x = bounds.x + point.x * bounds.width;
  const y = bounds.y + point.y * bounds.height;
  const radius = bounds.width * width / 200;
  const nozzleScale = Math.min(1.25, Math.max(.62, bounds.width / 146));
  return <g transform={`translate(${x} ${y})`} pointerEvents="none" aria-hidden="true" data-airbrush-cursor="">
    <circle r={radius} stroke="#151119" strokeWidth="2" fill="none" opacity=".64" strokeDasharray="1 5"
      strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    <circle r={radius} stroke="#fff" strokeWidth="1" fill="none" opacity=".85" strokeDasharray="1 5"
      strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    <g transform={`rotate(32) scale(${nozzleScale})`} data-airbrush-nozzle="">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#f4f8fc" /><stop offset=".32" stopColor="#a3b7c9" />
          <stop offset=".55" stopColor="#4e5c70" /><stop offset=".82" stopColor="#d9e5f0" />
          <stop offset="1" stopColor="#58687a" />
        </linearGradient>
      </defs>
      <path d="M-44-3h22l4-2h6l5 2h3l4 3-4 3h-3l-5 2h-6l-4-2h-22q-4-3 0-6ZM-30 3h5v8h-5Z"
        fill={`url(#${id})`} stroke="#20242d" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <path d="M-29-3v-3h4v3m4-2 1-4-3-3v-3h12v3l-3 3 1 4"
        fill={`url(#${id})`} stroke="#20242d" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <ellipse cx="-17" cy="-15" rx="6.2" ry="1.7" fill={color} stroke="#e7f0fa" strokeWidth=".85" />
      <path d="M-12-4v8m4-7v6M-5-2v4" fill="none" stroke="#354458" strokeWidth=".8" />
      <circle r="1.3" fill="#fff" stroke="#263346" strokeWidth=".6" />
    </g>
  </g>;
}
