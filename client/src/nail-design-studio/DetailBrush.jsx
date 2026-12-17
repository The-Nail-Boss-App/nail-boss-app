import { OmbreGradient } from './Ombre';
import { SurfaceEffectMark } from './SurfaceEffects';
import { rhinestoneApplication, RhinestoneMarks } from './RhinestoneBrush';
import { AquariumArtwork } from './LiquidAquarium';
import { EncapsulatedArtwork } from './Encapsulation';
import { bendChain, chainApplication, ChainMarks, prepareChainBend } from './ChainPen';
import { BloomingGelMark, bloomingGelApplication } from './BloomingGel';
import { AIRBRUSH_DWELL_LIMIT, AIRBRUSH_TRAVEL_LIMIT, AirbrushCursor, AirbrushMist, airbrushApplication } from './Airbrush';
import { MarbleBrushMark } from './MarbleBrush';
import { marbleBrushApplication } from './marbleBrushGeometry';
import { FlockFibers, flockApplication, flockShade } from './FlockBrush';
import { DEFAULT_EMBOSS_RELIEF, embossApplication } from './Embossing';
import { FRENCH_TIP_TARGET } from './FrenchTip';
import { foilPaint, FoilTint, printedFoil, PrintedFoilPaint, transferFoilApplication, TransferFoilPaints } from './TransferFoil';
import { matteLightingMask, topCoatApplication, topCoatPaint, TopCoatPaints } from './TopCoat';
import { chromeApplication, ChromeReflection } from './ChromeSponge';
import { DeskReflection } from './DiffusedLighting';
import { memo, useEffect, useRef, useState } from 'react';
import { CreativeColor, CreativeSlider } from './StudioPrimitives';
import './DetailBrush.css';
import { eraseTargets } from './brushErase';
import { BASE_POLISH_ETCH, MAX_POINTS } from './brushHistory';

import { applicationTracks, detailApplication, normalizePoint, polishBrushApplication } from './creativeApplication';
import { canonicalFanPoints, fanApplication, fanCursorWidth } from './fanBrush';
import { angledApplication } from './angledBrush';
export { normalizePoint } from './creativeApplication';

export function DetailBrushControls({ color, width, onColor, onWidth, notice, mode, onMode, profile = detailApplication, spread, onSpread, opacity, onOpacity, secondColor, onSecondColor }) {
  const [draft, setDraft] = useState(color);
  const [secondDraft, setSecondDraft] = useState(secondColor);
  const angled = mode === 'Pen' && profile === angledApplication;
  const airbrushing = mode === 'Pen' && profile === airbrushApplication;
  function changeColor(value) {
    setDraft(value);
    if (/^#[0-9a-f]{6}$/i.test(value)) onColor(value.toUpperCase());
  }
  function changeSecondColor(value) {
    setSecondDraft(value);
    if (/^#[0-9a-f]{6}$/i.test(value)) onSecondColor(value.toUpperCase());
  }
  return <section className="studio-detail-brush" aria-label="Detail Brush controls">
    <h3>{profile.name}</h3>
    <fieldset><legend>Brush mode</legend>{['Pen','Eraser','Pan'].map(tool =>
      <label key={tool}><input type="radio" name="detail-brush-mode" checked={mode === tool} onChange={() => onMode(tool)}/>{tool}</label>)}</fieldset>
    {mode === 'Pen' && <CreativeColor label={angled ? "First color" : "Brush color"} value={color} hexValue={draft}
      onChange={event => changeColor(event.target.value)} onHexChange={event => changeColor(event.target.value)}
      onHexBlur={() => setDraft(color)} />}
    {angled && <CreativeColor label="Second color" value={secondColor} hexValue={secondDraft}
      onChange={event => changeSecondColor(event.target.value)} onHexChange={event => changeSecondColor(event.target.value)}
      onHexBlur={() => setSecondDraft(secondColor)} />}
    {mode !== 'Pan' && <CreativeSlider label={mode === 'Eraser' ? 'Eraser width' : airbrushing ? 'Spray width' : 'Brush width'} aria-label={mode === 'Eraser' ? 'Eraser width' : airbrushing ? 'Spray width' : 'Brush width'} min={1} max={airbrushing ? airbrushApplication.maxWidth : angled ? angledApplication.maxWidth : 12} value={width}
      valueLabel={width + '%'} onChange={event => onWidth(Number(event.target.value))} />}
    {airbrushing && <CreativeSlider label="Paint Flow" aria-label="Airbrush Paint Flow" min={1} max={100}
      value={opacity} valueLabel={opacity + '%'} onChange={event => onOpacity(event.target.valueAsNumber)} />}
    {mode === 'Pen' && profile === fanApplication && <>
      <CreativeSlider label="Bristle Spread" aria-label="Bristle Spread" min={0} max={100} value={spread} valueLabel={spread + '%'}
        onChange={event => onSpread(Number(event.target.value))} />
      <CreativeSlider label="Opacity" aria-label="Opacity" min={1} max={100} value={opacity} valueLabel={opacity + '%'}
        onChange={event => onOpacity(Number(event.target.value))} />
    </>}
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

const paintWidth = (width, bounds) => bounds.width * width / 100;

function BrushMark({ stroke, bounds }) {
  const vertices = stroke.points.map(p => [bounds.x + p.x * bounds.width, bounds.y + p.y * bounds.height].join(','));
  const width = paintWidth(stroke.width, bounds);
  if (vertices.every(vertex => vertex === vertices[0])) {
    const p = stroke.points[0];
    return <circle cx={bounds.x + p.x * bounds.width} cy={bounds.y + p.y * bounds.height} r={width / 2} fill={stroke.color} opacity={stroke.opacity} />;
  }
  return <>
    <polyline points={vertices.join(' ')} fill="none" stroke={stroke.color} strokeWidth={width}
          opacity={stroke.grainReveal ? (stroke.opacity ?? 1) * .86 : stroke.opacity}
      strokeLinejoin="round" strokeLinecap="round" />
    {stroke.grain && <path data-brush-grain="" d={'M' + vertices.join(' L')} pathLength="100"
      fill="none" stroke={stroke.color} strokeWidth={width * .55}
      strokeLinecap="round" strokeLinejoin="round" opacity={(stroke.opacity ?? 1) * .62}
      strokeDasharray="0 5 29 5 19 6 25 11" strokeDashoffset={-stroke.grainOffset / 4} />}
    {stroke.grain && <path data-brush-grain="" d={'M' + vertices.join(' L')} pathLength="100"
      fill="none" stroke="#fff" strokeWidth={width * .11}
      strokeLinecap="round" strokeLinejoin="round" opacity={(stroke.opacity ?? 1) * .16}
      strokeDasharray="0 9 18 5 13 9 16 30" strokeDashoffset={-stroke.grainOffset / 4} />}
  </>;
}

export function BasePolishEtchMask({ id, surface, cuts, preview, children }) {
  const { bounds, path } = surface;
  return <mask id={id} maskUnits="userSpaceOnUse" {...bounds}>
    <path d={path} fill="white" />
    {children}
    {cuts.map(cut => <BrushMark key={cut.id} stroke={{ ...cut.payload, color: 'black' }} bounds={bounds} />)}
    {preview && <BrushMark stroke={{ ...preview, color: 'black' }} bounds={bounds} />}
  </mask>;
}

function EmbossHitArea({ tracks, bounds, preset }) {
  const padding = Math.max(8, bounds.width * .07);
  if (!preset) {
    return tracks.map((track, index) => <g key={index} pointerEvents="all" data-emboss-hit="">
      <BrushMark stroke={{ ...track, color: 'transparent', width: track.width + 200 * padding / bounds.width }}
        bounds={bounds} />
    </g>);
  }
  const points = tracks.flatMap(track => track.points);
  const xs = points.map(point => bounds.x + point.x * bounds.width);
  const ys = points.map(point => bounds.y + point.y * bounds.height);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return <rect data-emboss-hit="" fill="transparent" pointerEvents="all"
    x={left - padding} y={top - padding} width={Math.max(...xs) - left + padding * 2}
    height={Math.max(...ys) - top + padding * 2} />;
}

export const ApplicationMarks = memo(function ApplicationMarks({ tracks, bounds, layerId, chromePaint, clipId, markId, tipBounds }) {
  return tracks.map((track, index) => {
    // Restore only the gloss displaced by this coating. The surrounding
    // stroke group already applies its erase, French tip and nail masks.
    const lightId = `${clipId}-coat-${markId ?? 'preview'}-${index}`;
    if (track.surfaceEffect) return <g key={index}>
      <SurfaceEffectMark effect={track.surfaceEffect} color={track.color}
        settings={track.settings} bounds={tipBounds ?? bounds} />
      <DeskReflection uid={lightId} opacity={track.settings.opacity} />
    </g>;
    if (track.ombre) {
      const id = `${clipId}-ombre-${markId}-${index}`;
      return <g key={index} data-effect-layer="ombre">
        <defs><OmbreGradient id={id} value={{ colorA: track.color, ...track.settings }} /></defs>
        <rect {...bounds} fill={`url(#${id})`} opacity={track.settings.opacity} />
        <DeskReflection uid={lightId} opacity={track.settings.opacity} />
      </g>;
    }
    if (track.airbrush) return <AirbrushMist key={index} track={track} bounds={bounds}
      id={`${clipId}-airbrush-${markId}-${index}`} />;
    if (track.marble) return <MarbleBrushMark key={index} track={track} bounds={bounds}
      id={`${clipId}-marble-brush-${markId}-${index}`} />;
    if (track.bloomingGel) return <BloomingGelMark key={index} track={track} bounds={bounds}
      id={`${clipId}-blooming-gel-${markId}-${index}`} />;
    if (track.aquarium) return <AquariumArtwork key={index} track={track} bounds={bounds} layerId={layerId}/>;
    if (track.rhinestones) return <RhinestoneMarks key={index} track={track} bounds={bounds}/>;
    if (track.shell) return <EncapsulatedArtwork key={index} track={track} bounds={bounds}/>;
    if (track.chain) return <ChainMarks key={index} track={track} bounds={bounds}/>;
    if (track.flock) {
      const id = `${clipId}-flock-${markId}-${index}`;
      const { texture, density } = track.settings;
      const wispy = texture === 'wispy';
      const spread = paintWidth(track.width, bounds);
      const coverage = density / 100;
      const pileWidth = track.width * (wispy ? .62 : .93);
      const shadow = flockShade(track.color, -.51);
      const softId = id + '-soft';
      return <g key={index} data-flock-texture={texture} data-flock-color={track.color}>
        <defs>
          <FlockFibers id={id} bounds={bounds} color={track.color} settings={track.settings} />
          <filter id={softId} filterUnits="userSpaceOnUse"
            x={bounds.x - spread} y={bounds.y - spread}
            width={bounds.width + 2 * spread} height={bounds.height + 2 * spread}>
            <feGaussianBlur stdDeviation={spread * .047} />
          </filter>
        </defs>
        <g filter={`url(#${softId})`}>
          <g transform={`translate(${spread * .028} ${spread * .065})`}>
            <BrushMark stroke={{ ...track, color: shadow, width: pileWidth,
              opacity: (wispy ? .14 : .25) + coverage * .26 }} bounds={bounds} />
          </g>
          <BrushMark stroke={{ ...track, color: flockShade(track.color, -.22), width: pileWidth,
            opacity: (wispy ? .22 : .57) + coverage * .31 }} bounds={bounds} />
          <g transform={`translate(${-spread * .035} ${-spread * .055})`}>
            <BrushMark stroke={{ ...track, width: pileWidth * .72, opacity: (wispy ? .32 : .54) + coverage * .28 }} bounds={bounds} />
          </g>
        </g>
        <BrushMark stroke={{ ...track, color: `url(#${id})` }} bounds={bounds} />
      </g>;
    }
    if (track.emboss) {
      const powder = `url(#${clipId}-emboss-powder)`;
      const relief = track.settings.relief ?? DEFAULT_EMBOSS_RELIEF;
      const depth = relief / 100;
      const height = paintWidth(track.width, bounds) * depth;
      return <g key={index} data-embossing-relief={relief} data-embossing-color={track.color}>
        <g transform={`translate(${height * .10} ${height * .18})`} filter={`url(#${clipId}-emboss-shadow)`}>
          <BrushMark stroke={{ ...track, color: '#241725', opacity: .08 + depth * .38 }} bounds={bounds} />
        </g>
        <BrushMark stroke={track} bounds={bounds} />
        <BrushMark stroke={{ ...track, color: '#291d29', opacity: depth * .25 }} bounds={bounds} />
        <g transform={`translate(${-height * .035} ${-height * .065})`}>
          <BrushMark stroke={{ ...track, width: track.width * .83 }} bounds={bounds} />
          <BrushMark stroke={{ ...track, width: track.width * .54, color: '#fff', opacity: depth * .20 }} bounds={bounds} />
          <BrushMark stroke={{ ...track, width: track.width * .24, color: '#fff', opacity: depth * .09 }} bounds={bounds} />
        </g>
        <BrushMark stroke={{ ...track, color: powder }} bounds={bounds} />
      </g>;
    }
    const print = printedFoil(track.settings);
    const printId = `${clipId}-print-${markId}-${index}`;
    const paint = print ? `url(#${printId})` : track.foil ? foilPaint(clipId, track.foil) :
      track.material === 'silver-chrome' ? chromePaint : track.topCoat ? topCoatPaint(clipId, track.topCoat) : track.color;
    const mark = <BrushMark key={index} stroke={paint === track.color ? track : { ...track, color: paint }} bounds={bounds} />;
    return print ? <g key={index} data-printed-transfer="">
      <PrintedFoilPaint id={printId} bounds={bounds} settings={track.settings} />
      {mark}
    </g> : track.foil && track.settings?.tint ? <g key={index}>
      <FoilTint id={printId + '-tint'} tint={track.settings.tint} />
      <g filter={`url(#${printId}-tint)`}>{mark}</g>
    </g> : mark;
  });
});

const fanMaskRegions = new WeakMap();

function maskRegion(record, bounds) {
  const { tracks } = record;
  if (!tracks?.length || tracks[0].opacity === undefined) return bounds;
  const cached = fanMaskRegions.get(tracks);
  if (cached?.bounds === bounds) return cached.region;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const track of tracks) {
    const padding = bounds.width * track.width / 200 + 1;
    for (const point of track.points) {
      const x = bounds.x + point.x * bounds.width;
      const y = bounds.y + point.y * bounds.height;
      left = Math.min(left, x - padding);
      top = Math.min(top, y - padding);
      right = Math.max(right, x + padding);
      bottom = Math.max(bottom, y + padding);
    }
  }
  const x = Math.max(bounds.x, left);
  const y = Math.max(bounds.y, top);
  const width = Math.min(bounds.x + bounds.width, right) - x;
  const height = Math.min(bounds.y + bounds.height, bottom) - y;
  const region = width > 0 && height > 0 ? { x, y, width, height } : bounds;
  fanMaskRegions.set(tracks, { bounds, region });
  return region;
}

function FanCursor({ point, bounds, width, spread }) {
  const size = bounds.width * fanCursorWidth(width, spread);
  const x = bounds.x + point.x * bounds.width;
  const y = bounds.y + point.y * bounds.height;
  return <g aria-hidden="true" pointerEvents="none" data-fan-cursor=""
    transform={`translate(${x} ${y}) scale(${size})`}>
    <path d="M-.5 -.07 Q0 -.39 .5 -.07 L.09 .31 L.055 .62 H-.055 L-.09 .31 Z"
      fill="#232029" fillOpacity=".25" stroke="#fff" strokeWidth="1.5" vectorEffect="non-scaling-stroke"/>
    <path d="M-.29 -.14 L-.05 .3 M0 -.22 V.3 M.29 -.14 L.05 .3"
      fill="none" stroke="#fff" strokeWidth="1" vectorEffect="non-scaling-stroke"/>
  </g>;
}

export const DetailBrushLayer = memo(function DetailBrushLayer({ strokes = [], enabled, clipId, path, bounds, color, width, commit, mode = 'Pen', owner, frame, profile = detailApplication, spread = 65, opacity = 100, secondColor, chromeTint, coatFinish, foilSelection, showFoilSheet, selecting, selectedArtwork, onSelectArtwork, artworkStack, renderArtworkLayer, target, tipClipId, tipBounds, onMoveArtwork, onBendChain, chainBending, chainStyle, chainSnap, rhinestoneSettings, flockSettings, marbleBrushSettings, bloomingGelSpread, etchMaterial, onEtchPreview, embossRelief = DEFAULT_EMBOSS_RELIEF }) {
  const gesture = useRef(null);
  const artworkDrag = useRef(null);
  const [movingArtwork, setMovingArtwork] = useState(null);
  const startArtworkDrag = (event, record) => {
    if (event.button !== 0 || event.shiftKey || event.ctrlKey || event.metaKey || owner?.current) return;
    const start = sample(event, bounds);
    if (!start) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const drag = {
      id: event.pointerId, layerId: record.id, start, transform: record.transform, snap: chainSnap && record.stroke?.kind === chainApplication.kind,
      target: event.currentTarget, matrix: event.currentTarget.getScreenCTM().toString(),
    };
    if (chainBending && onBendChain && record.stroke?.kind === chainApplication.kind) {
      const { x = 0, y = 0, scaleX = 1, scaleY = 1 } = record.transform ?? {};
      drag.bend = prepareChainBend(record.stroke.points, {
        x: .5 + (start.x - x - .5) / scaleX,
        y: .5 + (start.y - y - .5) / scaleY,
      }, bounds.height * scaleY / (bounds.width * scaleX));
      drag.scaleX = scaleX;
      drag.scaleY = scaleY;
    }
    artworkDrag.current = drag;
    if (owner) owner.current = drag;
    onSelectArtwork(record.id);
  };
  const moveArtwork = (event, finish = false) => {
    const drag = artworkDrag.current;
    if (!drag || drag.id !== event.pointerId) return;
    event.stopPropagation();
    const point = sample(event, bounds);
    const snap = value => drag.snap ? Math.round(value / .05) * .05 : value;
    const position = point && {
      x: snap(Math.max(-1, Math.min(1, (drag.transform?.x ?? 0) + point.x - drag.start.x))),
      y: snap(Math.max(-1, Math.min(1, (drag.transform?.y ?? 0) + point.y - drag.start.y))),
    };
    const points = point && drag.bend && bendChain(drag.bend,
      (point.x - drag.start.x) / drag.scaleX, (point.y - drag.start.y) / drag.scaleY);
    if (!finish) {
      if (points) setMovingArtwork({ id: drag.layerId, points });
      else if (position) setMovingArtwork({ id: drag.layerId, position });
      return;
    }
    artworkDrag.current = null;
    if (owner?.current === drag) owner.current = null;
    setMovingArtwork(null);
    if (position && event.type === 'pointerup' &&
        (Math.abs(point.x - drag.start.x) > .002 || Math.abs(point.y - drag.start.y) > .002)) {
      if (points) onBendChain(drag.layerId, points);
      else onMoveArtwork(drag.layerId, position);
    }
  };
  const previewFrame = useRef(null);
  const hitPath = useRef(null);
  const [preview, setPreview] = useState(null);
  const [hover, setHover] = useState(null);
  useEffect(() => {
    function discard() {
      const active = gesture.current;
      const artwork = artworkDrag.current;
      artworkDrag.current = null;
      if (artwork && owner?.current === artwork) owner.current = null;
      if (artwork?.target.hasPointerCapture?.(artwork.id)) artwork.target.releasePointerCapture(artwork.id);
      setMovingArtwork(null);
      clearInterval(active?.dwellTimer);
      gesture.current = null;
      if (active && owner?.current === active) owner.current = null;
      if (active?.target.hasPointerCapture?.(active.id)) active.target.releasePointerCapture(active.id);
      if (previewFrame.current !== null) cancelAnimationFrame(previewFrame.current);
      previewFrame.current = null;
      setPreview(null);
      setHover(null);
    }
    function checkFrame() {
      const active = gesture.current ?? artworkDrag.current;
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
  }, [mode, enabled, path, frame, owner, profile, coatFinish, foilSelection]);
  const baseEtching = enabled && etchMaterial === BASE_POLISH_ETCH;
  useEffect(() => {
    if (baseEtching) onEtchPreview?.(preview);
  }, [baseEtching, onEtchPreview, preview]);
  useEffect(() => {
    if (baseEtching) return () => onEtchPreview?.(null);
  }, [baseEtching, onEtchPreview]);

  function start(event) {
    if (!event.isPrimary || event.pointerType === 'touch' || mode === 'Pan' || event.button !== 0 ||
        event.shiftKey || event.ctrlKey || event.metaKey || owner?.current || gesture.current) return;
    const point = sample(event, bounds);
    if (!point) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const stroke = { color, width, points: [point] };
    const fan = mode === 'Pen' && profile === fanApplication;
    const angled = mode === 'Pen' && profile === angledApplication;
    const airbrushing = mode === 'Pen' && profile === airbrushApplication;
    if (profile === rhinestoneApplication) {
      const { palette, colors, layout, order, spacing } = rhinestoneSettings;
      stroke.settings = { palette: JSON.stringify(palette), colors, layout, order, spacing };
      stroke.target = target;
    }
    if(profile === chainApplication){stroke.settings={style:chainStyle};stroke.target=target;}
    if (fan) stroke.settings = {
      aspect: bounds.height / bounds.width, spread, opacity, anchoredGaps: true, splayed: true, broad: true, frayed: true, bristleTexture: true,
      seed: crypto.getRandomValues(new Uint32Array(1))[0],
    };
    if (angled) stroke.settings = { aspect: bounds.height / bounds.width, secondColor, bristleTexture: true };
    const coating = mode === 'Pen' && profile === topCoatApplication;
    if (mode === 'Pen' && profile === polishBrushApplication) stroke.settings = { opacity };
    if (coating) stroke.settings = { finish: coatFinish };
    if (mode === 'Pen' && profile === transferFoilApplication) {
      stroke.settings = foilSelection;
      stroke.target = target;
    }
    if (mode === 'Pen' && profile === embossApplication) {
      stroke.settings = { mode: 'freehand', relief: embossRelief };
      stroke.target = target;
    }
    if (airbrushing) {
      stroke.settings = { flow: opacity, timed: true };
      stroke.target = target;
    }
    if (mode === 'Pen' && profile === marbleBrushApplication) {
      const { streak2, streak3, streak4, metal } = marbleBrushSettings;
      stroke.settings = { aspect: bounds.height / bounds.width, streak2, streak3, streak4, metal, wetBlend: true };
      stroke.target = target;
    }
    if (mode === 'Pen' && profile === bloomingGelApplication) {
      stroke.settings = { spread: bloomingGelSpread };
      stroke.target = target;
    }
    if (mode === 'Pen' && profile === flockApplication) {
      const { texture, length, density } = flockSettings;
      stroke.settings = { texture, length, density };
      stroke.target = target;
    }
    if (mode === 'Pen' && profile === detailApplication) stroke.settings = { bristleTexture: true };
    const application = mode === 'Pen' ? profile : detailApplication;
    const active = { id: event.pointerId, stroke, application, target: event.currentTarget,
      matrix: event.currentTarget.getScreenCTM().toString() };
    gesture.current = active;
    owner.current = active;
    if (airbrushing) {
      active.holdPoint = point;
      active.lastMoved = active.lastSampled = active.lastTravel = performance.now();
      active.dwellTimer = setInterval(() => {
        if (gesture.current !== active) return;
        const now = performance.now();
        const elapsed = Math.min(100, now - active.lastSampled);
        active.lastSampled = now;
        if (now - active.lastMoved < 75) return;
        active.lastTravel = now;
        const points = active.stroke.points;
        const current = points.at(-1);
        const dwell = Math.min(AIRBRUSH_DWELL_LIMIT, (current.dwell ?? 0) + elapsed);
        if (dwell === current.dwell) return;
        active.stroke = { ...active.stroke, points: [...points.slice(0, -1), { ...current, dwell }] };
        setPreview(active.stroke);
      }, 40);
    }
    setPreview(stroke);
  }
  function discard(event) {
    if (!gesture.current || gesture.current.id !== event.pointerId) return;
    clearInterval(gesture.current.dwellTimer);
    gesture.current = null;
    owner.current = null;
    if (previewFrame.current !== null) cancelAnimationFrame(previewFrame.current);
    previewFrame.current = null;
    setPreview(null);
  }
  function update(event, finish) {
    const active = gesture.current;
    if (!active || event.pointerId !== active.id) return;
    event.stopPropagation();
    const point = sample(event, bounds);
    if (!point || event.currentTarget.getScreenCTM().toString() !== active.matrix) { discard(event); return; }
    if (active.stroke.points.length >= MAX_POINTS) { discard(event); commit(null, active.application !== detailApplication ? 'Try a shorter brush stroke.' : 'A gesture can contain at most 4,096 samples.'); return; }
    const last = active.stroke.points.at(-1);
    const airbrushing = active.application === airbrushApplication;
    if (airbrushing && Math.hypot(point.x - active.holdPoint.x,
        (point.y - active.holdPoint.y) * bounds.height / bounds.width) > active.stroke.width * .0007) {
      active.holdPoint = point;
      active.lastMoved = performance.now();
    }
    let points = active.stroke.points;
    if (!airbrushing || point.x !== last.x || point.y !== last.y) {
      if (airbrushing) {
        const now = performance.now();
        point.travel = Math.min(AIRBRUSH_TRAVEL_LIMIT, now - active.lastTravel);
        active.lastTravel = now;
      }
      points = [...points, point];
    }
    if (chainSnap && active.application === chainApplication) {
      const first = points[0];
      const dx = (point.x - first.x) * bounds.width;
      const dy = (point.y - first.y) * bounds.height;
      const direction = Math.atan2(dy, dx);
      const step = Math.PI / 12;
      const snapAngle = Math.round(direction / step) * step;
      const angle = Math.abs(direction - snapAngle) < Math.PI / 60 ? snapAngle : direction;
      const distance = Math.hypot(dx, dy);
      points = [first, {
        x: first.x + Math.cos(angle) * distance / bounds.width,
        y: first.y + Math.sin(angle) * distance / bounds.height,
      }];
    }
    const stroke = { ...active.stroke, points };
    if (active.application === fanApplication || active.application === angledApplication || active.application === marbleBrushApplication) {
      active.stroke = stroke;
      function prepare() {
        const raw = active.stroke;
        const canonical = { ...raw, points: canonicalFanPoints(raw.points, raw.settings.aspect) };
        const tracks = applicationTracks(active.application, canonical);
        return tracks.length ? { ...canonical, tracks } : null;
      }
      if (!finish) {
        if (previewFrame.current === null) previewFrame.current = requestAnimationFrame(() => {
          previewFrame.current = null;
          const canonical = prepare();
          if (canonical) setPreview(canonical);
        });
        return;
      }
      const canonical = prepare();
      discard(event);
      if (!canonical) {
        commit(null, 'Try a shorter brush stroke.');
        return;
      }
      commit(canonical);
      return;
    }
    if (!finish) { active.stroke = stroke; setPreview(stroke); return; }
    discard(event);
    if (mode === 'Eraser') {
      const target = event.currentTarget;
      // Older SVG implementations require an SVGPoint from the owning SVG.
      // Reuse one point for all local hit tests in this gesture.
      const point = target.ownerSVGElement?.createSVGPoint?.() ?? new DOMPoint();
      const inside = (x, y) => {
        point.x = x;
        point.y = y;
        return target.isPointInFill(point);
      };
      stroke.targets = baseEtching ? [BASE_POLISH_ETCH] : eraseTargets(strokes.filter(eraseEligible), stroke, bounds, inside);
      if (stroke.targets.length > 256) { commit(null, 'One erase can affect at most 256 strokes.'); return; }
      if (!stroke.targets.length) return;
    }
    commit(stroke);
  }
  const eraseEligible = record => record.eligible && (!etchMaterial || record.stroke.kind === etchMaterial);
  const erasing = mode === 'Eraser' && enabled;
  const coating = mode === 'Pen' && enabled && profile === topCoatApplication;
  const chromeActive = mode === 'Pen' && enabled && profile === chromeApplication;
  const foiling = mode === 'Pen' && enabled && profile === transferFoilApplication;
  const embossing = mode === 'Pen' && enabled && profile === embossApplication;
  const hasEmbossing = embossing || strokes.some(record => record.stroke?.kind === embossApplication.kind);
  const hasFoil = foiling || strokes.some(record => record.stroke?.kind === transferFoilApplication.kind);
  const chromeId = clipId + '-silver-chrome';
  const chromePaint = `url(#${chromeId})`;
  const hasChrome = chromeActive || strokes.some(record => record.stroke?.kind === chromeApplication.kind);
  const showBrushCursor = enabled && mode !== 'Pan';
  const angling = mode === 'Pen' && enabled && profile === angledApplication;
  const fanning = mode === 'Pen' && enabled && profile === fanApplication;
  const airbrushing = mode === 'Pen' && enabled && profile === airbrushApplication;
  const trackHover = event => {
    if (showBrushCursor && event.pointerType !== 'touch') setHover(sample(event, bounds));
  };
  const ring = preview?.points.at(-1) || hover;
  const angledCursorTracks = angling && ring ? preview?.tracks ?? applicationTracks(angledApplication, {
    color, width, points: [ring], settings: { secondColor, aspect: bounds.height / bounds.width },
  }) : [];
  const cursorTracks = angling ? angledCursorTracks : [{ points: [ring], width: preview?.width ?? width }];
  const masks = strokes.map(record => erasing && preview && eraseEligible(record) ? [...record.masks,preview] : record.masks || []);
  // Store a swept path once even when the gesture affects hundreds of strokes.
  const footprints = new Map();
  for (const items of masks) for (const mask of items) {
    if (!footprints.has(mask)) footprints.set(mask,clipId+'-sweep-'+footprints.size);
  }
  const hasTopCoat = coating || strokes.some(record => record.stroke?.kind === topCoatApplication.kind);
  const matteRecords = strokes.flatMap((record, index) =>
    record.tracks?.[0]?.topCoat === 'matte' ? [{ record, index }] : []);
  const mattePreview = coating && preview?.settings?.finish === 'matte' ? preview : null;
  if (!enabled && !strokes.length && !artworkStack?.length) return null;
  const strokeIndexes = artworkStack ? new Map(strokes.map((record, index) => [record.id, index])) : null;
  const brushHit = enabled && mode !== 'Pan' && <path ref={hitPath} d={path} className="studio-detail-brush-hit" style={ring ? { cursor: 'none' } : undefined} fill="transparent" pointerEvents="fill"
      onPointerDown={start} onPointerEnter={trackHover} onPointerMove={event => {
        trackHover(event);
        update(event,false);
      }} onPointerLeave={() => setHover(null)} onPointerUp={event => update(event,true)}
      onPointerCancel={discard} onLostPointerCapture={discard} onClick={event => { if (!event.shiftKey && !event.ctrlKey && !event.metaKey) event.stopPropagation(); }}/>;
  return <>
  <g data-design-layer="brush" clipPath={artworkStack ? undefined : `url(#${clipId})`}>
    {hasChrome && <ChromeReflection id={chromeId} bounds={bounds} color={chromeTint} />}
    {hasFoil && <TransferFoilPaints clipId={clipId} bounds={bounds} />}
    {hasTopCoat && <TopCoatPaints clipId={clipId} bounds={bounds} />}
    <defs>
      {hasEmbossing && <>
        <filter id={`${clipId}-emboss-shadow`} filterUnits="userSpaceOnUse"
          x={bounds.x - 10} y={bounds.y - 10} width={bounds.width + 20} height={bounds.height + 20}>
          <feGaussianBlur stdDeviation=".85" />
        </filter>
        <pattern id={`${clipId}-emboss-powder`} patternUnits="userSpaceOnUse" width="3.1" height="3.7">
          <circle cx=".53" cy=".61" r=".23" fill="#fff" opacity=".24" />
          <circle cx="2.17" cy="1.19" r=".19" fill="#543a40" opacity=".18" />
          <circle cx="1.23" cy="2.79" r=".25" fill="#fff" opacity=".19" />
          <circle cx="2.64" cy="3.22" r=".15" fill="#fff" opacity=".17" />
        </pattern>
      </>}
      {hasTopCoat && <mask id={matteLightingMask(clipId)} maskUnits="userSpaceOnUse" {...bounds}>
        <rect {...bounds} fill="white" />
        {matteRecords.map(({ record, index }) =>
          <g key={record.id} mask={masks[index].length ? 'url(#'+clipId+'-erase-'+index+')' : undefined}>
            <BrushMark bounds={bounds} stroke={{ ...record.stroke, color: '#4d4d4d' }} />
          </g>)}
        {mattePreview && <BrushMark bounds={bounds} stroke={{ ...mattePreview, color: '#4d4d4d' }} />}
      </mask>}
      {Array.from(footprints, ([shape,id]) => <g key={id} id={id}><BrushMark bounds={bounds} stroke={{...shape,color:'black'}}/></g>)}
      {masks.map((items,i) => items.length > 0 && <mask key={i} id={clipId+'-erase-'+i} maskUnits="userSpaceOnUse" {...maskRegion(strokes[i], bounds)}>
      <rect {...bounds} fill="white"/>{items.map((item,j) => <use key={j} href={'#'+footprints.get(item)}/>)}
    </mask>)}</defs>
    {artworkStack && <g clipPath={`url(#${clipId})`}>{brushHit}</g>}
    <g pointerEvents="none" data-brush-marks="">{(artworkStack ?? strokes).map((layer, index) => {
      if (artworkStack && layer.type !== 'brush') return renderArtworkLayer(layer);
      const i = strokeIndexes ? strokeIndexes.get(layer.id) : index;
      if (i === undefined) return null;
      const record = strokes[i];
      const movingPoints = movingArtwork && movingArtwork.id === record.id ? movingArtwork.points : undefined;
      const renderTracks = movingPoints ? applicationTracks(chainApplication, { ...record.stroke, points: movingPoints })
        : record.tracks || applicationTracks(detailApplication, record.stroke || record);
      const { x = 0, y = 0, scaleX = 1, scaleY = 1 } = {
        ...record.transform, ...(movingArtwork && movingArtwork.id === record.id && movingArtwork.position),
      };
      const draggable = selecting && record.eligible && onMoveArtwork && [chainApplication.kind, rhinestoneApplication.kind, embossApplication.kind, flockApplication.kind, bloomingGelApplication.kind].includes(record.stroke?.kind);
      const preset = (record.stroke?.kind === embossApplication.kind && record.stroke.settings.mode === 'preset') ||
        (record.stroke?.kind === bloomingGelApplication.kind && Boolean(record.stroke.settings.preset));
      const anchor = preset ? record.stroke.points[0] : { x: .5, y: .5 };
      const cx = bounds.x + bounds.width * anchor.x;
      const cy = bounds.y + bounds.height * anchor.y;
      const transform = x || y || scaleX !== 1 || scaleY !== 1
        ? `translate(${x * bounds.width} ${y * bounds.height}) translate(${cx} ${cy}) scale(${scaleX} ${scaleY}) translate(${-cx} ${-cy})` : undefined;
      const tipOnly = record.stroke?.target === FRENCH_TIP_TARGET;
      if (tipOnly && !tipClipId) return null;
      return <g key={record.id || i} clipPath={`url(#${clipId})`}>
        <g clipPath={tipOnly ? `url(#${tipClipId})` : undefined}
          onPointerDown={draggable ? event => startArtworkDrag(event, record) : undefined}
          onPointerMove={draggable ? moveArtwork : undefined}
          onPointerUp={draggable ? event => moveArtwork(event, true) : undefined}
          onPointerCancel={draggable ? event => moveArtwork(event, true) : undefined}
          onLostPointerCapture={draggable ? event => moveArtwork(event, true) : undefined}
          onClick={selecting ? event => {
            event.stopPropagation();
            onSelectArtwork(record.id);
          } : undefined}>
        <g data-artwork-layer={record.id} transform={transform}
        filter={selecting && selectedArtwork === record.id ? 'drop-shadow(0 0 3px #ff43b6)' : undefined}
        mask={masks[i].length ? 'url(#'+clipId+'-erase-'+i+')' : undefined}
        style={draggable ? { cursor: 'grab', touchAction: 'none' } : undefined}
        pointerEvents={selecting ? 'visiblePainted' : undefined}>
        {draggable && <EmbossHitArea tracks={renderTracks} bounds={bounds} preset={preset} />}
        <ApplicationMarks layerId={record.id} tracks={renderTracks} bounds={bounds} chromePaint={chromePaint} clipId={clipId} markId={i} tipBounds={tipOnly ? tipBounds : undefined}/>
        </g></g>
      </g>;
    })}</g>
    <g clipPath={`url(#${clipId})`}>
    <g clipPath={(foiling || embossing || airbrushing || (enabled && [chainApplication, rhinestoneApplication, flockApplication, marbleBrushApplication, bloomingGelApplication].includes(profile))) && target === FRENCH_TIP_TARGET ? `url(#${tipClipId})` : undefined}>
    {foiling && showFoilSheet && !preview && printedFoil(foilSelection) && <g pointerEvents="none" data-foil-positioning-preview="">
      <PrintedFoilPaint id={clipId + '-foil-guide'} bounds={bounds} settings={foilSelection} guide />
      <path d={path} fill={`url(#${clipId}-foil-guide)`} opacity=".42" />
      <path d={path} fill="none" stroke="#ffa9dc" strokeWidth="1.5" strokeDasharray="4 3"
        vectorEffect="non-scaling-stroke" />
    </g>}
    {preview && !erasing && <g pointerEvents="none" data-brush-preview=""><ApplicationMarks tracks={preview.tracks || applicationTracks(mode === 'Pen' ? profile : detailApplication, preview)} bounds={bounds} chromePaint={chromePaint} clipId={clipId} markId="preview"/></g>}
    </g>
    {!artworkStack && brushHit}
    </g>
  </g>
  {showBrushCursor && ring && !fanning && !airbrushing && <g aria-hidden="true" pointerEvents="none"
    data-brush-cursor="" data-polish-brush-cursor={profile === polishBrushApplication ? '' : undefined}>
    {cursorTracks.map((track, index) => {
      const point = track.points.at(-1);
      const radius = paintWidth(track.width, bounds) / 2;
      return <g key={index} transform={`translate(${bounds.x + point.x * bounds.width} ${bounds.y + point.y * bounds.height})`}>
        <circle r={radius} fill="none" stroke="#151119" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        <circle r={radius} fill="none" stroke="#fff" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      </g>;
    })}
  </g>}
  {airbrushing && ring && <AirbrushCursor point={ring} bounds={bounds} width={preview?.width ?? width} color={preview?.color ?? color} />}
  {fanning && ring && <FanCursor point={ring} bounds={bounds} width={preview?.width ?? width} spread={spread}/>}
  </>;
}, (before, after) => {
  // An inactive nail has no input handlers and only needs to update when
  // its rendered geometry, ink or masks change.
  if (before.enabled || after.enabled || before.artworkStack !== after.artworkStack || before.artworkStack && before.renderArtworkLayer !== after.renderArtworkLayer || before.selecting || after.selecting || before.bounds !== after.bounds ||
      before.clipId !== after.clipId || before.chromeTint !== after.chromeTint) return false;
  const a = before.strokes;
  const b = after.strokes;
  if (a === b) return true;
  return !!a && !!b && a.length === b.length && a.every((record, i) =>
    record.id === b[i].id && record.transform === b[i].transform && record.tracks && record.tracks === b[i].tracks &&
    record.masks.length === b[i].masks.length && record.masks.every((mask, j) => mask === b[i].masks[j]));
});
