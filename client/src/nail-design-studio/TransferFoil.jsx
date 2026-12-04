import { useState } from 'react';
import { HeroArtistFoilArtwork, heroArtistFoilCollections, heroArtistFoils } from './HeroArtistFoils';
import { BasicsFoilArtwork, basicsFoils } from './BasicsFoilArtwork';
import { artistFlorals, ArtistFloralArtwork } from './ArtistFlorals';
import { isStickerImage } from './artworkImage';
import { CreativeModeSelector, CreativeSlider } from './StudioPrimitives';

const foils = [
  { value: 'gold', label: 'Cracked Gold', color: '#e3b55b', shadow: '#72401c', highlight: '#fff4bd' },
  { value: 'silver', label: 'Silver Mosaic', color: '#abbfda', shadow: '#434d68', highlight: '#f8fbff' },
  { value: 'opal', label: 'Opal Shards', color: '#c3a2eb', shadow: '#6b5295', highlight: '#dcfff8' },
];

export const floralFoilId = 'blush-peony';
const customFoilKind = 'custom-print';
const builtInPrints = new Set([floralFoilId, ...basicsFoils.map(foil => foil.value), ...heroArtistFoils.keys()]);
const customFoilKey = 'anitaset.custom-foils.v1';
const flower = artistFlorals.find(asset => asset.id === 'florals-lani-petal-flower');
const sprig = artistFlorals.find(asset => asset.id === 'florals-lani-petal-sprig');
const inRange = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;

export const transferFoilApplication = {
  kind: 'anitaset.transfer-foil',
  version: 1,
  name: 'Transfer Foils',
  maxWidth: 48,
  maxTrackWidth: 48,
  maxImageLength: 850000,
  validSettings: settings => (settings.opacity === undefined || inRange(settings.opacity, 1, 100)) && (foils.some(foil => foil.value === settings.foil) || (
    (builtInPrints.has(settings.foil) || (settings.foil === customFoilKind && isStickerImage(settings.image))) &&
    inRange(settings.scale, 50, 150) && inRange(settings.x, -100, 100) && inRange(settings.y, -100, 100)
  )),
  tracks: stroke => [{ ...stroke, foil: stroke.settings.foil, opacity: (stroke.settings.opacity ?? 100) / 100 }],
};

export const foilPaint = (clipId, foil) => `url(#${clipId}-foil-${foil})`;
export const printedFoil = settings => builtInPrints.has(settings?.foil) || settings?.foil === customFoilKind;

export function foilSettings(id, sheets, position) {
  const custom = sheets.find(sheet => sheet.id === id);
  return custom ? { ...position, foil: custom.src ? customFoilKind : floralFoilId,
    ...(custom.src ? { image: custom.src } : {}) } :
    builtInPrints.has(id) ? { foil: id, ...position } : { foil: id, opacity: position.opacity };
}

export function loadFoilSheets() {
  try {
    const value = JSON.parse(localStorage.getItem(customFoilKey));
    return Array.isArray(value) ? value.filter(sheet => typeof sheet?.id === 'string' &&
      typeof sheet.name === 'string' && (sheet.template === floralFoilId || isStickerImage(sheet.src)) && inRange(sheet.scale, 50, 150)) : [];
  } catch {
    return [];
  }
}

export function saveFoilSheet(sheet) {
  const sheets = [...loadFoilSheets(), sheet];
  try {
    localStorage.setItem(customFoilKey, JSON.stringify(sheets));
  } catch {
    throw new Error('This browser is out of space for custom foil sheets.');
  }
  return sheets;
}

export function SheetArtwork({ foil = floralFoilId, image }) {
  if (image) return <image href={image} width="160" height="200" />;
  const artistSheet = heroArtistFoils.get(foil);
  if (artistSheet) return <HeroArtistFoilArtwork sheet={artistSheet} />;
  if (foil !== floralFoilId) return <BasicsFoilArtwork foil={foil} />;
  return <>
    <g transform="translate(47 51) rotate(-19) scale(.92)"><ArtistFloralArtwork asset={flower} /></g>
    <g transform="translate(108 106) rotate(57) scale(1.12)"><ArtistFloralArtwork asset={flower} /></g>
    <g transform="translate(52 156) rotate(-31) scale(.76)"><ArtistFloralArtwork asset={flower} /></g>
    <g transform="translate(114 57) rotate(52)"><ArtistFloralArtwork asset={sprig} /></g>
    <g transform="translate(127 156) rotate(-29) scale(.82)"><ArtistFloralArtwork asset={sprig} /></g>
    <g transform="translate(27 106) rotate(27) scale(.63)"><ArtistFloralArtwork asset={sprig} /></g>
  </>;
}

export function TransferFoilControls({ foil, onFoil, sheets, settings, onPosition, showingSheet, onShowSheet, width, onWidth, notice }) {
  const [shop, setShop] = useState('');
  const collection = heroArtistFoilCollections.find(item => item.artistId === shop);
  return <section className="nail-design-studio__effect-creative" aria-label="Transfer Foils controls">
    <CreativeModeSelector label="Foil Sheet" options={[{ value: floralFoilId, label: 'Blush Peony Print' },
      ...foils, ...sheets.map(sheet => ({ value: sheet.id, label: sheet.name }))]} value={foil} onChange={onFoil} />
    <CreativeModeSelector label="Basics" options={basicsFoils} value={foil} onChange={onFoil} />
    <label className="studio-sticker-selection">Hero Artist Shop
      <select value={shop} onChange={event => {
        const artistId = event.target.value;
        setShop(artistId);
        const next = heroArtistFoilCollections.find(item => item.artistId === artistId);
        if (next) onFoil(next.options[0].value);
      }}>
        <option value="">Choose a shop</option>
        {heroArtistFoilCollections.map(item =>
          <option key={item.artistId} value={item.artistId}>{item.shopName}</option>)}
      </select>
    </label>
    {collection && <label className="studio-sticker-selection">Artist Foil Print
      <select value={collection.options.some(option => option.value === foil) ? foil : ''}
        onChange={event => onFoil(event.target.value)}>
        <option value="" disabled>Choose a print</option>
        {collection.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>}
    {printedFoil(settings) && <>
      <svg role="img" aria-label="Full foil sheet" viewBox="0 0 160 200" width="124" height="155"
        style={{ background: 'linear-gradient(125deg, #33303c, #59515f, #292832)', borderRadius: 4 }}>
        <SheetArtwork foil={settings.foil} image={settings.image} />
      </svg>
      <label><input type="checkbox" checked={showingSheet} onChange={event => onShowSheet(event.target.checked)} /> Show sheet on nail</label>
      {[
        ['scale', 'Print Scale', 50, 150],
        ['x', 'Horizontal Position', -100, 100],
        ['y', 'Vertical Position', -100, 100],
      ].map(([key, label, min, max]) => <CreativeSlider key={key} label={label} aria-label={label} min={min} max={max}
        step="1" value={settings[key]} valueLabel={`${settings[key]}%`} onChange={event => onPosition(key, event.target.valueAsNumber)} />)}
    </>}
    <p>Press for a spot transfer or swipe to transfer across the nail.</p>
    <CreativeSlider label="Opacity" aria-label="Transfer Foil Opacity" min="1" max="100" step="1"
      value={settings.opacity} valueLabel={`${settings.opacity}%`} onChange={event => onPosition('opacity', event.target.valueAsNumber)} />
    <CreativeSlider label="Transfer Width" aria-label="Transfer Width" min="8" max={transferFoilApplication.maxWidth}
      step="1" value={width} valueLabel={`${width}%`} onChange={event => onWidth(event.target.valueAsNumber)} />
    {notice && <span role="alert">{notice}</span>}
  </section>;
}

export function PrintedFoilPaint({ id, bounds, settings, guide = false }) {
  const width = bounds.width * settings.scale / 100;
  const height = width * 1.25;
  return <defs>
    <pattern id={id} patternUnits="userSpaceOnUse" width={width} height={height} viewBox="0 0 160 200"
      x={bounds.x + bounds.width * settings.x / 100}
      y={bounds.y + bounds.height * settings.y / 100}>
      {!guide && <clipPath id={`${id}-gaps`}>
        <path clipRule="evenodd" d="M0 0H160V200H0Z M29 31l7-2 3 5-6 4Z M72 59l8-4 4 6-4 4Z M106 97l7 2-3 7-6-3Z M45 131l8-3 2 7-7 2Z M130 147l8-3 1 6-5 4Z M24 183l10-4 2 5-7 4Z" />
      </clipPath>}
      <g clipPath={guide ? undefined : `url(#${id}-gaps)`}><SheetArtwork foil={settings.foil} image={settings.image} /></g>
    </pattern>
  </defs>;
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
