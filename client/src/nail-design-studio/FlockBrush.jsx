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

// A repeatable fiber field keeps the same appearance in preview, saved art, and undo.
export function FlockFibers({ id, bounds, color, settings }) {
  const wispy = settings.texture === 'wispy';
  const unit = bounds.width / 100;
  const count = Math.round((wispy ? 30 : 68) * (.25 + .75 * settings.density / 100));
  const length = (wispy ? 3.1 : .8) * (.45 + settings.length / 90);
  const paths = ['', '', ''];
  let seed = 83171;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let index = 0; index < count; index++) {
    const x = random() * 9;
    const y = random() * 9;
    const angle = wispy ? -1 + random() * 2.6 : random() * Math.PI * 2;
    const reach = length * (.38 + random() * .84);
    const dx = Math.cos(angle) * reach;
    const dy = Math.sin(angle) * reach;
    // Repeat across tile boundaries so individual strands remain continuous.
    for (const offsetX of [-9, 0, 9]) {
      for (const offsetY of [-9, 0, 9]) {
        const sx = x + offsetX;
        const sy = y + offsetY;
        paths[index % 3] += `M${sx.toFixed(2)},${sy.toFixed(2)}q${(dx * .58 - dy * .16).toFixed(2)},${(dy * .58 + dx * .16).toFixed(2)} ${dx.toFixed(2)},${dy.toFixed(2)}`;
      }
    }
  }
  return <pattern id={id} width={9 * unit} height={9 * unit} patternUnits="userSpaceOnUse">
    <g transform={`scale(${unit})`} fill="none" strokeLinecap="round">
      <path d={paths[0]} stroke={color} strokeWidth={wispy ? .25 : .46} />
      <path d={paths[1]} stroke={color} strokeWidth={wispy ? .19 : .38} />
      <path d={paths[2]} stroke={color} strokeWidth={wispy ? .12 : .27} />
      <path d={paths[1]} stroke="#200f21" strokeWidth={wispy ? .12 : .22} opacity=".3" />
      <path d={paths[2]} stroke="#fff" strokeWidth={wispy ? .08 : .16} opacity=".43" />
    </g>
  </pattern>;
}
