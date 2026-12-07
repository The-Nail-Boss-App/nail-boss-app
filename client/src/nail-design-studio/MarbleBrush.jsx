import { useState } from 'react';
import { CreativeColor, CreativeSlider } from './StudioPrimitives';
import { flockShade } from './FlockBrush';
import { marbleBrushApplication, marbleRibbonOutline, marbleStreaks } from './marbleBrushGeometry';

function StreakColor({ name, value, onChange }) {
  const [draft, setDraft] = useState(null);
  function change(color) {
    setDraft(color.toUpperCase());
    if (/^#[\da-f]{6}$/i.test(color)) onChange(color.toUpperCase());
  }
  return <CreativeColor label={name} value={value} hexValue={draft ?? value} colorAriaLabel={name}
    hexAriaLabel={name + ' HEX'} onChange={event => change(event.target.value)}
    onHexChange={event => change(event.target.value)} onHexBlur={() => setDraft(null)} />;
}

export function MarbleBrushControls({ value, onChange }) {
  return <>
    <CreativeSlider label="Brush Width" aria-label="Marble Brush Width" min={4} max={marbleBrushApplication.maxWidth} step={1}
      value={value.width} valueLabel={value.width + '%'} onChange={event => onChange({ width: event.target.valueAsNumber })} />
    {marbleStreaks.map((key, index) => <StreakColor key={key} name={key === 'metal' ? 'Metallic Vein' : 'Streak ' + (index + 1)}
      value={value[key]} onChange={color => onChange({ [key]: color })} />)}
  </>;
}

const svgPoints = outline => outline.map(({ x, y }) => `${x.toFixed(3)},${y.toFixed(3)}`).join(' ');

function PigmentRibbon({ outline, color, unit, id }) {
  const shape = svgPoints(outline);
  const length = outline.length / 2;
  // Trace a narrow filament that drifts out from the dense pigment into its feathered edge.
  const filament = Array.from({ length }, (_, index) => {
    const left = outline[index], right = outline[outline.length - 1 - index];
    const position = .37 + .39 * Math.sin(index * .125);
    return { x: left.x + (right.x - left.x) * position, y: left.y + (right.y - left.y) * position };
  });
  return <>
    <defs>
      <filter id={id + '-edge'} x="-30%" y="-20%" width="160%" height="140%" colorInterpolationFilters="sRGB">
        <feGaussianBlur stdDeviation={unit * .69} />
      </filter>
      <linearGradient id={id + '-density'} x1="0" y1="0" x2=".23" y2=".33" spreadMethod="reflect">
        <stop stopColor={color} stopOpacity=".39" />
        <stop offset=".39" stopColor={color} stopOpacity=".88" />
        <stop offset=".64" stopColor={color} stopOpacity=".65" />
        <stop offset="1" stopColor={color} stopOpacity=".97" />
      </linearGradient>
    </defs>
    <polygon points={shape} fill={color} opacity=".82" filter={`url(#${id}-edge)`} />
    <polygon points={shape} fill={`url(#${id}-density)`} />
    <polyline points={svgPoints(filament)} fill="none" stroke={flockShade(color, .50)}
      strokeWidth={unit * .18} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${unit * 5.8} ${unit * 3.3} ${unit * 1.2} ${unit * 6.4}`} opacity=".44" />
  </>;
}

function FoilLeafPaint({ id, bounds, color, unit }) {
  return <pattern id={id} x={bounds.x} y={bounds.y} width={unit * 5} height={unit * 7}
    patternUnits="userSpaceOnUse" viewBox="0 0 5 7" patternTransform="rotate(-19)">
    <rect width="5" height="7" fill={flockShade(color, -.33)} />
    <path d="M0 0H2.8L1.6 2.1 0 2.8ZM5 2.6l-2.7-.4.75 3L5 4.5ZM0 5.2l2-1.4-.6 3.2H0Z" fill={color} />
    <path d="M2.8 0H4l-1.6 1.7-.8.4ZM2.3 2.2l2.7.4v.85l-2.45-.2ZM1.4 7l.6-3.2.38 2.25Z" fill={flockShade(color, .70)} />
    <path d="m4.5 5.3.5.35v1.02l-1.45-.19ZM.5 3.6l1-.72-.2 1.12Z" fill={flockShade(color, .35)} />
  </pattern>;
}

export function MarbleBrushMark({ track, bounds, id }) {
  const { color, metallic, points, wetBlend } = track;
  const unit = bounds.width / 100;
  const paint = metallic ? `url(#${id})` : color;
  const [tip] = points;
  const outline = track.widths && marbleRibbonOutline(track, bounds);
  return <g data-marble-brush-streak={metallic ? 'metallic' : 'pigment'} data-marble-brush-color={color}
    data-marble-brush-finish={wetBlend ? (metallic ? 'foil-leaf' : 'wet-pigment') : undefined}>
    {metallic && <defs>{wetBlend ? <FoilLeafPaint id={id} bounds={bounds} color={color} unit={unit} /> :
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={bounds.x} y1={bounds.y}
        x2={bounds.x + unit * 8} y2={bounds.y + unit * 10} spreadMethod="repeat">
        <stop offset="0" stopColor={flockShade(color, -.48)} />
        <stop offset=".24" stopColor={color} />
        <stop offset=".38" stopColor={flockShade(color, .72)} />
        <stop offset=".48" stopColor={flockShade(color, .22)} />
        <stop offset=".65" stopColor={flockShade(color, -.36)} />
        <stop offset=".79" stopColor={flockShade(color, .48)} />
        <stop offset="1" stopColor={flockShade(color, -.48)} />
      </linearGradient>}</defs>}
    {!outline ? <circle cx={bounds.x + tip.x * bounds.width} cy={bounds.y + tip.y * bounds.height}
      r={track.width * unit / 2} fill={paint} /> :
      wetBlend && !metallic ? <PigmentRibbon outline={outline} color={color} unit={unit} id={id} /> :
        <polygon points={svgPoints(outline)} fill={paint} />}
  </g>;
}
