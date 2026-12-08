import { HeroShopArtwork } from './HeroShopArtwork';
import { heroCollectionFoils, heroCollectionShops, heroCollectionThemes } from './HeroShopCollections';
import { isArtworkColor } from './artworkColor';
import './FoilDrawers.css';
import { useId, useState } from 'react';
import { HeroArtistFoilArtwork, heroArtistFoilCollections, heroArtistFoils } from './HeroArtistFoils';
import { everydayPrints, layeringPatterns, metallicTransfers } from './EverydayFoils';
import { BasicsFoilArtwork, basicsFoils, basicsFoilPalettes } from './BasicsFoilArtwork';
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
const realisticCollections = [
  { name: 'Coastal', shopName: 'Azure Tide', prints: [
    ['mermaid-glass', 'Mermaid Glass'], ['tidal-garden', 'Tidal Garden'],
    ['cabana-stripe', 'Cabana Stripe'], ['shoreline-foam', 'Shoreline Foam'],
  ] },
  { name: 'Fabrics & Textures', prints: [
    ['mulberry-satin', 'Mulberry Satin'], ['ivory-brocade', 'Ivory Brocade'],
    ['midnight-lace', 'Midnight Lace'], ['patent-croc', 'Patent Croc'],
  ] },
  { name: 'Stones & Metals', prints: [
    ['silver-cameo', 'Silver Cameo'], ['amber-tortoise', 'Amber Tortoise'],
    ['opal-smoke', 'Opal Smoke'], ['gold-leaf-fragments', 'Gold Leaf Fragments'],
  ] },
  { name: 'Original Prints', prints: [
    ['neon-flames', 'Neon Flame Gloss'], ['nacre-shells', 'Nacre Shells'], ['rose-satin', 'Rose Satin'],
    ['pool-light', 'Pool Light'], ['gilded-scrollwork', 'Gilded Scrollwork'], ['antique-lace', 'Antique Lace'],
  ] },
].map(({ name, shopName, prints }) => ({
  name,
  cards: prints.map(([asset, label]) => ({
    value: `realistic-${asset}`, label, src: `/assets/realistic-foils/${asset}.webp`, shopName, collection: name,
  })),
}));
const urbanFoils = [
  ['brick-graffiti', 'Brick Graffiti'], ['subway-lettering', 'Subway Lettering'],
  ['wheatpaste-collage', 'Wheatpaste Collage'], ['spray-halos', 'Spray Halos'], ['marker-tags', 'Marker Tags'],
  ['gold-green-kente', 'Gold & Green Kente'], ['jewel-tone-kente', 'Jewel-Tone Kente'],
  ['indigo-adire', 'Indigo Adire'], ['mudcloth-inspired', 'Mudcloth-Inspired'],
  ['ankara-inspired-florals', 'Ankara-Inspired Florals'],
  ['torn-headlines', 'Torn Headlines'], ['photo-halftone', 'Photo Halftone'],
  ['sunday-comics', 'Sunday Comics'], ['classified-columns', 'Classified Columns'],
  ['concert-flyers', 'Concert Flyers'],
].map(([asset, label], index) => ({
  value: `urban-${asset}`, label, src: `/assets/urban-foils/${asset}.webp`,
  collection: ['Street Art', 'African Textiles', 'Newsprint & Print Shop'][Math.floor(index / 5)],
}));
const realisticFoils = realisticCollections.flatMap(({ cards }) => cards);
// Textures can continue across a longer cut without enlarging their detail.
const extendedTextures = new Set([
  'realistic-patent-croc', 'realistic-amber-tortoise',
  'everyday-leopard', 'everyday-zebra', 'everyday-wine-tartan', 'everyday-caramel-windowpane',
  'everyday-ivory-gold-tweed', 'everyday-pink-black-tweed',
  'urban-gold-green-kente', 'urban-jewel-tone-kente', 'urban-indigo-adire',
  'urban-mudcloth-inspired', 'urban-ankara-inspired-florals',
]);
const accentPrints = new Set([
  'urban-marker-tags', 'urban-torn-headlines', 'everyday-gold-constellation', 'everyday-silver-sprig',
  ...layeringPatterns.map(sheet => sheet.value), ...metallicTransfers.map(sheet => sheet.value),
  ...heroCollectionFoils.filter(sheet => sheet.overlay).map(sheet => sheet.value),
]);
const imageFoils = new Map(
  [...realisticFoils, ...everydayPrints, ...urbanFoils, ...layeringPatterns, ...metallicTransfers, ...heroCollectionFoils]
    .map(sheet => [sheet.value, sheet]),
);
const artistCards = heroArtistFoilCollections.flatMap(({ shopName, options }) =>
  options.map(sheet => ({ ...sheet, shopName })));
const drawerOptions = [
  { value: 'realistic', label: 'Realistic Prints' }, { value: 'hero', label: 'Hero Shops' },
  { value: 'patterns', label: 'Patterns' },
  { value: 'metallics', label: 'Metallics' }, { value: 'mine', label: 'My Foils' },
];

const patternPalette = foil => basicsFoilPalettes[foil] ?? heroArtistFoils.get(foil)?.palette;
const hasImage = settings => !!(settings.image || imageFoils.has(settings.foil) || heroArtistFoils.get(settings.foil)?.src);
const supportsCoverage = settings => hasImage(settings) || Boolean(heroArtistFoils.get(settings.foil)?.tags);
const minPrintScale = 10;
const maxPrintScale = 250;
const inkKeys = Array.from({ length: 7 }, (_, index) => `ink${index}`);

const builtInPrints = new Set([floralFoilId, ...basicsFoils.map(foil => foil.value), ...heroArtistFoils.keys(), ...imageFoils.keys()]);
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
  validSettings: settings => ['tint', ...inkKeys].every(key =>
    settings[key] === undefined || isArtworkColor(settings[key])) && (settings.opacity === undefined || inRange(settings.opacity, 1, 100)) && (foils.some(foil => foil.value === settings.foil) || (
    (builtInPrints.has(settings.foil) || (settings.foil === customFoilKind && isStickerImage(settings.image))) &&
    inRange(settings.scale, minPrintScale, maxPrintScale) && inRange(settings.x, -100, 100) && inRange(settings.y, -100, 100)
  )),
  tracks: stroke => [{ ...stroke, foil: stroke.settings.foil, opacity: (stroke.settings.opacity ?? 100) / 100 }],
};

export const foilPaint = (clipId, foil) => `url(#${clipId}-foil-${foil})`;
export const printedFoil = settings => builtInPrints.has(settings?.foil) || settings?.foil === customFoilKind;

export function foilSettings(id, sheets, position) {
  const custom = sheets.find(sheet => sheet.id === id);
  return custom ? { ...position, foil: custom.src ? customFoilKind : floralFoilId,
    ...(custom.src ? { image: custom.src, vivid: true, continuous: true, framing: 'fit' } : {}) } :
    builtInPrints.has(id) ? { foil: id, ...(supportsCoverage({ foil: id }) ? { coverage: accentPrints.has(id) ? 'single' : 'fit-nail', vivid: true, continuous: true, framing: 'fit' } : {}), ...position } : { foil: id, opacity: position.opacity, ...(position.tint ? { tint: position.tint } : {}) };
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

export function SheetArtwork({ foil = floralFoilId, image, settings, imageSize }) {
  const print = imageFoils.get(foil);
  if (print?.atlas) return <HeroShopArtwork atlas={print.atlas} width={imageSize?.width ?? 160}
    height={imageSize?.height ?? 200} cover={!print.overlay} />;
  const source = image ?? print?.src;
  if (imageSize) return <image href={source ?? heroArtistFoils.get(foil)?.src}
    width={imageSize.width} height={imageSize.height} preserveAspectRatio="xMidYMid slice" />;
  if (source) return <image href={source} width="160" height="200" preserveAspectRatio={['repeat', 'full-length'].includes(settings?.coverage) || settings?.continuous && settings.framing !== 'fit' ? "xMidYMid slice" : undefined} />;
  const artistSheet = heroArtistFoils.get(foil);
  if (artistSheet?.src && ['repeat', 'full-length'].includes(settings?.coverage)) return <image href={artistSheet.src}
    width="160" height="200" preserveAspectRatio="xMidYMid slice" />;
  if (artistSheet) return <HeroArtistFoilArtwork sheet={artistSheet} settings={settings} />;
  if (foil !== floralFoilId) return <BasicsFoilArtwork foil={foil} settings={settings} />;
  return <>
    <g transform="translate(47 51) rotate(-19) scale(.92)"><ArtistFloralArtwork asset={flower} /></g>
    <g transform="translate(108 106) rotate(57) scale(1.12)"><ArtistFloralArtwork asset={flower} /></g>
    <g transform="translate(52 156) rotate(-31) scale(.76)"><ArtistFloralArtwork asset={flower} /></g>
    <g transform="translate(114 57) rotate(52)"><ArtistFloralArtwork asset={sprig} /></g>
    <g transform="translate(127 156) rotate(-29) scale(.82)"><ArtistFloralArtwork asset={sprig} /></g>
    <g transform="translate(27 106) rotate(27) scale(.63)"><ArtistFloralArtwork asset={sprig} /></g>
  </>;
}

function FoilDrawers({ foil, onFoil, sheets }) {
  const heroPrints = [...artistCards.filter(sheet => sheet.src), ...heroCollectionFoils];
  const drawers = {
    hero: heroPrints,
    realistic: [...realisticFoils, ...everydayPrints, ...urbanFoils, ...heroPrints],
    patterns: [...basicsFoils, { value: floralFoilId, label: 'Blush Peony Print' }, ...artistCards.filter(sheet => !sheet.src && !sheet.archived), ...layeringPatterns],
    metallics: [...foils, ...metallicTransfers],
    mine: sheets.map(sheet => ({ value: sheet.id, label: sheet.name, image: sheet.src, template: sheet.template })),
  };
  const activeDrawer = Object.keys(drawers).find(key => drawers[key].some(sheet => sheet.value === foil));
  const [openedDrawer, setOpenedDrawer] = useState(null);
  const [search, setSearch] = useState('');
  const [shopFilter, setShopFilter] = useState('');
  const [themeFilter, setThemeFilter] = useState('');
  const [coverageFilter, setCoverageFilter] = useState('');
  const drawer = openedDrawer ?? (foil === floralFoilId ? 'realistic' : activeDrawer) ?? 'realistic';
  const id = useId();
  const groups = {
    realistic: [{ cards: drawers.realistic }],
    hero: heroCollectionShops.filter(shop => !shopFilter || shop.id === shopFilter).map(shop => ({
      name: shop.name,
      cards: heroPrints.filter(sheet => sheet.shopName === shop.name &&
        (!themeFilter || sheet.theme === themeFilter) &&
        (!coverageFilter || sheet.atlas && sheet.overlay === (coverageFilter === 'overlay'))),
    })),
    patterns: [{ cards: drawers.patterns.slice(0, -layeringPatterns.length) },
      { name: 'Layering Patterns', cards: layeringPatterns }],
    metallics: [{ cards: foils }, { name: 'Metallic Transfers', cards: metallicTransfers }],
    mine: [{ cards: drawers.mine }],
  }[drawer];
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const searchGroups = terms.length && drawer === 'patterns'
    ? [...groups, { name: 'Hero Shop Prints', cards: heroPrints }]
    : groups;
  const results = searchGroups.map(group => ({
    ...group,
    cards: group.cards.filter(sheet => {
      const searchable = [sheet.label, sheet.shopName, sheet.collection, sheet.tags, group.name, sheet.value].join(' ').toLowerCase();
      return terms.every(term => searchable.replace(/['’]/g, '').includes(term.replace(/['’]/g, '')));
    }),
  })).filter(group => group.cards.length);
  return <>
    <CreativeModeSelector label="Foil Drawers" options={drawerOptions} value={drawer} onChange={setOpenedDrawer} />
    {drawer === 'hero' && <div className="studio-collection-filters">
      <label>Shop
        <select aria-label="Foil shop" value={shopFilter} onChange={event => setShopFilter(event.target.value)}>
          <option value="">All shops</option>
          {heroCollectionShops.map(shop => <option key={shop.id} value={shop.id}>{shop.name}</option>)}
        </select>
      </label>
      <label>Theme
        <select aria-label="Foil theme" value={themeFilter} onChange={event => setThemeFilter(event.target.value)}>
          <option value="">All themes</option>
          {heroCollectionThemes.map(theme => <option key={theme}>{theme}</option>)}
        </select>
      </label>
      <label>Finish
        <select aria-label="Foil finish" value={coverageFilter} onChange={event => setCoverageFilter(event.target.value)}>
          <option value="">All finishes</option><option value="full">Full coverage</option>
          <option value="overlay">Transparent overlay</option>
        </select>
      </label>
    </div>}
    <input className="studio-library-search" type="search" aria-label="Search foils"
      placeholder="Search foils" value={search} onChange={event => setSearch(event.target.value)} />
    <div className="studio-foil-grid" role="group" aria-label={drawerOptions.find(option => option.value === drawer).label}>
      {results.map(({ name, cards }) => <div className="studio-foil-collection" key={name ?? drawer}
        role={name ? 'group' : undefined} aria-label={name}>
        {name && <h4>{name}</h4>}
        {cards.map(sheet => {
          const metallic = drawer === 'metallics' && !sheet.src;
          const cardId = id + '-' + sheet.value;
          return <button key={sheet.value} className="studio-foil-card" type="button"
            aria-pressed={sheet.value === foil} onClick={() => onFoil(sheet.value)}>
            <svg viewBox="0 0 160 200" aria-hidden="true">
              {metallic ? <>
                <TransferFoilPaints clipId={cardId} bounds={thumbnailBounds} />
                <rect width="160" height="200" fill={foilPaint(cardId, sheet.value)} />
              </> : <SheetArtwork foil={sheet.template ?? sheet.value} image={sheet.image} />}
            </svg>
            <span>{sheet.label}</span>{sheet.shopName && <small>{sheet.shopName}</small>}
            {sheet.atlas && <small>{sheet.overlay ? 'Transparent overlay' : 'Full coverage'}</small>}
          </button>;
        })}
      </div>)}
    </div>
    {!drawers[drawer].length && <p>Save a sheet in Sticker Studio to see it here.</p>}
    {drawers[drawer].length > 0 && !results.length && <p role="status">No foils match your search in this category.</p>}
  </>;
}

const thumbnailBounds = { x: 0, y: 0, width: 160, height: 200 };

export function FoilTint({ id, tint }) {
  const channels = [1, 3, 5].map(start => parseInt(tint.slice(start, start + 2), 16) / 255);
  return <defs><filter id={id} colorInterpolationFilters="sRGB">
    <feColorMatrix type="saturate" values="0" />
    <feComponentTransfer>
      <feFuncR type="table" tableValues={`0 ${channels[0]} 1`} />
      <feFuncG type="table" tableValues={`0 ${channels[1]} 1`} />
      <feFuncB type="table" tableValues={`0 ${channels[2]} 1`} />
    </feComponentTransfer>
  </filter></defs>;
}

function PrintColorFilter({ id, settings }) {
  if (settings.tint) return <FoilTint id={id} tint={settings.tint} />;
  return <defs><filter id={id} colorInterpolationFilters="sRGB">
    <feColorMatrix type="saturate" values="1.12" />
    <feComponentTransfer>
      <feFuncR type="linear" slope="1.08" intercept="-.04" />
      <feFuncG type="linear" slope="1.08" intercept="-.04" />
      <feFuncB type="linear" slope="1.08" intercept="-.04" />
    </feComponentTransfer>
  </filter></defs>;
}

function PrintArtwork({ id, settings, imageSize }) {
  const adjust = settings.tint || (settings.vivid && hasImage(settings));
  return <>
    {adjust && <PrintColorFilter id={id} settings={settings} />}
    <g filter={adjust ? `url(#${id})` : undefined}>
      <SheetArtwork foil={settings.foil} image={settings.image} settings={settings} imageSize={imageSize} />
    </g>
  </>;
}

function FoilColors({ settings, onPosition }) {
  const palette = patternPalette(settings.foil);
  return <fieldset className="studio-foil-colors">
    <legend>{palette ? 'Pattern Colors' : 'Print Color'}</legend>
    {palette ? <>
      {palette.map((color, index) => <label key={inkKeys[index]}>
        {index === 0 && settings.foil !== 'wavy-rainbow' ? 'Background' :
          palette.length === 2 ? 'Pattern' : `Color ${index + 1}`}
        <input type="color" value={settings[inkKeys[index]] ?? color}
          onChange={event => onPosition(inkKeys[index], event.target.value)} />
      </label>)}
      <button type="button" onClick={() => onPosition('reset-inks')}>Reset Colors</button>
    </> : <>
      <CreativeModeSelector label="Print Color" options={[{ value: 'original', label: 'Original' }, { value: 'tint', label: 'Tint' }]}
        value={settings.tint ? 'tint' : 'original'} onChange={mode => onPosition('tint', mode === 'tint' ? settings.tint ?? '#db2485' : undefined)} />
      {settings.tint && <label>Tint Color <input type="color" value={settings.tint}
        onChange={event => onPosition('tint', event.target.value)} /></label>}
      <button type="button" onClick={() => onPosition('tint', undefined)}>Reset</button>
    </>}
  </fieldset>;
}

export function TransferFoilLibrary({ foil, onFoil, sheets, settings }) {
  const previewId = useId();
  return <section className="nail-design-studio__effect-creative studio-foil-library" aria-label="Transfer Foil library">
    <FoilDrawers key={sheets.length} foil={foil} onFoil={onFoil} sheets={sheets} />
    {printedFoil(settings) && <details>
      <summary>Preview selected sheet</summary>
      <svg role="img" aria-label="Full foil sheet" viewBox="0 0 160 200" width="124" height="155"
        style={{ background: 'linear-gradient(125deg, #33303c, #59515f, #292832)', borderRadius: 4 }}>
        <PrintArtwork id={previewId} settings={settings} />
      </svg>
    </details>}
  </section>;
}

export function TransferFoilControls({ settings, onPosition, showingSheet, onShowSheet, width, onWidth, onApply, layerCount, notice, tipOnly }) {
  const colors = patternPalette(settings.foil) ? 'Pattern Colors' : 'Print Color';
  return <section className="nail-design-studio__effect-creative studio-foil-settings" aria-label="Transfer Foils controls">
    {printedFoil(settings) && <>
      <label><input type="checkbox" checked={showingSheet} onChange={event => onShowSheet(event.target.checked)} /> Positioning Preview</label>
      {supportsCoverage(settings) && <CreativeModeSelector label="Coverage" options={[
        { value: 'fit-nail', label: 'Full Nail' }, { value: 'single', label: 'Single Print' }, { value: 'full-length', label: 'Tile' },
      ]} value={settings.coverage === 'repeat' ? 'full-length' : settings.coverage ?? 'single'} onChange={value => onPosition('coverage', value)} />}
      {[
        ['scale', 'Print Scale', minPrintScale, maxPrintScale],
        ['x', 'Horizontal Position', -100, 100],
        ['y', 'Vertical Position', -100, 100],
      ].map(([key, label, min, max]) => <CreativeSlider key={key} label={label} aria-label={label} min={min} max={max}
        step="1" value={settings[key]} valueLabel={`${settings[key]}%`} onChange={event => onPosition(key, event.target.valueAsNumber)} />)}
    </>}
    <CreativeSlider label="Opacity" aria-label="Transfer Foil Opacity" min="1" max="100" step="1"
      value={settings.opacity} valueLabel={`${settings.opacity}%`} onChange={event => onPosition('opacity', event.target.valueAsNumber)} />
    <CreativeSlider label="Transfer Width" aria-label="Transfer Width" min="8" max={transferFoilApplication.maxWidth}
      step="1" value={width} valueLabel={`${width}%`} onChange={event => onWidth(event.target.valueAsNumber)} />
    <details className="studio-foil-color-options">
      <summary>{colors}</summary>
      <FoilColors settings={settings} onPosition={onPosition} />
    </details>
    <button className="studio-sticker-upload" type="button" onClick={onApply}>{tipOnly ? 'Apply Foil to Tip' : layerCount > 0 ? 'Add Foil Layer' : 'Apply Foil to Nail'}</button>
    {layerCount > 0 && <small role="status">{layerCount} foil {layerCount === 1 ? 'layer' : 'layers'} on this nail</small>}
    {notice && <span role="alert">{notice}</span>}
  </section>;
}

export function PrintedFoilPaint({ id, bounds, settings, guide = false }) {
  const repeat = ['repeat', 'full-length'].includes(settings.coverage) && supportsCoverage(settings);
  const mirrored = settings.coverage === 'full-length' &&
    (extendedTextures.has(settings.foil) || Boolean(heroArtistFoils.get(settings.foil)?.realisticReplacement) ||
      imageFoils.get(settings.foil)?.overlay === false);
  const fitNail = settings.coverage === 'fit-nail' && supportsCoverage(settings);
  const showGaps = !guide && settings.coverage !== 'full-length' && !fitNail;
  const continuous = !repeat && settings.continuous === true && supportsCoverage(settings);
  const width = continuous ? bounds.width : bounds.width * settings.scale / 100 * (repeat ? .9 : 1);
  const height = continuous ? bounds.height : width * 1.25;
  const fitted = continuous && settings.framing === 'fit';
  const scale = fitNail ? settings.scale / 100 : fitted ? Math.min(width / 160, height / 200) * .9 * settings.scale / 100 :
    continuous ? Math.max(width / 160, height / 200) * Math.max(1, settings.scale / 100) : 1;
  const left = fitNail ? width * (1 - scale + settings.x / 100) / 2 : fitted ? (width - 160 * scale) / 2 + width * settings.x / 200 :
    (width - 160 * scale) * (1 - settings.x / 100) / 2;
  const top = fitNail ? height * (1 - scale + settings.y / 100) / 2 : fitted ? (height - 200 * scale) / 2 + height * settings.y / 200 :
    (height - 200 * scale) * (1 - settings.y / 100) / 2;
  const tintId = `${id}-tint`;
  return <defs>
    <pattern id={id} data-foil-coverage={settings.coverage ?? 'single'} patternUnits="userSpaceOnUse" width={mirrored ? width * 2 : width} height={mirrored ? height * 2 : height}
      viewBox={continuous ? `0 0 ${width} ${height}` : mirrored ? '0 0 320 400' : '0 0 160 200'}
      x={continuous ? bounds.x : bounds.x + bounds.width * settings.x / 100}
      y={continuous ? bounds.y : bounds.y + bounds.height * settings.y / 100}>
      {showGaps && <clipPath id={`${id}-gaps`}>
        <path clipRule="evenodd" transform={continuous ? `scale(${width / 160} ${height / 200})` : undefined}
          d="M0 0H160V200H0Z M29 31l7-2 3 5-6 4Z M72 59l8-4 4 6-4 4Z M106 97l7 2-3 7-6-3Z M45 131l8-3 2 7-7 2Z M130 147l8-3 1 6-5 4Z M24 183l10-4 2 5-7 4Z" />
      </clipPath>}
      <g id={mirrored ? `${id}-tile` : undefined} clipPath={showGaps ? `url(#${id}-gaps)` : undefined}>
        <g transform={continuous ? `translate(${left} ${top}) scale(${fitNail && !hasImage(settings) ? `${scale * width / 160} ${scale * height / 200}` : scale})` : undefined}>
          <PrintArtwork id={tintId} settings={settings} imageSize={fitNail && hasImage(settings) ? bounds : undefined} />
        </g>
      </g>
      {mirrored && <>
        <use href={`#${id}-tile`} transform="translate(320 0) scale(-1 1)" />
        <use href={`#${id}-tile`} transform="translate(0 400) scale(1 -1)" />
        <use href={`#${id}-tile`} transform="translate(320 400) scale(-1 -1)" />
      </>}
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
