import { useState } from 'react';
import { bloomingPresets, BloomingPresetArt } from './BloomingPresets';
import { CreativeColor, CreativeSlider } from './StudioPrimitives';
import { FRENCH_TIP_TARGET } from './FrenchTip';

export const defaultBloomingGel = { color: '#C72F68', width: 12, spread: 58 };

export const bloomingGelApplication = {
  kind: 'anitaset.blooming-gel',
  version: 1,
  name: 'Blooming Gel',
  maxWidth: 36,
  maxTrackWidth: 82,
  fractionalTracks: true,
  validSettings: ({ spread, preset }) => Number.isInteger(spread) && spread >= 0 && spread <= 100 &&
    (preset === undefined || bloomingPresets.some(option => option.id === preset)),
  tracks: stroke => [{
    ...stroke,
    bloomingGel: true,
    width: stroke.width * (1 + stroke.settings.spread * .012),
    opacity: 1,
  }],
};

export function BloomingGelControls({ value, onChange }) {
  const [draft, setDraft] = useState(null);
  const changeColor = event => {
    const color = event.target.value.toUpperCase();
    setDraft(color);
    if (/^#[\da-f]{6}$/i.test(color)) onChange({ color });
  };
  return <>
    <CreativeColor label="Bloom Color" value={value.color} hexValue={draft ?? value.color}
      colorAriaLabel="Bloom Color" hexAriaLabel="Bloom Color HEX" onChange={changeColor}
      onHexChange={changeColor} onHexBlur={() => setDraft(null)} />
    <CreativeSlider label="Drop Size" aria-label="Bloom Drop Size" min={2} max={bloomingGelApplication.maxWidth}
      step={1} value={value.width} valueLabel={value.width + '%'} onChange={event => onChange({ width: event.target.valueAsNumber })} />
    <CreativeSlider label="Spread" aria-label="Bloom Spread" min={0} max={100} step={1}
      value={value.spread} valueLabel={value.spread + '%'} onChange={event => onChange({ spread: event.target.valueAsNumber })} />
  </>;
}

export const bloomingPresetWidth = (track, bounds) =>
  bounds.width * (track.target === FRENCH_TIP_TARGET ? .52 : .76);

export function BloomingGelMark({ track, bounds, id }) {
  const { points, color, settings } = track;
  const spread = settings.spread / 100;
  const finalWidth = track.width * bounds.width / 100;
  const inputWidth = finalWidth / (1 + spread * 1.2);
  const first = points[0];
  const tap = points.every(point => point.x === first.x && point.y === first.y);
  const coordinates = points.map(({ x, y }) => [bounds.x + x * bounds.width, bounds.y + y * bounds.height]);
  const preset = settings.preset;
  if (preset) {
    const [x, y] = coordinates[0];
    const scale = bloomingPresetWidth(track, bounds) / 96;
    return <g data-blooming-gel="" data-bloom-color={color} data-bloom-spread={settings.spread}
      data-bloom-preset={preset} transform={`translate(${x} ${y}) scale(${scale})`}>
      <BloomingPresetArt preset={preset} color={color} spread={spread} />
    </g>;
  }
  const trace = (width, paint) => tap
    ? <circle cx={coordinates[0][0]} cy={coordinates[0][1]} r={width / 2} fill={paint} />
    : <polyline points={coordinates.map(point => point.join(',')).join(' ')} fill="none"
      stroke={paint} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;
  const pad = finalWidth;
  const region = { x: bounds.x - pad, y: bounds.y - pad, width: bounds.width + 2 * pad, height: bounds.height + 2 * pad };
  return <g data-blooming-gel="" data-bloom-color={color} data-bloom-spread={settings.spread} data-bloom-preset={preset}>
    <defs>
      <filter id={id} filterUnits="userSpaceOnUse" {...region} colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency={`${6 / bounds.width} ${9 / bounds.width}`} numOctaves="2" seed="17" result="gel" />
        <feDisplacementMap in="SourceGraphic" in2="gel" scale={inputWidth * spread * .64}
          xChannelSelector="R" yChannelSelector="G" />
        <feGaussianBlur stdDeviation={inputWidth * (.018 + spread * .09)} />
      </filter>
      <mask id={id + '-extent'} maskUnits="userSpaceOnUse" {...region}>{trace(finalWidth, 'white')}</mask>
    </defs>
    <g mask={`url(#${id}-extent)`}>
      <g filter={`url(#${id})`} opacity={.2 + spread * .28}>
        {trace(inputWidth * (1 + spread * .72), color)}
      </g>
      <g filter={`url(#${id})`} opacity={.9 - spread * .21}>
        {trace(inputWidth * .83, color)}
      </g>
    </g>
  </g>;
}
