import { CreativeModeSelector, CreativeSlider } from './StudioPrimitives';

const foils = [
  { value: 'gold', label: 'Cracked Gold', color: '#e3b55b', shadow: '#72401c', highlight: '#fff4bd' },
  { value: 'silver', label: 'Silver Mosaic', color: '#abbfda', shadow: '#434d68', highlight: '#f8fbff' },
  { value: 'opal', label: 'Opal Shards', color: '#c3a2eb', shadow: '#6b5295', highlight: '#dcfff8' },
];

export const transferFoilApplication = {
  kind: 'anitaset.transfer-foil',
  version: 1,
  name: 'Transfer Foils',
  maxWidth: 48,
  maxTrackWidth: 48,
  validSettings: settings => foils.some(foil => foil.value === settings.foil),
  tracks: stroke => [{ ...stroke, foil: stroke.settings.foil }],
};

export const foilPaint = (clipId, foil) => `url(#${clipId}-foil-${foil})`;

export function TransferFoilControls({ foil, onFoil, width, onWidth, notice }) {
  return <section className="nail-design-studio__effect-creative" aria-label="Transfer Foils controls">
    <CreativeModeSelector label="Foil Pattern" options={foils} value={foil} onChange={onFoil} />
    <p>Press for a spot transfer or swipe to transfer across the nail.</p>
    <CreativeSlider label="Transfer Width" min="8" max={transferFoilApplication.maxWidth}
      step="1" value={width} valueLabel={`${width}%`} onChange={event => onWidth(event.target.valueAsNumber)} />
    {notice && <span role="alert">{notice}</span>}
  </section>;
}

const fragments = {
  gold: 'M0 2 6 1 9 5 7 7 2 8 0 6ZM10 5 17 3 20 6 19 11 14 12 11 9ZM3 10 8 9 12 13 9 17 4 16 2 13ZM13 14 18 13 22 15 21 21 16 22 12 19ZM1 18 6 18 8 22 3 23Z',
  silver: 'M1 3 5 1 9 3 5 7ZM7 8 11 3 17 4 13 9ZM15 10 20 5 23 9 18 14ZM2 10 5 9 10 12 5 16 1 15ZM8 16 12 11 16 14 13 19ZM1 20 5 18 9 20 5 23ZM15 21 18 16 23 15 21 22Z',
  opal: 'M1 1 11 3 8 7 3 8ZM13 2 22 5 17 10 12 8ZM1 11 8 9 13 13 7 16 2 15ZM15 13 22 11 23 18 18 17ZM1 18 8 18 12 23 4 22ZM12 16 17 19 15 23 10 20Z',
};

export function TransferFoilPaints({ clipId, bounds }) {
  const size = bounds.width * .42;
  return <defs>
    {foils.map(({ value, color, shadow, highlight }) => {
      const id = `${clipId}-foil-${value}`;
      return <pattern key={value} id={id} x={bounds.x} y={bounds.y} width={size} height={size}
        patternUnits="userSpaceOnUse">
        <g transform={`scale(${size / 24})`}>
          <linearGradient id={`${id}-metal`} x2="88%" y2="58%">
            <stop stopColor={shadow} />
            <stop offset=".34" stopColor={color} />
            <stop offset=".48" stopColor={highlight} />
            <stop offset=".65" stopColor={color} />
            <stop offset="1" stopColor={shadow} />
          </linearGradient>
          <path d={fragments[value]} fill={`url(#${id}-metal)`} />
        </g>
      </pattern>;
    })}
  </defs>;
}
