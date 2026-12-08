import { useEffect, useId, useState } from 'react';
import { CreativeAction, CreativeColor } from './StudioPrimitives';
import { isArtworkColor } from './artworkColor';

export const ombreColorKeys = ['colorA', 'colorB', 'colorC', 'colorD', 'colorE'];
export const ombreColors = value => ombreColorKeys.map(key => value[key]).filter(isArtworkColor);
const newColors = ['#D8A5EF', '#F8C0A4', '#FFF3D1'];
const ordinals = ['first', 'second', 'third', 'fourth', 'fifth'];

export function OmbreGradient({ id, value }) {
  const colors = ombreColors(value);
  const angle = value.direction * Math.PI / 180;
  const x = Math.sin(angle), y = -Math.cos(angle);
  const span = (Math.abs(x) + Math.abs(y)) / 2;
  return <linearGradient id={id} x1={.5 - x * span} y1={.5 - y * span}
    x2={.5 + x * span} y2={.5 + y * span}>
    {colors.map((color, i) => <stop key={i} offset={i / (colors.length - 1)} stopColor={color} />)}
  </linearGradient>;
}

export function OmbrePreview({ surface, value }) {
  const id = useId();
  return <div className="nail-design-studio__ombre-result">
    <svg className="nail-design-studio__ombre-preview" viewBox={surface.viewBox} role="img"
      aria-label="Ombré preview on the selected nail, tip down" data-tip-orientation="down" data-direction={value.direction}>
      <defs>
        <OmbreGradient id={id} value={value} />
        <linearGradient id={id + '-light'}><stop stopColor="white" stopOpacity=".28" />
          <stop offset=".45" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="black" stopOpacity=".24" />
        </linearGradient>
      </defs>
      <path d={surface.path} fill={surface.materialStyle.baseTint} />
      <path d={surface.path} fill={`url(#${id})`} opacity={value.opacity} />
      <path d={surface.path} fill={`url(#${id}-light)`} />
    </svg>
  </div>;
}

function OmbreColor({ value, onChange, ...props }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return <CreativeColor {...props} value={value} hexValue={draft}
    onChange={event => onChange(event.target.value.toUpperCase())}
    onHexChange={event => {
      const next = event.target.value.toUpperCase();
      if (/^#?[0-9A-F]{0,6}$/.test(next)) setDraft(next);
      if (isArtworkColor(next)) onChange(next);
    }}
    onHexBlur={() => isArtworkColor(draft) ? onChange(draft) : setDraft(value)} />;
}

export function OmbreColorFields({ value, onChange, editing = false }) {
  const colors = ombreColors(value);
  return <>
    <div className="nail-design-studio__ombre-colors">
      {colors.map((color, i) => {
        const label = editing ? `Layer ${ordinals[i]} color` : `Color ${'ABCDE'[i]}`;
        return <OmbreColor key={ombreColorKeys[i]} label={label} value={color}
          colorAriaLabel={label} hexAriaLabel={label + ' HEX'}
          onChange={next => onChange({ ...value, [ombreColorKeys[i]]: next })} />;
      })}
    </div>
    <div className="nail-design-studio__ombre-actions">
      <CreativeAction disabled={colors.length === 5}
        onClick={() => onChange({ ...value, [ombreColorKeys[colors.length]]: newColors[colors.length - 2] })}>Add color</CreativeAction>
      {colors.length > 2 && <CreativeAction onClick={() => {
        const next = { ...value };
        delete next[ombreColorKeys[colors.length - 1]];
        onChange(next);
      }}>Remove last color</CreativeAction>}
    </div>
  </>;
}
