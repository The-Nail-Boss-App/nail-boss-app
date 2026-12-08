import { useEffect, useId, useState } from 'react';
import { FRENCH_TIP_STYLES, FRENCH_TIP_TYPES, normalizeFrenchTipData } from '../design-studio/blueprint';
import { MaterialLayers } from './MaterialRenderer';
import { CreativeAction, CreativeColor, CreativeSlider, MaterialChoice } from './StudioPrimitives';

export const EMPTY_FRENCH_TIPS = () => Array(10).fill(null);

export const isFrenchTipLayer = layer => layer?.type === 'material' && layer.payload?.kind === 'french-tip';

export function createFrenchTipLayer(nailId, data) {
  const { visible = true, ...tip } = data;
  return {
    id: `french-tip-layer-${nailId}`, name: 'French Tip', type: 'material', visible,
    opacity: 1, locked: false, blendMode: 'normal',
    transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 },
    payload: { artwork: true, kind: 'french-tip', nailId, data: tip },
  };
}

export function loadFrenchTips(document) {
  const stored = document?.metadata?.frenchTips;
  if (Array.isArray(stored)) {
    return EMPTY_FRENCH_TIPS().map((_, index) => stored[index] ? {
      ...normalizeFrenchTipData(stored[index]), ...(stored[index].visible === false && { visible: false }),
    } : null);
  }

  // Legacy Studio designs keep French Tip as a distinct layer on each nail.
  const legacyNails = document?.blueprint?.nails || document?.nails;
  if (!Array.isArray(legacyNails)) return EMPTY_FRENCH_TIPS();
  return EMPTY_FRENCH_TIPS().map((_, index) => {
    const layer = legacyNails[index]?.layers?.find((candidate) => candidate?.type === 'frenchTip' && candidate.visible !== false);
    return layer ? normalizeFrenchTipData(layer.data) : null;
  });
}

export function frenchTipPathForBounds(data, bounds) {
  const tip = normalizeFrenchTipData(data);
  const width = bounds.width * tip.smileWidth;
  const left = bounds.x + (bounds.width - width) / 2;
  const right = left + width;
  const bottom = bounds.y + bounds.height;
  const tipY = bottom - bounds.height * tip.tipHeight;
  const depth = bounds.height * tip.smileDepth;
  const curveLift = bounds.height * tip.smileCurve * .12;
  const center = bounds.x + bounds.width / 2;

  if (tip.style === 'reverse') {
    const cutY = bounds.y + bounds.height * tip.tipHeight;
    return `M ${bounds.x} ${bounds.y} L ${bounds.x + bounds.width} ${bounds.y} L ${right} ${cutY} Q ${center} ${cutY - depth - curveLift} ${left} ${cutY} Z`;
  }
  if (tip.style === 'v') {
    return `M ${left} ${tipY} L ${center} ${tipY + depth + bounds.height * .08} L ${right} ${tipY} L ${bounds.x + bounds.width} ${bottom} L ${bounds.x} ${bottom} Z`;
  }
  const angle = tip.style === 'angled' ? bounds.height * .18 : 0;
  const deep = tip.style === 'deep' ? bounds.height * .12 : 0;
  return `M ${left} ${tipY - angle} Q ${center} ${tipY + depth + curveLift + deep} ${right} ${tipY + angle} L ${bounds.x + bounds.width} ${bottom} L ${bounds.x} ${bottom} Z`;
}

export const FRENCH_TIP_TARGET = 'french-tip';

export function ArtworkTargetControl({ target, hasTip, onChange }) {
  return <label className="nail-design-studio__workspace-view studio-artwork-target">Apply to
    <select aria-label="Artwork application target" value={target} onChange={event => onChange(event.target.value)}>
      <option value="whole-nail">Whole Nail</option>
      <option value={FRENCH_TIP_TARGET} disabled={!hasTip}>{hasTip ? 'French Tip' : 'French Tip (add a tip first)'}</option>
    </select>
  </label>;
}

export function tipArtworkPosition(tip, surface, position, previous) {
  const fallback = { x: .5, y: tip.style === 'reverse' ? .05 : .95 };
  if (typeof Path2D !== 'function') return position ?? fallback;
  const { bounds, path } = surface;
  const context = document.createElement('canvas').getContext('2d');
  const nailPath = new Path2D(path);
  const tipPath = new Path2D(frenchTipPathForBounds(tip, bounds));
  const contains = ({ x, y }) => {
    const px = bounds.x + x * bounds.width;
    const py = bounds.y + y * bounds.height;
    return context.isPointInPath(nailPath, px, py) && context.isPointInPath(tipPath, px, py);
  };
  if (position && contains(position)) return position;
  if (previous && contains(previous)) return previous;
  const height = normalizeFrenchTipData(tip).tipHeight;
  const reverse = tip.style === 'reverse';
  for (const fraction of [.5, .25, .75, .1, .9, .04, .02, .01]) {
    const y = reverse ? height * fraction : 1 - height * fraction;
    for (let step = 0; step < 50; step += 1) {
      const offset = step / 100;
      const left = { x: .5 - offset, y };
      const right = { x: .5 + offset, y };
      if (contains(left)) return left;
      if (step && contains(right)) return right;
    }
  }
  return null;
}

// French Tip remains the owner of the application region geometry.
export function frenchTipArtworkBounds(tip, bounds) {
  const { style, tipHeight } = normalizeFrenchTipData(tip);
  const { y, height } = bounds;
  if (style === 'reverse') return { ...bounds, height: height * tipHeight };
  const reach = height * (tipHeight + (style === 'angled' ? .18 : 0));
  return { ...bounds, y: y + height - reach, height: reach };
}

export function frenchTipTargetRegion(data, surface) {
  if (!data || !surface?.path || !surface?.bounds) return null;
  const normalized = normalizeFrenchTipData(data);
  return Object.freeze({
    id: FRENCH_TIP_TARGET,
    label: 'French Tip',
    present: true,
    path: frenchTipPathForBounds(normalized, surface.bounds),
    nailPath: surface.path,
    bounds: Object.freeze({ ...surface.bounds }),
    viewBox: surface.viewBox,
    shapeId: surface.shapeId,
    maskId: surface.maskId,
  });
}

export function FrenchTipRegion({ data, nailPath, bounds, uid }) {
  if (!data || data.visible === false) return null;
  const normalized = normalizeFrenchTipData(data);
  const clipId = `${uid}-french-tip-clip`;
  const tipPath = frenchTipPathForBounds(normalized, bounds);
  return <g data-design-layer="french-tip" data-french-tip-style={normalized.style} data-french-tip-type={normalized.tipType} pointerEvents="none">
    <defs><clipPath id={clipId}><path d={nailPath} /></clipPath></defs>
    <g clipPath={`url(#${clipId})`}><MaterialLayers path={tipPath} surfaceBounds={bounds} finish={normalized.tipType} color={normalized.colorHex} uid={`${uid}-material`} baseProps={{ 'data-french-tip-material': normalized.tipType }} /></g>
  </g>;
}

const STYLE_LABELS = { classic: 'Classic', deep: 'Deep', angled: 'Angled', v: 'V-French', reverse: 'Reverse' };

export function CanonicalNailPreview({ geometry, className = '', children }) {
  const reactId = useId().replace(/:/g, '');
  if (!geometry?.path || !geometry?.bounds || !geometry?.viewBox) return null;
  const ids = { clip: `canonical-nail-${reactId}`, paint: `canonical-paint-${reactId}`, shine: `canonical-shine-${reactId}` };
  return <svg className={`studio-canonical-nail-preview ${className}`.trim()} viewBox={geometry.viewBox} data-canonical-shape={geometry.shapeId} data-canonical-mask={geometry.maskId} data-tip-orientation="down" aria-hidden="true" focusable="false">
    <defs><clipPath id={ids.clip}><path d={geometry.path} /></clipPath></defs>
    <g clipPath={`url(#${ids.clip})`}>{children({ ...ids, bounds: geometry.bounds })}</g>
    <path className="studio-canonical-nail-preview__outline" d={geometry.path} />
  </svg>;
}

function MaterialPreview({ type, color, geometry }) {
  return <CanonicalNailPreview geometry={geometry} className="studio-material-nail-preview">{({ paint, shine, bounds }) => <>
    <defs>
      <linearGradient id={paint} x1="0" y1="0" x2="1" y2="1"><stop stopColor={type === 'Jelly' ? '#ffffff' : color} stopOpacity={type === 'Jelly' ? '.48' : '1'} /><stop offset=".55" stopColor={color} stopOpacity={type === 'Jelly' ? '.72' : '1'} /><stop offset="1" stopColor={type === 'Matte' ? '#5b394d' : '#370f28'} stopOpacity={type === 'Jelly' ? '.55' : '1'} /></linearGradient>
      {type !== 'Matte' && <linearGradient id={shine} x1="0" y1="0" x2="1" y2="0"><stop stopColor="#fff" stopOpacity=".7" /><stop offset=".32" stopColor="#fff" stopOpacity=".08" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>}
    </defs>
    <rect {...bounds} fill={`url(#${paint})`} data-material-preview={type} />
    {type === 'Glitter' && <g className="studio-material-nail-preview__glitter" data-particle-field="true">{[[.25,.2,2],[.68,.28,1.5],[.43,.43,1],[.74,.57,2],[.3,.68,1.4],[.57,.8,1.7]].map(([x,y,r], index) => <circle key={index} cx={bounds.x + bounds.width * x} cy={bounds.y + bounds.height * y} r={r} />)}</g>}
    {type !== 'Matte' && <path d={geometry.path} fill={`url(#${shine})`} opacity={type === 'Jelly' ? '.5' : '.85'} />}
  </>}</CanonicalNailPreview>;
}

function StylePreview({ style, color, geometry }) {
  const representative = normalizeFrenchTipData({ style, tipHeight: style === 'deep' ? .34 : .24, smileCurve: .58, smileDepth: style === 'v' ? .42 : .28, smileWidth: .9 });
  const tipPath = frenchTipPathForBounds(representative, geometry.bounds);
  return <CanonicalNailPreview geometry={geometry} className="studio-french-style-preview">{({ paint }) => <><defs><linearGradient id={paint}><stop stopColor="#bf687f" /><stop offset="1" stopColor="#5c304a" /></linearGradient></defs><path d={geometry.path} fill={`url(#${paint})`} /><path d={tipPath} fill={color} data-french-preview-style={style} /></>}</CanonicalNailPreview>;
}

export function FrenchTipControls({ value, geometry, scope, onScopeChange, onChange, onApply, notice }) {
  const data = normalizeFrenchTipData(value || {});
  const [colorDraft, setColorDraft] = useState(data.colorHex);
  useEffect(() => setColorDraft(data.colorHex), [data.colorHex]);
  const patch = (next) => onChange(normalizeFrenchTipData({ ...data, ...next }));
  return <section className="nail-design-studio__french-tip" aria-label="French Tip controls" data-testid="french-tip-controls">
    <div className="nail-design-studio__french-header"><div><span className="nail-design-studio__feature-kicker">Fashion the free edge</span><strong>{value ? 'French Tip Added' : 'French Tip'}</strong><small>{value ? 'Your tip is ready to make your own.' : 'Shape a distinct tip material with runway precision.'}</small></div>{!value && <CreativeAction className="nail-design-studio__add-french" onClick={() => onChange(data)}>+ Add French Tip</CreativeAction>}</div>
    {value && <fieldset>
      <section className="nail-design-studio__french-section" aria-labelledby="tip-type-heading"><h3 id="tip-type-heading">Tip Type</h3><div className="nail-design-studio__tip-types" role="group" aria-label="Tip Type">{FRENCH_TIP_TYPES.map((type) => <MaterialChoice key={type} label={type} selected={data.tipType === type} onClick={() => patch({ tipType: type })}><MaterialPreview type={type} color={data.colorHex} geometry={geometry} /></MaterialChoice>)}</div></section>
      <section className="nail-design-studio__french-section" aria-labelledby="tip-style-heading"><h3 id="tip-style-heading">Tip Style</h3><div className="nail-design-studio__tip-styles" role="group" aria-label="Tip Style">{FRENCH_TIP_STYLES.map((style) => <button type="button" key={style} aria-pressed={data.style === style} onClick={() => patch({ style })}><StylePreview style={style} color={data.colorHex} geometry={geometry} /><span>{STYLE_LABELS[style]}</span></button>)}</div></section>
      <section className="nail-design-studio__french-section nail-design-studio__tip-color" aria-labelledby="tip-color-heading"><h3 id="tip-color-heading">Tip Color</h3><CreativeColor label="French Tip Color" value={data.colorHex} hexValue={colorDraft} colorAriaLabel="French Tip color" hexAriaLabel="French Tip HEX" onChange={(event) => { const next = event.target.value.toUpperCase(); setColorDraft(next); patch({ colorHex: next }); }} onHexChange={(event) => { const next = event.target.value.toUpperCase(); if (/^#?[0-9A-F]{0,6}$/.test(next)) setColorDraft(next); }} onHexBlur={() => { if (/^#[0-9A-F]{6}$/.test(colorDraft)) patch({ colorHex: colorDraft }); else setColorDraft(data.colorHex); }} /></section>
      <section className="nail-design-studio__french-section nail-design-studio__tip-tuning" aria-labelledby="tip-tuning-heading"><h3 id="tip-tuning-heading">Fine Tuning</h3>{[
        ['Tip height', 'French Tip height', data.tipHeight, 8, 72, 'tipHeight'], ['Smile curve', 'French Tip smile curve', data.smileCurve, 0, 100, 'smileCurve'], ['Smile depth', 'French Tip smile depth', data.smileDepth, 0, 65, 'smileDepth'], ['Smile width', 'French Tip smile width', data.smileWidth, 25, 100, 'smileWidth'],
      ].map(([label, ariaLabel, current, min, max, key]) => <CreativeSlider key={key} label={label} valueLabel={`${Math.round(current * 100)}%`} aria-label={ariaLabel} min={min} max={max} value={Math.round(current * 100)} onChange={(event) => patch({ [key]: Number(event.target.value) / 100 })} />)}</section>
    </fieldset>}
    {value && <><section className="nail-design-studio__apply-scope" role="radiogroup" aria-labelledby="apply-french-heading"><h3 id="apply-french-heading">Apply French Tip To</h3>{[['current','Current Nail'],['selected','Selected Nails'],['left','Left Hand'],['right','Right Hand'],['full','Full Set']].map(([id, label]) => <label key={id}><input type="radio" name="french-scope" value={id} checked={scope === id} onChange={() => onScopeChange(id)} />{label}</label>)}</section>
    <button type="button" className="nail-design-studio__polish-primary" onClick={onApply}>Apply French Tip</button>
    <CreativeAction destructive className="nail-design-studio__remove-french" onClick={() => onChange(null)}>Remove French Tip</CreativeAction></>}
    <output className="nail-design-studio__polish-notice" aria-live="polite">{notice}</output>
  </section>;
}
