import { memo, useEffect, useRef, useState } from 'react';
import {
  arrangements, arrange, changePose, dimensions, drawPresentation, hitTest, middle,
  positions, singlePose, templateSettings,
} from './presentation';
import { presetLibrary } from './presetLibrary';
import './PresentationDesigner.css';

const PreviewTile = memo(function PreviewTile({ image, index, background }) {
  const ref = useRef(null);
  useEffect(() => {
    drawPresentation(ref.current, image, null, { ...arrange(index), background, format: 'Landscape' },
      { width: 240, thumbnail: true });
  }, [image, index, background]);
  return <canvas ref={ref} aria-hidden="true" />;
});

function Slider({ label, value, min, max, unit = '', update }) {
  return <label className="pd-slider">{label}<span>{Math.round(value)}{unit}</span>
    <input type="range" min={min} max={max} value={Math.round(value)}
      onChange={e => update(Number(e.target.value))} />
  </label>;
}

function Library({ state, restore }) {
  const single = state.poses.length === 1;
  const [name, setName] = useState('');
  const [notice, setNotice] = useState('');
  const [templates, setTemplates] = useState(undefined);
  const [pending, setPending] = useState(false);
  const writable = Boolean(navigator.locks);
  const [remove, setRemove] = useState(null);
  const [conflict, setConflict] = useState(null);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    presetLibrary(single).then(result => {
      if (active) {
        setTemplates(result.entries);
        setConflict(result.conflict);
      }
    }).catch(() => { if (active) setTemplates(null); });
    return () => { active = false; };
  }, [single, attempt]);
  async function mutate(target = null, review = null) {
    if (pending || !writable) return;
    setPending(true);
    setNotice(review ? 'Checking layouts…' : target ? 'Removing layout…' : 'Saving layout…');
    const label = name.trim();
    try {
      const result = await presetLibrary(single, { target, label, review, settings: templateSettings(state, single) });
      setTemplates(result.entries);
      setConflict(result.conflict);
      setRemove(null);
      setNotice(result.notice || (result.changed ?
        (target ? 'Layout removed.' : 'Layout saved on this browser.') : ''));
      if (result.changed && !target) setName(current => current.trim() === label ? '' : current);
    } catch { setNotice('Could not save on this browser. Check browser storage and retry. You can still download your presentation.'); }
    finally { setPending(false); }
  }
  if (templates === undefined) return <p role="status">Loading layouts…</p>;
  if (!templates) return <div role="alert">
    <p>Saved layouts are unavailable in this browser.</p>
    Close older tabs and check browser storage. Do not clear site data.
    <button type="button" onClick={() => { setTemplates(undefined); retry(attempt + 1); }}>Retry layouts</button>
  </div>;
  return <section className="pd-library">
    <h3>My layouts</h3>
    <p>Save the arrangement and styling on this browser. Each design keeps its own artwork and text.</p>
    {conflict && <div role="alert">
      Older layouts changed. Close older tabs. Review the earlier layouts below before continuing.
      Keeping current layouts leaves the older copies separate. Apply an older layout to save it under a new name.
      {conflict.older.map(t => <button key={t.id} type="button"
        onClick={() => restore(t.settings)}>Apply older {t.name}</button>)}
      <button type="button" disabled={!writable || pending}
        onClick={() => mutate(null, conflict.source)}>Keep current layouts</button>
    </div>}
    <label>Layout name<input value={name} maxLength={48} onChange={e => setName(e.target.value)} /></label>
    <button type="button" disabled={!writable || pending || !!conflict || !name.trim()} onClick={() => mutate()}>Save layout</button>
    <p role="status">{notice || (!writable && 'You can apply layouts here. Saving and deleting require browser lock support.')}</p>
    {templates.map(t => <div key={t.id} className="pd-row">
      <button type="button" onClick={() => {
        restore(t.settings);
        setNotice('Applied ' + t.name);
        setRemove(null);
      }}>{t.name}</button>
      {remove === t.id ? <>
        <button type="button" disabled={pending || !writable || !!conflict} onClick={() => mutate(t)}>Confirm delete</button>
        <button type="button" disabled={pending} onClick={() => setRemove(null)}>Cancel</button>
      </> : <button type="button" disabled={pending || !writable || !!conflict} aria-label={'Delete ' + t.name} onClick={() => setRemove(t.id)}>Delete</button>}
    </div>)}
  </section>;
}

export function PresentationDesigner({ image, logo, nails, title, artist, state, update, busy, editTitle, editArtist, controls }) {
  const single = state.poses.length === 1;
  const board = useRef(null);
  const drag = useRef(null);
  const sliding = useRef(false);
  const [selected, select] = useState(null);
  const [moving, setMoving] = useState(null);
  const [snap, setSnap] = useState(true);
  const [past, setPast] = useState([]);
  const [future, setFuture] = useState([]);
  const shown = moving || state;
  const index = selected ?? state.signature;
  const current = positions(shown)[index];
  const height = dimensions[state.format];
  useEffect(() => {
    drawPresentation(board.current, image, logo, shown, { width: 1200, selected: selected ?? -1, title, artist });
  }, [image, logo, shown, selected, title, artist]);

  function apply(next) {
    // A continuous pointer gesture should undo in a single step.
    if (sliding.current !== 'recorded') setPast(history => [...history.slice(-49), state]);
    if (sliding.current) sliding.current = 'recorded';
    setFuture([]);
    update(next);
  }
  function choose(layout) {
    apply({ ...state, ...(single ? singlePose() : arrange(layout, state.signature)) });
    select(null);
  }
  function adjust(changes) {
    select(index);
    apply(changePose(state, index, changes));
  }
  function point(event) {
    const r = board.current.getBoundingClientRect();
    return { x: (event.clientX - r.left) * 960 / r.width - 480,
      y: (event.clientY - r.top) * height / r.height - middle(state, title, artist) };
  }
  function start(event) {
    if (busy || drag.current || event.button !== 0) return;
    const { x, y } = point(event);
    const i = hitTest(state, x, y);
    select(i < 0 ? null : i);
    if (i < 0) return;
    sliding.current = false;
    board.current.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, i, x, y };
  }
  function move(event) {
    const from = drag.current;
    if (!from || from.id !== event.pointerId) return;
    const { x, y } = point(event);
    if (!from.next && Math.hypot(x - from.x, y - from.y) < 3) return;
    const points = positions(state);
    const origin = points[from.i];
    function align(axis, value) {
      if (!snap) return value;
      const anchors = [0, ...points.filter((_, i) => i !== from.i).map(p => p[axis])];
      const closest = anchors.reduce((best, a) => Math.abs(value - a) < Math.abs(value - best) ? a : best);
      return Math.abs(value - closest) <= 7 ? closest : value;
    }
    from.next = changePose(state, from.i, {
      x: align('x', origin.x + x - from.x), y: align('y', origin.y + y - from.y),
    });
    setMoving(from.next);
  }
  function finish(event) {
    const from = drag.current;
    if (!from || from.id !== event.pointerId) return;
    if (event.type === 'pointerup' && from.next) apply(from.next);
    drag.current = null;
    setMoving(null);
  }
  function nudge(event) {
    const delta = { ArrowUp: [0,-1], ArrowDown: [0,1], ArrowLeft: [-1,0], ArrowRight: [1,0] }[event.key];
    if (!delta || busy) return;
    event.preventDefault();
    event.stopPropagation();
    const step = event.shiftKey ? 10 : 1;
    adjust({ x: current.x + delta[0] * step, y: current.y + delta[1] * step });
  }
  function spotlight(value) {
    const poses = state.poses.slice();
    [poses[value], poses[state.signature]] = [poses[state.signature], poses[value]];
    apply({ ...state, signature: value, poses });
    select(value);
  }
  const options = nails.map(({ finger }, i) => <option key={finger} value={i}>{finger}</option>);
  return <div className="ec-content pd-content">
    <section className="ec-preview pd-preview" aria-label="Presentation preview">
      <div className="pd-stage" data-transparent={shown.transparent}>
        <canvas tabIndex={0} ref={board} aria-label="Arrange nails by dragging or using arrow keys"
          onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish}
          onLostPointerCapture={finish} onKeyDown={nudge} />
      </div>
      <div className="pd-row">
        <button type="button" disabled={busy || !past.length} onClick={() => {
          setFuture([state, ...future]); update(past[past.length - 1]); setPast(past.slice(0,-1));
        }}>Undo</button>
        <button type="button" disabled={busy || !future.length} onClick={() => {
          setPast([...past, state]); update(future[0]); setFuture(future.slice(1));
        }}>Redo</button>
        <button type="button" disabled={busy} onClick={() => choose(state.layout)}>Reset layout</button>
      </div>
    </section>
    <fieldset disabled={busy || Boolean(moving)}
      onPointerDown={e => { sliding.current = e.target.type === 'range'; }}
      onPointerUp={() => { sliding.current = false; }}
      onLostPointerCapture={() => { sliding.current = false; }}
      onPointerCancel={() => { sliding.current = false; }}
      onKeyDown={() => { sliding.current = false; }}>
      <legend>Presentation Designer</legend>
      {controls}
      {!single && <>
      <div role="group" aria-label="Nail arrangement" className="pd-gallery">
        {arrangements.map((label, i) => <button type="button" key={label} aria-pressed={state.layout === i}
          onClick={() => choose(i)}>
          <PreviewTile image={image} index={i} background={state.background} />{label}
        </button>)}
      </div>
      {state.layout === 7 && <label>Signature nail<select value={state.signature}
        onChange={e => spotlight(Number(e.target.value))}>{options}</select></label>}
      <p>Drag a nail or choose a finger below. The pink outline stays off your export.</p>
      <label>Adjust nail<select value={index} onChange={e => select(Number(e.target.value))}>{options}</select></label>
      </>}
      {single && <p>Drag the nail or adjust it below. The outline stays off your export.</p>}
      <div className="ec-pair">
        <Slider label="Size" value={current.size} min={55} max={370} update={size => adjust({ size })} />
        <Slider label="Rotation" unit="°" value={current.angle} min={-180} max={180} update={angle => adjust({ angle })} />
        <Slider label="Horizontal" value={current.x} min={-460} max={460} update={x => adjust({ x })} />
        <Slider label="Vertical" value={current.y} min={85-height/2} max={height/2-85} update={y => adjust({ y })} />
      </div>
      <label className="ec-pattern"><input type="checkbox" checked={snap} onChange={e => setSnap(e.target.checked)} />Snap to center{!single && ' and nearby nails'}</label>
      <div className="pd-row">
        <button type="button" onClick={() => adjust({ x: 0 })}>Center X</button>
        <button type="button" onClick={() => adjust({ y: 0 })}>Center Y</button>
        <button type="button" onClick={() => select(null)}>Hide outline</button>
      </div>
      <h3>Canvas</h3>
      <label>Canvas size<select value={state.format} onChange={e => apply({ ...state, format: e.target.value })}>
        {Object.entries(dimensions).map(([key, h]) => <option key={key} value={key}>{key} · 2400 × {h * 2.5}</option>)}
      </select></label>
      {!single && <Slider label="Spacing" unit="%" min={65} max={140} value={state.spacing} update={v => apply({ ...state, spacing: v })} />}
      <Slider label="Shadow" unit="%" min={0} max={80} value={state.shadow} update={shadow => apply({ ...state, shadow })} />
      <label className="ec-pattern"><input type="checkbox" checked={Boolean(state.transparent)}
        onChange={e => apply({ ...state, transparent: e.target.checked })} />Transparent background</label>
      {state.transparent ? <p>The background and logo are hidden. Captions, shadows and layout decorations stay visible.</p> :
      <label>Background color<input type="color" value={state.background}
        onChange={e => apply({ ...state, background: e.target.value })} /></label>}
      <h3>Title, artist &amp; branding</h3>
      <label className="ec-pattern"><input type="checkbox" checked={state.showTitle}
        onChange={e => apply({ ...state, showTitle: e.target.checked })} />Show design title</label>
      {state.showTitle && <>
        <label>Presentation title<input maxLength={64} value={title} onChange={e => editTitle(e.target.value)} /></label>
        <Slider label="Design title size" unit="%" min={70} max={150} value={state.titleSize}
          update={titleSize => apply({ ...state, titleSize })} />
      </>}
      <label className="ec-pattern"><input type="checkbox" checked={state.showArtist}
        onChange={e => apply({ ...state, showArtist: e.target.checked })} />Show artist or studio</label>
      {state.showArtist && <>
        <label>Presentation artist<input maxLength={44} value={artist} onChange={e => editArtist(e.target.value)} /></label>
        <Slider label="Artist name size" unit="%" min={70} max={160} value={state.artistSize}
          update={artistSize => apply({ ...state, artistSize })} />
      </>}
      {!state.transparent && <Slider label="AnitaSet logo size" unit="%" min={80} max={150}
        value={state.logoSize} update={logoSize => apply({ ...state, logoSize })} />}
      <Library key={single ? "single" : "set"} state={state} restore={next => { apply(next); select(null); }} />
    </fieldset>
  </div>;
}
