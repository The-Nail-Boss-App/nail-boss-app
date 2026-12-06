import { useState } from 'react';
import { CreativeColor, CreativeModeSelector, CreativeSlider } from './StudioPrimitives';

export const defaultFlock = { texture: 'velvet', color: '#BB7897', width: 18, length: 40, density: 70 };
const textures = [{ value: 'velvet', label: 'Velvet' }, { value: 'wispy', label: 'Wispy' }];
const validPercent = value => Number.isInteger(value) && value >= 1 && value <= 100;

export const flockApplication = {
  kind: 'anitaset.flock-brush',
  version: 1,
  name: 'Flock Brush',
  maxWidth: 48,
  maxTrackWidth: 48,
  validSettings: ({ texture, length, density }) => textures.some(option => option.value === texture)
    && validPercent(length) && validPercent(density),
  tracks: stroke => [{ ...stroke, flock: true }],
};

export function FlockControls({ value, onChange, editing = false }) {
  const [hex, setHex] = useState(null);
  const prefix = editing ? 'Layer ' : '';
  function changeColor(color) {
    setHex(color.toUpperCase());
    if (/^#[\da-f]{6}$/i.test(color)) onChange({ color: color.toUpperCase() });
  }
  return <div role="group" aria-label={editing ? 'Flock layer controls' : 'Flock Brush controls'}>
    <CreativeModeSelector label={prefix + 'Texture'} options={textures} value={value.texture}
      onChange={texture => onChange({ texture })} />
    <CreativeColor label={prefix + 'Flock color'} value={value.color} hexValue={hex ?? value.color}
      colorAriaLabel={prefix + 'Flock color'} hexAriaLabel={prefix + 'Flock color HEX'}
      onChange={event => changeColor(event.target.value)} onHexChange={event => changeColor(event.target.value)}
      onHexBlur={() => setHex(null)} />
    {[['width', 'Brush Width', flockApplication.maxWidth], ['length', 'Fiber Length', 100], ['density', 'Density', 100]].map(([key, name, max]) =>
      <CreativeSlider key={key} label={prefix + name} aria-label={prefix + name} min={1} max={max} step={1}
        value={value[key]} valueLabel={value[key] + '%'} onChange={event => onChange({ [key]: event.target.valueAsNumber })} />
    )}
  </div>;
}

// Keep highlights and shadows in the selected color family, even for white flock.
export function flockShade(color, lightness) {
  const channel = offset => {
    const value = Number.parseInt(color.slice(offset, offset + 2), 16);
    return Math.round(value + ((lightness < 0 ? 0 : 255) - value) * Math.abs(lightness));
  };
  return `rgb(${channel(1)}, ${channel(3)}, ${channel(5)})`;
}

const TILE = 16;

// A repeatable fiber field keeps the same appearance in preview, saved art, and undo.
export function FlockFibers({ id, bounds, color, settings }) {
  const wispy = settings.texture === 'wispy';
  const unit = bounds.width / 100;
  const count = Math.round((wispy ? 146 : 265) * (.2 + .8 * settings.density / 100));
  const length = (wispy ? 4.8 : .83) * (.45 + settings.length / 90);
  const paths = ['', '', '', ''];
  let seed = 83171;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let index = 0; index < count; index++) {
    const x = random() * TILE;
    const y = random() * TILE;
    const angle = wispy ? -.85 + random() * 1.95 + .37 * Math.sin(y / 2) : random() * Math.PI * 2;
    const reach = length * (.28 + random() * .96);
    const dx = Math.cos(angle) * reach;
    const dy = Math.sin(angle) * reach;
    const cx = dx * .44 - dy * .22;
    const cy = dy * .44 + dx * .22;
    // Wrap strands that cross a tile boundary without duplicating interior paths.
    const offsets = (start, end, control) => [
      0,
      ...(start + Math.min(0, end, control) < 0 ? [TILE] : []),
      ...(start + Math.max(0, end, control) > TILE ? [-TILE] : []),
    ];
    for (const offsetX of offsets(x, dx, cx)) {
      for (const offsetY of offsets(y, dy, cy)) {
        paths[index % 4] += `M${(x + offsetX).toFixed(2)},${(y + offsetY).toFixed(2)}q${cx.toFixed(2)},${cy.toFixed(2)} ${dx.toFixed(2)},${dy.toFixed(2)}`;
      }
    }
  }
  return <pattern id={id} width={TILE * unit} height={TILE * unit} patternUnits="userSpaceOnUse">
    <g transform={`scale(${unit})`} fill="none" strokeLinecap="round">
      <path d={paths[0]} stroke={flockShade(color, -.34)} strokeWidth={wispy ? .34 : .38} opacity=".62" />
      <path d={paths[1]} stroke={flockShade(color, -.15)} strokeWidth={wispy ? .29 : .33} opacity=".8" />
      <path d={paths[2]} stroke={color} strokeWidth={wispy ? .36 : .32} />
      <path d={paths[3]} stroke={flockShade(color, .39)} strokeWidth={wispy ? .22 : .23} opacity=".86" />
    </g>
  </pattern>;
}
