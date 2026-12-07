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

export function MarbleBrushMark({ track, bounds, id }) {
  const { color, metallic, points } = track;
  const unit = bounds.width / 100;
  const paint = metallic ? `url(#${id})` : color;
  const [tip] = points;
  const outline = track.widths && marbleRibbonOutline(track, bounds);
  return <g data-marble-brush-streak={metallic ? 'metallic' : 'pigment'} data-marble-brush-color={color}>
    {metallic && <defs>
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={bounds.x} y1={bounds.y}
        x2={bounds.x + unit * 8} y2={bounds.y + unit * 10} spreadMethod="repeat">
        <stop offset="0" stopColor={flockShade(color, -.48)} />
        <stop offset=".24" stopColor={color} />
        <stop offset=".38" stopColor={flockShade(color, .72)} />
        <stop offset=".48" stopColor={flockShade(color, .22)} />
        <stop offset=".65" stopColor={flockShade(color, -.36)} />
        <stop offset=".79" stopColor={flockShade(color, .48)} />
        <stop offset="1" stopColor={flockShade(color, -.48)} />
      </linearGradient>
    </defs>}
    {outline ? <polygon points={outline.map(({ x, y }) => `${x.toFixed(3)},${y.toFixed(3)}`).join(' ')}
      fill={paint} /> : <circle cx={bounds.x + tip.x * bounds.width} cy={bounds.y + tip.y * bounds.height}
      r={track.width * unit / 2} fill={paint} />}
  </g>;
}
