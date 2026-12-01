import { useEffect, useRef, useState } from 'react';
import { CreativeColor, CreativeSlider } from './StudioPrimitives';
import './DetailBrush.css';
import { eraseTargets } from './brushErase';
import { MAX_POINTS } from './brushHistory';

import { applicationTracks, detailApplication, normalizePoint } from './creativeApplication';
export { normalizePoint } from './creativeApplication';

export function DetailBrushControls({ color, width, onColor, onWidth, notice, mode, onMode }) {
  const [draft, setDraft] = useState(color);
  function changeColor(value) {
    setDraft(value);
    if (/^#[0-9a-f]{6}$/i.test(value)) onColor(value.toUpperCase());
  }
  return <section className="studio-detail-brush" aria-label="Detail Brush controls">
    <h3>Detail Brush</h3>
    <fieldset><legend>Brush mode</legend>{['Pen','Eraser','Pan'].map(tool =>
      <label key={tool}><input type="radio" name="detail-brush-mode" checked={mode === tool} onChange={() => onMode(tool)}/>{tool}</label>)}</fieldset>
    {mode === 'Pen' && <CreativeColor label="Brush color" value={color} hexValue={draft}
      onChange={event => changeColor(event.target.value)} onHexChange={event => changeColor(event.target.value)}
      onHexBlur={() => setDraft(color)} />}
    {mode !== 'Pan' && <CreativeSlider label={mode === 'Eraser' ? 'Eraser width' : 'Brush width'} aria-label={mode === 'Eraser' ? 'Eraser width' : 'Brush width'} min={1} max={12} value={width}
      valueLabel={width + '%'} onChange={event => onWidth(Number(event.target.value))} />}
    <small>{mode === 'Pan' ? 'Drag to move the Nail Desk.' : 'Use Save Changes to keep edits on the active nail.'}</small>
    {notice && <span role="alert">{notice}</span>}
  </section>;
}

function sample(event, bounds) {
  const matrix = event.currentTarget.getScreenCTM();
  if (!matrix) return null;
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  return Number.isFinite(point.x) && Number.isFinite(point.y) ? normalizePoint(point.x, point.y, bounds) : null;
}

function BrushMark({ stroke, bounds }) {
  const vertices = stroke.points.map(p => [bounds.x + p.x * bounds.width, bounds.y + p.y * bounds.height].join(','));
  const width = bounds.width * stroke.width / 100;
  if (vertices.every(vertex => vertex === vertices[0])) {
    const p = stroke.points[0];
    return <circle cx={bounds.x + p.x * bounds.width} cy={bounds.y + p.y * bounds.height} r={width / 2} fill={stroke.color} />;
  }
  return <polyline points={vertices.join(' ')} fill="none" stroke={stroke.color} strokeWidth={width}
    strokeLinejoin="round" strokeLinecap="round" />;
}

export function ApplicationMarks({ tracks, bounds }) {
  return tracks.map((track, index) => <BrushMark key={index} stroke={track} bounds={bounds}/>);
}

export function DetailBrushLayer({ strokes = [], enabled, clipId, path, bounds, color, width, commit, mode = 'Pen', owner, frame, profile = detailApplication }) {
  const gesture = useRef(null);
  const hitPath = useRef(null);
  const [preview, setPreview] = useState(null);
  const [hover, setHover] = useState(null);
  useEffect(() => {
    function discard() {
      const active = gesture.current;
      gesture.current = null;
      if (active && owner?.current === active) owner.current = null;
      if (active?.target.hasPointerCapture?.(active.id)) active.target.releasePointerCapture(active.id);
      setPreview(null);
      setHover(null);
    }
    function checkFrame() {
      const active = gesture.current;
      if (active && active.target.getScreenCTM()?.toString() !== active.matrix) discard();
    }
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(checkFrame) : null;
    if (hitPath.current) observer?.observe(hitPath.current.ownerSVGElement);
    window.addEventListener('blur', discard);
    window.addEventListener('scroll', checkFrame, true);
    window.addEventListener('resize', checkFrame);
    return () => {
      window.removeEventListener('blur', discard);
      window.removeEventListener('scroll', checkFrame, true);
      window.removeEventListener('resize', checkFrame);
      observer?.disconnect();
      discard();
    };
  }, [mode, enabled, path, frame, owner]);
  function start(event) {
    if (!event.isPrimary || event.pointerType === 'touch' || mode === 'Pan' || event.button !== 0 ||
        event.shiftKey || event.ctrlKey || event.metaKey || owner?.current || gesture.current) return;
    const point = sample(event, bounds);
    if (!point) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const stroke = { color, width, points: [point] };
    const active = { id: event.pointerId, stroke, target: event.currentTarget,
      matrix: event.currentTarget.getScreenCTM().toString() };
    gesture.current = active;
    owner.current = active;
    setPreview(stroke);
  }
  function discard(event) {
    if (!gesture.current || gesture.current.id !== event.pointerId) return;
    gesture.current = null;
    owner.current = null;
    setPreview(null);
  }
  function update(event, finish) {
    const active = gesture.current;
    if (!active || event.pointerId !== active.id) return;
    event.stopPropagation();
    const point = sample(event, bounds);
    if (!point || event.currentTarget.getScreenCTM().toString() !== active.matrix) { discard(event); return; }
    if (active.stroke.points.length >= MAX_POINTS) { discard(event); commit(null, 'A gesture can contain at most 4,096 samples.'); return; }
    const stroke = { ...active.stroke, points: [...active.stroke.points, point] };
    if (!finish) { active.stroke = stroke; setPreview(stroke); return; }
    discard(event);
    if (mode === 'Eraser') {
      const target = event.currentTarget;
      const inside = (x,y) => target.isPointInFill(new DOMPoint(x,y));
      stroke.targets = eraseTargets(strokes, stroke, bounds, inside);
      if (stroke.targets.length > 256) { commit(null, 'One erase can affect at most 256 strokes.'); return; }
      if (!stroke.targets.length) return;
    }
    commit(stroke);
  }
  const erasing = mode === 'Eraser' && enabled;
  const ring = preview?.points.at(-1) || hover;
  const masks = strokes.map(record => erasing && preview && record.eligible ? [...record.masks,preview] : record.masks || []);
  // Store a swept path once even when the gesture affects hundreds of strokes.
  const footprints = new Map();
  for (const items of masks) for (const mask of items) {
    if (!footprints.has(mask)) footprints.set(mask,clipId+'-sweep-'+footprints.size);
  }
  if (!enabled && !strokes.length) return null;
  return <g data-design-layer="brush" clipPath={'url(#' + clipId + ')'}>
    <defs>{Array.from(footprints, ([shape,id]) => <g key={id} id={id}><BrushMark bounds={bounds} stroke={{...shape,color:'black'}}/></g>)}
      {masks.map((items,i) => items.length > 0 && <mask key={i} id={clipId+'-erase-'+i} maskUnits="userSpaceOnUse" {...bounds}>
      <rect {...bounds} fill="white"/>{items.map((item,j) => <use key={j} href={'#'+footprints.get(item)}/>)}
    </mask>)}</defs>
    <g pointerEvents="none" data-brush-marks="">{strokes.map((record,i) =>
      <g key={record.id || i} mask={masks[i].length ? 'url(#'+clipId+'-erase-'+i+')' : undefined}>
        <ApplicationMarks tracks={record.tracks || applicationTracks(profile, record.stroke || record)} bounds={bounds}/>
      </g>)}</g>
    {preview && !erasing && <g pointerEvents="none" data-brush-preview=""><ApplicationMarks tracks={applicationTracks(profile, preview)} bounds={bounds}/></g>}
    {erasing && ring && <circle pointerEvents="none" cx={bounds.x+ring.x*bounds.width} cy={bounds.y+ring.y*bounds.height}
      r={width*bounds.width/200} fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke"/>}
    {enabled && mode !== 'Pan' && <path ref={hitPath} d={path} className="studio-detail-brush-hit" fill="transparent" pointerEvents="fill"
      onPointerDown={start} onPointerMove={event => {
        if (erasing && event.pointerType !== 'touch') setHover(sample(event,bounds));
        update(event,false);
      }} onPointerLeave={() => setHover(null)} onPointerUp={event => update(event,true)}
      onPointerCancel={discard} onLostPointerCapture={discard} onClick={event => { if (!event.shiftKey && !event.ctrlKey && !event.metaKey) event.stopPropagation(); }}/>}
  </g>;
}
