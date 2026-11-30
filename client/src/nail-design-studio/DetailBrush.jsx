import { useRef, useState } from 'react';
import { CreativeColor, CreativeSlider } from './StudioPrimitives';
import './DetailBrush.css';
import { MAX_POINTS } from './brushHistory';

export function DetailBrushControls({ color, width, onColor, onWidth, notice }) {
  const [draft, setDraft] = useState(color);
  function changeColor(value) {
    setDraft(value);
    if (/^#[0-9a-f]{6}$/i.test(value)) onColor(value.toUpperCase());
  }
  return <section className="studio-detail-brush" aria-label="Detail Brush controls">
    <h3>Detail Brush</h3>
    <CreativeColor label="Brush color" value={color} hexValue={draft}
      onChange={event => changeColor(event.target.value)} onHexChange={event => changeColor(event.target.value)}
      onHexBlur={() => setDraft(color)} />
    <CreativeSlider label="Brush width" aria-label="Brush width" min={1} max={12} value={width}
      valueLabel={width + '%'} onChange={event => onWidth(Number(event.target.value))} />
    <small>Draw on the active nail. Use Save Changes to keep strokes with your design.</small>
    {notice && <span role="alert">{notice}</span>}
  </section>;
}

export function normalizePoint(x, y, bounds) {
  // Keep outside samples: the silhouette clips the line at its actual intersection.
  return { x: (x - bounds.x) / bounds.width, y: (y - bounds.y) / bounds.height };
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

function BrushInput({ path, bounds, color, width, commit }) {
  const gesture = useRef(null);
  const [preview, setPreview] = useState(null);
  function start(event) {
    if (!event.isPrimary || event.button !== 0 || event.shiftKey || event.ctrlKey || event.metaKey || gesture.current) return;
    const point = sample(event, bounds);
    if (!point) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const stroke = { color, width, points: [point] };
    gesture.current = { id: event.pointerId, stroke };
    setPreview(stroke);
  }
  function update(event, finish) {
    const active = gesture.current;
    if (!active || event.pointerId !== active.id) return;
    event.stopPropagation();
    const point = sample(event, bounds);
    if (!point) { discard(event); return; }
    if (active.stroke.points.length >= MAX_POINTS) { discard(event); commit(null); return; }
    const stroke = { ...active.stroke, points: [...active.stroke.points, point] };
    if (finish) {
      gesture.current = null;
      setPreview(null);
      commit(stroke);
    } else {
      active.stroke = stroke;
      setPreview(stroke);
    }
  }
  function discard(event) {
    if (gesture.current?.id !== event.pointerId) return;
    gesture.current = null;
    setPreview(null);
  }
  return <>
    {preview && <g pointerEvents="none" data-brush-preview=""><BrushMark stroke={preview} bounds={bounds}/></g>}
    <path d={path} className="studio-detail-brush-hit" fill="transparent" pointerEvents="fill"
      onPointerDown={start} onPointerMove={event => update(event, false)} onPointerUp={event => update(event, true)}
      onPointerCancel={discard} onLostPointerCapture={discard} onClick={event => { if (!event.shiftKey && !event.ctrlKey && !event.metaKey) event.stopPropagation(); }}/>
  </>;
}

export function DetailBrushLayer({ strokes, enabled, clipId, ...props }) {
  if (!enabled && !strokes?.length) return null;
  return <g data-design-layer="brush" clipPath={'url(#' + clipId + ')'}>
    <g pointerEvents="none" data-brush-marks="">{strokes?.map((stroke, i) => <BrushMark key={i} stroke={stroke} bounds={props.bounds}/>)}</g>
    {enabled && <BrushInput {...props}/>}
  </g>;
}
