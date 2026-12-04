import { CreativeModeSelector, CreativeSlider } from './StudioPrimitives';

const finishes = [
  { value: 'gloss', label: 'Gloss', color: '#ffffff' },
  { value: 'matte', label: 'Matte', color: '#b9b2bf' },
  { value: 'gold-glitter', label: 'Gold Glitter', color: '#eec278' },
  { value: 'silver-glitter', label: 'Silver Glitter', color: '#d5e5f4' },
];

export const topCoatApplication = {
  kind: 'anitaset.top-coat',
  version: 1,
  name: 'Top Coat',
  maxWidth: 48,
  maxTrackWidth: 48,
  validSettings: settings => finishes.some(finish => finish.value === settings.finish),
  tracks: stroke => [{ ...stroke, topCoat: stroke.settings.finish }],
};

export const topCoatPaint = (clipId, finish) => `url(#${clipId}-top-coat-${finish})`;
export const matteLightingMask = clipId => `${clipId}-matte-lighting`;

export function TopCoatControls({ finish, onFinish, width, onWidth, notice }) {
  return <section className="nail-design-studio__effect-creative" aria-label="Top Coat controls">
    <CreativeModeSelector label="Top Coat Finish" options={finishes} value={finish} onChange={onFinish} />
    <p>Drag across the nail to apply the selected finish.</p>
    <CreativeSlider label="Applicator Width" aria-label="Top Coat Width" min="8" max="48" step="1"
      value={width} valueLabel={`${width}%`} onChange={event => onWidth(event.target.valueAsNumber)} />
    {notice && <span role="alert">{notice}</span>}
  </section>;
}

const glitterFlecks = Array.from({ length: 33 }, (_, i) => ({
  x: 1 + ((i * 31 + i * i * 11) % 107) / 5,
  y: 1 + ((i * 47 + i * i * 7) % 107) / 5,
  radius: .24 + (i % 7) * .068,
}));

export function TopCoatPaints({ clipId, bounds }) {
  const id = finish => `${clipId}-top-coat-${finish}`;
  const tile = bounds.width * .24;
  return <defs>
    <linearGradient id={id('gloss')} gradientUnits="userSpaceOnUse"
      x1={bounds.x} x2={bounds.x + bounds.width} y1={bounds.y} y2={bounds.y + bounds.height * .22}>
      <stop stopColor="#fff" stopOpacity=".08" />
      <stop offset=".20" stopColor="#fff" stopOpacity=".13" />
      <stop offset=".28" stopColor="#fff" stopOpacity=".78" />
      <stop offset=".34" stopColor="#fff" stopOpacity=".30" />
      <stop offset=".53" stopColor="#fff" stopOpacity=".03" />
      <stop offset=".82" stopColor="#e8efff" stopOpacity=".25" />
      <stop offset="1" stopColor="#fff" stopOpacity=".09" />
    </linearGradient>
    <linearGradient id={id('matte')} gradientUnits="userSpaceOnUse"
      x1={bounds.x} x2={bounds.x + bounds.width} y1={bounds.y} y2={bounds.y + bounds.height}>
      <stop stopColor="#ffe9eb" stopOpacity=".18" />
      <stop offset=".54" stopColor="#e4dce3" stopOpacity=".09" />
      <stop offset="1" stopColor="#41384c" stopOpacity=".12" />
    </linearGradient>
    {finishes.slice(2).map(({ value, color }) =>
      <pattern key={value} id={id(value)} x={bounds.x} y={bounds.y} width={tile} height={tile}
        patternUnits="userSpaceOnUse" viewBox="0 0 24 24">
        {glitterFlecks.map(({ x, y, radius }, i) => <circle key={i} cx={x} cy={y} r={radius}
          fill={i % 5 === 0 ? '#fff' : color} opacity={.51 + (i % 4) * .14} />)}
        <path d="m4 8 1.2 1.7-1.2 1.7-1.2-1.7Zm13 6 1 1.3-1 1.3-1-1.3Z" fill={color} />
      </pattern>)}
  </defs>;
}
