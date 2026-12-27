import { ExportCenter } from './ExportCenter';
import { DeskLight, DeskReflection, OriginalGloss } from './DiffusedLighting';
import { OmbreColorFields, OmbrePreview } from './Ombre';
import { ColorBlockRegions, surfaceEffectDraft, surfaceEffects, SurfaceEffectFields } from './SurfaceEffects';
import { defaultRhinestoneBrush, rhinestoneApplication, RhinestoneControls } from './RhinestoneBrush';
import { aquariumApplication, AquariumPreview, chamberContains, extraAquariumMaterials, fillChamber, readAquariumMaterials } from './LiquidAquarium';
import { defaultInclusions, decodeInserts, encodeInserts, encapsulationMaterials, featuredInserts, holidayInclusions, InclusionMaterialPicker, maxShellFills, readInclusions, shellApplication, ShellViewAngle } from './Encapsulation';
import { chainApplication, ChainControls } from './ChainPen';
import { gelAsset, gelTools, GelToolTip, SculptSurface } from './MoldingGel';
import { BloomingGelControls, bloomingGelApplication, defaultBloomingGel } from './BloomingGel';
import { airbrushApplication } from './Airbrush';
import { MarbleBrushControls } from './MarbleBrush';
import { defaultMarbleBrush, marbleBrushApplication } from './marbleBrushGeometry';
import { defaultFlock, flockApplication, FlockControls } from './FlockBrush';
import { DEFAULT_EMBOSS_RELIEF, EmbossColor, EmbossRelief, EmbossingControls, embossApplication } from './Embossing';
import { DesignInspiration, readInspirationPins } from './DesignInspiration';
import { floralFoilId, foilSettings, loadFoilSheets, saveFoilSheet, transferFoilApplication, TransferFoilControls, TransferFoilLibrary } from './TransferFoil';
import { matteLightingMask, topCoatApplication, TopCoatControls } from './TopCoat';
import { isArtworkColor } from './artworkColor';
import { chromeApplication, chromeColor, ChromeSample } from './ChromeSponge';
import { angledApplication } from './angledBrush';
import { brushApplications, detailApplication, ombreApplication, polishBrushApplication } from './creativeApplication';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useReducer, useState } from 'react';
import {
  applyHeroEffectToSurface, applyHeroLightingToEffect, createHeroDesignDocument, createHeroSurfaceInput, HeroDesignEventBus,
  HeroEngineRegistry, HeroLocalStoragePersistenceAdapter, HeroSurfaceRenderingEngine, createMarbleVeinModel, deformMarbleControlPoints, nearestMarbleCenterlinePoint, marbleWidthBoundsForClass, CUSTOM_MARBLE_STREAM_LIMITS, marbleRibbonBounds, marbleRibbonParticleBounds, marbleRibbonPath, initialHeroDesignState,
  HERO_MATERIAL_LIBRARY, maskReferenceForShape, validateHeroDesignDocument, heroDesignReducer, registerHeroEffectEngine, registerHeroLightingEngine, updateHeroEffect, updateHeroShape,
} from '../hero-design/index.ts';
import { features, USER_FACING_NAIL_SHAPES } from '../config/features';
import PolishBottle from '../design-studio/PolishBottle';
import { MaterialLayers } from './MaterialRenderer';
import { FINISH_DEFAULTS, VISIBLE_POLISH_FINISHES, colorBlockEffect, heroEffectForPolish, negativeSpaceEffect, normalizePersistedAuraEffect, normalizePolishForFinish, polishSignature } from './polishFinish';
import { addProjectPolish, touchRecentPolish } from '../design-studio/polishWorkflow';
import { ArtworkTargetControl, createFrenchTipLayer, isFrenchTipLayer, FRENCH_TIP_TARGET, FrenchTipControls, FrenchTipRegion, frenchTipArtworkBounds, frenchTipTargetRegion, loadFrenchTips, tipArtworkPosition } from './FrenchTip';
import { uid } from '../design-studio/blueprint';
import { BASE_POLISH_ETCH, readErase, brushNailId, brushReducer, designNameScope, toolbarEdit, createStroke, initialBrushHistory, presentLayers, brushArtwork, createErase, artworkStacks } from './brushHistory';
import { BasePolishEtchMask, DetailBrushControls, DetailBrushLayer } from './DetailBrush';
import { CreativeAction, CreativeColor, CreativeModeSelector, CreativeSlider } from './StudioPrimitives';
import { createMarbleSetSeed, deformSharedFlowStream, deriveSharedFlowStreams, detachMarbleParameters, materializeMarbleSourceHandoff, nailLocalToSharedFlow, normalizeMarbleSetCoordination, regenerateSharedFlowStreams, resolveMarbleRenderState, sharedFlowStreamForSegment } from './marbleSetCoordination';
import { createSticker, duplicateSticker, stickerArtwork, stickerTool, StickerControls, StickerLayer } from './StickerStudio';
import { waitForDeskPaint } from './deskPaint';
import './NailDesignStudio.css';

export { ColorBlockRegions } from './SurfaceEffects';

export const canScrollInWheelDirection = (element, deltaY) => {
  if (!element || deltaY === 0) return false;
  const maxScrollTop = Math.max(0, element.scrollHeight - element.clientHeight);
  return deltaY > 0 ? element.scrollTop < maxScrollTop : element.scrollTop > 0;
};

const TOOL_CATEGORIES = [
  { id: 'polish', label: 'Polish', accent: '#FF2DA0', icon: 'M8 3h8v4l2 3v11H6V10l2-3V3Zm0 8h10M10 3v4h4V3' },
  { id: 'technique', label: 'French Tip', accent: '#F5C04A', icon: 'm4 20 3.5-1 10-10-2.5-2.5-10 10L4 20Zm12-15 1.5-1.5 3 3L19 8' },
  { id: 'brush', label: 'Brush', accent: '#FF7A45', icon: 'M14 4 20 2l-2 6-8 8M10 16c0 3-2 5-6 5 1-1 0-4 2-6 1-1 3-1 4 1Z' },
  { id: 'sticker-studio', label: 'Sticker Studio™', accent: '#B96CFF', icon: 'M5 4h11l3 3v11a2 2 0 0 1-2 2H5V4Zm11 0v4h4M8 12h8M8 16h5' },
  { id: 'charm-studio', label: 'Charm Studio™', accent: '#34E5F2', icon: 'M12 3v4m-4-2h8m-4 2 6 5-6 9-6-9 6-5Zm0 4v6m-3-3h6' },
  { id: 'gems', label: 'Gems', accent: '#68B7FF', icon: 'm4 9 4-5h8l4 5-8 11L4 9Zm0 0h16M8 4l4 5 4-5m-4 5v11' },
  { id: 'effects', label: 'Effects', accent: '#C8FF4A', icon: 'm12 3 1.3 4.2L17 9l-3.7 1.8L12 15l-1.3-4.2L7 9l3.7-1.8L12 3ZM19 15l.7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7L19 15ZM5 3l.7 2.3L8 6l-2.3.7L5 9l-.7-2.3L2 6l2.3-.7L5 3Z' },
  { id: '3d-objects', label: '3D Objects', accent: '#22F0C7', icon: 'm12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm0 9 8-4.5M12 12 4 7.5M12 12v9' },
  { id: 'transfer-foils', label: 'Transfer Foils', accent: '#F0CE82', icon: 'M4 4h12l4 4v12H4V4Zm12 0v5h4M8 15l3-4 3 2 3-2' },
  { id: 'top-coat', label: 'Top Coat', accent: '#FF6FCF', icon: 'M12 3s6 7 6 12a6 6 0 0 1-12 0c0-5 6-12 6-12Zm-3 12a3 3 0 0 0 3 3' },
];

// Effects owns presentation only; values remain the established Hero effect ids
// so legacy designs and the existing render engines need no data migration.
export const EFFECT_OPTIONS = Object.freeze([
  Object.freeze({ value: 'Gradient', label: 'Ombré' }),
  Object.freeze({ value: 'Marble', label: 'Marble' }),
  Object.freeze({ value: 'Chrome', label: 'Chrome' }),
  Object.freeze({ value: 'Cat Eye', label: 'Cat Eye' }),
  Object.freeze({ value: 'Aura', label: 'Aura' }),
  Object.freeze({ value: 'ColorBlock', label: 'Color Block' }),
  Object.freeze({ value: 'EtchingTip', label: 'Etching Tip' }),
  Object.freeze({ value: 'Embossing', label: 'Embossing' }),
  Object.freeze({ value: 'LiquidAquarium', label: 'Liquid Aquarium' }),
  Object.freeze({ value: 'Encapsulation', label: 'Encapsulation' }),
  Object.freeze({ value: 'BloomingGel', label: 'Blooming Gel' }),
]);

function ToolIcon({ tool }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={tool.icon} /></svg>;
}

const marbleColor = (hex, amount) => {
  const value = parseInt(hex.slice(1), 16);
  const channel = (shift) => Math.max(0, Math.min(255, ((value >> shift) & 255) + amount)).toString(16).padStart(2, '0');
  return `#${channel(16)}${channel(8)}${channel(0)}`;
};

const metallicMarbleColor = (hex) => {
  const value = parseInt(hex.slice(1), 16); const r = value >> 16; const g = value >> 8 & 255; const b = value & 255;
  const range = Math.max(r, g, b) - Math.min(r, g, b);
  return (r > 110 && g > 70 && r > b * 1.15) || (range < 32 && r > 80 && r < 235);
};

const marbleSplineSegments = (points, fallback) => points.length < 2 ? [fallback] : points.slice(0, -1).map((p1, index) => {
  const p0 = points[Math.max(0, index - 1)], p2 = points[index + 1], p3 = points[Math.min(points.length - 1, index + 2)];
  return `M ${p1.x} ${p1.y} C ${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6} ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6} ${p2.x} ${p2.y}`;
});
const profileWidth = (profile, position) => position <= .5 ? profile.start + (profile.middle - profile.start) * position * 2 : profile.middle + (profile.end - profile.middle) * (position - .5) * 2;

function MarbleVeins({ effect, nailIdentity, clipId, selectedId, interactionOnly = false, onSelect, onBodyDown, onPointDown, onWidthDown }) {
  const stableNailId = nailIdentity.match(/nail-\d+$/)?.[0] || nailIdentity;
  // Both paint and hit/selection geometry consume this exact resolved effect.
  // Resolving only the transform left the overlay on a stale generated path.
  const resolvedEffect = resolveMarbleRenderState(effect, effect.parameters.marbleSetCoordination, stableNailId);
  const streams = createMarbleVeinModel(resolvedEffect, nailIdentity);
  const transform = resolvedEffect.parameters.marbleTransform || { panX: 0, panY: 0, scale: 1, rotation: 0 };
  const groupTransform = `translate(${transform.panX || 0} ${transform.panY || 0}) translate(120 180) rotate(${transform.rotation || 0}) scale(${transform.scale || 1}) translate(-120 -180)`;
  return <g data-effect-layer="marble" data-marble-alpha="localized-stream-geometry-only" data-marble-model="primary-secondary-hairline-diffusion" data-marble-clip-authority="hero-nail-mask" clipPath={`url(#${clipId})`}>
    <g data-marble-transform={groupTransform} transform={groupTransform}>
    {streams.filter((stream) => stream.visible).map((stream) => {
      const primary = stream.veinClass === 'primary'; const secondary = stream.veinClass === 'secondary'; const diffusion = stream.veinClass === 'diffusion';
      const metallic = stream.finish === 'Glitter' || (!diffusion && metallicMarbleColor(stream.color)); const bodyWidth = stream.width * (primary ? 2.15 : secondary ? 1.72 : diffusion ? 1 : 1.18);
      const dash = primary ? '38 7 18 3 52 9' : secondary ? '20 4 9 3 27 6' : '11 3 18 5';
      const segments = marbleSplineSegments(stream.controlPoints, stream.path); const finishOpacity = stream.finish === 'Jelly' ? .52 : 1;
      const ribbon = !diffusion && marbleRibbonPath(stream.controlPoints, stream.width, stream.widthProfile);
      const ribbonBounds = !diffusion && marbleRibbonBounds(ribbon);
      const particleBounds = !diffusion && marbleRibbonParticleBounds(ribbon);
      return <g key={stream.id} data-marble-stream={stream.veinClass} data-stream-id={stream.id} data-metallic={metallic || undefined}>
        {!interactionOnly && <>
        {stream.softness > 0 && <path data-vein-component="localized-diffusion" d={stream.path} stroke={stream.color} strokeWidth={bodyWidth + stream.softness * 1.4} strokeOpacity={stream.opacity * (diffusion ? .62 : .14)} fill="none" strokeLinecap="round" strokeDasharray={diffusion ? '46 18 25 12' : '64 22 31 15'} vectorEffect="non-scaling-stroke" style={{ filter: `blur(${stream.softness}px)` }} />}
        {diffusion ? segments.map((path, segment) => <path key={`core-${segment}`} data-vein-component="variable-width-core" data-width-position={segment} d={path} stroke={stream.color} strokeWidth={stream.width * profileWidth(stream.widthProfile, (segment + .5) / segments.length)} strokeOpacity={stream.opacity * finishOpacity} fill="none" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />) : <g data-vein-component="localized-formulation" data-local-bounds={`${ribbonBounds.x},${ribbonBounds.y},${ribbonBounds.width},${ribbonBounds.height}`} data-particle-region-count={particleBounds.length} opacity={stream.opacity} style={stream.softness ? { filter: `blur(${stream.softness}px)` } : undefined}><MaterialLayers path={ribbon} surfaceBounds={ribbonBounds} particleBounds={particleBounds} finish={stream.finish} color={stream.color} fleckColor={marbleColor(stream.color, 72)} glitterDensity={.46} opacity={1} shine={effect.parameters.shine || .68} uid={`marble-${nailIdentity.replace(/[^a-z0-9]/gi, '-')}-${stream.id}`} baseProps={{ 'data-vein-component': 'variable-width-ribbon', 'data-width-profile': `${stream.widthProfile.start},${stream.widthProfile.middle},${stream.widthProfile.end}` }}/></g>}
        {!diffusion && stream.finish !== 'Matte' && <path data-vein-component="fracture" d={stream.path} stroke={marbleColor(stream.color, metallic ? 42 : 16)} strokeWidth={Math.max(.16, stream.width * (primary ? .27 : .2))} strokeOpacity={stream.opacity * .72 * finishOpacity} fill="none" strokeLinecap="round" strokeDasharray={primary ? '3 11 1 17 6 23' : '2 13 5 19'} strokeDashoffset={stream.id.length * 3} vectorEffect="non-scaling-stroke" />}
        {metallic && stream.finish !== 'Matte' && <path data-vein-component="metallic-highlight" d={stream.path} stroke={marbleColor(stream.color, 78)} strokeWidth={Math.max(.18, stream.width * .22)} strokeOpacity={stream.opacity * .78 * finishOpacity} fill="none" strokeLinecap="round" strokeDasharray="8 21 2 13 14 30" strokeDashoffset={stream.id.charCodeAt(0)} vectorEffect="non-scaling-stroke" />}
        {(primary || secondary) && <path data-vein-component="mineral-fragments" d={stream.path} stroke={marbleColor(stream.color, metallic ? 58 : 20)} strokeWidth={Math.max(.22, stream.width * .42)} strokeOpacity={stream.opacity * .48} fill="none" strokeLinecap="round" strokeDasharray=".4 24 .7 17 1.2 31" strokeDashoffset={stream.id.length * 7} vectorEffect="non-scaling-stroke" />}
        </>}
        {interactionOnly && onSelect && <path data-marble-hit-target={stream.id} d={stream.path} stroke="transparent" strokeWidth={Math.max(14, bodyWidth + 10)} fill="none" pointerEvents="stroke" strokeLinecap="round" onClick={(event) => event.stopPropagation()} onPointerDown={(event) => { event.stopPropagation(); onSelect(stream.id, stream.color); onBodyDown?.(event, stream); }} />}
        {selectedId === stream.id && onSelect && <path data-marble-selection={stream.id} d={stream.path} stroke="#C8FF4A" strokeWidth={bodyWidth + 2.2} strokeOpacity=".34" fill="none" pointerEvents="none" strokeLinecap="round" />}
        {interactionOnly && selectedId === stream.id && stream.controlPoints.map((point, pointIndex) => <circle key={`shape-${pointIndex}`} data-marble-control-point={pointIndex} data-handle-kind={pointIndex === 0 ? 'start' : pointIndex === stream.controlPoints.length - 1 ? 'end' : 'shape'} aria-label={pointIndex === 0 ? 'Vein start handle' : pointIndex === stream.controlPoints.length - 1 ? 'Vein end handle' : `Vein shape handle ${pointIndex}`} cx={point.x} cy={point.y} r="4.6" fill="#111318" stroke="#C8FF4A" strokeWidth="1.5" onPointerDown={(event) => { event.stopPropagation(); onPointDown(event, stream, pointIndex); }} />)}
        {interactionOnly && selectedId === stream.id && ['start', 'middle', 'end'].map((position, profileIndex) => {
          const pointIndex = profileIndex === 0 ? 0 : profileIndex === 1 ? Math.floor((stream.controlPoints.length - 1) / 2) : stream.controlPoints.length - 1;
          const point = stream.controlPoints[pointIndex]; const neighbor = stream.controlPoints[pointIndex === 0 ? 1 : pointIndex - 1];
          const length = Math.hypot(point.x - neighbor.x, point.y - neighbor.y) || 1; const nx = -(point.y - neighbor.y) / length; const ny = (point.x - neighbor.x) / length;
          const distance = Math.max(8, stream.width * stream.widthProfile[position] * .75 + 7); const hx = point.x + nx * distance; const hy = point.y + ny * distance;
          return <g key={`width-${position}`} data-marble-width-handle={position}><line x1={point.x} y1={point.y} x2={hx} y2={hy} stroke="#7DEBFF" strokeWidth="1" pointerEvents="none"/><rect aria-label={`${position} width handle`} x={hx - 3.8} y={hy - 3.8} width="7.6" height="7.6" rx="1" fill="#111318" stroke="#7DEBFF" strokeWidth="1.5" transform={`rotate(45 ${hx} ${hy})`} onPointerDown={(event) => { event.stopPropagation(); onWidthDown(event, stream, position, point, { x: nx, y: ny }); }}/></g>;
        })}
      </g>;
    })}
    </g>
  </g>;
}

const ICON_PATHS = {
  new: 'M12 5v14M5 12h14',
  open: 'M3 7.5h6l2 2H21l-2 9H5l-2-11Z',
  duplicate: 'M8 8h11v11H8zM5 16H4V5h11v1',
  save: 'M5 4h12l2 2v14H5zM8 4v6h8V4M8 20v-7h8v7',
  undo: 'm9 7-5 5 5 5M5 12h8a6 6 0 0 1 6 6',
  redo: 'm15 7 5 5-5 5M19 12h-8a6 6 0 0 0-6 6',
  share: 'M18 8a3 3 0 1 0-2.8-4M6 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm12-2a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM8.7 16.4l6.6-3.8M8.7 7.6l6.6 3.8',
  export: 'M12 4v11m-4-4 4 4 4-4M5 19h14',
  collection: 'M20 9c0 5-8 10-8 10S4 14 4 9a4 4 0 0 1 7-2.6L12 8l1-1.6A4 4 0 0 1 20 9Z',
  info: 'M12 11v6M12 7h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
};

const COMPOSITIONS = [
  { id: 'single', label: 'Single Nail', nails: 1 },
  { id: 'left', label: 'Left Hand', nails: 5 },
  { id: 'right', label: 'Right Hand', nails: 5 },
  { id: 'full', label: 'Full Set', nails: 10 },
  { id: 'spread', label: 'Spread View', nails: 10 },
];

const WORKSPACE_VIEWS = COMPOSITIONS.map(({ id, label }) => ({ id, label }));
const NAIL_LENGTH_PRESETS = [
  { label: 'Shorties', value: 50 },
  { label: 'Short', value: 75 },
  { label: 'Medium', value: 100 },
  { label: 'Long', value: 150 },
  { label: 'XL', value: 200 },
  { label: 'XXL', value: 250 },
  { label: 'Extendo', value: 300 },
];
const MIN_NAIL_LENGTH = NAIL_LENGTH_PRESETS[0].value;
const MAX_NAIL_LENGTH = NAIL_LENGTH_PRESETS[NAIL_LENGTH_PRESETS.length - 1].value;
const FINGER_NAMES = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];


const POLISH_RACK_KEY = 'anitaset.designStudio.polishRack.v2';
const RECENT_POLISH_LIMIT = 8;
const polishDisplayHex = (polish) => /^#[0-9A-F]{6}$/i.test(polish?.colorHex || '') ? polish.colorHex.toUpperCase() : '#D94C70';
const STARTER_POLISHES = [
  { id: 'obsidian-rose', name: 'Obsidian Rose', colorHex: '#31101F', finish: 'Cream', opacity: 1, viscosity: .62, shine: .68, brand: 'AnitaSet Atelier', collection: 'Core', size: '15 ml', favorite: true },
  { id: 'oxblood-jelly', name: 'Oxblood Jelly', colorHex: '#7B1028', finish: 'Jelly', opacity: .72, viscosity: .46, shine: .74, brand: 'AnitaSet Atelier', collection: 'Glass House', size: '15 ml' },
];

const loadPolishRack = () => {
  try { const value = JSON.parse(window.localStorage.getItem(POLISH_RACK_KEY)); return Array.isArray(value) ? value : STARTER_POLISHES; } catch { return STARTER_POLISHES; }
};
const WORKSPACE_SURFACES = [
  { id: 'signature', label: 'Signature', src: '/assets/anitaset/design-studio/workspace-surfaces/signature-workspace.png' },
  { id: 'cherry', label: 'Cherry Lacquer', src: '/assets/anitaset/design-studio/workspace-surfaces/cherry-lacquer-workspace.png' },
  { id: 'kikis', label: "Kiki's", src: '/assets/anitaset/design-studio/workspace-surfaces/kikis-workspace.png' },
];

const interfaceFinish = (finish) => finish === 'Solid' ? 'Cream' : finish;
// Marble is a transparent decoration over the selected Cream material. It must
// not opt the full Hero surface into an effect-specific reflective response.
export const surfaceMaterialFinish = (finish) => ['Solid', 'Marble'].includes(finish) ? 'Cream' : finish;
const baseColorKey = (finish) => finish === 'Gradient' ? 'colorA' : finish === 'ColorBlock' ? 'primaryColor' : 'baseColor';
const stageLightingColor = (finish, configuredColor) => surfaceMaterialFinish(finish) === 'Cream' ? '#FFFFFF' : configuredColor;

export function NegativeSpaceReveal({ layer, bounds }) {
  const { x, y, width, height } = bounds;
  const position = Math.min(1, Math.max(0, Number(layer.position)));
  const size = Math.min(1, Math.max(.08, Number(layer.size)));
  if (layer.revealType === 'horizontal-band') {
    const revealHeight = height * size;
    return <rect data-negative-space-region="horizontal-band" x={x - width * .1} y={y + height * position - revealHeight / 2} width={width * 1.2} height={revealHeight} fill="black" />;
  }
  if (layer.revealType === 'diagonal-band') {
    const revealWidth = width * size;
    const centerX = x + width * position;
    const centerY = y + height / 2;
    return <rect data-negative-space-region="diagonal-band" x={centerX - revealWidth / 2} y={y - height * .25} width={revealWidth} height={height * 1.5} fill="black" transform={`rotate(${Number(layer.rotation)} ${centerX} ${centerY})`} />;
  }
  if (layer.revealType === 'center-cutout') {
    return <ellipse data-negative-space-region="center-cutout" cx={x + width * position} cy={y + height / 2} rx={width * size / 2} ry={height * size / 2} fill="black" />;
  }
  const revealWidth = width * size;
  return <rect data-negative-space-region="vertical-band" x={x + width * position - revealWidth / 2} y={y - height * .1} width={revealWidth} height={height * 1.2} fill="black" />;
}

function DesignCoverage({ active, maskId, children }) {
  return active ? <g data-design-coverage="polish-and-effect" mask={`url(#${maskId})`}>{children}</g> : children;
}

/** Cream owns gloss in MaterialRenderer; Hero contributes only faint ambient form. */
export const creamHeroSurfaceResponse = (shine = .68) => {
  const control = Math.min(1, Math.max(0, shine));
  return Object.freeze({
    apex: .08 + control * .04,
    primary: .04 + control * .05,
    edge: .1 + control * .05,
  });
};

/** Glitter keeps its dedicated particulate renderer and borrows only Cream's
 * subdued opaque-polish Hero response so post-material light cannot gray it. */
export const glitterHeroSurfaceResponse = (shine = .68) => creamHeroSurfaceResponse(shine);

/** Jelly owns its wet-gel reflection; Hero lighting supplies only soft form. */
export const jellyHeroSurfaceResponse = (shine = .74) => {
  const control = Math.min(1, Math.max(0, shine));
  return Object.freeze({
    apex: .16 + control * .07,
    primary: .06 + control * .05,
    edge: .16 + control * .07,
  });
};

/** Matte keeps Hero form lighting, but suppresses the specular-looking light rig. */
export const matteHeroSurfaceResponse = Object.freeze({
  apex: .08,
  primary: .035,
  edge: .08,
});

export const stageLightingOpacity = (finish, shine, role, opacity) => {
  if (surfaceMaterialFinish(finish) === 'Cream') return opacity * creamHeroSurfaceResponse(shine)[role];
  if (finish === 'Glitter') return opacity * glitterHeroSurfaceResponse(shine)[role];
  if (finish === 'Jelly') return opacity * jellyHeroSurfaceResponse(shine)[role];
  if (finish === 'Matte') return opacity * matteHeroSurfaceResponse[role];
  return opacity;
};

const draftPrefix = 'anitaset.hero-design.v1:';
const legacyDesignId = 'nail-desk-hero';
const studioDesignPrefix = 'nail-desk-set-';
const changedNotice = 'The saved design changed. Open Saved Design to review the latest version.';
const invalidNotice = 'The saved design is unreadable. Your work is still here.';
const unavailableNotice = 'Browser storage is unavailable. Try again when access is restored.';

function readDraft(id = legacyDesignId) {
  let raw;
  try {
    raw = window.localStorage.getItem(draftPrefix + id);
  } catch {
    return { error: unavailableNotice };
  }
  if (raw === null) return { raw };
  try {
    const parsed = JSON.parse(raw);
    const fallback = blankDocument();
    if (parsed.metadata?.id !== id || typeof parsed.metadata.name !== 'string') return { raw, error: invalidNotice };
    const finish = interfaceFinish(parsed?.metadata?.activePolishFormulation?.finish || parsed?.nail?.effect?.id || 'Cream');
    const persistedParameters = parsed?.nail?.effect?.parameters || {};
    const normalized = normalizePolishForFinish({ ...persistedParameters, ...parsed?.metadata?.activePolishFormulation, ...(parsed?.nail?.effect?.id === 'Marble' ? { marbleGeometryVersion: persistedParameters.marbleGeometryVersion } : {}) }, finish, { marbleGeometryFallback: 1 });
    const persistedEffect = parsed?.nail?.effect;
    const mountedEffect = persistedEffect?.id === 'ColorBlock' ? colorBlockEffect(persistedEffect.parameters) : persistedEffect?.id === 'NegativeSpace' ? negativeSpaceEffect(persistedEffect.parameters) : normalizePersistedAuraEffect(persistedEffect);
    const source = { ...parsed, nail: { ...parsed.nail, material: parsed.nail.material || fallback.nail.material,
      effect: persistedEffect || heroEffectForPolish(normalized) } };
    if (!validateHeroDesignDocument(source).valid) return { raw, error: invalidNotice };
    const effect = persistedEffect?.id === 'Marble'
      ? { ...persistedEffect, parameters: { ...persistedParameters, marbleGeometryVersion: persistedParameters.marbleGeometryVersion ?? 1 } }
      : mountedEffect || heroEffectForPolish(normalized);
    // A legacy Color Block belongs to the document. Mount a selected nail's
    // explicit coat without replacing the inherited effect in the saved source.
    const index = Math.max(0, Array.from({ length: 10 }, (_, i) => brushNailId(i)).indexOf(source.metadata.activeNailId));
    const coat = source.metadata.polishFormulations?.[index];
    const localMarble = source.metadata.marbleNailStates?.[`nail-${index}`];
    const activeEffect = effect.id !== 'ColorBlock' ? effect
      : localMarble ? { id: 'Marble', version: '1', parameters: localMarble }
      : coat ? heroEffectForPolish(coat) : effect;
    const document = { ...source, nail: { ...source.nail, effect: activeEffect } };
    return { id, raw, source, document };
  } catch {
    return { raw, error: invalidNotice };
  }
}

function readSavedDesigns() {
  try {
    const storage = window.localStorage;
    const designs = [];
    let error;
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key?.startsWith(draftPrefix)) continue;
      const id = key.slice(draftPrefix.length);
      if (id !== legacyDesignId && !id.startsWith(studioDesignPrefix)) continue;
      const draft = readDraft(id);
      if (draft.source) designs.push(draft);
      else error ||= draft.error;
    }
    designs.sort((a, b) => b.source.metadata.updatedAt.localeCompare(a.source.metadata.updatedAt) ||
      b.source.revision - a.source.revision || b.id.localeCompare(a.id));
    // Check access even in browsers that report an empty catalog while reads are blocked.
    return { designs, error: error || (!designs.length ? readDraft().error : undefined) };
  } catch {
    return { designs: [], error: unavailableNotice };
  }
}

function mostRecentDesign() {
  const { designs, error } = readSavedDesigns();
  return designs[0] || { error };
}

function blankDocument() {
  const document = createHeroDesignDocument({ id: 'nail-desk-hero', name: 'Untitled Design', shapeId: 'Almond', maskId: 'almond-mask' });
  const material = HERO_MATERIAL_LIBRARY.find(item => item.id === document.nail.material.id);
  document.nail.effect.parameters.baseColor = material.baseTint;
  document.metadata.unpaintedNails = Array.from({ length: 10 }, (_, index) => brushNailId(index));
  return document;
}

export function initialNailDeskHeroState() {
  const { document } = mostRecentDesign();
  return heroDesignReducer(initialHeroDesignState, { type: document ? 'loadDesign' : 'createDesign', document: document || blankDocument() });
}

function DraftConfirmation({ onCancel, onConfirm }) {
  const dialog = useRef(null);
  useEffect(() => {
    if (dialog.current.showModal) dialog.current.showModal();
    else dialog.current.open = true;
    dialog.current.querySelector('button').focus();
  }, []);
  return <dialog ref={dialog} role="alertdialog" aria-label="Unsaved Changes" onCancel={onCancel} className="studio-local-draft studio-local-draft--confirm">
    <strong>Unsaved Changes</strong>
    <p>Discard your unsaved changes and open the saved design?</p>
    <button type="button" onClick={onCancel}>Keep Editing</button>
    <button type="button" onClick={onConfirm}>Discard and Open</button>
  </dialog>;
}

function CommandIcon({ name }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={ICON_PATHS[name]} /></svg>;
}

const StudioWorkspace = forwardRef(function StudioWorkspace({ draft, onOpen, artist }, ref) {
  const lastSavedDocument = useRef(draft.source);
  const expectedRaw = useRef(draft.raw);
  const savedDesignId = useRef(draft.id);
  const [writtenCopyId, setWrittenCopyId] = useState(null);
  // Save As creates a new save intent even if an earlier write is awaiting acknowledgement.
  const intent = useRef(draft.source ? null : {});
  const [success, setSuccess] = useState(null);
  useEffect(() => {
    if (!success) return undefined;
    const timer = window.setTimeout(() => setSuccess(null), 4000);
    return () => window.clearTimeout(timer);
  }, [success]);
  const [confirmation, setConfirmation] = useState(null);
  const [listed, setListed] = useState(null);
  const [heroState, setHeroState] = useState(() => heroDesignReducer(initialHeroDesignState, {
    type: draft.document ? 'loadDesign' : 'createDesign', document: draft.document || blankDocument(),
  }));
  const metadata = heroState.document.metadata;
  const [nailGeometry, setNailGeometry] = useState(() => Array.from({ length: 10 }, (_, index) => {
    const saved = metadata.nailGeometry?.[index];
    const shapeId = maskReferenceForShape(saved?.shapeId)?.shapeId;
    const length = Number.isFinite(saved?.length) && saved.length >= 0 && saved.length <= 3 ? saved.length : undefined;
    return { shapeId, length };
  }));
  const [geometryScope, setGeometryScope] = useState('full');
  const startsOnBlock = draft.document?.nail.effect.id === 'ColorBlock';
  const initialPolish = startsOnBlock
    ? metadata.defaultNailPolish ?? metadata.activePolishFormulation
    : draft.document?.metadata.activePolishFormulation;
  const [designName, setDesignName] = useState(heroState.document.metadata.name);
  const [otherDirty, setOtherDirty] = useState(false);
  const editVersion = useRef(0);
  function setDirty(value) {
    if (value) editVersion.current++;
    setOtherDirty(value);
  }
  const [inspirationPins, setInspirationPins] = useState(() => readInspirationPins(metadata.inspirationPins));
  const addInspiration = pins => {
    setInspirationPins(current => readInspirationPins([...current, ...pins]));
    setDirty(true);
  };
  const removeInspiration = id => {
    setInspirationPins(current => current.filter(pin => pin.id !== id));
    setDirty(true);
  };
  const [unpainted, setUnpainted] = useState(() => Array.isArray(metadata.unpaintedNails) ? metadata.unpaintedNails : []);
  const [savedPolishes, setSavedPolishes] = useState(() => draft.preferences?.savedPolishes || loadPolishRack());
  const [projectPalette, setProjectPalette] = useState([]);
  const [recentPolishes, setRecentPolishes] = useState(draft.preferences?.recentPolishes || []);
  const [polishName, setPolishName] = useState(() => initialPolish?.name || 'Blush Royalty');
  const [selectedFinish, setSelectedFinish] = useState(() => ['ColorBlock', 'NegativeSpace'].includes(heroState.document.nail.effect.id) ? heroState.document.nail.effect.id : normalizePolishForFinish(initialPolish || {}, initialPolish?.finish || interfaceFinish(heroState.document.nail.effect.id)).finish);
  const [finishFormulation, setFinishFormulation] = useState(() => normalizePolishForFinish(initialPolish || {}, initialPolish?.finish || 'Cream'));
  const [applicationScope, setApplicationScope] = useState('current');
  const [selectedNails, setSelectedNails] = useState([]);
  const [nailPolishes, setNailPolishes] = useState(() => Array.from({ length: 10 }, (_, i) => metadata.polishFormulations?.[i] ?? null));
  const [defaultNailPolish] = useState(() => {
    // A legacy block's two region colors and a selected nail's explicit coat
    // are independent of the base shared by the unpainted regions.
    if (draft.source?.nail.effect.id === 'ColorBlock') {
      const base = metadata.defaultNailPolish ?? (startsOnBlock ? initialPolish : null);
      return normalizePolishForFinish(base ?? {}, base?.finish ?? 'Cream');
    }
    const persisted = metadata.defaultNailPolish ?? initialPolish;
    if (persisted) return normalizePolishForFinish(persisted, persisted.finish);
    const effect = draft.document?.nail.effect;
    if (!effect) return normalizePolishForFinish({}, 'Cream');
    return normalizePolishForFinish({
      ...effect.parameters, colorHex: effect.parameters[baseColorKey(effect.id)],
    }, interfaceFinish(effect.id));
  });
  const [polishPreviews, setPolishPreviews] = useState(() => metadata.polishPreviews ?? {});
  const [polishNotice, setPolishNotice] = useState('');
  const [brushColor, setBrushColor] = useState('#171117');
  const [brushSecondColor, setBrushSecondColor] = useState('#F59BC4');
  const [brushWidth, setBrushWidth] = useState(3);
  const [angledBrushWidth, setAngledBrushWidth] = useState(3);
  const [airbrushWidth, setAirbrushWidth] = useState(26);
  const [airbrushFlow, setAirbrushFlow] = useState(55);
  const [brushKind, setBrushKind] = useState(detailApplication.kind);
  const [bristleSpread, setBristleSpread] = useState(65);
  const [brushOpacity, setBrushOpacity] = useState(100);
  const brushProfile = brushApplications.find(profile => profile.kind === brushKind) || detailApplication;
  const [frenchTipNotice, setFrenchTipNotice] = useState('');
  const [artworkTarget, setArtworkTarget] = useState('whole-nail');
  const [artworkTargetNotice, setArtworkTargetNotice] = useState('');
  const [hexDraft, setHexDraft] = useState('#D94C70');
  const [hexInvalid, setHexInvalid] = useState(false);
  const [savedDesignsOpen, setSavedDesignsOpen] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [draftDesignName, setDraftDesignName] = useState(designName);
  const [activeToolId, setActiveToolId] = useState(TOOL_CATEGORIES[0].id);
  const [focusedToolIndex, setFocusedToolIndex] = useState(0);
  const [activeNailIndex, setActiveNailIndex] = useState(() => {
    const savedIndex = Array.from({ length: 10 }, (_, index) => brushNailId(index)).indexOf(metadata.activeNailId);
    if (savedIndex >= 0) return savedIndex;
    // Older Marble drafts stored the active parameters both globally and on their nail.
    const effect = draft.source?.nail.effect;
    if (effect?.id !== 'Marble') return 0;
    const authored = JSON.stringify({ ...effect.parameters, marbleSetCoordination: undefined });
    const index = Array.from({ length: 10 }, (_, i) => metadata.marbleNailStates?.[`nail-${i}`])
      .findIndex(state => JSON.stringify(state) === authored);
    return Math.max(0, index);
  });
  const [composition, setComposition] = useState(activeNailIndex ? 'full' : 'single');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [moveMarble, setMoveMarble] = useState(false);
  const [selectedMarbleStream, setSelectedMarbleStream] = useState('primary-0');
  const [marbleHexDraft, setMarbleHexDraft] = useState('#8A405D');
  const [surfaceEffect, setSurfaceEffect] = useState('');
  const [surfaceEffectSettings, setSurfaceEffectSettings] = useState(null);
  const [ombreSelected, setOmbreSelected] = useState(false);
  const [ombre, setOmbre] = useState(() => {
    const effect = heroState.document.nail.effect;
    return effect.id === 'Gradient' ? effect.parameters : FINISH_DEFAULTS.Gradient;
  });
  const [marbleSetCoordination, setMarbleSetCoordination] = useState(() => normalizeMarbleSetCoordination(metadata.marbleSetCoordination));
  const [marbleNailStates, setMarbleNailStates] = useState(() => metadata.marbleNailStates || {});
  const [marbleSetMode, setMarbleSetMode] = useState(() => marbleSetCoordination.mode);
  const [marbleSetVariation, setMarbleSetVariation] = useState('medium');
  const [brush, dispatchBrush] = useReducer(brushReducer, heroState.document, document => {
    const legacy = loadFrenchTips(document);
    const tips = legacy.flatMap((tip, index) => tip && !document.layers.some(layer =>
      isFrenchTipLayer(layer) && layer.payload.nailId === brushNailId(index))
      ? [createFrenchTipLayer(brushNailId(index), tip)] : []);
    return initialBrushHistory([...document.layers, ...tips]);
  });
  const layers = useMemo(() => presentLayers(brush), [brush]);
  const stickersByNail = useMemo(() => stickerArtwork(layers), [layers]);
  const [selectedStickerId, setSelectedStickerId] = useState('');
  const [managingLayers, setManagingLayers] = useState(false);
  const [selectedArtworkId, setSelectedArtworkId] = useState('');
  const frenchTipLayers = useMemo(() => {
    const byNail = new Map(layers.filter(isFrenchTipLayer).map(layer => [layer.payload.nailId, layer]));
    return Array.from({ length: 10 }, (_, index) => byNail.get(brushNailId(index)));
  }, [layers]);
  const frenchTips = useMemo(() => frenchTipLayers.map(layer => layer
    ? { ...layer.payload.data, visible: layer.visible } : null), [frenchTipLayers]);
  const activeFrenchTip = frenchTips[activeNailIndex];
  const hasActiveTip = Boolean(activeFrenchTip);
  const applicationTarget = hasActiveTip ? artworkTarget : 'whole-nail';

  const constrainTipPiece = (layer, changes) => {
    if (layer?.type !== 'sticker' || layer.payload.target !== FRENCH_TIP_TARGET ||
        stickerTool(layer) === 'sticker-studio' || (changes.x === undefined && changes.y === undefined)) return changes;
    const index = frenchTips.findIndex((_, index) => brushNailId(index) === layer.payload.nailId);
    const tip = frenchTips[index];
    if (!tip) return changes;
    const { x, y } = { ...layer.transform, ...changes };
    const position = tipArtworkPosition(tip, nailSurfaces[index], { x, y }, layer.transform);
    return { ...changes, x: position?.x ?? layer.transform.x, y: position?.y ?? layer.transform.y };
  };
  const changeSticker = (id, transform) => dispatchBrush({
    type: 'change-sticker', id, transform: constrainTipPiece(layers.find(layer => layer.id === id), transform),
  });
  const brushStrokes = useMemo(() => brushArtwork(layers), [layers]);
  const baseEtches = useMemo(() => {
    const byNail = new Map();
    for (const layer of layers) {
      const erase = readErase(layer);
      if (layer.visible && !layer.locked && erase?.targets.includes(BASE_POLISH_ETCH)) {
        const list = byNail.get(erase.nailId) ?? [];
        list.push(layer);
        byNail.set(erase.nailId, list);
      }
    }
    return byNail;
  }, [layers]);
  const [brushMode, setBrushMode] = useState('Pen');
  const [eraseWidth, setEraseWidth] = useState(8);
  const angledBrushSelected = brushProfile === angledApplication;
  const airbrushSelected = brushProfile === airbrushApplication;
  const currentBrushWidth = brushMode === 'Eraser' ? eraseWidth :
    airbrushSelected ? airbrushWidth : angledBrushSelected ? angledBrushWidth : brushWidth;
  const setCurrentBrushWidth = brushMode === 'Eraser' ? setEraseWidth :
    airbrushSelected ? setAirbrushWidth : angledBrushSelected ? setAngledBrushWidth : setBrushWidth;
  const deskOwner = useRef(null);
  const blockedClicks = useRef(new Set());
  const dirty = otherDirty || layers.length !== brush.baseline.length || layers.some((layer, i) => layer !== brush.baseline[i]);
  const [chromeSelected, setChromeSelected] = useState(false);
  const [chromeTints, setChromeTints] = useState(() => metadata.chromeTints ?? {});
  const [spongeWidth, setSpongeWidth] = useState(26);
  const [etchSelected, setEtchSelected] = useState(false);
  const [etchWidth, setEtchWidth] = useState(3);
  const [baseEtchPreview, setBaseEtchPreview] = useState(null);
  const [etchMaterial, setEtchMaterial] = useState(flockApplication.kind);
  const etchActive = activeToolId === 'effects' && etchSelected;
  const [flock, setFlock] = useState(defaultFlock);
  const flockActive = activeToolId === 'brush' && brushKind === flockApplication.kind;
  const flockDrawing = flockActive && !managingLayers;
  const [bloomingGelSelected, setBloomingGelSelected] = useState(false);
  const [bloomingGel, setBloomingGel] = useState(defaultBloomingGel);
  const bloomingGelActive = activeToolId === 'effects' && bloomingGelSelected;
  const bloomingGelDrawing = bloomingGelActive && !managingLayers;
  const marbleEnabled = features.marbleEffect.enabled;
  const visibleEffects = marbleEnabled ? EFFECT_OPTIONS : EFFECT_OPTIONS.filter(option => option.value !== 'Marble');
  const visiblePolish = polish => marbleEnabled || polish.finish !== 'Marble';
  const visiblePalette = projectPalette.filter(visiblePolish);
  const visibleRecent = recentPolishes.filter(visiblePolish);
  const [marbleBrush, setMarbleBrush] = useState(defaultMarbleBrush);
  const marbleBrushActive = activeToolId === 'brush' && brushKind === marbleBrushApplication.kind;
  const marbleBrushDrawing = marbleBrushActive && !managingLayers;
  const [aquariumSelected,setAquariumSelected]=useState(false);
  const aquariumActive=activeToolId==='effects' && aquariumSelected;
  const [playingAquarium, setPlayingAquarium] = useState(false);
  const [tilt,setTilt]=useState(0);
  const aquariumFrames = useRef(new Map());
  const [aquariumMaterials, setAquariumMaterials] = useState(undefined);
  const [aquariumEditId, setAquariumEditId] = useState('');
  const [aquariumHoliday, setAquariumHoliday] = useState('Christmas');
  const [shellSelected,setShellSelected]=useState(false);
  const [shellTint,setShellTint]=useState('Teal');
  const [holiday, setHoliday] = useState('Christmas');
  const [diffused, setDiffused] = useState(false);
  const [anglePreview, setAnglePreview] = useState(false);
  const [previewAngle, setPreviewAngle] = useState(26);
  const [chainBending, setChainBending] = useState(false);
  const [rhinestoneBrush, setRhinestoneBrush] = useState(defaultRhinestoneBrush);
  const [rhinestoneMode, setRhinestoneMode] = useState(false);
  const rhinestoneActive = activeToolId === 'gems' && rhinestoneMode;
  const rhinestoneDrawing = rhinestoneActive && !managingLayers;
  const [copiedNail, setCopiedNail] = useState(null);
  const [copyStatus, setCopyStatus] = useState('');
  const [chainSnap, setChainSnap] = useState(false);
  const [shellInserts, setShellInserts] = useState(featuredInserts);
  const [shellMaterials, setShellMaterials] = useState(defaultInclusions);
  const shellActive=activeToolId==='effects' && shellSelected;
  const [embossSelected, setEmbossSelected] = useState(false);
  const [embossMode, setEmbossMode] = useState('freehand');
  const [embossColor, setEmbossColor] = useState('#E8A7B9');
  const [embossWidth, setEmbossWidth] = useState(6);
  const [embossRelief, setEmbossRelief] = useState(DEFAULT_EMBOSS_RELIEF);
  const [embossNotice, setEmbossNotice] = useState('');
  const embossActive = activeToolId === 'effects' && embossSelected;
  const embossDrawing = embossActive && embossMode === 'freehand' && !managingLayers;
  const chromeActive = activeToolId === 'effects' && chromeSelected;
  const foilActive = activeToolId === 'transfer-foils';
  const [foilPattern, setFoilPattern] = useState(floralFoilId);
  const [foilSheets, setFoilSheets] = useState(loadFoilSheets);
  const [foilPosition, setFoilPosition] = useState({ scale: 100, x: 0, y: 0, opacity: 100 });
  const [showFoilSheet, setShowFoilSheet] = useState(false);
  const foilSelection = useMemo(() => foilSettings(foilPattern, foilSheets, foilPosition),
    [foilPattern, foilSheets, foilPosition]);
  const selectFoil = (id, scale = foilSheets.find(sheet => sheet.id === id)?.scale ?? 100) => {
    setManagingLayers(false);
    setRightPanelOpen(true);
    setFoilPattern(id);
    setFoilPosition(({ opacity }) => ({ opacity, scale, x: 0, y: 0 }));
    setShowFoilSheet(true);
  };
  const applyFoilToNail = () => {
    const nailId = brushNailId(activeNailIndex);
    // A single continuous pass covers the full bounds. The existing nail mask
    // shapes the print, and the transfer shares the same undo and save path.
    const points = [
      { x: .15, y: -1 }, { x: .15, y: 2 },
      { x: .50, y: 2 }, { x: .50, y: -1 },
      { x: .85, y: -1 }, { x: .85, y: 2 },
    ];
    const layer = createStroke(nailId, {
      color: brushColor, width: transferFoilApplication.maxWidth, points, settings: foilSelection, target: applicationTarget,
    }, uid('transfer-foil'), transferFoilApplication);
    if (layer) setShowFoilSheet(false);
    dispatchBrush({ type: 'commit', layer, nailId });
  };
  const openFoil = (id, scale) => {
    selectFoil(id, scale);
    activateTool('transfer-foils');
  };
  const saveCustomFoil = asset => {
    const sheet = { ...asset, id: uid('foil-sheet') };
    setFoilSheets(saveFoilSheet(sheet));
    openFoil(sheet.id, sheet.scale);
  };
  const [foilWidth, setFoilWidth] = useState(30);
  const topCoatActive = activeToolId === 'top-coat';
  const [coatFinish, setCoatFinish] = useState('gloss');
  const [coatWidth, setCoatWidth] = useState(28);
  const [polishMode, setPolishMode] = useState('full');
  const [polishBrushColor, setPolishBrushColor] = useState('#E54C9A');
  const [polishBrushWidth, setPolishBrushWidth] = useState(16);
  const [polishBrushOpacity, setPolishBrushOpacity] = useState(100);
  const polishBrushActive = activeToolId === 'polish' && polishMode === 'brush';
  const brushActive = activeToolId === 'brush';
  const airbrushActive = brushActive && airbrushSelected && brushMode === 'Pen';
  const [chain,setChain]=useState({style:'Fine cable',width:6,color:'#D6A14C'});
  const chainActive=activeToolId === 'brush' && brushKind === chainApplication.kind;
  const chainDrawing=chainActive && !managingLayers;
  const paintingActive = etchActive || rhinestoneDrawing || chainDrawing || bloomingGelDrawing || marbleBrushDrawing || flockDrawing || embossDrawing || polishBrushActive || (brushActive && !chainActive && !marbleBrushActive && !flockActive) || chromeActive || topCoatActive || (foilActive && !managingLayers);
  const drawingMode = etchActive ? 'Eraser' : rhinestoneDrawing || chainDrawing || bloomingGelDrawing || marbleBrushDrawing || flockDrawing || embossDrawing || polishBrushActive || chromeActive || topCoatActive || foilActive ? 'Pen' : brushMode;
  const placingEmbellishments = activeToolId === 'gems' || activeToolId === 'charm-studio';
  const paintingProfile = rhinestoneDrawing ? rhinestoneApplication : chainDrawing ? chainApplication : bloomingGelDrawing ? bloomingGelApplication : marbleBrushDrawing ? marbleBrushApplication : flockDrawing ? flockApplication : embossDrawing ? embossApplication : polishBrushActive ? polishBrushApplication : foilActive ? transferFoilApplication : topCoatActive ? topCoatApplication : chromeActive ? chromeApplication : brushProfile;
  const paintingIdPrefix = rhinestoneDrawing ? 'rhinestones' : chainDrawing ? 'chain' : bloomingGelDrawing ? 'blooming-gel' : marbleBrushDrawing ? 'marble-brush' : flockDrawing ? 'flock' : embossDrawing ? 'embossing' : polishBrushActive ? 'polish-brush' : foilActive ? 'transfer-foil' : topCoatActive ? 'top-coat' : chromeActive ? 'chrome-sponge' : airbrushActive ? 'airbrush' : 'detail-brush';
  const topCoatLightingMask = index => {
    const coating = topCoatActive && activeNailIndex === index;
    const coats = brushStrokes[brushNailId(index)]?.some(record => record.stroke.kind === topCoatApplication.kind);
    return coating || coats ? `url(#${matteLightingMask(`hero-effect-mask-${index}`)})` : undefined;
  };
  const placementTool = placingEmbellishments || activeToolId === 'sticker-studio';
  const molding = activeToolId === '3d-objects';
  const [gelMode,setGelMode] = useState('Push / Pull');
  const [gelColor,setGelColor] = useState('#D986A6');
  const [gelShape, setGelShape] = useState('ball');
  const [gelSize, setGelSize] = useState(100);
  const [gelDraft,setGelDraft] = useState(null);
  const [draftHistory, setDraftHistory] = useState({ past: [], future: [] });
  const rememberGelDraft = useCallback(draft => {
    setDraftHistory(history => ({ past: [...history.past, { draft, size: gelSize }], future: [] }));
  }, [gelSize]);
  const resetGelDraft = () => {
    setGelDraft(null);
    setDraftHistory({ past: [], future: [] });
  };
  const stepGelDraft = direction => {
    const previous = draftHistory[direction].at(-1);
    if (!previous) return false;
    const other = direction === 'past' ? 'future' : 'past';
    setDraftHistory(history => ({
      [direction]: history[direction].slice(0, -1),
      [other]: [...history[other], { draft: gelDraft, size: gelSize }],
    }));
    setGelDraft(previous.draft);
    setGelSize(previous.size);
    if (previous.draft) setGelColor(previous.draft.color);
    return true;
  };
  const [sculpting,setSculpting] = useState(true);
  const currentNail = brushNailId(activeNailIndex);
  const artworkByNail = useMemo(() => artworkStacks(layers), [layers]);
  const customStacks = useMemo(() => Object.fromEntries(Object.entries(artworkByNail).filter(([, stack]) =>
    stack.some(layer => Number.isSafeInteger(layer.payload.stackOrder)))), [artworkByNail]);
  const nailLayers = (artworkByNail[currentNail] ?? []).slice().reverse();
  const selectedArtwork = nailLayers.find(layer => layer.id === selectedArtworkId);
  const activeShell = nailLayers.find(layer => layer.payload.kind === shellApplication.kind &&
    (layer.payload.target ?? 'whole-nail') === applicationTarget);
  useEffect(() => {
    if (!shellActive || !activeShell) return;
    setShellTint(activeShell.payload.settings.tint);
    setShellMaterials(readInclusions(activeShell.payload.settings.materials));
    setShellInserts(decodeInserts(activeShell.payload.settings.inserts));
  }, [shellActive, activeShell]);
  const studioRoot = useRef(null);
  const [charmProperties, setCharmProperties] = useState(null);
  const removableArtworkId = selectedArtwork && !selectedArtwork.locked ? selectedArtwork.id : null;
  const hasGelDraft = Boolean(molding && sculpting && gelDraft);
  useEffect(() => {
    if (!removableArtworkId && !hasGelDraft) return;
    const removeSelectedArtwork = event => {
      if ((event.key !== 'Delete' && event.key !== 'Backspace') || event.defaultPrevented ||
          event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target;
      if (target instanceof Element && (
        target.closest('input, textarea, select, [role="textbox"], [contenteditable]:not([contenteditable="false"]), dialog, [role="dialog"]') ||
        target !== document.body && !studioRoot.current?.contains(target)
      )) return;
      event.preventDefault();
      if (hasGelDraft) { rememberGelDraft(gelDraft); setGelDraft(null); }
      else dispatchBrush({ type: 'remove-artwork', nailId: currentNail, id: removableArtworkId });
    };
    window.addEventListener('keydown', removeSelectedArtwork);
    return () => window.removeEventListener('keydown', removeSelectedArtwork);
  }, [currentNail, removableArtworkId, hasGelDraft, gelDraft, rememberGelDraft]);
  const ombreActive = activeToolId === 'effects' && ombreSelected;
  const surfaceEffectActive = activeToolId === 'effects' && Boolean(surfaceEffect);
  const peerIndex = nailLayers.indexOf(selectedArtwork);
  const editArtwork = (type, changes = {}) => dispatchBrush({
    type, nailId: currentNail, id: selectedArtworkId, ...changes,
    transform: changes.transform && constrainTipPiece(selectedArtwork, changes.transform),
  });
  const addEmbossPreset = preset => {
    const surface = nailSurfaces[activeNailIndex];
    const tipOnly = applicationTarget === FRENCH_TIP_TARGET;
    const point = tipOnly ? tipArtworkPosition(activeFrenchTip, surface) : { x: .5, y: .5 };
    if (!point) {
      setEmbossNotice('Adjust the French Tip to make room for the preset.');
      return;
    }
    const layer = createStroke(currentNail, {
      color: embossColor, width: tipOnly ? Math.max(2, Math.round(embossWidth * .6)) : embossWidth,
      points: [point], target: applicationTarget,
      settings: { mode: 'preset', preset, relief: embossRelief, aspect: surface.bounds.height / surface.bounds.width, size: tipOnly ? .38 : .8, rotation: 0 },
    }, uid('embossing'), embossApplication);
    setEmbossNotice('');
    dispatchBrush({ type: 'commit', nailId: currentNail, layer });
    if (layer) setSelectedArtworkId(layer.id);
  };
  const chromeTint = isArtworkColor(chromeTints[currentNail]) ? chromeTints[currentNail] : chromeColor;
  const changeChromeTint = value => {
    if (!isArtworkColor(value)) return;
    const tint = value.toUpperCase();
    if (tint === chromeTint) return;
    setChromeTints(tints => ({ ...tints, [currentNail]: tint }));
    setDirty(true);
  };
  const activeStickers = (artworkByNail[currentNail] ?? [])
    .filter(layer => stickersByNail[currentNail]?.includes(layer) && stickerTool(layer) === activeToolId);
  const selectedSticker = activeStickers.find(layer => layer.id === selectedStickerId)
    ?? (activeToolId === 'gems' ? activeStickers.at(-1) : undefined);
  const curedGelSelected = selectedArtwork?.payload.assetId === gelAsset.id;
  const placeSticker = layer => {
    dispatchBrush({ type: 'add-sticker', layer });
    setSelectedStickerId(layer.id);
    setSelectedArtworkId(layer.id);
    if (stickerTool(layer) === 'charm-studio') setRightPanelOpen(true);
  };
  const cureGel = addAnother => {
    if (!gelDraft) return;
    const layer = createSticker(gelAsset, currentNail, uid('molded-gel'));
    layer.payload.gel = { color: gelDraft.color, radii: gelDraft.radii };
    if (applicationTarget === FRENCH_TIP_TARGET) layer.payload.target = applicationTarget;
    const scale = gelAsset.size * gelSize / 100;
    Object.assign(layer.transform, { x: gelDraft.x, y: gelDraft.y, scaleX: scale, scaleY: scale });
    placeSticker(layer);
    resetGelDraft();
    setSculpting(addAnother);
    setManagingLayers(!addAnother);
    setRightPanelOpen(true);
  };
  const duplicateCurrentSticker = layer => {
    const duplicate = duplicateSticker(layer, uid('sticker'));
    Object.assign(duplicate.transform, constrainTipPiece(layer, duplicate.transform));
    placeSticker(duplicate);
  };
  const addSticker = (asset, tint) => {
    const layer = createSticker(asset, currentNail, uid('sticker'), tint);
    if (applicationTarget === FRENCH_TIP_TARGET) {
      layer.payload.target = FRENCH_TIP_TARGET;
      const position = tipArtworkPosition(frenchTips[activeNailIndex],
        nailSurfaces[activeNailIndex]);
      if (!position) {
        setArtworkTargetNotice('Adjust the French Tip shape to make room for artwork.');
        return;
      }
      Object.assign(layer.transform, position);
    }
    setArtworkTargetNotice('');
    placeSticker(layer);
  };
  const previousEdit = toolbarEdit(brush, currentNail, 'undo');
  const nextEdit = toolbarEdit(brush, currentNail, 'redo');
  const [saving, setSaving] = useState(false);
  const saveInFlight = useRef(false);
  const autosave = useRef(null);
  const [saveError, setSaveError] = useState(draft.error || '');
  const saveState = saving ? 'Saving…' : intent.current ? 'Save Design' : 'Save Changes';
  const canSave = !saving && (dirty || Boolean(intent.current));
  const [nailShapeOpen, setNailShapeOpen] = useState(false);
  const [nailSizeOpen, setNailSizeOpen] = useState(false);
  const [surface, setSurface] = useState(draft.preferences?.surface ?? WORKSPACE_SURFACES[0].id);
  const creativeToolsPanel = useRef(null);
  const [leftPanelOpen, setLeftPanelOpen] = useState(draft.preferences?.leftPanelOpen ?? true);
  const [rightPanelOpen, setRightPanelOpen] = useState(draft.preferences?.rightPanelOpen ?? true);
  const [focusMode, setFocusMode] = useState(draft.preferences?.focusMode ?? false);
  const cancelingRename = useRef(false);
  const toolRefs = useRef([]);
  const drag = useRef(null);
  useEffect(() => {
    function cancelNavigation() {
      const active = deskOwner.current;
      if (!active?.navigation) return;
      drag.current = null;
      deskOwner.current = null;
      blockedClicks.current.add(active.id);
      if (active.target.hasPointerCapture?.(active.id)) active.target.releasePointerCapture(active.id);
    }
    window.addEventListener('blur', cancelNavigation);
    return () => { window.removeEventListener('blur',cancelNavigation); cancelNavigation(); };
  }, [activeToolId, brushMode, composition, zoom, activeNailIndex]);
  const heroEvents = useRef(new HeroDesignEventBus());
  const heroRenderer = useRef(new HeroSurfaceRenderingEngine(heroEvents.current));
  const heroEffectRegistry = useRef(null);
  if (!heroEffectRegistry.current) {
    const registry = new HeroEngineRegistry();
    registerHeroEffectEngine(registry, heroEvents.current);
    registerHeroLightingEngine(registry, heroEvents.current);
    heroEffectRegistry.current = registry;
  }


  const activeTool = TOOL_CATEGORIES.find((tool) => tool.id === activeToolId) || TOOL_CATEGORIES[0];
  const activeComposition = COMPOSITIONS.find((item) => item.id === composition) || COMPOSITIONS[0];
  const isBare = index => unpainted.includes(brushNailId(index)) && !nailPolishes[index];
  const activeSurface = WORKSPACE_SURFACES.find((item) => item.id === surface) || WORKSPACE_SURFACES[0];
  const defaultDocument = heroState.document;
  const nailDocuments = useMemo(() => nailGeometry.map(({ shapeId, length }) => {
    const nail = defaultDocument.nail;
    if ((!shapeId || shapeId === nail.shape.id) && (length === undefined || length === nail.length)) {
      return defaultDocument;
    }
    const mask = shapeId && shapeId !== nail.shape.id
      ? maskReferenceForShape(shapeId, undefined, nail.mask.safeMargin) : nail.mask;
    return { ...defaultDocument, nail: {
      ...nail, shape: { id: mask.shapeId, version: mask.version }, mask, length: length ?? nail.length,
    } };
  }), [defaultDocument, nailGeometry]);
  const heroDocument = nailDocuments[activeNailIndex];
  const nailShape = heroDocument.nail.shape.id;
  const nailLength = Math.round(heroDocument.nail.length * 100);
  const firstVisibleIndex = composition === 'right' ? 5 : composition === 'single' ? activeNailIndex : 0;
  const extendedLength = nailDocuments.slice(firstVisibleIndex, firstVisibleIndex + activeComposition.nails)
    .some(document => document.nail.length > 2.5);
  const interleaved = extendedLength && composition === 'full';
  const lengthLabel = `${nailLength / 100} in`;
  const lengthPreset = NAIL_LENGTH_PRESETS.find(preset => preset.value === nailLength);
  const visibleNails = Array.from({ length: activeComposition.nails }, (_, position) => {
    const index = interleaved ? Math.floor(position / 2) + (position % 2) * 5
      : composition === 'single' ? activeNailIndex : composition === 'right' ? position + 5 : position;
    const handClass = index >= 5 ? 'right' : 'left';
    const finger = FINGER_NAMES[index % FINGER_NAMES.length];
    const hand = handClass === 'left' ? 'Left' : 'Right';
    return { index, handClass, label: interleaved || composition === 'single' ? `${hand} ${finger}` : finger };
  });
  const nailSurfaces = useMemo(() => {
    const surfaces = new Map();
    return nailDocuments.map(document => {
      const { shape, length } = document.nail;
      const key = `${shape.id}/${length}`;
      if (!surfaces.has(key)) {
        surfaces.set(key, heroRenderer.current.process(createHeroSurfaceInput(document, { width: 240, height: 360 })));
      }
      return surfaces.get(key);
    });
  }, [nailDocuments]);
  const renderedSurface = nailSurfaces[activeNailIndex];
  const tallestVisibleNail = Math.max(...visibleNails.map(({ index }) => nailSurfaces[index].bounds.height));
  const heroEffectEngine = heroEffectRegistry.current.resolve('Hero Effect Engine');
  const appliedEffect = useMemo(() => applyHeroEffectToSurface(heroDocument, renderedSurface, heroEffectEngine), [heroDocument.nail.effect, renderedSurface, heroEffectEngine]);
  const heroLightingEngine = heroEffectRegistry.current.resolve('Hero Lighting Engine');
  const showActivePolishPreview = activeToolId !== 'polish' || applicationScope !== 'selected' ||
    selectedNails.includes(activeNailIndex);
  const inheritedBlock = draft.source?.nail.effect.id === 'ColorBlock' ? draft.source.nail.effect : null;
  const tileEffects = useMemo(() => nailDocuments.map((document, index) => {
    const id = `nail-${index}`;
    const active = index === activeNailIndex;
    const current = document.nail.effect;
    if (active && showActivePolishPreview) return current;
    // Pre-Etching designs store the diagonal reveal on the document.
    if (current.id === 'NegativeSpace' && !nailPolishes[index]) return current;
    const member = marbleSetCoordination.mode !== 'independent' && marbleSetCoordination.participatingNailIds.includes(id);
    const parameters = marbleNailStates[id] ?? (member ? marbleNailStates[marbleSetCoordination.sourceNailId] ??
      (current.id === 'Marble' ? current.parameters : undefined) : undefined);
    if (parameters) return { id: 'Marble', version: '1', parameters };
    if (inheritedBlock && !nailPolishes[index] && !polishPreviews[index]) return inheritedBlock;
    return heroEffectForPolish(nailPolishes[index] ?? polishPreviews[index] ?? defaultNailPolish);
  }), [inheritedBlock, nailDocuments, activeNailIndex, showActivePolishPreview, marbleNailStates, marbleSetCoordination, nailPolishes, polishPreviews, defaultNailPolish]);
  const nailRenderStyles = useMemo(() => {
    return nailDocuments.map((document, index) => {
      const surface = nailSurfaces[index];
      const tileEffect = tileEffects[index];
      const styledDocument = tileEffect === document.nail.effect ? document : { ...document, nail: { ...document.nail, effect: tileEffect } };
      const effect = styledDocument === document && surface === renderedSurface ? appliedEffect
        : applyHeroEffectToSurface(styledDocument, surface, heroEffectEngine);
      const marble = styledDocument.nail.effect.id === 'Marble';
      const lightingDocument = marble ? { ...styledDocument, nail: { ...styledDocument.nail, effect: {
        id: 'Solid', version: '1', parameters: { baseColor: styledDocument.nail.effect.parameters.baseColor, shine: styledDocument.nail.effect.parameters.shine },
      } } } : styledDocument;
      const lightingEffect = marble ? applyHeroEffectToSurface(lightingDocument, surface, heroEffectEngine) : effect;
      const result = { effect, lighting: applyHeroLightingToEffect(lightingDocument, lightingEffect, heroLightingEngine) };
      return result;
    });
  }, [nailDocuments, nailSurfaces, renderedSurface, appliedEffect, heroEffectEngine, heroLightingEngine, tileEffects]);
  const activePolishColor = heroDocument.nail.effect.id === 'Solid' && unpainted.includes(currentNail)
    ? nailPolishes[activeNailIndex]?.colorHex || finishFormulation.colorHex
    : heroDocument.nail.effect.id === 'NegativeSpace' ? finishFormulation.colorHex : heroDocument.nail.effect.parameters[baseColorKey(heroDocument.nail.effect.id)];
  const activeFinish = selectedFinish;
  const activeFormulation = ['ColorBlock', 'NegativeSpace'].includes(activeFinish) ? finishFormulation : normalizePolishForFinish({ ...finishFormulation, ...heroDocument.nail.effect.parameters, name: polishName, colorHex: activePolishColor }, activeFinish);
  const activePolishSaved = savedPolishes.some((item) => (item.signature || polishSignature(item)) === polishSignature(activeFormulation));
  const polishForNail = index => index === activeNailIndex && showActivePolishPreview ? activeFormulation
    : nailPolishes[index] ?? polishPreviews[index] ?? defaultNailPolish;
  const nailStageFinish = index => surfaceMaterialFinish(tileEffects[index].id === 'Marble' ? 'Marble' : index === activeNailIndex && showActivePolishPreview && activeFinish !== 'NegativeSpace'
    ? activeFinish : polishForNail(index).finish);
  const nailStageShine = index => tileEffects[index].id === 'Marble' ? nailRenderStyles[index].effect.shine : index === activeNailIndex && showActivePolishPreview ? appliedEffect.shine : polishForNail(index).shine;
  const nailStageLightingOpacity = (index, role, opacity) => stageLightingOpacity(nailStageFinish(index), nailStageShine(index), role, opacity);
  const marbleEffectForNail = index => ({ ...tileEffects[index], parameters: { ...tileEffects[index].parameters, marbleSetCoordination } });
  const marbleStreams = heroDocument.nail.effect.id === 'Marble' ? createMarbleVeinModel(marbleEffectForNail(activeNailIndex), `${legacyDesignId}:nail-${activeNailIndex}`) : [];
  // The generator keeps a stable maximum inventory so density can reveal veins
  // without reshuffling geometry. That reserve is renderer state, not an artist
  // selection list. Keep only rendered streams, plus explicitly hidden/custom
  // streams that the artist can intentionally show again.
  const artistMarbleStreams = marbleStreams.filter((stream) => stream.visible || stream.custom || heroDocument.nail.effect.parameters.streamOverrides?.[stream.id]?.visible === false);
  const selectedStream = artistMarbleStreams.find(({ id }) => id === selectedMarbleStream) || artistMarbleStreams[0];
  useEffect(() => {
    if (drag.current?.vein && (moveMarble || !selectedStream?.visible || drag.current.streamId !== selectedStream.id)) {
      const activeDrag = drag.current;
      if (activeDrag.captureTarget?.hasPointerCapture?.(activeDrag.pointerId)) activeDrag.captureTarget.releasePointerCapture?.(activeDrag.pointerId);
      drag.current = null;
    }
  }, [moveMarble, selectedStream?.id, selectedStream?.visible]);

  const geometryTargets = geometryScope === 'selected' ? selectedNails : [activeNailIndex];
  const canEditGeometry = geometryScope !== 'selected' || geometryTargets.length > 0;
  const applyNailGeometry = (key, value) => {
    if (!canEditGeometry) return;
    const targets = geometryScope === 'full' ? nailDocuments : geometryTargets.map(index => nailDocuments[index]);
    if (targets.every(({ nail }) => (key === 'shapeId' ? nail.shape.id : nail.length) === value)) return;
    setDirty(true);
    lastSavedDocument.current = null;
    heroRenderer.current.invalidate(key === 'shapeId' ? 'shape' : 'length', heroDocument.metadata.id);
    if (geometryScope === 'full') {
      setHeroState(current => updateHeroShape(current, { [key]: value }, heroEvents.current));
      setNailGeometry(current => current.map(geometry => ({ ...geometry, [key]: undefined })));
    } else {
      setNailGeometry(current => current.map((geometry, index) =>
        geometryTargets.includes(index) ? { ...geometry, [key]: value } : geometry));
    }
  };

  const selectNailShape = (shapeId) => {
    setNailShapeOpen(false);
    applyNailGeometry('shapeId', shapeId);
  };

  // Preview uses the same surface as applied paint. Remember the bare position
  // before the first Polish adjustment so Apply can record the authored state.
  const bareBeforePolishPreview = useRef(new Map());
  const polishControls = () => ({ effect: heroDocument.nail.effect, finish: selectedFinish, formulation: finishFormulation });
  const beginPaint = () => {
    const index = unpainted.indexOf(currentNail);
    if (activeToolId !== 'polish') bareBeforePolishPreview.current.delete(currentNail);
    else if (index >= 0) bareBeforePolishPreview.current.set(currentNail, { index, controls: polishControls() });
    setUnpainted(ids => ids.includes(currentNail) ? ids.filter(id => id !== currentNail) : ids);
  };
  const changePaint = updater => { if (showActivePolishPreview) beginPaint(); changeHero(updater); };
  const changeHero = (updater) => {
    heroEffectEngine.invalidate();
    setHeroState((current) => updater(current));
    setDirty(true);
  };
  const updateNailLength = length => applyNailGeometry('length', length);

  const rememberPolish = (polish, usedInProject = false) => {
    const snapshot = { ...polish, signature: polishSignature(polish) };
    setRecentPolishes((recent) => touchRecentPolish(recent, snapshot, RECENT_POLISH_LIMIT));
    if (usedInProject) setProjectPalette((palette) => addProjectPolish(palette, snapshot));
  };
  const retainMarbleForPreview = finish => {
    if (heroDocument.nail.effect.id === 'Marble' && finish !== 'Marble' && showActivePolishPreview) {
      const parameters = { ...heroDocument.nail.effect.parameters, marbleSetCoordination: undefined };
      setMarbleNailStates(states => ({ ...states, [`nail-${activeNailIndex}`]: parameters }));
    }
  };
  const changeFinish = (finish, nextColor, rememberSelection = true) => {
    if (finish === 'ColorBlock') {
      setSelectedFinish('ColorBlock');
      changePaint((current) => updateHeroEffect(current, colorBlockEffect({ primaryColor: nextColor || activePolishColor }), heroEvents.current));
      return;
    }
    retainMarbleForPreview(finish);
    const normalized = normalizePolishForFinish({ ...activeFormulation, colorHex: nextColor || activePolishColor }, finish);
    const effect = heroEffectForPolish(normalized);
    // The Effects picker authors independent Marble immediately. Other picker
    // drafts and coordinated sets have their own application paths.
    if (finish === 'Marble' && activeToolId === 'effects' && marbleSetCoordination.mode === 'independent') {
      const previous = heroDocument.nail.effect;
      if (previous.id === effect.id && JSON.stringify(previous.parameters) === JSON.stringify(effect.parameters)) return;
      dispatchBrush({ type: 'marble-edit', nailId: currentNail, marble: {
        before: { effect: previous, finish: selectedFinish, formulation: finishFormulation,
          local: previous.id === 'Marble' ? previous.parameters : marbleNailStates[`nail-${activeNailIndex}`],
          unpaintedIndex: unpainted.indexOf(currentNail) },
        after: { effect, finish: normalized.finish, formulation: normalized,
          local: effect.parameters, unpaintedIndex: -1 },
      } });
    }
    setSelectedFinish(normalized.finish);
    setFinishFormulation(normalized);
    if (rememberSelection) rememberPolish(normalized);
    changePaint((current) => updateHeroEffect(current, effect, heroEvents.current));
  };
  const changeFinishParameter = (key, value) => {
    if (activeFinish === 'ColorBlock') {
      changePaint((current) => updateHeroEffect(current, colorBlockEffect({ ...current.document.nail.effect.parameters, [key]: value }), heroEvents.current));
      return;
    }
    if (activeFinish === 'NegativeSpace') {
      changePaint((current) => updateHeroEffect(current, negativeSpaceEffect({ ...current.document.nail.effect.parameters, [key]: value }), heroEvents.current));
      return;
    }
    // Marble geometry is authored document state. Do not round-trip a pointer
    // frame through the render-derived formulation snapshot: rapid pointer
    // events can otherwise rebuild from an older streamOverrides object after
    // the final live frame. Merge against the reducer's current document so the
    // last geometryOverride remains authoritative through pointer-up/rerender.
    if (activeFinish === 'Marble' && heroDocument.nail.effect.id === 'Marble') {
      const preview = normalizePolishForFinish({ ...activeFormulation, ...heroDocument.nail.effect.parameters, [key]: value }, activeFinish);
      setFinishFormulation(preview);
      changePaint((current) => updateHeroEffect(current, { ...current.document.nail.effect, parameters: { ...current.document.nail.effect.parameters, [key]: value } }, heroEvents.current));
      return;
    }
    const next = normalizePolishForFinish({ ...activeFormulation, [key]: value, ...(['baseColor', 'colorA'].includes(key) ? { colorHex: value } : {}) }, activeFinish);
    setFinishFormulation(next);
    if (activeTool.id === 'polish' && ['baseColor', 'colorA'].includes(key)) rememberPolish(next);
    const hero = heroEffectForPolish(next);
    changePaint((current) => updateHeroEffect(current, hero, heroEvents.current));
  };
  const changeMarbleTransform = (key, value) => changeFinishParameter('marbleTransform', { ...heroDocument.nail.effect.parameters.marbleTransform, [key]: value });
  const changeStreamOverride = (key, value) => {
    if (!selectedStream) return;
    const overrides = heroDocument.nail.effect.parameters.streamOverrides || {};
    changeFinishParameter('streamOverrides', { ...overrides, [selectedStream.id]: { ...overrides[selectedStream.id], [key]: value } });
  };
  const randomizeMarble = () => {
    const overrides = Object.fromEntries(Object.entries(heroDocument.nail.effect.parameters.streamOverrides || {}).map(([id, override]) => [id, id.startsWith('custom-') ? override : Object.fromEntries(Object.entries(override).filter(([key]) => !['geometryOverride', 'widthProfile'].includes(key))) ]));
    const parameters = { ...heroDocument.nail.effect.parameters, marbleSeed: `marble-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`, streamOverrides: overrides };
    changePaint((current) => updateHeroEffect(current, { ...current.document.nail.effect, parameters }, heroEvents.current));
  };
  const selectMarbleStream = (id, streamColor) => { setSelectedMarbleStream(id); setMarbleHexDraft(streamColor); };
  const resetSelectedVein = () => {
    if (!selectedStream) return; const overrides = { ...(heroDocument.nail.effect.parameters.streamOverrides || {}) };
    delete overrides[selectedStream.id];
    changeFinishParameter('streamOverrides', overrides); setMarbleHexDraft(heroDocument.nail.effect.parameters.veinColor);
  };
  const addMarbleVein = (veinClass) => {
    const customStreams = heroDocument.nail.effect.parameters.customStreams || {}; const count = Object.values(customStreams).filter((stream) => stream.veinClass === veinClass).length;
    if (count >= CUSTOM_MARBLE_STREAM_LIMITS[veinClass]) return;
    const id = `custom-${veinClass}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`; const offset = count * 14;
    const width = marbleWidthBoundsForClass(veinClass).default; const points = [{ x: 38 + offset, y: 292 }, { x: 76 + offset, y: 248 }, { x: 105 + offset, y: 194 }, { x: 139 + offset, y: 142 }];
    const stream = { veinClass, controlPoints: points, creationBaseline: points, width, widthProfile: { start: 1.2, middle: 1, end: .3 }, formulation: { color: heroDocument.nail.effect.parameters.veinColor, finish: 'Cream' }, opacity: veinClass === 'hairline' ? .42 : .72, softness: 0, visible: true };
    changeFinishParameter('customStreams', { ...customStreams, [id]: stream }); setSelectedMarbleStream(id); setMarbleHexDraft(stream.formulation.color);
  };
  const duplicateMarbleVein = () => {
    if (!selectedStream || selectedStream.veinClass === 'diffusion') return; const veinClass = selectedStream.veinClass; const customStreams = heroDocument.nail.effect.parameters.customStreams || {};
    if (Object.values(customStreams).filter((stream) => stream.veinClass === veinClass).length >= CUSTOM_MARBLE_STREAM_LIMITS[veinClass]) return;
    const id = `custom-${veinClass}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`; const points = selectedStream.controlPoints.map(({ x, y }) => ({ x: x + 9, y: y + 7 }));
    const stream = { veinClass, controlPoints: points, creationBaseline: points, width: selectedStream.width, widthProfile: { ...selectedStream.widthProfile }, formulation: { color: selectedStream.color, finish: selectedStream.finish }, opacity: selectedStream.opacity, softness: selectedStream.softness, visible: selectedStream.visible };
    changeFinishParameter('customStreams', { ...customStreams, [id]: stream }); setSelectedMarbleStream(id); setMarbleHexDraft(stream.formulation.color);
  };
  const deleteMarbleVein = () => {
    if (!selectedStream || !window.confirm('Delete this vein?')) return;
    const deletedId = selectedStream.id; const fallback = marbleStreams.find((stream) => stream.id !== deletedId);
    if (selectedStream.custom) { const customStreams = { ...(heroDocument.nail.effect.parameters.customStreams || {}) }; delete customStreams[selectedStream.id]; const overrides = { ...(heroDocument.nail.effect.parameters.streamOverrides || {}) }; delete overrides[selectedStream.id]; const parameters = { ...heroDocument.nail.effect.parameters, customStreams, streamOverrides: overrides }; changePaint((current) => updateHeroEffect(current, { ...current.document.nail.effect, parameters }, heroEvents.current)); }
    else changeFinishParameter('deletedStreamIds', [...new Set([...(heroDocument.nail.effect.parameters.deletedStreamIds || []), selectedStream.id])]);
    setSelectedMarbleStream(fallback?.id || null); if (fallback) setMarbleHexDraft(fallback.color);
  };
  const resetMarble = () => {
    const next = { ...heroDocument.nail.effect.parameters, marbleTransform: { panX: 0, panY: 0, scale: 1, rotation: 0 }, streamOverrides: {}, customStreams: {}, deletedStreamIds: [] };
    changePaint((current) => updateHeroEffect(current, { ...current.document.nail.effect, parameters: next }, heroEvents.current));
  };
  // Multi-selection is an explicit targeting gesture. Otherwise coordination
  // safely uses the eligible Marble nails in the full-set workspace.
  const marbleTargetIds = () => (selectedNails.length > 1 ? selectedNails : Array.from({ length: 10 }, (_, index) => index)).map((index) => `nail-${index}`);
  const revealMarbleMembers = coordination => {
    const members = coordination.participatingNailIds.map(id => brushNailId(Number(id.slice(5))));
    setUnpainted(ids => ids.filter(id => !members.includes(id)));
  };
  const updateMarbleSet = (coordination) => {
    const normalized = normalizeMarbleSetCoordination(coordination);
    revealMarbleMembers(normalized);
    setMarbleSetCoordination(normalized);
    changeFinishParameter('marbleSetCoordination', normalized);
  };
  const applyMarbleSet = () => updateMarbleSet({ ...normalizeMarbleSetCoordination(heroDocument.nail.effect.parameters.marbleSetCoordination), mode: marbleSetMode, variation: marbleSetVariation, setSeed: heroDocument.nail.effect.parameters.marbleSetCoordination?.setSeed || createMarbleSetSeed(legacyDesignId), participatingNailIds: marbleTargetIds(), density: heroDocument.nail.effect.parameters.veinDensity });
  const coordinateFromThisNail = () => {
    const sourceNailId = `nail-${activeNailIndex}`;
    const handoff = materializeMarbleSourceHandoff(heroDocument.nail.effect, marbleSetCoordination, sourceNailId);
    const preliminary = normalizeMarbleSetCoordination({ ...handoff.coordination, mode: marbleSetMode === 'independent' ? 'coordinated' : marbleSetMode, variation: marbleSetVariation, participatingNailIds: marbleTargetIds() });
    const resolvedSourceStreams = createMarbleVeinModel(handoff.materializedEffect, `${legacyDesignId}:${sourceNailId}`);
    const normalized = normalizeMarbleSetCoordination({ ...preliminary, sharedFlowStreams: preliminary.mode === 'flow' ? deriveSharedFlowStreams(preliminary, resolvedSourceStreams) : [] });
    const localParameters = { ...handoff.materializedEffect.parameters, marbleSetCoordination: undefined };
    setMarbleNailStates((states) => ({ ...states, [sourceNailId]: localParameters }));
    revealMarbleMembers(normalized);
    setMarbleSetCoordination(normalized);
    changePaint((current) => updateHeroEffect(current, { ...current.document.nail.effect, parameters: { ...localParameters, marbleSetCoordination: normalized } }, heroEvents.current));
  };
  const randomizeMarbleSet = () => {
    const current = normalizeMarbleSetCoordination(heroDocument.nail.effect.parameters.marbleSetCoordination); const setSeed = createMarbleSetSeed(Date.now());
    updateMarbleSet(current.mode === 'flow' && current.sharedFlowStreams.length ? regenerateSharedFlowStreams(current, setSeed) : { ...current, setSeed });
  };
  const changeMarbleWorkspaceMode = (mode) => {
    if (mode === 'independent') {
      setMarbleSetMode('independent');
      updateMarbleSet({ ...marbleSetCoordination, mode: 'independent' });
      return;
    }
    setRightPanelOpen(true);
    setMarbleSetMode(marbleSetMode === 'independent' ? 'coordinated' : marbleSetMode);
  };
  const changeMarbleSetStyle = (mode) => {
    setMarbleSetMode(mode);
    // Once a set exists, a style choice is a committed, visible change rather
    // than a pending control that silently leaves the artwork untouched.
    if (marbleSetCoordination.participatingNailIds.length) {
      let next = normalizeMarbleSetCoordination({ ...marbleSetCoordination, mode });
      if (mode === 'flow' && !next.sharedFlowStreams.length) {
        const sourceIndex = Number(next.sourceNailId.split('-')[1]); const sourceEffect = marbleEffectForNail(sourceIndex);
        const resolvedSource = resolveMarbleRenderState(sourceEffect, marbleSetCoordination, next.sourceNailId);
        const sourceStreams = createMarbleVeinModel(resolvedSource, `${legacyDesignId}:${next.sourceNailId}`);
        next = normalizeMarbleSetCoordination({ ...next, sharedFlowStreams: deriveSharedFlowStreams(next, sourceStreams) });
      }
      updateMarbleSet(next);
    }
  };
  const detachMarbleNail = () => {
    const nailId = `nail-${activeNailIndex}`;
    const localEffect = marbleEffectForNail(activeNailIndex);
    const detached = detachMarbleParameters({ ...localEffect, parameters: { ...localEffect.parameters, marbleSetCoordination } }, nailId);
    const nextSet = normalizeMarbleSetCoordination({ ...marbleSetCoordination, participatingNailIds: marbleSetCoordination.participatingNailIds.filter((id) => id !== nailId) });
    setMarbleNailStates((states) => ({ ...states, [nailId]: detached.parameters }));
    setMarbleSetCoordination(nextSet);
    changePaint((current) => updateHeroEffect(current, { ...detached, parameters: { ...detached.parameters, marbleSetCoordination: nextSet } }, heroEvents.current));
  };
  const resetMarbleSet = () => {
    const frozen = { ...marbleNailStates };
    marbleSetCoordination.participatingNailIds.forEach((nailId) => {
      const index = Number(nailId.split('-')[1]);
      frozen[nailId] = detachMarbleParameters({ ...marbleEffectForNail(index), parameters: { ...marbleEffectForNail(index).parameters, marbleSetCoordination } }, nailId).parameters;
    });
    const independent = normalizeMarbleSetCoordination();
    setMarbleNailStates(frozen); setMarbleSetCoordination(independent); setMarbleSetMode('independent');
    changeFinishParameter('marbleSetCoordination', independent);
  };

  const previousRack = useRef(savedPolishes);
  useEffect(() => {
    if (previousRack.current === savedPolishes) return;
    try {
      window.localStorage.setItem(POLISH_RACK_KEY, JSON.stringify(savedPolishes));
      previousRack.current = savedPolishes;
    } catch { setSaveError(unavailableNotice); }
  }, [savedPolishes]);
  useEffect(() => { setHexDraft(activePolishColor); setHexInvalid(false); }, [activePolishColor]);

  const selectSavedPolish = (polish) => {
    if (polishBrushActive && isArtworkColor(polish.colorHex)) {
      setPolishBrushColor(polish.colorHex);
      return;
    }
    setPolishName(polish.name);
    changeFinish(polish.finish, polish.colorHex);
  };
  const selectWorkflowPolish = (polish) => {
    retainMarbleForPreview(polish.finish);
    setPolishName(polish.name);
    const normalized = normalizePolishForFinish(polish, polish.finish);
    setSelectedFinish(normalized.finish);
    setFinishFormulation(normalized);
    rememberPolish(normalized);
    changePaint((current) => updateHeroEffect(current, heroEffectForPolish(normalized), heroEvents.current));
  };
  const togglePolishSaved = () => {
    const now = new Date().toISOString();
    const signature = polishSignature(activeFormulation);
    const existing = savedPolishes.find((item) => (item.signature || polishSignature(item)) === signature);
    if (existing) {
      setSavedPolishes((rack) => rack.filter((item) => item.id !== existing.id));
      setPolishNotice(`${polishDisplayHex(activeFormulation)} removed from Polish Rack.`);
    } else {
      setSavedPolishes((rack) => [{ ...activeFormulation, id: `polish-${Date.now()}`, signature, favorite: true, createdAt: now, modifiedAt: now }, ...rack]);
      setPolishNotice(`${polishDisplayHex(activeFormulation)} saved to Polish Rack.`);
    }
  };
  const changeOmbre = (key, value) => setOmbre(current => ({ ...current, [key]: value }));
  const applyOmbre = () => {
    const { colorA, colorB, colorC, colorD, colorE, direction, opacity } = ombre;
    const layer = createStroke(currentNail, {
      points: [{ x: .5, y: .5 }],
      color: colorA,
      width: 12,
      target: applicationTarget,
      settings: { colorB, direction, opacity, ...Object.fromEntries(Object.entries({ colorC, colorD, colorE }).filter(([, color]) => color)) },
    }, uid('ombre'), ombreApplication);
    if (!layer) return;
    dispatchBrush({ type: 'upsert-artwork', layer });
    setSelectedArtworkId(layer.id);
    setRightPanelOpen(true);
    setManagingLayers(true);
  };

  const applySurfaceEffect = () => {
    const { baseColor, ...settings } = surfaceEffectSettings;
    const application = surfaceEffects[surfaceEffect];
    const layer = createStroke(currentNail, {
      points: [{ x: .5, y: .5 }], color: baseColor, width: 12, target: applicationTarget, settings,
    }, uid('surface-effect'), application);
    if (!layer) return;
    dispatchBrush({ type: 'upsert-artwork', layer });
    setSelectedArtworkId(layer.id);
    setRightPanelOpen(true);
    setManagingLayers(true);
  };

  // Preserve the authored veins until Apply. Linked members keep their set.
  const linkedMarble = index => marbleSetCoordination.mode !== 'independent' &&
    marbleSetCoordination.participatingNailIds.includes(`nail-${index}`);
  const replayMarble = (items, undo) => {
    const changed = items.filter(item => item.marble && !linkedMarble(item.index));
    if (!changed.length) return;
    setMarbleNailStates(states => {
      const next = { ...states };
      for (const { index, marble } of changed) {
        if (undo) next[`nail-${index}`] = marble;
        else delete next[`nail-${index}`];
      }
      return next;
    });
  };
  const applyPolish = () => {
    if (!visiblePolish(activeFormulation)) return;
    const targets = applicationScope === 'current' ? [activeNailIndex] : applicationScope === 'selected' ? selectedNails : applicationScope === 'left' ? [0,1,2,3,4] : applicationScope === 'right' ? [5,6,7,8,9] : [0,1,2,3,4,5,6,7,8,9];
    if (!targets.length) { setPolishNotice('Select at least one nail before applying.'); return; }
    rememberPolish(activeFormulation, true);
    const items = targets.map(index => {
      const nailId = brushNailId(index);
      const preview = bareBeforePolishPreview.current.get(nailId);
      const before = nailPolishes[index];
      const marble = activeFormulation.finish !== 'Marble' && !linkedMarble(index)
        ? marbleNailStates[`nail-${index}`] : undefined;
      const original = marble
        ? normalizePolishForFinish({ ...marble, colorHex: marble.baseColor }, 'Marble')
        : preview?.controls.formulation ?? before ?? polishPreviews[index] ?? defaultNailPolish;
      bareBeforePolishPreview.current.delete(nailId);
      const block = !before && !marble && !polishPreviews[index] && !isBare(index) ? inheritedBlock : null;
      return { index, nailId, before, after: activeFormulation, original, marble, block,
        bareIndex: preview?.index ?? unpainted.indexOf(nailId),
        wasBare: Boolean(preview) || isBare(index), previewControls: preview?.controls };
    });
    if (applicationScope === 'current') {
      const item = items[0];
      const original = item.original;
      const before = item.previewControls ?? { formulation: original, finish: item.block?.id ?? original.finish, effect: item.block ?? heroEffectForPolish(original) };
      dispatchBrush({ type: 'polish-edit', nailId: currentNail,
        polish: { ...item, controls: { before, after: polishControls() } } });
    } else dispatchBrush({ type: 'polish-group', items });
    replayMarble(items, false);
    const painted = targets.map(brushNailId);
    setUnpainted(ids => ids.filter(id => !painted.includes(id)));
    setNailPolishes((current) => current.map((value, index) => targets.includes(index) ? { ...activeFormulation } : value));
    setDirty(true); setPolishNotice(`Applied ${polishDisplayHex(activeFormulation)} to ${targets.length} nail${targets.length === 1 ? '' : 's'}.`);
  };

  const changeActiveFrenchTip = tip => {
    const layer = frenchTipLayers[activeNailIndex];
    if (tip) dispatchBrush({ type: 'upsert-artwork', layer: createFrenchTipLayer(currentNail, tip) });
    else if (layer) dispatchBrush({ type: 'remove-artwork', nailId: currentNail, id: layer.id });
  };

  const openFrenchTipEditor = () => {
    activateTool('technique');
    setLeftPanelOpen(true);
    setFocusMode(false);
    setSelectedArtworkId(frenchTipLayers[activeNailIndex]?.id ?? '');
  };

  const applyFrenchTip = () => {
    const source = frenchTips[activeNailIndex];
    const targets = applicationScope === 'current' ? [activeNailIndex] : applicationScope === 'selected' ? selectedNails : applicationScope === 'left' ? [0,1,2,3,4] : applicationScope === 'right' ? [5,6,7,8,9] : [0,1,2,3,4,5,6,7,8,9];
    if (!targets.length) { setFrenchTipNotice('Select at least one nail before applying.'); return; }
    if (!source) return;
    for (const index of targets) {
      dispatchBrush({ type: 'upsert-artwork', layer: createFrenchTipLayer(brushNailId(index), source) });
    }
    setDirty(true); setFrenchTipNotice(`Applied French Tip to ${targets.length} nail${targets.length === 1 ? '' : 's'}.`);
  };

  const selectActiveNail = (index) => {
    if (index === activeNailIndex) return;
    if (heroDocument.nail.effect.id === 'Marble') setMarbleNailStates((states) => ({ ...states, [`nail-${activeNailIndex}`]: { ...heroDocument.nail.effect.parameters, marbleSetCoordination: undefined } }));
    resetGelDraft();
    setPlayingAquarium(false);
    setActiveNailIndex(index);
    if (heroDocument.nail.effect.id !== 'ColorBlock' && activeToolId === 'polish' && showActivePolishPreview && !isBare(activeNailIndex) && !nailPolishes[activeNailIndex]) {
      setPolishPreviews(current => ({ ...current, [activeNailIndex]: activeFormulation }));
    }
    const storedFormulation = nailPolishes[index] ?? polishPreviews[index] ?? defaultNailPolish;
    if (tileEffects[index].id === 'ColorBlock') {
      setFinishFormulation(storedFormulation);
      setPolishName(storedFormulation.name || 'Blush Royalty');
      setSelectedFinish('ColorBlock');
      heroEffectEngine.invalidate();
      setHeroState(current => updateHeroEffect(current, tileEffects[index], heroEvents.current));
      return;
    }
    const storedMarble = tileEffects[index].id === 'Marble' ? tileEffects[index].parameters : undefined;
    if (heroDocument.nail.effect.id === 'NegativeSpace' && !nailPolishes[index] && !storedMarble) return;
    const source = storedMarble ? { ...(storedFormulation || activeFormulation), ...storedMarble, colorHex: storedMarble.baseColor, finish: 'Marble', marbleSetCoordination } : storedFormulation;
    const normalized = normalizePolishForFinish(source, source.finish);
    setPolishName(normalized.name || polishName);
    setSelectedFinish(normalized.finish);
    setFinishFormulation(normalized);
    heroEffectEngine.invalidate();
    setHeroState((current) => updateHeroEffect(current, heroEffectForPolish({ ...normalized, ...(normalized.finish === 'Marble' ? { marbleSetCoordination } : {}) }), heroEvents.current));
  };

  const selectArtwork = (index, id) => {
    if (index !== activeNailIndex) selectActiveNail(index);
    setSelectedArtworkId(id);
    setSelectedStickerId(id);
    if (activeToolId === 'charm-studio') setRightPanelOpen(true);
    if ((molding && !sculpting) || foilActive || embossActive || flockActive) {
      setManagingLayers(true);
      setRightPanelOpen(true);
    }
  };
  const nailLabel = index => `${index < 5 ? 'Left' : 'Right'} ${FINGER_NAMES[index % 5]}`;
  const captureActiveNailDesign = () => ({
    geometry: { shapeId: heroDocument.nail.shape.id, length: heroDocument.nail.length },
    polishPreview: polishPreviews[activeNailIndex],
    polish: { ...polishForNail(activeNailIndex) },
    bare: isBare(activeNailIndex),
    marble: showActivePolishPreview
      ? (heroDocument.nail.effect.id === 'Marble'
        ? { ...heroDocument.nail.effect.parameters, marbleSetCoordination: undefined } : undefined)
      : marbleNailStates[`nail-${activeNailIndex}`],
    chrome: chromeTints[currentNail],
  });
  const restoreNailDesign = (index, snapshot) => {
    const id = brushNailId(index);
    bareBeforePolishPreview.current.delete(id);
    setNailGeometry(current => current.map((value, i) => i === index ? snapshot.geometry : value));
    setNailPolishes(current => current.map((value, i) => i === index ? (snapshot.bare ? null : snapshot.polish) : value));
    setPolishPreviews(current => {
      const next = { ...current };
      if (snapshot.polishPreview) next[index] = snapshot.polishPreview;
      else delete next[index];
      return next;
    });
    setUnpainted(current => snapshot.bare ? [...new Set([...current, id])] : current.filter(item => item !== id));
    setMarbleNailStates(current => {
      const next = { ...current };
      if (snapshot.marble) next[`nail-${index}`] = snapshot.marble;
      else delete next[`nail-${index}`];
      return next;
    });
    setChromeTints(current => {
      const next = { ...current };
      if (snapshot.chrome) next[id] = snapshot.chrome;
      else delete next[id];
      return next;
    });
    if (index === activeNailIndex) {
      const formula = snapshot.marble ? { ...snapshot.polish, ...snapshot.marble } : snapshot.polish;
      setPolishName(formula.name);
      setSelectedFinish(formula.finish);
      setFinishFormulation(formula);
      setHeroState(current => updateHeroEffect(current, heroEffectForPolish(formula), heroEvents.current));
    }
    setDirty(true);
  };
  const copyNailDesign = () => {
    const snapshot = captureActiveNailDesign();
    setCopiedNail({ snapshot, layers: layers.filter(layer => layer.payload?.nailId === currentNail) });
    setCopyStatus(`Copied ${nailLabel(activeNailIndex)}. Select a nail and choose Paste Nail.`);
  };
  const pasteNailDesign = () => {
    if (!copiedNail) return;
    const { layers: source, snapshot: after } = copiedNail;
    const ids = new Map(source.map(layer => [layer.id, isFrenchTipLayer(layer)
      ? createFrenchTipLayer(currentNail, layer.payload.data).id : uid('copied-nail')]));
    const copies = source.map(layer => ({
      ...layer, id: ids.get(layer.id), transform: { ...layer.transform },
      payload: { ...layer.payload, nailId: currentNail, ...(Array.isArray(layer.payload.targets) && {
        targets: layer.payload.targets.map(target => target === BASE_POLISH_ETCH ? target : ids.get(target)).filter(Boolean),
      }) },
    })).filter(layer => !Array.isArray(layer.payload.targets) || layer.payload.targets.length);
    replaceActiveNail(after, copies);
    setCopyStatus(`Pasted design onto ${nailLabel(activeNailIndex)}.`);
  };
  const replaceActiveNail = (after, nextLayers) => {
    const before = captureActiveNailDesign();
    dispatchBrush({ type: 'replace-nail', nailId: currentNail, layers: nextLayers, nailCopy: { before, after } });
    restoreNailDesign(activeNailIndex, after);
    resetGelDraft();
    setPlayingAquarium(false);
    setSelectedArtworkId('');
    setSelectedStickerId('');
  };
  const clearNailDesign = () => {
    const { nail } = blankDocument();
    const polish = normalizePolishForFinish({ colorHex: nail.effect.parameters.baseColor }, 'Cream');
    replaceActiveNail({ geometry: { shapeId: nail.shape.id, length: nail.length }, polish, bare: true }, []);
    setCopyStatus(`Cleared ${nailLabel(activeNailIndex)}.`);
  };
  const fitToView = () => { setZoom(1); setPan({ x: 0, y: 0 }); };
  const changeComposition = (nextComposition) => {
    const firstIndex = nextComposition === 'right' ? 5 : 0;
    const lastIndex = firstIndex + (COMPOSITIONS.find((item) => item.id === nextComposition)?.nails || 1) - 1;
    setPlayingAquarium(false);
    setComposition(nextComposition);
    if (nextComposition !== 'single' && (activeNailIndex < firstIndex || activeNailIndex > lastIndex)) selectActiveNail(firstIndex);
    fitToView();
  };
  const changeZoom = (amount) => setZoom((current) => Math.min(2.5, Math.max(1, Number((current + amount).toFixed(2)))));
  const startPan = (event) => {
    if (paintingActive && (event.pointerType === 'touch' || drawingMode === 'Pan' || zoom > 1)) {
      if (event.button !== 0 || deskOwner.current) return;
      const navigation = { id: event.pointerId, pointerId: event.pointerId, navigation: true, target: event.target,
        x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y };
      deskOwner.current = navigation;
      drag.current = navigation;
      event.target.setPointerCapture?.(event.pointerId);
      return;
    }
    if (moveMarble && !marbleBrushActive && !paintingActive && heroDocument.nail.effect.id === 'Marble' && event.button === 0 && event.target.closest?.('[data-testid="stage-nail"]')) {
      const transform = heroDocument.nail.effect.parameters.marbleTransform || { panX: 0, panY: 0 };
      drag.current = { marble: true, pointerId: event.pointerId, x: event.clientX, y: event.clientY, panX: transform.panX || 0, panY: transform.panY || 0 };
      event.currentTarget.setPointerCapture?.(event.pointerId); event.preventDefault(); return;
    }
    if (zoom <= 1 || event.button !== 0) return;
    drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const marblePointerContext = (event, coordinateTarget = event.currentTarget) => {
    const svg = event.currentTarget.ownerSVGElement; const matrix = coordinateTarget?.getScreenCTM?.();
    if (!svg || !matrix) return null;
    const inverse = matrix.inverse(); const cursor = svg.createSVGPoint(); cursor.x = event.clientX; cursor.y = event.clientY;
    return { svg, inverse, point: cursor.matrixTransform(inverse) };
  };
  const captureVeinPointer = (event, data) => {
    drag.current = { vein: true, pointerId: event.pointerId, captureTarget: event.currentTarget, ...data };
    event.currentTarget.setPointerCapture?.(event.pointerId); event.preventDefault();
  };
  const startVeinBodyDrag = (event, stream) => {
    const context = marblePointerContext(event); if (!context || event.button !== 0) return;
    setMoveMarble(false);
    const nearest = nearestMarbleCenterlinePoint(stream.controlPoints, context.point);
    const sharedStream = marbleSetCoordination.mode === 'flow' ? sharedFlowStreamForSegment(marbleSetCoordination, stream.id) : null;
    const sharedGrab = sharedStream ? nailLocalToSharedFlow(nearest.point || context.point, marbleSetCoordination, `nail-${activeNailIndex}`, sharedStream.id) : null;
    captureVeinPointer(event, { kind: event.shiftKey && !sharedStream ? 'body' : 'local', streamId: stream.id, grabT: nearest.t, points: stream.controlPoints.map((point) => ({ ...point })), start: context.point, inverse: context.inverse, svg: context.svg, sharedStream, sharedGrab, sharedCoordination: marbleSetCoordination });
  };
  const startVeinPointDrag = (event, stream, pointIndex) => {
    const context = marblePointerContext(event); if (!context || event.button !== 0) return;
    setMoveMarble(false);
    const sharedStream = marbleSetCoordination.mode === 'flow' ? sharedFlowStreamForSegment(marbleSetCoordination, stream.id) : null;
    const sharedGrab = sharedStream ? nailLocalToSharedFlow(stream.controlPoints[pointIndex], marbleSetCoordination, `nail-${activeNailIndex}`, sharedStream.id) : null;
    captureVeinPointer(event, { kind: 'point', streamId: stream.id, pointIndex, points: stream.controlPoints.map((point) => ({ ...point })), start: context.point, inverse: context.inverse, svg: context.svg, sharedStream, sharedGrab, sharedCoordination: marbleSetCoordination });
  };
  const startVeinWidthDrag = (event, stream, position, center, normal) => {
    const context = marblePointerContext(event, event.currentTarget.parentElement); if (!context || event.button !== 0) return;
    setMoveMarble(false);
    captureVeinPointer(event, { kind: 'width', streamId: stream.id, position, center, normal, start: context.point, width: stream.width, widthProfile: { ...stream.widthProfile }, inverse: context.inverse, svg: context.svg });
  };
  const movePan = (event) => {
    if (!drag.current || drag.current.pointerId !== event.pointerId) return;
    if (drag.current.navigation) {
      const dx = event.clientX - drag.current.x, dy = event.clientY - drag.current.y;
      if (Math.hypot(dx,dy) < 3 && !drag.current.moved) return;
      drag.current.moved = true;
      blockedClicks.current.add(event.pointerId);
      if (zoom <= 1) return;
      // Keep the enlarged stage reachable without carrying it indefinitely off the Desk.
      const stage = event.currentTarget.firstElementChild;
      const limitX = stage.offsetWidth * (zoom - 1) / 2;
      const limitY = stage.offsetHeight * (zoom - 1) / 2;
      const clamp = (value, limit) => Math.max(-limit,Math.min(limit,value));
      setPan({ x: clamp(drag.current.panX+dx,limitX), y: clamp(drag.current.panY+dy,limitY) });
      return;
    }
    if (drag.current.vein) {
      const cursor = drag.current.svg.createSVGPoint(); cursor.x = event.clientX; cursor.y = event.clientY; const point = cursor.matrixTransform(drag.current.inverse);
      if (drag.current.sharedStream && drag.current.sharedGrab && drag.current.kind !== 'width') {
        const dx = point.x - drag.current.start.x; const dy = point.y - drag.current.start.y;
        const scale = drag.current.sharedGrab.projectionScale || 1; const changed = deformSharedFlowStream(drag.current.sharedStream, drag.current.sharedGrab, dx / scale, dy / scale);
        const coordination = normalizeMarbleSetCoordination({ ...drag.current.sharedCoordination, sharedFlowStreams: drag.current.sharedCoordination.sharedFlowStreams.map((stream) => stream.id === changed.id ? changed : stream) });
        setMarbleSetCoordination(coordination);
        changeFinishParameter('marbleSetCoordination', coordination);
        return;
      }
      const overrides = heroDocument.nail.effect.parameters.streamOverrides || {}; const current = overrides[drag.current.streamId] || {}; let next;
      if (drag.current.kind === 'width') {
        const delta = (point.x - drag.current.start.x) * drag.current.normal.x + (point.y - drag.current.start.y) * drag.current.normal.y;
        const value = Math.max(.1, Math.min(3, drag.current.widthProfile[drag.current.position] + delta / Math.max(4, drag.current.width * 2)));
        next = { ...current, widthProfile: { ...drag.current.widthProfile, [drag.current.position]: Number(value.toFixed(2)) } };
      } else {
        const dx = ['body', 'local'].includes(drag.current.kind) ? point.x - drag.current.start.x : 0; const dy = ['body', 'local'].includes(drag.current.kind) ? point.y - drag.current.start.y : 0;
        const points = drag.current.kind === 'local' ? deformMarbleControlPoints(drag.current.points, drag.current.grabT, dx, dy) : drag.current.points.map((item, index) => drag.current.kind === 'body' || index === drag.current.pointIndex ? { x: Number((drag.current.kind === 'body' ? item.x + dx : point.x).toFixed(2)), y: Number((drag.current.kind === 'body' ? item.y + dy : point.y).toFixed(2)) } : item);
        next = { ...current, geometryOverride: { points } };
      }
      changeFinishParameter('streamOverrides', { ...overrides, [drag.current.streamId]: next }); return;
    }
    if (drag.current.marble) {
      changeFinishParameter('marbleTransform', { ...heroDocument.nail.effect.parameters.marbleTransform, panX: Math.max(-120, Math.min(120, drag.current.panX + (event.clientX - drag.current.x) / zoom)), panY: Math.max(-180, Math.min(180, drag.current.panY + (event.clientY - drag.current.y) / zoom)) });
      return;
    }
    setPan({ x: drag.current.panX + event.clientX - drag.current.x, y: drag.current.panY + event.clientY - drag.current.y });
  };
  const stopPan = (event) => {
    if (drag.current?.pointerId === event.pointerId) {
      if (deskOwner.current === drag.current) deskOwner.current = null;
      drag.current = null;
    }
  };

  useEffect(() => {
    toolRefs.current[focusedToolIndex]?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [focusedToolIndex, activeToolId]);

  const focusTool = (index) => {
    setFocusedToolIndex(index);
    toolRefs.current[index]?.focus();
  };

  const activateTool = toolId => {
    setSelectedArtworkId('');
    resetGelDraft();
    if (toolId === '3d-objects') {
      setSculpting(!stickersByNail[currentNail]?.some(layer => layer.payload.assetId === gelAsset.id));
    }
    setActiveToolId(toolId);
    if (toolId === 'transfer-foils') {
      setRightPanelOpen(true);
      setManagingLayers(false);
    }
    if (['gems', 'top-coat', 'transfer-foils'].includes(toolId)) {
      setLeftPanelOpen(true);
      setFocusMode(false);
      creativeToolsPanel.current?.scrollTo?.({ top: 0 });
    }
  };

  const handleToolKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TOOL_CATEGORIES.length) % TOOL_CATEGORIES.length;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TOOL_CATEGORIES.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TOOL_CATEGORIES.length - 1;
    if (nextIndex !== undefined) {
      event.preventDefault();
      focusTool(nextIndex);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      activateTool(TOOL_CATEGORIES[index].id);
    }
  };

  useImperativeHandle(ref, () => ({
    hasDirtyWork: () => dirty,
    prepareToLeave: async () => !dirty || window.confirm('You have unsaved Nail Design Studio work. Leave anyway?'),
  }), [dirty]);

  const applyName = (nextName) => {
    if (nextName === designName) return;
    dispatchBrush({ type: 'rename-edit', nailId: currentNail, rename: { before: designName, after: nextName } });
    setDesignName(nextName);
    setDirty(true);
  };
  const preferences = { recentPolishes, savedPolishes, surface, leftPanelOpen, rightPanelOpen, focusMode };
  const newDesign = () => {
    setSuccess(null);
    if (dirty && !window.confirm('Start a new design and discard unsaved changes?')) return;
    onOpen({ document: blankDocument(), preferences });
  };
  const duplicateDesign = () => {
    if (saveInFlight.current && intent.current?.copy && !writtenCopyId) return;
    const sourceId = writtenCopyId ?? savedDesignId.current;
    const copyScopedKeys = ['cardTitle', 'blueprintTitle', 'price', 'duration', 'message', 'booking', 'occasion', 'appointment', 'contact'];
    const originalCard = intent.current?.originalCard && intent.current.sourceId === sourceId
      ? intent.current.originalCard : Object.fromEntries(
      copyScopedKeys.filter(key => key in exportFields).map(key => [key, exportFields[key]])
    );
    intent.current = { copy: true, originalCard, sourceId };
    setExportFields(fields => {
      const copy = { ...fields };
      for (const key of copyScopedKeys) {
        delete copy[key];
      }
      return copy;
    });
    setSuccess(null);
    setSaveError('');
    applyName(`${designName || 'Untitled Design'} Copy`.slice(0, 64));
  };
  const showDraft = () => {
    if (saving) return;
    setSuccess(null);
    setListed(readSavedDesigns());
    setConfirmation(null);
    setSavedDesignsOpen(true);
  };
  const openDraft = (selection, confirmed = false) => {
    if (saving) return;
    const latest = readDraft(selection.id);
    if (!latest.source || latest.raw !== selection.raw) {
      setListed({ ...readSavedDesigns(), error: latest.error || changedNotice });
      setConfirmation(null);
      return;
    }
    if (dirty && !confirmed) setConfirmation({ selection });
    else onOpen({ ...latest, preferences,
      originalCard: intent.current?.copy && selection.id === intent.current.sourceId
        ? intent.current.originalCard : undefined });
  };
  const saveDesign = async (automatic = false) => {
    if (!canSave || saveInFlight.current) return;
    setSuccess(null);
    const savingIntent = intent.current;
    let targetId = savedDesignId.current;
    const check = readDraft(savingIntent ? legacyDesignId : targetId);
    if (!savingIntent && (check.error || check.raw !== expectedRaw.current)) {
      setSaveError(check.error || changedNotice);
      return;
    }
    if (savingIntent) targetId = check.raw === null ? legacyDesignId : studioDesignPrefix + uid('design');
    const expected = savingIntent ? null : expectedRaw.current;
    setConfirmation(null);
    saveInFlight.current = true;
    setSaving(true);
    setSaveError('');
    const version = editVersion.current;
    const savedMarbleStates = heroDocument.nail.effect.id === 'Marble' ? { ...marbleNailStates, [`nail-${activeNailIndex}`]: { ...heroDocument.nail.effect.parameters, marbleSetCoordination: undefined } } : marbleNailStates;
    const documentEffect = !showActivePolishPreview ? heroEffectForPolish(polishForNail(activeNailIndex)) : heroDocument.nail.effect.id === 'Marble' ? { ...heroDocument.nail.effect, parameters: { ...heroDocument.nail.effect.parameters, marbleSetCoordination } } : heroDocument.nail.effect;
    try {
      // A Brush-only save replaces the layer list in the existing draft verbatim.
      // Keep compatibility data outside the mounted tools' normalized view.
      const previous = lastSavedDocument.current;
      const document = !otherDirty && previous ? { ...previous, layers } : {
        ...defaultDocument, layers, nail: { ...defaultDocument.nail, effect: inheritedBlock ?? documentEffect },
        metadata: { ...heroDocument.metadata, ...(metadata.unpaintedNails || unpainted.length ? { unpaintedNails: unpainted } : {}), ...(activeNailIndex || metadata.activeNailId ? { activeNailId: currentNail } : {}), name: designName, polishFormulations: nailPolishes, defaultNailPolish, polishPreviews,
          activePolishFormulation: isBare(activeNailIndex) ? null : polishForNail(activeNailIndex), frenchTips, marbleSetCoordination, marbleNailStates: savedMarbleStates, chromeTints, inspirationPins, nailGeometry },
      };
      const storage = window.localStorage;
      const now = new Date().toISOString();
      const snapshot = {
        ...document,
        revision: savingIntent ? 0 : Math.max(document.revision, previous?.revision || 0) + 1,
        metadata: { ...document.metadata, frenchTips, name: designName, id: targetId, updatedAt: now,
          createdAt: savingIntent ? now : document.metadata.createdAt },
      };
      const adapter = new HeroLocalStoragePersistenceAdapter({
        getItem: key => storage.getItem(key),
        removeItem: key => storage.removeItem(key),
        setItem: (key, value) => {
          if (storage.getItem(key) !== expected) throw new Error(changedNotice);
          storage.setItem(key, value);
          if (savingIntent) setWrittenCopyId(targetId);
        },
      });
      await waitForDeskPaint();
      lastSavedDocument.current = await adapter.save(snapshot);
      if (savingIntent?.copy && targetId !== savedDesignId.current) {
        setExportFields(fields => {
          const preferences = { ...fields };
          for (const key of ['title', 'presentationTitle', 'reference',
            'notes', 'materials', 'steps', 'fingers', 'sizes']) {
            delete preferences[key];
          }
          return preferences;
        });
      }
      savedDesignId.current = targetId;
      expectedRaw.current = JSON.stringify(lastSavedDocument.current);
      if (intent.current === savingIntent) intent.current = null;
      dispatchBrush({ type: 'saved', snapshot: layers });
      if (editVersion.current === version) setOtherDirty(false);
      if (!automatic) setSuccess({ first: Boolean(savingIntent) });
    } catch (error) {
      setSaveError(error?.message === changedNotice ? changedNotice : 'Save failed. Your edits are still here. Try saving again.');
    } finally {
      setWrittenCopyId(null);
      saveInFlight.current = false;
      setSaving(false);
    }
  };
  useEffect(() => {
    autosave.current = () => saveDesign(true);
  });
  const autosaveVersion = editVersion.current;
  const autosaveReady = dirty && !saving && !saveError && !savedDesignsOpen && !isRenaming && !intent.current?.copy;
  useEffect(() => {
    if (!autosaveReady) return undefined;
    const timer = window.setTimeout(() => autosave.current(), 2000);
    return () => window.clearTimeout(timer);
  }, [autosaveReady, autosaveVersion, layers]);
  const stepToolbarEdit = (edit, direction) => {
    const value = direction === 'undo' ? 'before' : 'after';
    if (edit.nailCopy) restoreNailDesign(activeNailIndex, edit.nailCopy[value]);
    if (edit.marble) {
      const snapshot = edit.marble[value];
      setSelectedFinish(snapshot.finish);
      setFinishFormulation(snapshot.formulation);
      setMarbleNailStates(states => {
        const next = { ...states };
        const key = `nail-${activeNailIndex}`;
        if (snapshot.local) next[key] = { ...snapshot.local, marbleSetCoordination: undefined };
        else delete next[key];
        return next;
      });
      setUnpainted(ids => {
        const remaining = ids.filter(id => id !== currentNail);
        if (snapshot.unpaintedIndex >= 0) remaining.splice(snapshot.unpaintedIndex, 0, currentNail);
        return remaining;
      });
      changeHero(current => updateHeroEffect(current, snapshot.effect, heroEvents.current));
    }
    if (edit.polishGroup) {
      replayMarble(edit.polishGroup, direction === 'undo');
      const members = new Map(edit.polishGroup.map(item => [item.index, item]));
      const active = members.get(activeNailIndex);
      for (const item of members.values()) bareBeforePolishPreview.current.delete(item.nailId);
      setNailPolishes(current => current.map((coat, i) => members.has(i) ? members.get(i)[value] : coat));
      setUnpainted(ids => {
        const bare = new Set(ids);
        for (const item of members.values()) {
          if (direction === 'undo' && item.wasBare) bare.add(item.nailId);
          else bare.delete(item.nailId);
        }
        const order = Array.from({ length: 10 }, (_, index) => brushNailId(index));
        return [...bare].sort((a, b) => order.indexOf(a) - order.indexOf(b));
      });
      const coat = direction === 'undo' ? active.original : active.after;
      const block = direction === 'undo' ? active.block : null;
      setSelectedFinish(block?.id ?? coat.finish);
      setFinishFormulation(coat);
      setPolishName(coat.name || polishName);
      changeHero(current => updateHeroEffect(current, block ?? heroEffectForPolish(coat), heroEvents.current));
    }
    if (edit.polish) {
      replayMarble([edit.polish], direction === 'undo');
      bareBeforePolishPreview.current.delete(currentNail);
      if (edit.polish.controls) {
        const controls = edit.polish.controls[value];
        setSelectedFinish(controls.finish);
        setFinishFormulation(controls.formulation);
        // Nail selection can leave another nail's effect in the shared Hero
        // document. Replay polish controls only while that document represents
        // one of this edit's two original effects.
        const currentEffect = JSON.stringify(heroDocument.nail.effect);
        if (edit.polish.marble || edit.polish.block || Object.values(edit.polish.controls).some(state => JSON.stringify(state.effect) === currentEffect)) {
          changeHero(current => updateHeroEffect(current, controls.effect, heroEvents.current));
        }
      }
      if (edit.polish.bareIndex >= 0) setUnpainted(ids => {
        const next = ids.filter(id => id !== currentNail);
        if (direction === 'undo') next.splice(edit.polish.bareIndex, 0, currentNail);
        return next;
      });
      setNailPolishes(current => current.map((polish, i) => i === activeNailIndex ? edit.polish[value] : polish));
      setDirty(true);
    }
    if (edit.rename) {
      setDesignName(edit.rename[value]);
      setDirty(true);
    }
    dispatchBrush({ type: direction, nailId: edit.rename ? designNameScope : currentNail });
  };
  const undo = () => {
    if (molding && sculpting && stepGelDraft('past')) return;
    if (previousEdit) stepToolbarEdit(previousEdit, 'undo');
  };
  const redo = () => {
    if (molding && sculpting && stepGelDraft('future')) return;
    if (nextEdit) stepToolbarEdit(nextEdit, 'redo');
  };
  const beginRename = () => { setDraftDesignName(designName); setIsRenaming(true); };
  const cancelRename = () => { cancelingRename.current = true; setDraftDesignName(designName); setIsRenaming(false); };
  const commitRename = () => {
    if (cancelingRename.current) { cancelingRename.current = false; return; }
    const nextName = draftDesignName.trim();
    if (nextName) applyName(nextName.slice(0, 64));
    setIsRenaming(false);
  };
  const shareDesign = async () => {
    const data = { title: designName, text: `Nail Design Studio design: ${designName}`, url: window.location.href };
    if (navigator.share) await navigator.share(data);
    else if (navigator.clipboard) await navigator.clipboard.writeText(window.location.href);
  };
  const stage = useRef(null);
  const [exportFields, setExportFields] = useState(draft.originalCard ?? {});
  const [exportOpen, setExportOpen] = useState(false);
  const stageNails = exportOpen ? visibleNails.concat(nailSurfaces.flatMap((_, index) =>
    visibleNails.some(nail => nail.index === index) ? [] : [{ index, exportOnly: true }])) : visibleNails;

  const command = (label, icon, onClick, options = {}) => (
    <button key={icon} type="button" className="nail-design-studio__command-button"
      onClick={onClick} disabled={options.disabled} aria-label={options.ariaLabel || label} title={options.title || options.ariaLabel || label}>
      <CommandIcon name={icon} /><span>{options.visibleLabel || label}</span>
      {options.status && <i className="nail-design-studio__command-status" aria-hidden="true" />}
    </button>
  );

  const gelShellControls = <>
    <CreativeAction aria-pressed={shellTint === 'Clear'} onClick={() => setShellTint('Clear')}>Clear</CreativeAction>
    <CreativeAction aria-pressed={shellTint === 'Teal'} onClick={() => setShellTint('Teal')}>Teal</CreativeAction>
    <label>Shell tint <input type="color" aria-label="Shell tint" value={shellTint.startsWith('#') ? shellTint : '#00776f'}
      onChange={event => setShellTint(event.target.value.toUpperCase())} /></label>
  </>;
  const aquariumChambers = useMemo(() => {
    if (!aquariumActive && composition !== 'spread') return [];
    const from = composition === 'single' ? activeNailIndex : composition === 'right' ? 5 : 0;
    const through = from + activeComposition.nails;
    return nailSurfaces.slice(from, through).flatMap((surface, offset) => {
      const index = from + offset;
      const nailId = brushNailId(index);
      return (artworkByNail[nailId] ?? []).flatMap(layer => {
        if (layer.payload.kind !== aquariumApplication.kind || !layer.visible || layer.locked) return [];
        const tipOnly = layer.payload.target === FRENCH_TIP_TARGET;
        const tip = frenchTips[index];
        const region = tipOnly && tip?.visible ? frenchTipTargetRegion(tip, surface) : null;
        return tipOnly && !region ? [] : [{ layer, index, contains: chamberContains(surface, region) }];
      });
    });
  }, [activeComposition.nails, activeNailIndex, aquariumActive, artworkByNail, composition, frenchTips, nailSurfaces]);
  const aquariumByLayer = useMemo(() => new Map(aquariumChambers.map(({ layer, contains }) =>
    [layer.id, contains])), [aquariumChambers]);
  const aquariumNails = new Set(aquariumChambers.map(({ index }) => index));
  const isPlaying = playingAquarium && aquariumChambers.length > 0;
  const shownTilt = isPlaying ? tilt : aquariumChambers[0]?.layer.payload.settings.tilt ?? 0;
  const startAquarium = angle => {
    if (!aquariumChambers.length) return;
    if (!isPlaying) aquariumFrames.current.clear();
    setTilt(angle);
    setPlayingAquarium(true);
  };
  const pauseAquarium = () => {
    dispatchBrush({
      type: 'edit-artwork-group',
      changes: aquariumChambers.map(({ layer }) => ({
        id: layer.id, nailId: layer.payload.nailId, stroke: { settings: {
          ...layer.payload.settings, tilt,
          arrangement: aquariumFrames.current.get(layer.id) ?? layer.payload.settings.arrangement,
        } },
      })),
    });
    setPlayingAquarium(false);
  };
  const aquariumLayersOnNail = nailLayers.filter(layer => layer.payload.kind === aquariumApplication.kind);
  const aquariumEditLayer = aquariumLayersOnNail.find(layer => layer.id === aquariumEditId);
  const chooseAquariumMaterials = materials => {
    const materialList = materials.join('|');
    if (!aquariumEditLayer) {
      setAquariumMaterials(materialList);
      return;
    }
    dispatchBrush({ type: 'edit-artwork', nailId: currentNail, id: aquariumEditLayer.id, stroke: {
      settings: { ...aquariumEditLayer.payload.settings, materials: materialList },
    } });
  };
  const addAquarium = () => {
    const surface = nailSurfaces[activeNailIndex];
    const tipOnly = applicationTarget === FRENCH_TIP_TARGET;
    const region = tipOnly ? frenchTipTargetRegion(activeFrenchTip, surface) : null;
    if (tipOnly && !region) return;
    const seed = Math.floor(Math.random() * 0x100000000);
    const arrangement = fillChamber(seed, chamberContains(surface, region));
    if (!arrangement) {
      setArtworkTargetNotice('Choose a larger chamber area.');
      return;
    }
    const settings = { tint: shellTint, seed, tilt: 0, arrangement,
      ...(aquariumMaterials !== undefined && { materials: aquariumMaterials }) };
    const layer = createStroke(currentNail, { points: [{ x: .5, y: .5 }], color: '#168E85',
      width: 100, target: applicationTarget, settings }, uid('aquarium'), aquariumApplication);
    if (!layer) return;
    setArtworkTargetNotice('');
    dispatchBrush({ type: 'upsert-artwork', layer });
    setSelectedArtworkId(layer.id);
    setPlayingAquarium(false);
  };
  const applyEncapsulation = addFill => {
    const settings = { tint: shellTint, materials: shellMaterials.join('|'), inserts: encodeInserts(shellInserts),
      fills: activeShell ? (activeShell.payload.settings.fills ?? 1) + Number(addFill) : 1,
      seed: activeShell?.payload.settings.seed ?? Math.floor(Math.random() * 0x100000000) };
    if (activeShell) {
      dispatchBrush({ type: 'edit-artwork', nailId: currentNail, id: activeShell.id, stroke: { settings } });
      return;
    }
    const layer = createStroke(currentNail, {
      points: [{ x: .5, y: .5 }], color: '#168E85', width: 100, target: applicationTarget, settings,
    }, uid('encapsulation'), shellApplication);
    if (layer) dispatchBrush({ type: 'upsert-artwork', layer });
  };
  const scopeControl = <label className="nail-design-studio__geometry-scope">Apply to
    <select value={geometryScope} onChange={event => setGeometryScope(event.target.value)}>
      <option value="current">This Nail</option>
      <option value="selected" disabled={!selectedNails.length}>Selected Nails</option>
      <option value="full">Full Set</option>
    </select>
  </label>;

  const nailLayersPanel = (
    <section id="design-nail-layers" aria-label="Nail Layers" className="nail-design-studio__layers-panel">
      {brush.notice && <p role="status">{brush.notice}</p>}
      <h3>Artwork layers</h3>
      {nailLayers.length ? <ul>{nailLayers.map((layer, index) => <li key={layer.id}>
        <button type="button" aria-pressed={layer.id === selectedArtworkId} onClick={() => setSelectedArtworkId(layer.id)}>
          {layer.payload.kind === polishBrushApplication.kind ? `Polish ${layer.payload.color}` : layer.name}{!isFrenchTipLayer(layer) && ` · ${nailLayers.length - index}`}{!layer.visible && ' (hidden)'}
        </button>
      </li>)}</ul> : <p>No artwork layers on this nail.</p>}
      {selectedArtwork && <fieldset disabled={selectedArtwork.locked}>
        <legend>{selectedArtwork.name}</legend>
        {isFrenchTipLayer(selectedArtwork) ? <button type="button" onClick={openFrenchTipEditor}>Edit French Tip</button> :
          ['x', 'y', 'scaleX'].map(key => {
            const sizing = key === 'scaleX';
            const label = sizing ? 'Layer Size' : key === 'x' ? 'Layer Horizontal Position' : 'Layer Vertical Position';
            return <CreativeSlider key={key} label={label} aria-label={label}
              min={sizing ? 10 : selectedArtwork.type === 'sticker' ? 2 : -100}
              max={sizing ? 200 : selectedArtwork.type === 'sticker' ? 98 : 100} step={1}
              value={Math.round(selectedArtwork.transform[key] * 100)}
              onChange={event => {
                const value = event.target.valueAsNumber / 100;
                editArtwork('edit-artwork', { transform: sizing ? { scaleX: value, scaleY: value } : { [key]: value } });
              }} />;
          })}
        {Object.values(surfaceEffects).some(effect => effect.kind === selectedArtwork.payload.kind) &&
          <SurfaceEffectFields key={selectedArtwork.id} effect={selectedArtwork.name} editing
            value={{ ...selectedArtwork.payload.settings, baseColor: selectedArtwork.payload.color }}
            onChange={(key, value) => editArtwork('edit-artwork', { stroke: key === 'baseColor'
              ? { color: value } : { settings: { ...selectedArtwork.payload.settings, [key]: value } },
            })} />}
        {selectedArtwork.payload.kind === ombreApplication.kind && <>
          <OmbreColorFields editing value={{ colorA: selectedArtwork.payload.color, ...selectedArtwork.payload.settings }}
            onChange={({ colorA, ...settings }) => editArtwork('edit-artwork', { stroke: { color: colorA, settings } })} />
          <CreativeSlider label="Layer blend direction" aria-label="Layer blend direction" min="0" max="360"
            value={selectedArtwork.payload.settings.direction} onChange={event => editArtwork('edit-artwork', {
              stroke: { settings: { ...selectedArtwork.payload.settings, direction: event.target.valueAsNumber } },
            })} />
        </>}
        {selectedArtwork.payload.kind === chainApplication.kind && <ChainControls value={{style:selectedArtwork.payload.settings.style,color:selectedArtwork.payload.color,width:selectedArtwork.payload.width}} onChange={next=>editArtwork('edit-artwork',{stroke:{color:next.color,width:next.width,settings:{style:next.style}}})}/>}
        {selectedArtwork.payload.kind === flockApplication.kind &&
          <FlockControls key={selectedArtwork.id} editing
            value={{ ...selectedArtwork.payload.settings, color: selectedArtwork.payload.color, width: selectedArtwork.payload.width }}
            onChange={({ color, width, ...settings }) => editArtwork('edit-artwork', { stroke: {
              ...(color !== undefined && { color }),
              ...(width !== undefined && { width }),
              settings: { ...selectedArtwork.payload.settings, ...settings },
            } })} />}
        {selectedArtwork.payload.assetId === gelAsset.id && <CreativeSlider label="Gel rotation" aria-label="Gel rotation" min={-180} max={180} step={1} value={selectedArtwork.transform.rotation} onChange={e=>editArtwork('edit-artwork',{transform:{rotation:e.target.valueAsNumber}})}/>}
        {selectedArtwork.payload.kind === embossApplication.kind && <>
          <EmbossColor label="Layer embossing color" value={selectedArtwork.payload.color}
            onChange={color => editArtwork('edit-artwork', { stroke: { color } })} />
          <EmbossRelief label="Layer relief" value={selectedArtwork.payload.settings.relief ?? DEFAULT_EMBOSS_RELIEF}
            onChange={relief => editArtwork('edit-artwork', {
              stroke: { settings: { ...selectedArtwork.payload.settings, relief } },
            })} />
          {selectedArtwork.payload.settings.mode === 'preset' && <>
            {selectedArtwork.payload.target !== FRENCH_TIP_TARGET && <button type="button"
              aria-pressed={Boolean(selectedArtwork.payload.settings.fitLength)}
              onClick={() => editArtwork('edit-artwork', { stroke: {
                settings: { ...selectedArtwork.payload.settings, fitLength: !selectedArtwork.payload.settings.fitLength },
              }, transform: { x: 0, y: 0, scaleX: 1, scaleY: 1 } })}>Fit to Nail</button>}
            <CreativeSlider label="Layer Rotation"
            aria-label="Layer Rotation" min={-180} max={180} step={1} value={selectedArtwork.payload.settings.rotation}
            onChange={event => editArtwork('edit-artwork', {
              stroke: { settings: { ...selectedArtwork.payload.settings, rotation: event.target.valueAsNumber } },
            })} />
          </>}
        </>}
        <button type="button" disabled={peerIndex < 1} onClick={() => editArtwork('reorder-artwork', { neighborId: nailLayers[peerIndex - 1].id })}>Move Up</button>
        <button type="button" disabled={peerIndex >= nailLayers.length - 1} onClick={() => editArtwork('reorder-artwork', { neighborId: nailLayers[peerIndex + 1].id })}>Move Down</button>
        <button type="button" onClick={() => editArtwork('edit-artwork', { visible: !selectedArtwork.visible })}>{selectedArtwork.visible ? 'Hide Layer' : 'Show Layer'}</button>
        <button type="button" onClick={() => editArtwork('remove-artwork')}>Delete Layer</button>
      </fieldset>}
    </section>
  );

  return (
    <AquariumPreview.Provider value={{ chambers: aquariumByLayer, playing: isPlaying, angle: tilt, snapshot: aquariumFrames }}>
    <section ref={studioRoot} className="nail-design-studio" data-testid="new-nail-design-studio" aria-label="Nail Design Studio">
      <header className="nail-design-studio__command-bar" data-testid="nail-design-studio-command-bar">
        <div className="nail-design-studio__brand" aria-label="Nail Design Studio">
          <h1><span>Nail</span><span>Design Studio<sup>™</sup></span></h1>
        </div>

        <section className="nail-design-studio__command-group nail-design-studio__command-group--design" aria-label="Design">
          <h2>Design</h2><div className="nail-design-studio__command-row">
            {command('New Design', 'new', newDesign, { ariaLabel: 'New Design', disabled: saving })}
            {command('Open Saved Design', 'open', showDraft, { ariaLabel: 'Open Saved Design', disabled: saving })}
            {command(saveState, 'save', () => saveDesign(), { disabled: !canSave, status: dirty, ariaLabel: saveState, visibleLabel: saveState })}
            {saveError && <span role="alert">{saveError}</span>}
            {command('Save As', 'duplicate', duplicateDesign, { ariaLabel: 'Save As', disabled: saving && Boolean(intent.current?.copy) && !writtenCopyId, title: 'Save a separate copy under a new name.' })}
          </div>
        </section>

        <section className="nail-design-studio__design-control" aria-label="Current Design">
          <small>Current Design</small>
          <div className="nail-design-studio__design-name-row">
            {isRenaming ? <input className="nail-design-studio__design-name-input" value={draftDesignName} maxLength={64}
              onChange={(event) => setDraftDesignName(event.target.value)} onBlur={commitRename}
              onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); if (event.key === 'Escape') cancelRename(); }}
              aria-label="Rename design" autoFocus />
              : <button type="button" className="nail-design-studio__design-name" onClick={beginRename}
                aria-label={`Rename current design: ${designName}`} title="Click to rename design">{designName}</button>}
            <button type="button" className="nail-design-studio__design-menu" onClick={showDraft} disabled={saving}
              aria-label="Open current design menu" title="Open current design menu" aria-haspopup="dialog" aria-expanded={savedDesignsOpen}>⌄</button>
          </div>
        </section>

        <section className="nail-design-studio__command-group nail-design-studio__command-group--edit" aria-label="Edit">
          <h2>Edit</h2><div className="nail-design-studio__command-row">
            {command('Undo', 'undo', undo, { disabled: !(molding && sculpting && draftHistory.past.length) && !previousEdit })}{command('Redo', 'redo', redo, { disabled: !(molding && sculpting && draftHistory.future.length) && !nextEdit })}
          </div>
        </section>
        <section className="nail-design-studio__command-group nail-design-studio__command-group--publish" aria-label="Publish">
          <h2>Publish</h2><div className="nail-design-studio__command-row">
            {command('Preview', 'share', () => changeComposition('spread'))}{command('Export', 'export', () => setExportOpen(true), { disabled: Boolean(gelDraft) })}
          </div>
        </section>
      </header>

      {exportOpen && <ExportCenter stage={stage} name={designName} activeIndex={activeNailIndex}
        artist={artist} fields={exportFields} onChange={setExportFields} onClose={() => setExportOpen(false)}
        nails={nailDocuments.map(({ nail }, index) => ({
          finger: (index < 5 ? 'Left ' : 'Right ') + FINGER_NAMES[index % 5],
          shape: nail.shape.id, length: nail.length,
          polish: isBare(index) ? null : polishForNail(index),
          layers: (artworkByNail[brushNailId(index)] ?? []).filter(layer => layer.visible && layer.opacity !== 0),
        }))} />}
      {savedDesignsOpen && !confirmation && <div role="dialog" aria-label="Saved Designs" className="studio-local-draft">
        <strong>Saved Designs</strong>
        {listed?.error && <p role="status">{listed.error}</p>}
        {listed?.designs.length ? <ul className="studio-saved-design-list">
          {listed.designs.map(design => <li key={design.id}>
            <button type="button" onClick={() => openDraft(design)}>{design.source.metadata.name}</button>
            <time dateTime={design.source.metadata.updatedAt}>{new Date(design.source.metadata.updatedAt).toLocaleString()}</time>
          </li>)}
        </ul> : !listed?.error && <p role="status">No design has been saved in this browser.</p>}
        <button type="button" onClick={() => setSavedDesignsOpen(false)} aria-label="Close Saved Designs">Close</button>
      </div>}
      {confirmation && <DraftConfirmation
        onCancel={() => { setConfirmation(null); setSavedDesignsOpen(false); }}
        onConfirm={() => openDraft(confirmation.selection, true)} />}
      {success && <div className="studio-save-notice" role="status" aria-live="polite">
        <strong>{success.first ? 'Design Saved' : 'Design Updated'}</strong>
        <p>{success.first ? 'Your nail design has been successfully saved.' : 'Your latest changes have been saved.'}</p>
      </div>}


      <nav className="nail-design-studio__tool-ribbon" aria-label="Nail Tool Kit">
        <div className="nail-design-studio__tool-list" role="tablist" aria-label="Creative tool categories">
          {TOOL_CATEGORIES.map((tool, index) => {
            const isActive = activeTool.id === tool.id;
            return <button
              key={tool.id}
              ref={(node) => { toolRefs.current[index] = node; }}
              id={`nail-tool-${tool.id}`}
              type="button"
              role="tab"
              className="nail-design-studio__tool"
              style={{ '--tool-accent': tool.accent }}
              data-accent={tool.accent}
              aria-selected={isActive}
              aria-controls="creative-tools-panel"
              tabIndex={focusedToolIndex === index ? 0 : -1}
              onFocus={() => setFocusedToolIndex(index)}
              onClick={() => activateTool(tool.id)}
              onKeyDown={(event) => handleToolKeyDown(event, index)}
            ><ToolIcon tool={tool} /><span>{tool.label}</span><i aria-hidden="true" /></button>;
          })}
        </div>
      </nav>
      <div className={`nail-design-studio__workspace${leftPanelOpen && !focusMode ? '' : ' nail-design-studio__workspace--left-closed'}${rightPanelOpen && !focusMode ? '' : ' nail-design-studio__workspace--right-closed'}`}>
        {!focusMode && <button type="button" className="nail-design-studio__panel-toggle nail-design-studio__panel-toggle--left" onClick={() => setLeftPanelOpen((open) => !open)} aria-expanded={leftPanelOpen} aria-controls="creative-tools-panel" aria-label={`${leftPanelOpen ? 'Collapse' : 'Expand'} creative tools panel`}>{leftPanelOpen ? '‹' : '›'}</button>}
        {leftPanelOpen && !focusMode && <aside ref={creativeToolsPanel} id="creative-tools-panel" className="nail-design-studio__panel nail-design-studio__creative-tools" role="tabpanel" aria-labelledby={`nail-tool-${activeTool.id}`} tabIndex="0" onWheelCapture={(event) => {
          if (canScrollInWheelDirection(event.currentTarget, event.deltaY)) event.stopPropagation();
        }}>
          <div className="nail-design-studio__panel-heading" style={{ '--tool-accent': activeTool.accent }}><ToolIcon tool={activeTool} /><h2>{activeTool.label}</h2></div>
          {activeTool.id === 'polish' && <details className="nail-design-studio__rack-disclosure" aria-label="Polish Rack">
            <summary>Polish Rack</summary>
          <div className="nail-design-studio__shelf" role="list">
            {savedPolishes.filter(visiblePolish).map((polish) => <div role="listitem" className="nail-design-studio__lower-polish" key={polish.id}><PolishBottle size="small" colorHex={polish.colorHex} polishType={polish.finish} name={polishDisplayHex(polish)} selected={polish.colorHex === activePolishColor && polish.finish === activeFinish} onClick={() => selectSavedPolish(polish)} /><span>{polish.favorite ? '★ ' : ''}{polishDisplayHex(polish)}</span></div>)}
          </div>
          </details>}
          {activeTool.id === 'polish' && <CreativeModeSelector label="Polish application"
            options={[{ value: 'full', label: 'Full Nail' }, { value: 'brush', label: 'Polish Brush' }]}
            value={polishMode} onChange={mode => {
              if (mode === 'brush' && isArtworkColor(activePolishColor)) setPolishBrushColor(activePolishColor);
              setSelectedArtworkId('');
              setPolishMode(mode);
            }} />}
          {brushActive && <CreativeModeSelector label="Brush tools" value={brushKind}
            options={[...brushApplications, flockApplication, marbleBrushApplication, chainApplication]
              .map(({ kind, name }) => ({ value: kind, label: name }))}
            onChange={kind => { setBrushKind(kind); setBrushMode('Pen'); setManagingLayers(false); }} />}
          {activeToolId === 'gems' && <CreativeAction aria-pressed={rhinestoneMode} onClick={() => {
            setRhinestoneMode(value => !value); setManagingLayers(false); setSelectedArtworkId('');
          }}>Rhinestone Brush</CreativeAction>}
          {rhinestoneActive ? <>
            <RhinestoneControls value={rhinestoneBrush} onChange={setRhinestoneBrush} />
            <CreativeAction onClick={() => { setManagingLayers(value => !value); setRightPanelOpen(true); }}>
              {managingLayers ? 'Resume Rhinestone Brush' : 'Move Gem Stroke'}
            </CreativeAction>
          </> : chainActive ? <>
            <CreativeModeSelector label="Chain placement" value={chainSnap ? 'snap' : 'freehand'}
              options={[{ value: 'freehand', label: 'Freehand' }, { value: 'snap', label: 'Place & Snap' }]}
              onChange={mode => { setChainSnap(mode === 'snap'); setManagingLayers(false); }} />
            <CreativeAction aria-pressed={managingLayers && !chainBending} onClick={() => {
              setChainBending(false); setManagingLayers(true); setRightPanelOpen(true);
            }}>Move Chain</CreativeAction>
            <CreativeAction aria-pressed={managingLayers && chainBending} onClick={() => {
              setChainBending(true); setManagingLayers(true); setRightPanelOpen(true);
            }}>Bend Chain</CreativeAction>
            {managingLayers && chainBending && <p>Grab the chain where you want it to curve, then drag.</p>}
            <ChainControls value={chain} onChange={setChain}/>
            {managingLayers && <CreativeAction onClick={() => setManagingLayers(false)}>Resume Chain Pen</CreativeAction>}
          </> : polishBrushActive ? <section className="nail-design-studio__effect-creative" aria-label="Polish Brush controls">
            <label>Brush color <input type="color" value={polishBrushColor}
              onChange={event => setPolishBrushColor(event.target.value.toUpperCase())} /></label>
            <CreativeSlider label="Brush Width" min={1} max={polishBrushApplication.maxWidth} step={1}
              value={polishBrushWidth} valueLabel={`${polishBrushWidth}%`} onChange={event => setPolishBrushWidth(event.target.valueAsNumber)} />
            <CreativeSlider label="Brush Opacity" min={1} max={100} step={1}
              value={polishBrushOpacity} valueLabel={`${polishBrushOpacity}%`} onChange={event => setPolishBrushOpacity(event.target.valueAsNumber)} />
            <p>Drag on the nail to paint a polish layer.</p>
            {brush.notice && <p role="status">{brush.notice}</p>}
          </section> : foilActive ? <TransferFoilLibrary foil={foilPattern} onFoil={selectFoil} sheets={foilSheets} settings={foilSelection} /> : topCoatActive ? <TopCoatControls finish={coatFinish} onFinish={setCoatFinish} width={coatWidth}
            onWidth={setCoatWidth} notice={brush.notice} /> : molding ? <section aria-label="3D Molding Gel"><h3>3D Molding Gel</h3>
            <label>Bead color <input type="color" value={gelColor} onChange={e=>{setGelColor(e.target.value);if (gelDraft) { rememberGelDraft(gelDraft); setGelDraft({ ...gelDraft, color:e.target.value }); }}}/></label>
            <p>{gelDraft ? 'Drag the bead edge to sculpt it.' : sculpting ? 'Tap the nail to place a bead.' : 'Select the cured gel to move or resize it.'}</p>
            {sculpting && <>
              {!gelDraft && <CreativeModeSelector label="Gel shape" value={gelShape} onChange={setGelShape}
                options={[{ value: 'ball', label: 'Ball' }, { value: 'tube', label: 'Gel Tube' }]} />}
              <CreativeSlider label="Gel bead size" aria-label="Gel bead size" min={25} max={300}
                value={gelSize} valueLabel={`${gelSize}%`} onChange={event => { if (gelDraft) rememberGelDraft(gelDraft); setGelSize(event.target.valueAsNumber); }} />
              <div role="group" aria-label="Silicone sculpting tools" className="studio-molding-tools">
                {gelTools.map(tool => <button type="button" key={tool.name} aria-pressed={gelMode === tool.name}
                  onClick={() => setGelMode(tool.name)}><GelToolTip tool={tool}/><span>{tool.name}</span></button>)}
              </div>
            </>}
            {gelDraft && <CreativeAction destructive onClick={() => { rememberGelDraft(gelDraft); setGelDraft(null); }}>Delete Bead</CreativeAction>}
            {!sculpting && curedGelSelected && <CreativeAction destructive disabled={selectedArtwork.locked}
              onClick={() => editArtwork('remove-artwork')}>Delete Gel</CreativeAction>}
            {sculpting && !gelDraft && activeStickers.some(layer => layer.payload.assetId === gelAsset.id) && <button type="button" onClick={()=>setSculpting(false)}>Select cured gel</button>}
            {sculpting ? <>
              <CreativeAction disabled={!gelDraft} onClick={() => cureGel(false)}>Cure Gel</CreativeAction>
              <CreativeAction disabled={!gelDraft} onClick={() => cureGel(true)}>Cure &amp; Add Another</CreativeAction>
            </> : <CreativeAction onClick={() => {
              setSculpting(true);
              setManagingLayers(false);
            }}>Add Gel Piece</CreativeAction>}
          </section> : placementTool ? <StickerControls tool={activeToolId} layers={activeStickers} selected={selectedSticker} charmProperties={charmProperties}
            onAdd={addSticker} onSaveFoil={saveCustomFoil} onSelect={id => selectArtwork(activeNailIndex, id)} onChange={changeSticker}
            onEdit={(id, changes) => dispatchBrush({ type: 'edit-sticker', id, ...changes })}
            onDuplicate={duplicateCurrentSticker}
            onReorder={(id, neighborId) => dispatchBrush({ type: 'reorder-artwork', nailId: currentNail, id, neighborId })}
            onRemove={id => dispatchBrush({ type: 'remove-sticker', id })} /> : marbleBrushActive ? <section className="nail-design-studio__effect-creative" aria-label="Marble Brush">
              <MarbleBrushControls value={marbleBrush} onChange={changes => setMarbleBrush(current => ({ ...current, ...changes }))} />
              {managingLayers && <CreativeAction onClick={() => setManagingLayers(false)}>Resume Marble Brush</CreativeAction>}
              {brush.notice && <span role="alert">{brush.notice}</span>}
            </section> : flockActive ? <section className="nail-design-studio__effect-creative" aria-label="Flock Brush">
              <FlockControls value={flock} onChange={changes => setFlock(current => ({ ...current, ...changes }))} />
              {managingLayers && <CreativeAction onClick={() => setManagingLayers(false)}>Resume Flock Brush</CreativeAction>}
              {brush.notice && <span role="alert">{brush.notice}</span>}
            </section> : activeTool.id === 'brush' ? <DetailBrushControls secondColor={brushSecondColor} onSecondColor={setBrushSecondColor} profile={brushProfile} spread={bristleSpread} onSpread={setBristleSpread} opacity={airbrushSelected ? airbrushFlow : brushOpacity} onOpacity={airbrushSelected ? setAirbrushFlow : setBrushOpacity} mode={brushMode} onMode={setBrushMode} notice={brush.notice} color={brushColor} width={currentBrushWidth} onColor={setBrushColor} onWidth={setCurrentBrushWidth}/> : activeTool.id === 'technique' ? <FrenchTipControls value={frenchTips[activeNailIndex]} geometry={renderedSurface} scope={applicationScope} onScopeChange={setApplicationScope} onChange={changeActiveFrenchTip} onApply={applyFrenchTip} notice={frenchTipNotice} /> : ['polish', 'effects'].includes(activeTool.id) ? <section className="nail-design-studio__polish-studio" aria-label={activeTool.id === 'polish' ? 'Polish Studio' : 'Effects Studio'} data-hero-material-engine="Hero Material Engine" data-hero-effect-engine="Hero Effect Engine" data-hero-lighting-engine="Hero Lighting Engine" data-hero-document-id={heroDocument.metadata.id}>
            <div className="nail-design-studio__active-polish" data-testid="active-polish-card" data-marble-simplified={activeTool.id === 'effects' && activeFinish === 'Marble' || undefined}>
              <div className="nail-design-studio__active-polish-heading"><span>{activeTool.id === 'effects' ? 'Active Effect' : 'Active Polish'}</span>{activeTool.id === 'polish' && <button type="button" className="nail-design-studio__polish-star" aria-label={activePolishSaved ? "Remove polish from Polish Rack" : "Save polish to Polish Rack"} aria-pressed={activePolishSaved} onClick={togglePolishSaved}>{activePolishSaved ? "★" : "☆"}</button>}</div>
              {!etchActive && !aquariumActive && !shellActive && !chromeActive && !embossActive && !flockActive && !marbleBrushActive && !bloomingGelActive && !ombreActive && !surfaceEffectActive && !(activeTool.id === 'effects' && activeFinish === 'Marble') && <div className="nail-design-studio__active-bottle"><PolishBottle size="medium" selected colorHex={activePolishColor} polishType={activeFinish} name={activePolishColor} opacity={appliedEffect.opacity} viscosity={appliedEffect.viscosity} shine={appliedEffect.shine} glitterDensity={activeFormulation.glitterDensity} shimmerIntensity={activeFormulation.shimmerIntensity} /></div>}
              <div className="nail-design-studio__active-details">
                {!etchActive && !aquariumActive && !shellActive && !chromeActive && !embossActive && !flockActive && !marbleBrushActive && !bloomingGelActive && !ombreActive && !surfaceEffectActive && !(activeTool.id === 'effects' && activeFinish === 'Marble') && !['Chrome', 'Cat Eye', 'Aura', 'ColorBlock', 'NegativeSpace'].includes(activeFinish) && <label>Color / HEX<span className="nail-design-studio__color-row"><input aria-label="Base Color picker" type="color" value={activePolishColor} onChange={(event) => changeFinishParameter(baseColorKey(heroDocument.nail.effect.id), event.target.value.toUpperCase())} /><input className="nail-design-studio__hex-input" aria-label="Base Color HEX" aria-invalid={hexInvalid} value={hexDraft} maxLength="7" onChange={(event) => { const value = event.target.value.toUpperCase(); if (/^#?[0-9A-F]{0,6}$/.test(value)) { setHexDraft(value); setHexInvalid(false); } }} onBlur={() => { if (/^#[0-9A-F]{6}$/.test(hexDraft)) changeFinishParameter(baseColorKey(heroDocument.nail.effect.id), hexDraft); else { setHexInvalid(true); setHexDraft(activePolishColor); } }} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} /></span></label>}
                {activeTool.id === 'polish'
                  ? <label>Finish<select aria-label="Finish" value={activeFinish} onChange={(event) => changeFinish(event.target.value)}>{!VISIBLE_POLISH_FINISHES.includes(activeFinish) && <option hidden>{activeFinish}</option>}{VISIBLE_POLISH_FINISHES.map((finish) => <option key={finish}>{finish}</option>)}</select></label>
                  : <CreativeModeSelector label="Effect" options={visibleEffects}
                    value={etchActive ? 'EtchingTip' : surfaceEffectActive ? surfaceEffect : ombreActive ? 'Gradient' : aquariumActive ? 'LiquidAquarium' : shellActive ? 'Encapsulation' : bloomingGelActive ? 'BloomingGel' : embossActive ? 'Embossing' : chromeActive ? 'Chrome' : visibleEffects.some((option) => option.value === activeFinish) ? activeFinish : ''} onChange={effect => {
                    setEtchSelected(effect === 'EtchingTip');
                    setOmbreSelected(effect === 'Gradient');
                    setSurfaceEffect(surfaceEffects[effect] ? effect : '');
                    if (surfaceEffects[effect] && effect !== surfaceEffect) {
                      setSurfaceEffectSettings(surfaceEffectDraft(effect, heroDocument.nail.effect));
                    }
                    setAquariumSelected(effect==='LiquidAquarium');
                    setShellSelected(effect==='Encapsulation');
                    setChromeSelected(effect === 'Chrome');
                    setEmbossSelected(effect === 'Embossing');
                    setBloomingGelSelected(effect === 'BloomingGel');
                    if (effect === 'BloomingGel' || effect === 'EtchingTip') setManagingLayers(false);
                    if (!surfaceEffects[effect] && !['Gradient', 'LiquidAquarium', 'Encapsulation', 'Chrome', 'Embossing', 'BloomingGel', 'EtchingTip'].includes(effect)) changeFinish(effect, undefined, false);
                  }} />}
              </div>
            </div>
            <section className="nail-design-studio__material-properties" aria-label="Polish material properties" data-testid="polish-material-properties">
            {!etchActive && !surfaceEffectActive && !ombreActive && !aquariumActive && !shellActive && !chromeActive && !embossActive && !flockActive && !marbleBrushActive && !bloomingGelActive && <>
            {activeFinish !== 'NegativeSpace' && <><CreativeSlider label="Opacity" valueLabel={`${Math.round(appliedEffect.opacity * 100)}%`} aria-label="Opacity" min="0" max="1" step=".01" value={appliedEffect.opacity} onChange={(event) => changeFinishParameter('opacity', Number(event.target.value))} />
            {activeFinish !== 'Marble' && <><CreativeSlider label="Shine" valueLabel={`${Math.round(appliedEffect.shine * 100)}%`} aria-label="Shine" min="0" max="1" step=".01" value={appliedEffect.shine} onChange={(event) => changeFinishParameter('shine', Number(event.target.value))} />
            <CreativeSlider label="Viscosity" valueLabel={`${Math.round(appliedEffect.viscosity * 100)}%`} aria-label="Viscosity" min="0" max="1" step=".01" value={appliedEffect.viscosity} onChange={(event) => changeFinishParameter('viscosity', Number(event.target.value))} /></>}</>}
            </>}
            {ombreActive && <section className="nail-design-studio__ombre-controls" aria-label="Ombré controls">
              <h3>Ombré Blend</h3>
              <OmbrePreview surface={renderedSurface} value={ombre} />
              <OmbreColorFields value={ombre} onChange={setOmbre} />
              <CreativeSlider label="Blend direction" valueLabel={`${ombre.direction}°`} aria-label="Direction" min="0" max="360" value={ombre.direction} onChange={(event) => changeOmbre('direction', Number(event.target.value))} />
              <CreativeSlider label="Ombré opacity" aria-label="Ombré opacity" min="0" max="1" step=".01"
                value={ombre.opacity} valueLabel={`${Math.round(ombre.opacity * 100)}%`}
                onChange={event => changeOmbre('opacity', event.target.valueAsNumber)} />
              <CreativeAction onClick={applyOmbre}>
                {applicationTarget === FRENCH_TIP_TARGET ? 'Apply to Tip' : 'Apply Ombré'}
              </CreativeAction>
            </section>}
            {aquariumActive && <fieldset className="studio-encapsulation"><legend>Liquid Aquarium</legend>
              {aquariumLayersOnNail.length > 0 && <label>Aquarium fill
                <select aria-label="Aquarium fill" value={aquariumEditLayer?.id ?? ''} onChange={event => {
                  const id = event.target.value;
                  const layer = aquariumLayersOnNail.find(item => item.id === id);
                  const materials = readAquariumMaterials(layer ? layer.payload.settings.materials : aquariumMaterials);
                  const collection = Object.entries(holidayInclusions).find(([, options]) => options.some(item => materials.includes(item)));
                  if (collection) setAquariumHoliday(collection[0]);
                  setAquariumEditId(id);
                  if (id) setSelectedArtworkId(id);
                }}>
                  <option value="">New fill</option>
                  {[...aquariumLayersOnNail].reverse().map((layer, index) =>
                    <option key={layer.id} value={layer.id} disabled={layer.locked}>
                      Fill {index + 1} · {layer.payload.target === FRENCH_TIP_TARGET ? 'French tip' : 'Whole nail'}
                    </option>)}
                </select>
              </label>}
              <InclusionMaterialPicker label="Aquarium contents" extraMaterials={extraAquariumMaterials}
                materials={readAquariumMaterials(aquariumEditLayer ? aquariumEditLayer.payload.settings.materials : aquariumMaterials)}
                onChange={chooseAquariumMaterials} holiday={aquariumHoliday} onHolidayChange={setAquariumHoliday} />
              {!aquariumEditLayer && <>{gelShellControls}
                <CreativeAction onClick={addAquarium}>Fill Aquarium</CreativeAction>
              </>}
              <CreativeAction disabled={!aquariumChambers.length} onClick={() => startAquarium(shownTilt)}>Preview Motion</CreativeAction>
              <p>Preview Motion moves the particles in every visible fill at its own pace. Use Nail Tilt to change their direction.</p>
            </fieldset>}
            {shellActive && <fieldset className="studio-encapsulation"><legend>Encapsulation</legend>
              {gelShellControls}
              <InclusionMaterialPicker label="Encapsulated materials" materials={shellMaterials} onChange={setShellMaterials}
                holiday={holiday} onHolidayChange={collection => {
                  setHoliday(collection);
                  setShellMaterials(current => current.filter(item => encapsulationMaterials.includes(item)));
                }} />
              <fieldset><legend>Place individual inserts</legend>
                {shellInserts.map((insert, index) => {
                  const change = update => setShellInserts(items => items.map((item, i) =>
                    i === index ? { ...item, ...update } : item));
                  return <div key={insert.name}>
                    <CreativeAction aria-pressed={insert.enabled} onClick={() => change({ enabled: !insert.enabled })}>{insert.name}</CreativeAction>
                    {insert.enabled && [['x', 'Horizontal'], ['y', 'Vertical'], ['depth', 'Depth'], ['angle', 'Rotation']].map(([key, label]) =>
                      <CreativeSlider key={key} label={label} aria-label={insert.name + ' ' + label}
                        min={key === 'angle' ? -180 : 0} max={key === 'angle' ? 180 : 100} value={insert[key]}
                        valueLabel={insert[key] + (key === 'angle' ? '°' : '%')}
                        onChange={event => change({ [key]: event.target.valueAsNumber })} />)}
                  </div>;
                })}
              </fieldset>
              <CreativeAction onClick={() => applyEncapsulation(false)}>{activeShell ? 'Update Encapsulation' : 'Apply Encapsulation'}</CreativeAction>
              <CreativeAction disabled={(activeShell?.payload.settings.fills ?? 0) >= maxShellFills} onClick={() => applyEncapsulation(true)}>Fill Encapsulation</CreativeAction>
              <p>Keep selecting Fill Encapsulation until you reach the coverage you want, up to {maxShellFills} fills.</p>
            </fieldset>}
            {embossActive && <EmbossingControls mode={embossMode} onMode={mode => {
              setEmbossMode(mode);
              if (mode === 'freehand') setManagingLayers(false);
            }}
              color={embossColor} onColor={setEmbossColor} width={embossWidth} onWidth={setEmbossWidth}
              relief={embossRelief} onRelief={setEmbossRelief} onPreset={addEmbossPreset} managing={managingLayers} notice={embossNotice || brush.notice} />}
            {embossActive && !managingLayers && selectedArtwork?.payload.kind === embossApplication.kind &&
              <CreativeAction onClick={() => { setRightPanelOpen(true); setManagingLayers(true); }}>
                Edit Selected Embossing
              </CreativeAction>}

            {bloomingGelActive && <section className="nail-design-studio__effect-creative" aria-label="Blooming Gel">
              <BloomingGelControls value={bloomingGel} onChange={changes => setBloomingGel(current => ({ ...current, ...changes }))} />
              {managingLayers && <CreativeAction onClick={() => setManagingLayers(false)}>Resume Blooming Gel</CreativeAction>}
              {brush.notice && <span role="alert">{brush.notice}</span>}
            </section>}

            {chromeActive && <section className="nail-design-studio__effect-creative nail-design-studio__effect-creative--chrome" aria-label="Chrome controls">
              <h3>Mirror Chrome</h3>
              <ChromeSample path={renderedSurface.path} bounds={renderedSurface.bounds} color={chromeTint} />
              <label>Chrome Color <input type="color" value={chromeTint} onChange={event => changeChromeTint(event.target.value)} /></label>
              {chromeTint !== chromeColor && <CreativeAction onClick={() => changeChromeTint(chromeColor)}>Reset to Silver</CreativeAction>}
              <p>Rub the sponge across the nail to apply chrome.</p>
              <CreativeSlider label="Sponge Width" aria-label="Sponge Width" min="8" max="48" step="1"
                value={spongeWidth} onChange={event => setSpongeWidth(event.target.valueAsNumber)} />
              {brush.notice && <span role="alert">{brush.notice}</span>}
            </section>}
            {!etchActive && !aquariumActive && !shellActive && !chromeActive && !embossActive && !flockActive && !marbleBrushActive && !bloomingGelActive && activeTool.id === 'effects' && heroDocument.nail.effect.id === 'Chrome' && <section className="nail-design-studio__effect-creative nail-design-studio__effect-creative--chrome" aria-label="Chrome controls">
              <header><h3>Full-Nail Chrome</h3></header>
              <button type="button" onClick={() => setChromeSelected(true)}>Use Chrome Sponge</button>
              <div className="nail-design-studio__chrome-preview" style={{ '--effect-color': activePolishColor, '--reflection': activeFormulation.metallicReflection ?? .76 }} role="img" aria-label={`Reflective chrome preview in ${activePolishColor}`}><i /></div>
              <CreativeColor label="Chrome color" value={activePolishColor} hexValue={activePolishColor} colorAriaLabel="Base Color picker" hexAriaLabel="Base Color HEX" onChange={(event) => changeFinishParameter('baseColor', event.target.value.toUpperCase())} />
              <CreativeSlider label="Metallic Reflection" valueLabel={`${Math.round((activeFormulation.metallicReflection ?? .76) * 100)}%`} aria-label="Metallic Reflection" min="0" max="1" step=".01" value={activeFormulation.metallicReflection ?? .76} onChange={(event) => changeFinishParameter('metallicReflection', Number(event.target.value))} />
            </section>}
            {!etchActive && !aquariumActive && !shellActive && !chromeActive && !embossActive && !flockActive && !marbleBrushActive && !bloomingGelActive && <>
            {surfaceEffectActive && <section className="nail-design-studio__effect-creative" aria-label={`${surfaceEffects[surfaceEffect].name} controls`}>
              <h3>{surfaceEffects[surfaceEffect].name}</h3>
              <SurfaceEffectFields key={surfaceEffect} effect={surfaceEffects[surfaceEffect].name} value={surfaceEffectSettings}
                onChange={(key, value) => setSurfaceEffectSettings(settings => ({ ...settings, [key]: value }))} />
              <CreativeAction onClick={applySurfaceEffect}>
                {applicationTarget === FRENCH_TIP_TARGET ? 'Apply to Tip' : `Apply ${surfaceEffects[surfaceEffect].name}`}
              </CreativeAction>
            </section>}
            {marbleEnabled && !surfaceEffectActive && !ombreActive && activeTool.id === 'effects' && heroDocument.nail.effect.id === 'Marble' && <section className="nail-design-studio__marble-controls" aria-label="Marble controls">
              <header className="nail-design-studio__marble-title"><small>Geological composition</small><h3>Marble Atelier</h3><p>Sculpt color, mineral finish, and natural flow.</p></header>
              <CreativeModeSelector label="Marble workspace mode" value={marbleSetMode === 'independent' ? 'independent' : 'set'} onChange={changeMarbleWorkspaceMode} options={[{ value: 'independent', label: 'Independent' }, { value: 'set', label: 'Set' }]} />
              <p className="nail-design-studio__marble-direct-hint">Select a vein on the Nail Desk, then drag anywhere to sculpt it. Shift-drag moves the whole vein; handles stretch and taper.</p>
              <details className="nail-design-studio__marble-advanced"><summary>Transform</summary>
                <button type="button" aria-pressed={moveMarble} onClick={() => setMoveMarble((active) => !active)}>Move Marble</button>
                <CreativeSlider label="Scale" valueLabel={`${Math.round((heroDocument.nail.effect.parameters.marbleTransform?.scale || 1) * 100)}%`} aria-label="Marble Scale" min=".55" max="2.5" step=".01" value={heroDocument.nail.effect.parameters.marbleTransform?.scale || 1} onChange={(event) => changeMarbleTransform('scale', Number(event.target.value))} />
                <CreativeSlider label="Rotation" valueLabel={`${heroDocument.nail.effect.parameters.marbleTransform?.rotation || 0}°`} aria-label="Marble Rotation" min="-180" max="180" value={heroDocument.nail.effect.parameters.marbleTransform?.rotation || 0} onChange={(event) => changeMarbleTransform('rotation', Number(event.target.value))} />
              </details>
              <div className="nail-design-studio__marble-section-heading"><h3>Veins</h3><details className="nail-design-studio__marble-add"><summary>+ Add Vein</summary><div>{['primary', 'secondary', 'hairline'].map((veinClass) => { const count = Object.values(heroDocument.nail.effect.parameters.customStreams || {}).filter((stream) => stream.veinClass === veinClass).length; return <button key={veinClass} type="button" disabled={count >= CUSTOM_MARBLE_STREAM_LIMITS[veinClass]} title={count >= CUSTOM_MARBLE_STREAM_LIMITS[veinClass] ? `${veinClass} vein limit reached` : undefined} onClick={() => addMarbleVein(veinClass)}>{veinClass.charAt(0).toUpperCase() + veinClass.slice(1)}</button>; })}</div></details></div>
              <div className="nail-design-studio__marble-streams" role="listbox" aria-label="Marble Veins">{artistMarbleStreams.map((stream) => <button type="button" role="option" aria-selected={selectedStream?.id === stream.id} data-visible={stream.visible} data-finish={stream.finish} style={{ '--vein-color': stream.color, '--vein-width': `${Math.min(8, Math.max(1.5, stream.width))}px` }} key={stream.id} onClick={() => selectMarbleStream(stream.id, stream.color)}><i aria-hidden="true"><b /></i><strong>{stream.custom ? 'Custom ' : ''}{stream.veinClass.charAt(0).toUpperCase() + stream.veinClass.slice(1)} {stream.custom ? artistMarbleStreams.filter((item) => item.custom && item.veinClass === stream.veinClass).findIndex((item) => item.id === stream.id) + 1 : Number(stream.id.split('-')[1]) + 1}</strong><small>{stream.finish} · {stream.visible ? 'On' : 'Off'}</small><span aria-hidden="true" /></button>)}</div>
              {selectedStream && <fieldset><legend>Selected Vein — {selectedStream.custom ? 'Custom ' : ''}{selectedStream.veinClass.charAt(0).toUpperCase() + selectedStream.veinClass.slice(1)}</legend><div className="nail-design-studio__selected-vein-identity" style={{ '--vein-color': selectedStream.color }}><i aria-hidden="true"><b /></i><span><strong>You’re editing this vein</strong><small>{selectedStream.veinClass} · {selectedStream.finish} · {selectedStream.width.toFixed(1)} width</small></span></div><CreativeColor label="Vein color" value={selectedStream.color} hexValue={marbleHexDraft} colorAriaLabel="Selected Vein Color" hexAriaLabel="Selected Vein HEX" onChange={(event) => { const value = event.target.value.toUpperCase(); setMarbleHexDraft(value); changeStreamOverride('formulation', { ...(heroDocument.nail.effect.parameters.streamOverrides?.[selectedStream.id]?.formulation || {}), color: value, finish: selectedStream.finish }); }} onHexChange={(event) => { const next = event.target.value.toUpperCase(); if (/^#?[0-9A-F]{0,6}$/.test(next)) setMarbleHexDraft(next); }} onHexBlur={() => /^#[0-9A-F]{6}$/.test(marbleHexDraft) ? changeStreamOverride('formulation', { ...(heroDocument.nail.effect.parameters.streamOverrides?.[selectedStream.id]?.formulation || {}), color: marbleHexDraft, finish: selectedStream.finish }) : setMarbleHexDraft(selectedStream.color)} />
                {selectedStream.veinClass === 'diffusion' ? <p>Diffusion keeps its translucent geological finish.</p> : <label>Finish<select aria-label="Selected Vein Finish" value={selectedStream.finish} onChange={(event) => changeStreamOverride('formulation', { ...(heroDocument.nail.effect.parameters.streamOverrides?.[selectedStream.id]?.formulation || {}), color: selectedStream.color, finish: event.target.value })}><option>Cream</option><option>Jelly</option><option>Matte</option><option>Glitter</option></select></label>}
                <CreativeSlider label="Opacity" valueLabel={`${Math.round(selectedStream.opacity * 100)}%`} aria-label="Selected Vein Opacity" min="0" max="1" step=".01" value={selectedStream.opacity} onChange={(event) => changeStreamOverride('opacity', Number(event.target.value))} />
                <CreativeSlider label="Softness" valueLabel={selectedStream.softness.toFixed(1)} aria-label="Selected Vein Softness" min="0" max="6" step=".1" value={selectedStream.softness} onChange={(event) => changeStreamOverride('softness', Number(event.target.value))} />
                {selectedStream.finish === 'Glitter' && <p className="nail-design-studio__marble-direct-hint">Glitter formulation uses the selected vein color and localized particle field.</p>}
                <div className="nail-design-studio__marble-actions"><CreativeAction onClick={() => changeStreamOverride('visible', !selectedStream.visible)}>{selectedStream.visible ? 'Hide Vein' : 'Show Vein'}</CreativeAction><CreativeAction disabled={selectedStream.veinClass === 'diffusion'} onClick={duplicateMarbleVein}>Duplicate</CreativeAction><CreativeAction destructive onClick={deleteMarbleVein}>Delete</CreativeAction></div>
                <details className="nail-design-studio__marble-advanced"><summary>Accessible geometry</summary>
                  <CreativeSlider label="Overall Width" valueLabel={selectedStream.width.toFixed(1)} aria-label="Selected Vein Overall Width" min={marbleWidthBoundsForClass(selectedStream.veinClass).min} max={marbleWidthBoundsForClass(selectedStream.veinClass).max} step=".1" value={selectedStream.width} onChange={(event) => changeStreamOverride('width', Number(event.target.value))} />
                  {['start', 'middle', 'end'].map((position) => <CreativeSlider key={position} label={`${position.charAt(0).toUpperCase() + position.slice(1)} Width`} valueLabel={`${Math.round(selectedStream.widthProfile[position] * 100)}%`} aria-label={`${position.charAt(0).toUpperCase() + position.slice(1)} Width`} min=".1" max="3" step=".05" value={selectedStream.widthProfile[position]} onChange={(event) => changeStreamOverride('widthProfile', { ...selectedStream.widthProfile, [position]: Number(event.target.value) })} />)}
                </details>
                <details className="nail-design-studio__marble-advanced"><summary>Vein options</summary><button type="button" onClick={resetSelectedVein}>Reset Selected Vein</button></details>
              </fieldset>}
            </section>}
            {activeTool.id === 'effects' && heroDocument.nail.effect.id === 'Jelly' && <label>Translucency <input aria-label="Translucency" type="range" min="0" max="1" step=".01" value={heroDocument.nail.effect.parameters.translucency} onChange={(event) => changeFinishParameter('translucency', Number(event.target.value))} /></label>}
            </>}
            {etchActive && <fieldset aria-label="Etching Tip controls">
              <legend>Etching Tip</legend>
              <p>Brush on flock for snow. Drag the tip through it to write or draw and reveal the layer underneath.</p>
              <CreativeModeSelector label="Etch material" value={etchMaterial} onChange={setEtchMaterial}
                options={[{ value: flockApplication.kind, label: 'Flock' }, { value: polishBrushApplication.kind, label: 'Brush Polish' },
                  { value: BASE_POLISH_ETCH, label: 'Full Nail Polish' }]} />
              <CreativeSlider label="Tip width" aria-label="Etching Tip width" min={1} max={12} step={1}
                value={etchWidth} valueLabel={etchWidth + '%'} onChange={event => setEtchWidth(event.target.valueAsNumber)} />
            </fieldset>}
            {activeFinish === 'Jelly' && <label>Jelly Transparency <input aria-label="Jelly Transparency" type="range" min="0" max="1" step=".01" value={activeFormulation.translucency ?? .52} onChange={(event) => changeFinishParameter('translucency', Number(event.target.value))} /></label>}
            {activeFinish === 'Matte' && <label>Matte Softness <input aria-label="Matte Softness" type="range" min="0" max="1" step=".01" value={activeFormulation.matteSoftness ?? .72} onChange={(event) => changeFinishParameter('matteSoftness', Number(event.target.value))} /></label>}
            {activeFinish === 'Glass' && <label>Glass Clarity <input aria-label="Glass Clarity" type="range" min="0" max="1" step=".01" value={activeFormulation.glassClarity ?? .78} onChange={(event) => changeFinishParameter('glassClarity', Number(event.target.value))} /></label>}
            {activeFinish === 'Shimmer' && <label>Shimmer Intensity <input aria-label="Shimmer Intensity" type="range" min="0" max="1" step=".01" value={activeFormulation.shimmerIntensity ?? .42} onChange={(event) => changeFinishParameter('shimmerIntensity', Number(event.target.value))} /></label>}
            {activeFinish === 'Glitter' && <><label>Fleck Color<input aria-label="Fleck Color" type="color" value={activeFormulation.fleckColor} onChange={(event) => changeFinishParameter('fleckColor', event.target.value.toUpperCase())} /></label><label>Glitter Density <output>{Math.round((activeFormulation.glitterDensity ?? .46) * 100)}%</output><input aria-label="Glitter Density" type="range" min="0" max="1" step=".01" value={activeFormulation.glitterDensity ?? .46} onChange={(event) => changeFinishParameter('glitterDensity', Number(event.target.value))} /></label></>}
            {activeFinish === 'Metallic' && <CreativeSlider label="Metallic Reflection" valueLabel={`${Math.round((activeFormulation.metallicReflection ?? .76) * 100)}%`} aria-label="Metallic Reflection" min="0" max="1" step=".01" value={activeFormulation.metallicReflection ?? .76} onChange={(event) => changeFinishParameter('metallicReflection', Number(event.target.value))} />}
            </section>
            {activeTool.id === 'polish' && <section className="nail-design-studio__polish-workflow" aria-label="Project polish workflow">
              <section className="nail-design-studio__project-palette" aria-label="Project Palette" data-testid="project-palette"><div><h3>Project Palette</h3><small>Polishes in this design</small></div>{visiblePalette.length ? <div className="nail-design-studio__palette-swatches" role="list">{visiblePalette.map((polish) => <button type="button" role="listitem" className="nail-design-studio__palette-swatch" data-testid="project-palette-swatch" data-polish-finish={polish.finish} aria-label={`Select ${polishDisplayHex(polish)} ${polish.finish}`} aria-pressed={polish.colorHex === activePolishColor && polish.finish === activeFinish} title={`${polishDisplayHex(polish)} · ${polish.finish}`} key={polish.signature || polishSignature(polish)} onClick={() => selectWorkflowPolish(polish)}><i style={{ '--swatch-color': polish.colorHex }} aria-hidden="true" /></button>)}</div> : <p>Your project colors will appear here as you design.</p>}</section>
              <section className="nail-design-studio__recent-polishes" aria-label="Recently Used" data-testid="recently-used"><div><h3>Recently Used</h3><small>Latest polish selections</small></div>{visibleRecent.length ? <div className="nail-design-studio__mini-bottles" role="list">{visibleRecent.map((polish) => <div role="listitem" key={polish.signature || polishSignature(polish)}><PolishBottle size="small" colorHex={polish.colorHex} polishType={polish.finish} name={polishDisplayHex(polish)} selected={polish.colorHex === activePolishColor && polish.finish === activeFinish} onClick={() => selectWorkflowPolish(polish)} /><span>{polishDisplayHex(polish)}</span></div>)}</div> : <p>No recent polish selections yet.</p>}</section>
            </section>}
            {activeTool.id === 'polish' && <><section className="nail-design-studio__apply-scope" role="radiogroup" aria-labelledby="apply-polish-heading"><h3 id="apply-polish-heading">Apply Polish To</h3>{[['current','Current Nail'],['selected','Selected Nails'],['left','Left Hand'],['right','Right Hand'],['full','Full Set']].map(([value,label]) => <label key={value}><input type="radio" name="polish-scope" checked={applicationScope === value} onChange={() => setApplicationScope(value)} />{label}</label>)}</section>
            <button type="button" className="nail-design-studio__polish-primary nail-design-studio__apply-polish" disabled={!visiblePolish(activeFormulation)} onClick={applyPolish}>Apply Polish</button><output className="nail-design-studio__polish-notice" aria-live="polite">{polishNotice}</output></>}
          </section> : <p className="nail-design-studio__placeholder-copy">The {activeTool.label} creative tools are scoped for construction in a future studio section.</p>}
        </aside>}
        <main className="nail-design-studio__desk" aria-label="Nail Desk" data-brush-navigation={paintingActive || undefined}
            onPointerDownCapture={event => {
              if (!paintingActive || !event.target.closest('.nail-design-studio__desk-surface')) return;
              blockedClicks.current.delete(event.pointerId);
              if (deskOwner.current && deskOwner.current.id !== event.pointerId) {
                blockedClicks.current.add(event.pointerId); event.stopPropagation(); event.preventDefault();
              }
            }} onClickCapture={event => {
              if (event.target.closest('.nail-design-studio__desk-surface') && blockedClicks.current.delete(event.nativeEvent.pointerId)) { event.stopPropagation(); event.preventDefault(); }
            }} onLostPointerCapture={stopPan}>
          <div className="nail-design-studio__desk-toolbar">
            <div className="nail-design-studio__desk-heading">
              <h2>Nail Desk</h2>
              <label className="nail-design-studio__workspace-view">View
                <select aria-label="Workspace View selector" value={composition} onChange={event => changeComposition(event.target.value)}>
                  {WORKSPACE_VIEWS.map(item => <option value={item.id} key={item.id}>{item.label}</option>)}
                </select>
              </label>
              {composition === 'single' && <label className="nail-design-studio__workspace-view">Active nail
                <select aria-label="Active nail" value={activeNailIndex} onChange={event => selectActiveNail(Number(event.target.value))}>
                  {['Left', 'Right'].map((hand, handIndex) => <optgroup key={hand} label={hand + ' hand'}>
                    {FINGER_NAMES.map((finger, fingerIndex) => <option key={finger} value={handIndex * FINGER_NAMES.length + fingerIndex}>{hand} {finger}</option>)}
                  </optgroup>)}
                </select>
              </label>}
              {(surfaceEffectActive || ombreActive || aquariumActive || shellActive || molding || foilActive || placementTool || chainActive || embossActive || flockActive || marbleBrushActive || airbrushActive || bloomingGelActive) && <ArtworkTargetControl
                target={applicationTarget} hasTip={hasActiveTip} onChange={target => {
                  setArtworkTargetNotice('');
                  if (molding) resetGelDraft();
                  setArtworkTarget(target);
                }} />}
            </div>
            <div className="nail-design-studio__view-controls nail-design-studio__desk-actions" aria-label="Nail Desk view controls">
              <button type="button" data-desk-action="shape" aria-haspopup="listbox" aria-expanded={nailShapeOpen} onClick={() => setNailShapeOpen(open => !open)}><span>Nail</span>{' '}<span>Shape</span></button>
              <button type="button" data-desk-action="size" aria-haspopup="dialog" aria-expanded={nailSizeOpen} onClick={() => setNailSizeOpen(open => !open)}><span>Nail</span>{' '}<span>Size</span></button>
              <button type="button" data-desk-action="fit" onClick={fitToView}><span>Fit to</span>{' '}<span>View</span></button>
              <CreativeAction data-desk-action="copy" onClick={copyNailDesign}><span>Copy</span>{' '}<span>Nail</span></CreativeAction>
              <CreativeAction data-desk-action="paste" disabled={!copiedNail} onClick={pasteNailDesign}><span>Paste</span>{' '}<span>Nail</span></CreativeAction>
              <CreativeAction data-desk-action="clear" onClick={clearNailDesign}><span>Clear</span>{' '}<span>Nail</span></CreativeAction>
              <CreativeAction data-desk-action="diffused" aria-pressed={diffused} onClick={() => setDiffused(value => !value)}><span>Diffused</span>{' '}<span>Light</span></CreativeAction>
              <CreativeAction data-desk-action="angle" aria-pressed={anglePreview} onClick={() => setAnglePreview(value => !value)}><span>Angle</span>{' '}<span>Preview</span></CreativeAction>
              <div className="nail-design-studio__desk-zoom" role="group" aria-label="Zoom">
                <button type="button" data-desk-action="zoom-out" onClick={() => changeZoom(-.25)} disabled={zoom === 1} aria-label="Zoom out">−</button>
                <output aria-label="Zoom level">{Math.round(zoom * 100)}%</output>
                <button type="button" data-desk-action="zoom-in" onClick={() => changeZoom(.25)} disabled={zoom === 2.5} aria-label="Zoom in">+</button>
              </div>
              <button type="button" data-desk-action="focus" aria-pressed={focusMode} onClick={() => setFocusMode(focused => !focused)}><span>Focus</span>{' '}<span>Mode</span></button>
            </div>
            {anglePreview && <label className="nail-design-studio__desk-slider">View angle
              <input type="range" min="-55" max="55" value={previewAngle} onChange={event => setPreviewAngle(event.target.valueAsNumber)} />
            </label>}
            {aquariumChambers.length > 0 && <div className="nail-design-studio__view-controls nail-design-studio__desk-actions" role="group" aria-label="Aquarium Preview">
              <label className="nail-design-studio__desk-slider">Nail tilt
                <input type="range" min="-55" max="55" value={shownTilt} onChange={event => startAquarium(event.target.valueAsNumber)} />
              </label>
              <CreativeAction data-desk-action="aquarium" onClick={isPlaying ? pauseAquarium : () => startAquarium(shownTilt)}>
                {isPlaying ? 'Pause' : 'Play'}
              </CreativeAction>
            </div>}
            <div className="nail-design-studio__desk-notices">
              <span role="status">{copyStatus}</span>
              {(placementTool || bloomingGelActive || aquariumActive) && artworkTargetNotice && <span role="status">{artworkTargetNotice}</span>}
            </div>
            {nailShapeOpen && <div className="nail-design-studio__shape-menu">
              {scopeControl}
              <div className="nail-design-studio__shape-options" role="listbox" aria-label="Nail Shape options">
              {USER_FACING_NAIL_SHAPES.map((shape) => <button type="button" role="option" aria-selected={nailShape === shape} key={shape} disabled={!canEditGeometry} onClick={() => selectNailShape(shape)}>{shape}</button>)}
              </div>
            </div>}
            {nailSizeOpen && <div className="nail-design-studio__compact-panel nail-design-studio__size-panel" role="dialog" aria-label="Nail Size">
              {scopeControl}
              <label htmlFor="desk-nail-size">Nail size <output>{lengthLabel}</output></label>
              <input id="desk-nail-size" type="range" min={MIN_NAIL_LENGTH} max={MAX_NAIL_LENGTH} value={nailLength} aria-valuetext={lengthLabel} disabled={!canEditGeometry} onChange={event => updateNailLength(event.target.valueAsNumber / 100)} />
              <div className="nail-design-studio__length-presets">
                {NAIL_LENGTH_PRESETS.map(({ label, value }) => <CreativeAction key={value}
                  aria-pressed={value === nailLength} disabled={!canEditGeometry} onClick={() => updateNailLength(value / 100)}>{label}</CreativeAction>)}
              </div>
            </div>}
          </div>
          <div data-extended-length={extendedLength || undefined} data-full-set-fit={composition === 'full' && zoom === 1.25 || undefined} className={`nail-design-studio__desk-surface${zoom > 1 ? ' is-pannable' : ''}`} style={{ backgroundImage: `url(${activeSurface.src})` }} onPointerDown={startPan} onPointerMove={movePan} onPointerUp={stopPan} onPointerCancel={stopPan} data-testid="nail-stage-container">
            {saving && <div className="nail-design-studio__curing-light" data-testid="desk-curing-light" aria-hidden="true" />}
            <div ref={stage} className={`nail-design-studio__nail-stage nail-design-studio__nail-stage--${composition}${interleaved ? ' nail-design-studio__nail-stage--interleaved' : ''}`} style={{ '--stage-zoom': zoom, '--stage-x': `${pan.x}px`, '--stage-y': `${pan.y}px`, '--nail-length': nailLength / 100 }} aria-label={`${activeComposition.label} nail stage`}>
              {stageNails.map(({ index, handClass, label, exportOnly }) => {
                const renderedSurface = nailSurfaces[index];
                const { effect: appliedEffect, lighting: appliedLighting } = nailRenderStyles[index];
                const cuts = baseEtches.get(brushNailId(index)) ?? [];
                const cutPreview = etchActive && etchMaterial === BASE_POLISH_ETCH && index === activeNailIndex
                  ? baseEtchPreview : null;
                const legacyNegativeSpace = appliedEffect.id === 'NegativeSpace';
                const polishMasked = legacyNegativeSpace || cuts.length > 0 || Boolean(cutPreview);
                const polishMaskId = `hero-negative-space-${index}`;
                const tipArtwork = <FrenchTipRegion key={frenchTipLayers[index]?.id} data={frenchTips[index]}
                  nailPath={renderedSurface.path} bounds={renderedSurface.bounds} uid={`hero-french-${index}`} />;
                const tipRegion = frenchTipTargetRegion(frenchTips[index], renderedSurface);
                const tipClipId = tipRegion ? `hero-artwork-tip-${index}` : undefined;
                const { shape, length } = nailDocuments[index].nail;
                const relativeHeight = renderedSurface.bounds.height / tallestVisibleNail;
                return (
                <button type="button" className={`nail-design-studio__nail-slot nail-design-studio__nail-slot--${handClass}`} aria-hidden={exportOnly} tabIndex={exportOnly ? -1 : undefined} style={{ ...(exportOnly && { position: 'absolute', visibility: 'hidden', inset: 0 }), '--nail-length': length, '--relative-nail-height': relativeHeight }} data-testid="nail-slot" data-active={activeNailIndex === index} data-selected={selectedNails.includes(index)} key={index} onClick={(event) => { setSelectedArtworkId(''); selectActiveNail(index); if (event.shiftKey || event.ctrlKey || event.metaKey) setSelectedNails((items) => items.includes(index) ? items.filter((item) => item !== index) : [...items, index]); }} aria-pressed={selectedNails.includes(index)} aria-label={`Select ${label}`}>
                  <span className="nail-design-studio__finger-label">{interleaved ? <>
                    <span className="nail-design-studio__hand-badge">{handClass === 'left' ? 'L' : 'R'}</span>
                    <span>{FINGER_NAMES[index % FINGER_NAMES.length]}</span>
                  </> : label}</span>
                  <svg data-export-index={index} style={(aquariumNails.has(index) || anglePreview && index === activeNailIndex) ? {
                    transform: `perspective(740px) rotateY(${anglePreview && index === activeNailIndex ? previewAngle : 0}deg) rotate(${aquariumNails.has(index) ? shownTilt : 0}deg)`,
                  } : undefined} className="nail-design-studio__hero-nail" data-testid="stage-nail" data-nail-shape={shape.id.toLowerCase()} data-nail-length={length}
                    data-active-polish-color={activePolishColor} data-applied-polish-color={nailPolishes[index]?.colorHex || ''} data-render-color={isBare(index) ? renderedSurface.materialStyle.baseTint : polishForNail(index).colorHex}
                    data-lighting-color-model={nailStageFinish(index) === 'Cream' ? 'neutral-achromatic' : 'hero-environment'} data-effect-overlay-count={appliedEffect.id === 'Solid' ? '0' : Math.max(0, appliedEffect.layers.length - 1)}
                    data-hero-renderer="Hero Surface Rendering Engine" data-hero-mask={renderedSurface.maskId} data-design-layer-parent="true"
                    aria-label={`Hero Nail ${index + 1}`} viewBox={renderedSurface.viewBox} preserveAspectRatio="xMidYMid meet" role="img">
                    <defs><clipPath id={`hero-effect-mask-${index}`}><path d={renderedSurface.path}/></clipPath>{tipRegion && <clipPath id={tipClipId}><path d={tipRegion.path} /></clipPath>}{polishMasked && <BasePolishEtchMask id={polishMaskId} surface={renderedSurface} cuts={cuts} preview={cutPreview}>
                      {legacyNegativeSpace && <NegativeSpaceReveal layer={appliedEffect.layers[0]} bounds={renderedSurface.bounds} />}
                    </BasePolishEtchMask>}{appliedEffect.layers.map((layer, layerIndex) => layer.kind === 'linear-gradient' ? <linearGradient key={layerIndex} id={`hero-finish-${index}-${layerIndex}`} x1="0" y1="0" x2="1" y2="0" gradientTransform={`rotate(${layer.angle ?? 90} .5 .5)`}>{layer.colors.map((color, stop) => <stop key={stop} offset={`${stop / Math.max(1, layer.colors.length - 1) * 100}%`} stopColor={color} />)}</linearGradient> : layer.kind === 'radial-gradient' ? <radialGradient key={layerIndex} id={`hero-finish-${index}-${layerIndex}`} cx={`${layer.centerX * 100}%`} cy={`${layer.centerY * 100}%`} r={`${layer.radius * 100}%`} data-gradient-mode="center-glow-aura-blend">{layer.colors.map((color, stop) => <stop key={stop} offset={`${stop / Math.max(1, layer.colors.length - 1) * 100}%`} stopColor={color} stopOpacity={stop === 1 ? .82 : undefined}/>)}</radialGradient> : null)}<filter id={`hero-aura-softness-${index}`} x="-18%" y="-18%" width="136%" height="136%"><feGaussianBlur stdDeviation={(.6 + Number(appliedEffect.parameters.softness || 0) * 3.8).toFixed(2)}/></filter><radialGradient id={`hero-light-apex-${index}`} cx="50%" cy="28%" r="58%"><stop offset="0%" stopColor={stageLightingColor(activeNailIndex === index ? activeFinish : (nailPolishes[index]?.finish || activeFinish), appliedLighting.reflections[3].color)} stopOpacity={nailStageLightingOpacity(index, 'apex', appliedLighting.reflections[3].opacity)} /><stop offset="56%" stopColor={stageLightingColor(activeNailIndex === index ? activeFinish : (nailPolishes[index]?.finish || activeFinish), appliedLighting.reflections[3].color)} stopOpacity={nailStageLightingOpacity(index, 'apex', appliedLighting.reflections[3].opacity * .22)} /><stop offset="100%" stopColor={stageLightingColor(activeNailIndex === index ? activeFinish : (nailPolishes[index]?.finish || activeFinish), appliedLighting.reflections[3].color)} stopOpacity="0" /></radialGradient><linearGradient id={`hero-light-primary-${index}`} x1="0" y1="0" x2="1" y2="0" gradientTransform={`rotate(${appliedLighting.reflections[0].angle} .5 .5)`}><stop offset="0%" stopColor={stageLightingColor(activeNailIndex === index ? activeFinish : (nailPolishes[index]?.finish || activeFinish), appliedLighting.reflections[0].color)} stopOpacity="0" /><stop offset="42%" stopColor={stageLightingColor(activeNailIndex === index ? activeFinish : (nailPolishes[index]?.finish || activeFinish), appliedLighting.reflections[0].color)} stopOpacity={nailStageLightingOpacity(index, 'primary', appliedLighting.reflections[0].opacity)} /><stop offset="62%" stopColor={stageLightingColor(activeNailIndex === index ? activeFinish : (nailPolishes[index]?.finish || activeFinish), appliedLighting.reflections[0].color)} stopOpacity={nailStageLightingOpacity(index, 'primary', appliedLighting.reflections[0].opacity * .36)} /><stop offset="100%" stopColor={stageLightingColor(activeNailIndex === index ? activeFinish : (nailPolishes[index]?.finish || activeFinish), appliedLighting.reflections[0].color)} stopOpacity="0" /></linearGradient><linearGradient id={`hero-light-edge-${index}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor={stageLightingColor(activeNailIndex === index ? activeFinish : (nailPolishes[index]?.finish || activeFinish), appliedLighting.reflections[2].color)} stopOpacity={nailStageLightingOpacity(index, 'edge', appliedLighting.reflections[2].opacity)} /><stop offset="22%" stopColor={stageLightingColor(activeNailIndex === index ? activeFinish : (nailPolishes[index]?.finish || activeFinish), appliedLighting.reflections[2].color)} stopOpacity="0" /><stop offset="78%" stopColor={stageLightingColor(activeNailIndex === index ? activeFinish : (nailPolishes[index]?.finish || activeFinish), appliedLighting.reflections[2].color)} stopOpacity="0" /><stop offset="100%" stopColor={stageLightingColor(activeNailIndex === index ? activeFinish : (nailPolishes[index]?.finish || activeFinish), appliedLighting.reflections[2].color)} stopOpacity={nailStageLightingOpacity(index, 'edge', appliedLighting.reflections[2].opacity * .72)} /></linearGradient><linearGradient id={`hero-light-depth-${index}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#000000" stopOpacity="0" /><stop offset="100%" stopColor="#000000" stopOpacity={appliedLighting.reflections[4].opacity} /></linearGradient></defs>
                    {(isBare(index) || polishMasked) && <path data-hero-base-surface="true" data-material-id={renderedSurface.material.id} d={renderedSurface.path} fill={renderedSurface.materialStyle.baseTint} opacity={renderedSurface.materialStyle.opacity} />}
                    <DeskLight.Provider value={diffused && (!isBare(index) || frenchTips[index]?.visible || brushStrokes[brushNailId(index)]?.some(
                      record => record.tracks?.some(track => track.surfaceEffect || track.ombre))) ? {
                      bounds: renderedSurface.bounds, path: renderedSurface.path,
                      finish: nailStageFinish(index), shine: nailStageShine(index),
                      angle: anglePreview && index === activeNailIndex ? previewAngle : 0,
                      mask: topCoatLightingMask(index),
                    } : null}>
                    {!isBare(index) && <DesignCoverage active={polishMasked} maskId={polishMaskId}>
                    <MaterialLayers deferReflection path={renderedSurface.path} surfaceBounds={renderedSurface.bounds} finish={nailStageFinish(index)} color={appliedEffect.id === 'Marble' ? tileEffects[index].parameters.baseColor : polishForNail(index).colorHex} fleckColor={polishForNail(index).fleckColor} glitterDensity={polishForNail(index).glitterDensity} opacity={appliedEffect.id === 'Marble' ? appliedEffect.opacity : activeNailIndex === index && showActivePolishPreview ? (appliedEffect.id === 'NegativeSpace' ? activeFormulation.opacity : appliedEffect.layers[0].opacity) : polishForNail(index).opacity} shine={nailStageShine(index)} uid={`hero-material-${index}`} baseProps={{ className: 'nail-design-studio__nail-polish', 'data-design-layer': 'polish', 'data-hero-material-layer': 'true', 'data-polish-finish': nailStageFinish(index), 'data-hero-effect': appliedEffect.id, 'data-hero-lighting': 'Hero Lighting Engine', 'data-hero-reflection': appliedLighting.profile.reflection, 'data-material-id': renderedSurface.material.id }}/>
                    {(appliedEffect.id === 'Marble' ? [] : appliedEffect.layers.slice(1)).map((layer, layerIndex) => layer.kind === 'color-block' ? <ColorBlockRegions key={layerIndex} layer={layer} bounds={renderedSurface.bounds} clipId={`hero-effect-mask-${index}`} /> : ['linear-gradient', 'radial-gradient'].includes(layer.kind) ? <path key={layerIndex} data-effect-layer={layer.kind === 'radial-gradient' ? 'aura' : undefined} d={renderedSurface.path} fill={`url(#hero-finish-${index}-${layerIndex + 1})`} opacity={layer.opacity} clipPath={layer.kind === 'radial-gradient' ? `url(#hero-effect-mask-${index})` : undefined} filter={layer.kind === 'radial-gradient' ? `url(#hero-aura-softness-${index})` : undefined} /> : layer.kind === 'veins' ? <MarbleVeins key={layerIndex} effect={marbleEffectForNail(index)} nailIdentity={`${legacyDesignId}:nail-${index}`} clipId={`hero-effect-mask-${index}`} /> : layer.paths?.map((path, pathIndex) => <path key={`${layerIndex}-${pathIndex}`} d={path} stroke={layer.color} opacity={layer.opacity} fill="none" vectorEffect="non-scaling-stroke" />))}
                    {diffused && appliedEffect.id === 'Gradient' && <path d={renderedSurface.path}
                      fill={`url(#hero-finish-${index}-0)`} opacity={appliedEffect.layers[0].opacity}/>}
                    <DeskReflection uid={`hero-material-${index}`} />
                    </DesignCoverage>}
                    {!isBare(index) && appliedEffect.id === 'Marble' && <MarbleVeins effect={marbleEffectForNail(index)} nailIdentity={`${legacyDesignId}:nail-${index}`} clipId={`hero-effect-mask-${index}`} />}
                    {!customStacks[brushNailId(index)] && tipArtwork}
                    {!customStacks[brushNailId(index)] && <StickerLayer layers={stickersByNail[brushNailId(index)]} bounds={renderedSurface.bounds}
                      clipId={`hero-effect-mask-${index}`} tipClipId={tipClipId} editable={!paintingActive}
                      selectedArtwork={selectedArtworkId} constrainPosition={constrainTipPiece} onSelect={id => selectArtwork(index, id)} onChange={changeSticker} />}
                    <path pointerEvents="none" data-hero-lighting-layer="full-surface-depth" data-surface-finish={appliedLighting.effectId} d={renderedSurface.path} fill={`url(#hero-light-depth-${index})`} opacity={appliedLighting.profile.veinPreservation} />
                    <OriginalGloss>
                    <path mask={topCoatLightingMask(index)} pointerEvents="none" d={renderedSurface.path} fill={`url(#hero-light-apex-${index})`} style={{ mixBlendMode: 'screen' }} />
                    <path mask={topCoatLightingMask(index)} pointerEvents="none" d={renderedSurface.path} fill={`url(#hero-light-primary-${index})`} style={{ mixBlendMode: 'screen' }} />
                    <path mask={topCoatLightingMask(index)} pointerEvents="none" d={renderedSurface.path} fill={`url(#hero-light-edge-${index})`} style={{ mixBlendMode: 'screen' }} />
                    </OriginalGloss>
                    <ShellViewAngle.Provider value={anglePreview && index === activeNailIndex ? previewAngle : 0}>
                    <DetailBrushLayer etchMaterial={etchActive ? etchMaterial : undefined} onEtchPreview={setBaseEtchPreview} chainBending={chainActive && chainBending}
                      onBendChain={(id, points) => dispatchBrush({ type: 'edit-artwork', nailId: brushNailId(index), id, stroke: { points } })}
                      rhinestoneSettings={rhinestoneBrush} chainStyle={chain.style} chainSnap={chainSnap} bloomingGelSpread={bloomingGel.spread} marbleBrushSettings={marbleBrush} flockSettings={flock} embossRelief={embossRelief} target={applicationTarget} tipClipId={tipClipId} tipBounds={tipRegion ? frenchTipArtworkBounds(frenchTips[index], renderedSurface.bounds) : undefined} chromeTint={chromeTints[brushNailId(index)]} secondColor={brushSecondColor} profile={paintingProfile} foilSelection={foilSelection} showFoilSheet={showFoilSheet && !managingLayers} coatFinish={coatFinish} spread={bristleSpread} opacity={polishBrushActive ? polishBrushOpacity : airbrushActive ? airbrushFlow : brushOpacity} enabled={paintingActive && activeNailIndex === index && !(etchActive && etchMaterial === BASE_POLISH_ETCH && isBare(index))}
                      artworkStack={customStacks[brushNailId(index)]}
                      renderArtworkLayer={layer => isFrenchTipLayer(layer) ? tipArtwork : stickersByNail[brushNailId(index)]?.includes(layer) && <StickerLayer
                        key={layer.id} artworkId={layer.id} raised={stickerTool(layer) !== 'sticker-studio'}
                        layers={[layer]} bounds={renderedSurface.bounds} tipClipId={tipClipId} clipId={`hero-effect-mask-${index}`}
                        editable={!rhinestoneDrawing && !chainDrawing && (!paintingActive || stickerTool(layer) !== 'sticker-studio' && drawingMode !== 'Pan')} selectedArtwork={selectedArtworkId}
                        constrainPosition={constrainTipPiece} onSelect={id => selectArtwork(index, id)} onChange={changeSticker} />}
                      strokes={brushStrokes[brushNailId(index)]} selecting={(managingLayers || embossActive) && !paintingActive} selectedArtwork={selectedArtworkId}
                      onMoveArtwork={(id, transform) => dispatchBrush({
                        type: 'edit-artwork', nailId: brushNailId(index), id, transform,
                      })}
                      onSelectArtwork={id => selectArtwork(index, id)} color={rhinestoneDrawing ? rhinestoneBrush.color : chainDrawing ? chain.color : bloomingGelDrawing ? bloomingGel.color : marbleBrushDrawing ? marbleBrush.color : flockDrawing ? flock.color : embossDrawing ? embossColor : polishBrushActive ? polishBrushColor : chromeActive ? chromeColor : brushColor} width={etchActive ? etchWidth : rhinestoneDrawing ? rhinestoneBrush.width : chainDrawing ? chain.width : bloomingGelDrawing ? bloomingGel.width : marbleBrushDrawing ? marbleBrush.width : flockDrawing ? flock.width : embossDrawing ? embossWidth : polishBrushActive ? polishBrushWidth : foilActive ? foilWidth : topCoatActive ? coatWidth : chromeActive ? spongeWidth : currentBrushWidth} mode={drawingMode} owner={deskOwner} frame={[composition,zoom,pan.x,pan.y,nailLength,applicationTarget].join('/')} path={renderedSurface.path}
                      bounds={renderedSurface.bounds} clipId={`hero-effect-mask-${index}`}
                      commit={(stroke, notice) => {
                        if (stroke) setSelectedArtworkId('');
                        if (foilActive && stroke) setShowFoilSheet(false);
                        dispatchBrush({ type: 'commit', notice, nailId: brushNailId(index),
                          layer: drawingMode === 'Eraser' ? createErase(brushNailId(index), stroke, uid('detail-erase'), etchActive ? 'Etching Tip' : undefined) : createStroke(brushNailId(index), stroke, uid(paintingIdPrefix), paintingProfile) });
                      }}/>
                    </ShellViewAngle.Provider>
                    </DeskLight.Provider>
                    {!customStacks[brushNailId(index)] && <StickerLayer raised layers={stickersByNail[brushNailId(index)]} bounds={renderedSurface.bounds}
                      clipId={`hero-effect-mask-${index}`} tipClipId={tipClipId} editable={!rhinestoneDrawing && !chainDrawing && (!paintingActive || drawingMode !== 'Pan')}
                      selectedArtwork={selectedArtworkId} constrainPosition={constrainTipPiece} onSelect={id => selectArtwork(index, id)} onChange={changeSticker} />}
                    {!exportOpen && !isBare(index) && appliedEffect.id === 'Marble' && marbleEnabled && !moveMarble && activeTool.id === 'effects' && !aquariumActive && !shellActive && !chromeActive && !embossActive && !flockActive && !marbleBrushActive && !bloomingGelActive && activeNailIndex === index && <MarbleVeins effect={marbleEffectForNail(index)} nailIdentity={`${legacyDesignId}:nail-${index}`} clipId={`hero-effect-mask-${index}`} selectedId={selectedStream?.id} interactionOnly onSelect={selectMarbleStream} onBodyDown={startVeinBodyDrag} onPointDown={startVeinPointDrag} onWidthDown={startVeinWidthDrag} />}
                    {!exportOpen && molding && sculpting && activeNailIndex === index && <g clipPath={`url(#hero-effect-mask-${index})`}><SculptSurface bounds={renderedSurface.bounds} path={applicationTarget===FRENCH_TIP_TARGET ? tipRegion?.path ?? '' : renderedSurface.path} clip={applicationTarget===FRENCH_TIP_TARGET ? tipClipId : 'hero-effect-mask-'+index} draft={gelDraft} setDraft={setGelDraft} onEdit={rememberGelDraft} mode={gelMode} color={gelColor} size={gelSize} shape={gelShape}/></g>}
                  </svg>
                </button>
                );
              })}
            </div>
          </div>
        </main>
        {rightPanelOpen && !focusMode && <aside id="design-properties-panel" className="nail-design-studio__panel nail-design-studio__properties" aria-label="Design properties panel">
          {marbleEnabled && activeTool.id === 'effects' && !marbleBrushActive && !bloomingGelActive && heroDocument.nail.effect.id === 'Marble' && marbleSetMode !== 'independent' && <section className="nail-design-studio__marble-set" aria-label="Marble Set composition" data-marble-set-mode={marbleSetCoordination.mode} data-marble-set-seed={marbleSetCoordination.setSeed} data-marble-set-members={marbleSetCoordination.participatingNailIds.join(',')}>
            <header><span className="nail-design-studio__feature-kicker">Compose the collection</span><h2>Marble Set</h2><p>Shape one visual rhythm across the set.</p></header>
            <CreativeModeSelector label="Marble Set Style" value={marbleSetMode} onChange={changeMarbleSetStyle} options={[{ value: 'coordinated', label: 'Coordinated' }, { value: 'flow', label: 'Flow' }]} />
            <div className="nail-design-studio__marble-variation"><CreativeSlider label="Variation" valueLabel={{ low: 'Similar', medium: 'Balanced', high: 'Unique' }[marbleSetVariation]} aria-label="Marble Set Variation" aria-valuetext={{ low: 'Similar', medium: 'Balanced', high: 'Unique' }[marbleSetVariation]} type="range" min="0" max="2" step="1" value={{ low: 0, medium: 1, high: 2 }[marbleSetVariation]} onChange={(event) => setMarbleSetVariation(['low', 'medium', 'high'][Number(event.target.value)])} /><div aria-hidden="true"><span>Similar</span><i /><span>Unique</span></div></div>
            <CreativeAction className="nail-design-studio__marble-coordinate" onClick={coordinateFromThisNail}>{marbleSetCoordination.mode !== 'independent' && marbleSetCoordination.participatingNailIds.length ? 'Update Set From This Nail' : 'Coordinate From This Nail'}</CreativeAction>
            <CreativeAction className="nail-design-studio__marble-randomize" onClick={randomizeMarbleSet}>Randomize</CreativeAction>
            <details className="nail-design-studio__marble-more"><summary aria-label="More Marble Set actions">More Choices</summary><div>
              {marbleSetCoordination.participatingNailIds.includes(`nail-${activeNailIndex}`) && <><button type="button" onClick={detachMarbleNail}>Detach Current Nail</button><button type="button" onClick={applyMarbleSet}>Reset Current Nail to Set</button></>}
              <CreativeAction onClick={applyMarbleSet}>Reapply Set Style</CreativeAction><CreativeAction destructive onClick={resetMarbleSet}>Reset Set</CreativeAction>
            </div></details>
          </section>}
          <h2>Design Properties</h2>
          {activeToolId === 'charm-studio' && <div ref={setCharmProperties} />}
          {foilActive && <div className="studio-foil-inspector" role="group" aria-label="Foil inspector">
            <button type="button" aria-pressed={!managingLayers} onClick={() => setManagingLayers(false)}>Foil Settings</button>
            <button type="button" aria-pressed={managingLayers} onClick={() => setManagingLayers(true)}>Manage Layers</button>
          </div>}
          {foilActive && !managingLayers && <TransferFoilControls settings={foilSelection} onPosition={(key, value) => {
              setFoilPosition(position => {
                if (key === 'reset-inks') {
                  return Object.fromEntries(Object.entries(position).filter(([name]) => !name.startsWith('ink')));
                }
                const next = { ...position, [key]: value };
                if (value === undefined) delete next[key];
                return next;
              });
              if (['scale', 'x', 'y', 'coverage'].includes(key)) setShowFoilSheet(true);
            }} showingSheet={showFoilSheet} onShowSheet={setShowFoilSheet} width={foilWidth}
            onWidth={setFoilWidth} onApply={applyFoilToNail} tipOnly={applicationTarget === FRENCH_TIP_TARGET}
            layerCount={(brush.past[currentNail] ?? []).filter(layer => layer.payload?.kind === transferFoilApplication.kind && nailLayers.some(current => current.id === layer.id)).length}
            notice={brush.notice} />}
          {foilActive && managingLayers && nailLayersPanel}
          <details className="nail-design-studio__design-details" aria-label="Design Details">
            <summary>Design Details</summary>
            <dl className="nail-design-studio__details-list">
              <div><dt>Name</dt><dd>{designName}</dd></div>
              <div><dt>Status</dt><dd>{dirty ? 'Unsaved edits' : savedDesignId.current ? 'Saved' : 'New design'}</dd></div>
              <div><dt>View</dt><dd>{activeComposition.label}</dd></div>
            </dl>
          </details>
          <DesignInspiration pins={inspirationPins} onAdd={addInspiration} onRemove={removeInspiration} />
          <section className="nail-design-studio__nail-properties" aria-label="Selected nail properties">
            <h3>{activeNailIndex < 5 ? 'Left' : 'Right'} {FINGER_NAMES[activeNailIndex % 5]}</h3>
            <dl>
              <div><dt>Shape</dt><dd>{nailShape}</dd></div>
              <div><dt>Length</dt><dd>{lengthPreset ? `${lengthPreset.label} · ${lengthLabel}` : lengthLabel}</dd></div>
              <div><dt>Polish</dt><dd>{nailPolishes[activeNailIndex]?.name || nailPolishes[activeNailIndex]?.colorHex || 'Bare'}</dd></div>
              <div><dt>French Tip</dt><dd>{activeFrenchTip ? activeFrenchTip.visible === false ? 'Hidden' : 'Applied' : 'None'}</dd></div>
            </dl>
          </section>

          {!foilActive && <>
            <button type="button" aria-expanded={managingLayers} aria-controls="design-nail-layers"
              onClick={() => setManagingLayers(value => !value)}>Manage Layers</button>
            {managingLayers && nailLayersPanel}
          </>}
          <fieldset><legend>Composition</legend>{COMPOSITIONS.map((item) => <label key={item.id}><input type="radio" name="composition" value={item.id} checked={composition === item.id} onChange={() => changeComposition(item.id)} />{item.label}</label>)}</fieldset>
          {scopeControl}
          <label className="nail-design-studio__length-control" htmlFor="nail-length">Nail length <output>{lengthLabel}</output></label><input id="nail-length" type="range" min={MIN_NAIL_LENGTH} max={MAX_NAIL_LENGTH} value={nailLength} aria-valuetext={lengthLabel} disabled={!canEditGeometry} onChange={event => updateNailLength(event.target.valueAsNumber / 100)} />
          <label className="nail-design-studio__surface-control" htmlFor="workspace-surface">Workspace surface</label><select id="workspace-surface" value={surface} onChange={(event) => setSurface(event.target.value)}>{WORKSPACE_SURFACES.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}</select>
        </aside>}
        {!focusMode && <button type="button" className="nail-design-studio__panel-toggle nail-design-studio__panel-toggle--right" onClick={() => setRightPanelOpen((open) => !open)} aria-expanded={rightPanelOpen} aria-controls="design-properties-panel" aria-label={`${rightPanelOpen ? 'Collapse' : 'Expand'} design properties panel`}>{rightPanelOpen ? '›' : '‹'}</button>}
      </div>

    </section></AquariumPreview.Provider>
  );
});

const NailDesignStudio = forwardRef(function NailDesignStudio({ artist }, ref) {
  const [session, setSession] = useState(() => ({ generation: 0, draft: mostRecentDesign() }));
  const open = draft => setSession(previous => ({ generation: previous.generation + 1, draft }));
  return <StudioWorkspace artist={artist} key={session.generation} ref={ref} draft={session.draft} onOpen={open} />;
});

export default NailDesignStudio;
