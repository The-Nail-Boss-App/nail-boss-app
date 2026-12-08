import { useContext, useId, useState } from 'react';
import { isArtworkColor } from './artworkColor';
import { ShellViewAngle } from './Encapsulation';
import { CreativeColor, CreativeDirectionSelector, CreativeSlider } from './StudioPrimitives';
import { COLOR_BLOCK_DEFAULTS, FINISH_DEFAULTS } from './polishFinish';

const between = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;

export const auraApplication = {
  kind: 'anitaset.aura', version: 1, name: 'Aura',
  validSettings: ({ centerColor, auraColor, centerX, centerY, size, softness, intensity }) =>
    [centerColor, auraColor].every(isArtworkColor) &&
    [centerX, centerY, softness, intensity].every(value => between(value, 0, 1)) && between(size, .12, 1),
  tracks: stroke => [{ ...stroke, surfaceEffect: 'Aura' }],
};

export const catEyeApplication = {
  kind: 'anitaset.cat-eye', version: 1, name: 'Cat Eye',
  validSettings: ({ stripeDirection, stripeWidth, stripeStrength, stripePosition }) =>
    between(stripeDirection, 0, 360) && [stripeWidth, stripeStrength, stripePosition].every(value => between(value, 0, 1)),
  tracks: stroke => [{ ...stroke, surfaceEffect: 'Cat Eye' }],
};

const blockDirections = [
  { value: 'vertical', label: 'Vertical' }, { value: 'horizontal', label: 'Horizontal' }, { value: 'diagonal', label: 'Diagonal' },
];

export const colorBlockApplication = {
  kind: 'anitaset.color-block', version: 1, name: 'Color Block',
  validSettings: ({ secondaryColor, direction, splitPosition, opacity }) =>
    isArtworkColor(secondaryColor) && blockDirections.some(option => option.value === direction) &&
    between(splitPosition, .05, .95) && between(opacity, 0, 1),
  tracks: stroke => [{ ...stroke, surfaceEffect: 'Color Block' }],
};

export const surfaceEffects = { Aura: auraApplication, 'Cat Eye': catEyeApplication, ColorBlock: colorBlockApplication };

export function surfaceEffectDraft(id, effect) {
  if (id === 'ColorBlock') {
    const settings = effect?.id === id ? { ...COLOR_BLOCK_DEFAULTS, ...effect.parameters } : COLOR_BLOCK_DEFAULTS;
    return { ...settings, baseColor: settings.primaryColor, splitPosition: Math.min(.95, Math.max(.05, settings.splitPosition)) };
  }
  const defaults = id === 'Aura' ? { centerX: .5, centerY: .46, size: .58 } : { stripePosition: .5 };
  return { ...defaults, ...FINISH_DEFAULTS[id], ...(effect?.id === id ? effect.parameters : {}) };
}

function EffectColor({ label, value, onChange, ariaLabel, hexAriaLabel }) {
  const [draft, setDraft] = useState(null);
  return <CreativeColor label={label} value={value} colorAriaLabel={ariaLabel} hexAriaLabel={hexAriaLabel} hexValue={draft ?? value}
    onChange={event => { setDraft(null); onChange(event.target.value.toUpperCase()); }}
    onHexChange={event => { if (/^#?[0-9a-f]{0,6}$/i.test(event.target.value)) setDraft(event.target.value.toUpperCase()); }}
    onHexBlur={() => { if (isArtworkColor(draft)) onChange(draft); setDraft(null); }} />;
}

export function SurfaceEffectFields({ effect, value, onChange, editing = false }) {
  const control = (key, label, min = 0, max = 1, step = .01) =>
    <CreativeSlider key={key} label={label} aria-label={label} min={min} max={max} step={step}
      value={value[key]} valueLabel={max === 360 ? `${value[key]}°` : `${Math.round(value[key] * 100)}%`}
      onChange={event => onChange(key, event.target.valueAsNumber)} />;
  const color = (key, label, ariaLabel, hexAriaLabel) =>
    <EffectColor label={label} value={value[key]} ariaLabel={ariaLabel} hexAriaLabel={hexAriaLabel} onChange={color => onChange(key, color)} />;
  const isAura = effect === 'Aura';
  const isBlock = effect === 'Color Block';
  return <>
    {!editing && <svg viewBox="0 0 60 100" width="60" height="100" role="img" aria-label={`${effect} preview`}>
      <SurfaceEffectMark effect={effect} color={value.baseColor} settings={value}
        bounds={{ x: 0, y: 0, width: 60, height: 100 }} rounded />
    </svg>}
    {isBlock ? <>
      {color('baseColor', 'Region one', 'Color A', 'Color A HEX')}
      {color('secondaryColor', 'Region two', 'Color B', 'Color B HEX')}
      <CreativeDirectionSelector label="Block Direction" options={blockDirections} value={value.direction}
        colors={[value.baseColor, value.secondaryColor]} onChange={direction => onChange('direction', direction)} />
      {control('splitPosition', 'Split Position', .05, .95)}
    </> : <>
    {color('baseColor', isAura ? 'Aura base' : 'Magnetic color', 'Base Color picker')}
    {isAura ? <>
      {color('centerColor', 'Aura center', 'Aura center color')}
      {color('auraColor', 'Aura halo', 'Aura color')}
      {control('centerX', 'Aura center horizontal')}
      {control('centerY', 'Aura center vertical')}
      {control('size', 'Aura size', .12)}
      {control('softness', 'Aura softness')}
      {control('intensity', 'Aura intensity')}
    </> : <>
      {control('stripeDirection', 'Stripe direction', 0, 360, 1)}
      {control('stripePosition', 'Stripe position')}
      {control('stripeWidth', 'Stripe width')}
      {control('stripeStrength', 'Stripe strength')}
    </>}
    </>}
  </>;
}

export function SurfaceEffectMark({ effect, color, settings, bounds, rounded = false }) {
  const id = useId();
  const angle = useContext(ShellViewAngle);
  if (effect === 'Color Block') {
    const layer = { direction: settings.direction, position: settings.splitPosition,
      colors: [color, settings.secondaryColor], opacity: settings.opacity };
    return <ColorBlockRegions layer={layer} bounds={bounds} />;
  }
  const { x, y, width, height } = bounds;
  const isAura = effect === 'Aura';
  const { size, centerX, centerY, softness, intensity, centerColor, auraColor } = settings;
  const magneticAngle = settings.stripeDirection + angle * .36;
  const stripeCentre = Math.max(.05, Math.min(.95, settings.stripePosition + angle / 440));
  const stripeWidth = .015 + settings.stripeWidth * .22;
  const power = settings.stripeStrength * (.76 + Math.cos(angle * Math.PI / 95) * .24);
  const rx = rounded ? 19 : 0;
  return <g data-surface-effect={effect} data-magnetic-angle={isAura ? undefined : magneticAngle}
    data-magnetic-position={isAura ? undefined : stripeCentre} data-angle-preview={isAura ? undefined : angle}>
    <defs>{isAura ?
      <radialGradient id={id} cx={centerX} cy={centerY} r={size}>
        <stop offset="0" stopColor={centerColor} stopOpacity={intensity} />
        <stop offset={.21 + (1 - softness) * .42} stopColor={auraColor} stopOpacity={intensity} />
        <stop offset={.72 + (1 - softness) * .25} stopColor={auraColor} stopOpacity={intensity * .31} />
        <stop offset="1" stopColor={auraColor} stopOpacity="0" />
      </radialGradient> :
      <linearGradient id={id} x2="1" y2="0" gradientTransform={`rotate(${magneticAngle} .5 .5)`}>
        <stop offset={Math.max(0, stripeCentre - stripeWidth * 2)} stopColor="#FDE3F3" stopOpacity="0" />
        <stop offset={Math.max(0, stripeCentre - stripeWidth)} stopColor="#F8A9DA" stopOpacity={power * .37} />
        <stop offset={stripeCentre} stopColor="#FFF3FA" stopOpacity={power} />
        <stop offset={Math.min(1, stripeCentre + stripeWidth)} stopColor="#FFBAEA" stopOpacity={power * .42} />
        <stop offset={Math.min(1, stripeCentre + stripeWidth * 2)} stopColor="#FDE3F3" stopOpacity="0" />
      </linearGradient>}
    </defs>
    <rect {...{ x, y, width, height, rx }} fill={color} />
    <rect {...{ x, y, width, height, rx }} fill={`url(#${id})`} />
  </g>;
}

export function ColorBlockRegions({ layer, bounds, clipId }) {
  const { x, y, width, height } = bounds;
  const position = Math.min(1, Math.max(0, Number(layer.position)));
  let first;
  if (layer.direction === 'horizontal') {
    const split = y + height * position;
    first = `${x},${y} ${x + width},${y} ${x + width},${split} ${x},${split}`;
  } else if (layer.direction === 'diagonal') {
    const top = x + width * Math.min(1, position * 2);
    const bottom = x + width * Math.max(0, position * 2 - 1);
    first = `${x},${y} ${top},${y} ${bottom},${y + height} ${x},${y + height}`;
  } else {
    const split = x + width * position;
    first = `${x},${y} ${split},${y} ${split},${y + height} ${x},${y + height}`;
  }
  return <g data-effect-layer="color-block" data-block-direction={layer.direction} data-split-position={position} clipPath={clipId ? `url(#${clipId})` : undefined} opacity={layer.opacity}>
    <rect data-color-block-region="b" {...bounds} fill={layer.colors[1]} />
    <polygon data-color-block-region="a" points={first} fill={layer.colors[0]} />
  </g>;
}
