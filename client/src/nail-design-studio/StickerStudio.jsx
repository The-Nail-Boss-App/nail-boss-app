import { heroCollectionShops, heroCollectionThemes } from './HeroShopCollections';
import { isArtworkColor } from './artworkColor';
import { hardwareCollection } from './MetalHardware';
import { gelAsset, GelSurface, validGel } from './MoldingGel';
import { createPortal } from 'react-dom';
import { FRENCH_TIP_TARGET } from './FrenchTip';
import { floralFoilId, SheetArtwork } from './TransferFoil';
import { artworkImageFormats, isStickerImage, loadArtworkImage } from './artworkImage';
import { useEffect, useRef, useState } from 'react';
import { STARTER_ASSETS } from '../design-studio/assets';
import { loveNotes, DecalPreview } from './LoveNotes';
import { artistFlorals } from './ArtistFlorals';
import { artistHearts } from './ArtistHearts';
import { letteringBundles } from './LetteringStickers';
import { embellishments, EmbellishmentArtwork } from './Embellishments';
import { charmCollections, charmMetals } from './CharmCatalog';
import { CreativeAction, CreativeColor, CreativeSlider } from './StudioPrimitives';

const stickers = STARTER_ASSETS.filter(asset => asset.category === 'decals');
const allDecals = [...artistHearts, ...loveNotes, ...artistFlorals, ...stickers];
const letteringDecals = letteringBundles.flatMap(bundle => bundle.assets);
const stickerCatalog = new Map([...allDecals, ...letteringDecals, ...embellishments, gelAsset].map(asset => [asset.id, asset]));
export const stickerTool = layer => stickerCatalog.get(layer.payload.assetId)?.tool ?? 'sticker-studio';
const kind = 'anitaset.sticker';
const uploadedAssetId = 'uploaded-image';
async function stickerFromFile(file) {
  const { src, name } = await loadArtworkImage(file, { maxEdge: 384 });
  return { id: uploadedAssetId, name: name || 'Uploaded sticker', src };
}
const encodeSticker = canvas => {
  const src = canvas.toDataURL('image/webp', .9);
  if (!isStickerImage(src)) throw new Error('This image could not be turned into a sticker.');
  return src;
};

async function removeStickerBackground(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const { naturalWidth: width, naturalHeight: height } = image;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, width, height);
  const { data } = pixels;
  const corners = [0, width - 1, width * (height - 1), width * height - 1];
  const distance = (a, b) => Math.hypot(data[a * 4] - data[b * 4],
    data[a * 4 + 1] - data[b * 4 + 1], data[a * 4 + 2] - data[b * 4 + 2]);
  const visibleCorners = corners.filter(i => data[i * 4 + 3] > 16);
  if (!visibleCorners.length) return src;
  const reference = visibleCorners.reduce((best, i) =>
    visibleCorners.filter(j => distance(i, j) < 45).length >
    visibleCorners.filter(j => distance(best, j) < 45).length ? i : best);
  // Only remove matching pixels that can be reached from the image border.
  const queue = [];
  const seen = new Uint8Array(width * height);
  const enqueue = i => {
    if (seen[i]) return;
    seen[i] = 1;
    if (data[i * 4 + 3] <= 16 || distance(i, reference) < 45) queue.push(i);
  };
  for (let x = 0; x < width; x++) {
    enqueue(x);
    enqueue((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    enqueue(y * width);
    enqueue(y * width + width - 1);
  }
  // Keep the reference pixel intact while comparing its color to neighbors.
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const i = queue[cursor];
    if (i % width > 0) enqueue(i - 1);
    if (i % width < width - 1) enqueue(i + 1);
    if (i >= width) enqueue(i - width);
    if (i < width * (height - 1)) enqueue(i + width);
  }
  for (const i of queue) data[i * 4 + 3] = 0;
  if (!data.some((alpha, i) => i % 4 === 3 && alpha > 16)) {
    throw new Error('No artwork could be separated. Keep the original image.');
  }
  context.putImageData(pixels, 0, 0);
  return encodeSticker(canvas);
}

const clampPosition = value => Math.round(Math.min(.98, Math.max(.02, value)) * 1000) / 1000;

export function createSticker(asset, nailId, id, tint) {
  return {
    id, name: asset.name, type: 'sticker', visible: true, locked: false, blendMode: 'normal', opacity: 1,
    transform: { x: .5, y: asset.placementY ?? .46, scaleX: asset.size ?? .44, scaleY: asset.size ?? .44, rotation: 0 },
    payload: { kind, version: 1, assetId: asset.id, nailId, ...(asset.src ? { src: asset.src } : {}), ...(isArtworkColor(tint) && !asset.tool ? { tint } : {}) },
  };
}

export function duplicateSticker(layer, id) {
  const payload = { ...layer.payload };
  delete payload.stackOrder;
  const offset = value => clampPosition(value + (value > .92 ? -.06 : .06));
  return {
    ...layer,
    id,
    payload,
    transform: { ...layer.transform, x: offset(layer.transform.x), y: offset(layer.transform.y) },
  };
}

function validStickerAsset(payload) {
  if (payload.assetId === gelAsset.id) return validGel(payload.gel);
  return payload.assetId === uploadedAssetId ? isStickerImage(payload.src) : stickerCatalog.has(payload.assetId);
}

export function stickerArtwork(layers) {
  const byNail = Object.create(null);
  for (const layer of layers) {
    const { payload, transform } = layer;
    if (layer.type !== 'sticker' || !layer.visible || payload?.kind !== kind || payload.version !== 1 ||
        !transform || !validStickerAsset(payload) ||
        ![transform.x, transform.y, transform.scaleX, transform.rotation].every(Number.isFinite)) continue;
    (byNail[payload.nailId] ||= []).push(layer);
  }
  return byNail;
}

export function StickerControls({ tool = 'sticker-studio', layers, selected, onAdd, onSelect, onChange, onEdit, onDuplicate, onReorder, onRemove, onSaveFoil, charmProperties }) {
  const isEmbellishment = tool !== 'sticker-studio';
  const isCharm = tool === 'charm-studio';
  const selectedId = selected?.id;
  useEffect(() => {
    if (isCharm && selectedId && charmProperties) {
      charmProperties.closest('aside')?.scrollTo?.({ top: 0 });
    }
  }, [charmProperties, isCharm, selectedId]);
  const item = isEmbellishment ? 'piece' : 'sticker';
  const itemLabel = isEmbellishment ? 'Piece' : 'Sticker';
  const panelName = tool === 'gems' ? 'Gems & Rhinestones' : tool === 'charm-studio' ? 'Charm Studio' : 'Sticker Studio';
  const selectedIndex = layers.indexOf(selected);
  const gem = stickerCatalog.get(selected?.payload.assetId);
  const [category, setCategory] = useState('hearts');
  const [newTint, setNewTint] = useState(null);
  const [search, setSearch] = useState('');
  const [letteringBundle, setLetteringBundle] = useState(letteringBundles[0].id);
  const [charmCollection, setCharmCollection] = useState('');
  const [charmShop, setCharmShop] = useState('');
  const [charmSearch, setCharmSearch] = useState('');
  const [gemCategory, setGemCategory] = useState('shapes');
  const terms = search.toLowerCase().replace(/['’]/g, '').trim().split(/\s+/).filter(Boolean);
  const categoryDecals = category === 'hearts' ? artistHearts : category === 'florals' ? artistFlorals : allDecals;
  const activeBundle = letteringBundles.find(bundle => bundle.id === letteringBundle);
  const browsingLettering = category === 'lettering';
  const catalog = browsingLettering ? activeBundle.assets : terms.length ? [...allDecals, ...letteringDecals] : categoryDecals;
  const decals = catalog.filter(asset => {
    const searchable = [asset.name, asset.artist?.artistName, asset.artist?.shopName, asset.style?.tags,
      asset.id.startsWith('florals-') ? 'florals flower petals' : asset.id.startsWith('hearts-') ? 'hearts romance love' : undefined].filter(Boolean).join(' ').toLowerCase().replace(/['’]/g, '');
    return terms.every(term => searchable.includes(term));
  });
  const charmTerms = charmSearch.toLowerCase().replace(/['’]/g, '').trim().split(/\s+/).filter(Boolean);
  const results = isEmbellishment ? embellishments.filter(asset => {
    if (asset.tool !== tool) return false;
    if (tool === 'gems') return Boolean(asset.stones) === (gemCategory === 'clusters');
    const keywords = [asset.name, asset.collection, asset.shopName, asset.shopOwner, asset.animal,
      asset.zodiac && 'astrology zodiac sign horoscope']
      .filter(Boolean).join(' ').toLowerCase().replace(/['’]/g, '');
    const reusedHardware = ['charm-gold-hoop','charm-silver-chrome-studs'].includes(asset.id);
    return (!charmCollection || asset.collection === charmCollection || charmCollection === hardwareCollection && reusedHardware) &&
      (!charmShop || asset.shopId === charmShop) && charmTerms.every(term => keywords.includes(term));
  }) : decals;
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileInput = useRef(null);
  const [foilScale, setFoilScale] = useState(100);
  const [creatingFoil, setCreatingFoil] = useState(false);
  const [foilName, setFoilName] = useState('Blush Peony Print');
  const [candidate, setCandidate] = useState(null);
  const [removingBackground, setRemovingBackground] = useState(false);
  const busy = uploading || removingBackground;
  const toggleBackground = async () => {
    if (candidate.cutout) {
      setCandidate({ ...candidate, cutout: null });
      return;
    }
    setRemovingBackground(true);
    setUploadError('');
    try {
      const cutout = await removeStickerBackground(candidate.asset.src);
      setCandidate({ ...candidate, cutout });
    } catch (error) {
      setUploadError(error.message);
    } finally {
      setRemovingBackground(false);
    }
  };
  const upload = async event => {
    const file = event.currentTarget.files[0];
    event.currentTarget.value = '';
    if (!file) return;
    setUploading(true);
    setUploadError('');
    try {
      setCandidate({ asset: await stickerFromFile(file) });
      setFoilScale(100);
    } catch (error) {
      setUploadError(error instanceof DOMException ? 'This image could not be opened. Choose another file.' : error.message);
    } finally {
      setUploading(false);
    }
  };
  const selectPlacedPiece = layers.length > 0 && (
    <label className="studio-sticker-selection">{isEmbellishment ? 'Piece on this nail' : 'Sticker on this nail'}
      <select value={selected?.id ?? ''} onChange={event => onSelect(event.target.value)}>
        {tool !== 'gems' && <option value="">Select a {item}</option>}
        {layers.map((layer, index) => <option key={layer.id} value={layer.id}>{index + 1}. {layer.name}</option>)}
      </select>
    </label>
  );
  const adjustment = <>
    {gem?.zodiac && <label className="studio-sticker-selection">Metal Finish
      <select value={selected.payload.gemColors?.center ?? charmMetals.Gold}
        onChange={event => onEdit(selected.id, { gemColor: { region: 'center', value: event.target.value } })}>
        {Object.entries(charmMetals).map(([name, color]) => <option key={name} value={color}>{name}</option>)}
      </select>
    </label>}
    {tool !== 'gems' && selectPlacedPiece}
    {selected && <section className="studio-sticker-adjust" aria-label={`Adjust ${item}`}>
      {!isEmbellishment && <StickerColor key={selected.id} label="Sticker color"
        value={selected.payload.tint ?? gem?.lettering?.fill}
        onChange={tint => onEdit(selected.id, { tint })} customized={Boolean(selected.payload.tint)} />}
      <div className="studio-sticker-position">
        <CreativeSlider label="Horizontal" aria-label={`${itemLabel} horizontal position`} min={2} max={98} step={1} value={Math.round(selected.transform.x * 100)} onChange={event => onChange(selected.id, { x: event.target.valueAsNumber / 100 })} />
        <CreativeSlider label="Vertical" aria-label={`${itemLabel} vertical position`} min={2} max={98} step={1} value={Math.round(selected.transform.y * 100)} onChange={event => onChange(selected.id, { y: event.target.valueAsNumber / 100 })} />
      </div>
      <div className="studio-sticker-position">
        <CreativeSlider label="Size" aria-label={`${itemLabel} size`} min={10} max={120} step={1} value={Math.round(selected.transform.scaleX * 100)} onChange={event => onChange(selected.id, { scaleX: event.target.valueAsNumber / 100, scaleY: event.target.valueAsNumber / 100 })} />
        <CreativeSlider label="Rotation" aria-label={`${itemLabel} rotation`} min={-180} max={180} step={1} value={selected.transform.rotation} onChange={event => onChange(selected.id, { rotation: event.target.valueAsNumber })} />
      </div>
      <CreativeSlider label="Opacity" aria-label={`${itemLabel} opacity`} min={0} max={100} step={1} value={Math.round(selected.opacity * 100)} onChange={event => onEdit(selected.id, { opacity: event.target.valueAsNumber / 100 })} />
      <div className="studio-sticker-browse" role="group" aria-label={isEmbellishment ? 'Embellishment actions' : 'Decal actions'}>
        <button type="button" aria-pressed={selected.payload.flipHorizontal === true} onClick={() => onEdit(selected.id, { flip: 'flipHorizontal' })}>Flip Horizontal</button>
        <button type="button" aria-pressed={selected.payload.flipVertical === true} onClick={() => onEdit(selected.id, { flip: 'flipVertical' })}>Flip Vertical</button>
        <button type="button" onClick={() => onDuplicate(selected)}>Duplicate</button>
        <button type="button" disabled={selectedIndex === layers.length - 1} onClick={() => onReorder(selected.id, layers[selectedIndex + 1].id)}>Bring Forward</button>
        <button type="button" disabled={selectedIndex === 0} onClick={() => onReorder(selected.id, layers[selectedIndex - 1].id)}>Send Backward</button>
      </div>
      <button className="studio-sticker-remove" type="button" onClick={() => onRemove(selected.id)}>Remove {item}</button>
    </section>}
  </>;
  return <section className="studio-stickers" aria-label={panelName}>
    {!isEmbellishment && <>
      <StickerColor label="Color for new stickers" value={newTint} onChange={setNewTint} />
      <div className="studio-sticker-browse" role="group" aria-label="Browse stickers">
        <button type="button" aria-pressed={category === 'hearts'} onClick={() => { setCategory('hearts'); setSearch(''); }}>Hearts &amp; Romance</button>
        <button type="button" aria-pressed={category === 'florals'} onClick={() => { setCategory('florals'); setSearch(''); }}>Florals</button>
        <button type="button" aria-pressed={browsingLettering} onClick={() => { setCategory('lettering'); setSearch(''); }}>Lettering</button>
        <button type="button" aria-pressed={category === 'all'} onClick={() => { setCategory('all'); setSearch(''); }}>All Decals</button>
      </div>
      {browsingLettering && <label className="studio-sticker-selection">Lettering bundle
        <select value={letteringBundle} onChange={event => { setLetteringBundle(event.target.value); setSearch(''); }}>
          {letteringBundles.map(bundle => <option key={bundle.id} value={bundle.id}>{bundle.label}</option>)}
        </select>
      </label>}
      <input className="studio-library-search" type="search" aria-label="Search decals"
        value={search} onChange={event => setSearch(event.target.value)} placeholder="Search decals" />
      <button className="studio-sticker-upload" type="button" disabled={busy} onClick={() => fileInput.current.click()}>
        {uploading ? 'Preparing sticker…' : 'Upload image'}
      </button>
      <input type="file" accept={artworkImageFormats.join(',')} aria-label="Choose sticker image" hidden ref={fileInput} onChange={upload} />
      {candidate && <div className="studio-sticker-preview">
        <img src={candidate.cutout ?? candidate.asset.src} alt="Sticker preview" />
        <button className="studio-sticker-upload" type="button" disabled={busy} onClick={toggleBackground}>
          {removingBackground ? 'Removing background…' : candidate.cutout ? 'Restore background' : 'Remove background'}
        </button>
        <button className="studio-sticker-upload" type="button" disabled={busy} onClick={() => {
          onAdd({ ...candidate.asset, src: candidate.cutout ?? candidate.asset.src }, newTint);
          setCandidate(null);
          setUploadError('');
        }}>Place sticker</button>
        {onSaveFoil && <>
          <CreativeSlider label="Foil Print Scale" aria-label="Foil Print Scale" min="50" max="150" step="5"
            value={foilScale} valueLabel={`${foilScale}%`} onChange={event => setFoilScale(event.target.valueAsNumber)} />
          <button className="studio-sticker-upload" type="button" disabled={busy} onClick={() => {
            try {
              onSaveFoil({ ...candidate.asset, src: candidate.cutout ?? candidate.asset.src, scale: foilScale });
              setCandidate(null);
            } catch (error) {
              setUploadError(error.message);
            }
          }}>Save as Transfer Foil</button>
        </>}
        <button className="studio-sticker-remove" type="button" disabled={busy} onClick={() => {
          setCandidate(null);
          setUploadError('');
        }}>Cancel upload</button>
      </div>}
      {onSaveFoil && !candidate && <button type="button" className="studio-sticker-upload" disabled={busy}
        aria-expanded={creatingFoil} onClick={() => {
          setCreatingFoil(open => !open);
          setFoilScale(100);
          setUploadError('');
        }}>Create a Floral Foil</button>}
      {creatingFoil && !candidate && <div className="studio-sticker-preview">
        <svg role="img" aria-label="Blush Peony Print preview" viewBox="0 0 160 200" width="124" height="155">
          <SheetArtwork />
        </svg>
        <label>Foil Name <input value={foilName} maxLength={64} onChange={event => setFoilName(event.target.value)} /></label>
        <CreativeSlider label="Foil Print Scale" aria-label="Foil Print Scale" min="50" max="150" step="5"
          value={foilScale} valueLabel={`${foilScale}%`} onChange={event => setFoilScale(event.target.valueAsNumber)} />
        <button type="button" className="studio-sticker-upload" disabled={!foilName.trim()} onClick={() => {
          try {
            onSaveFoil({ name: foilName.trim(), template: floralFoilId, scale: foilScale });
          } catch (error) {
            setUploadError(error.message);
          }
        }}>Save as Transfer Foil</button>
      </div>}
      {uploadError && <p className="studio-sticker-error" role="alert">{uploadError}</p>}
      {!results.length && <p role="status">No decals match your search.</p>}
    </>}
    {isCharm && <>
      <CreativeAction aria-pressed={charmCollection === hardwareCollection}
        onClick={() => {setCharmSearch('');setCharmShop('');setCharmCollection(charmCollection === hardwareCollection ? '' : hardwareCollection);}}>{hardwareCollection}</CreativeAction>
      <label className="studio-sticker-selection">Shop
        <select aria-label="Charm shop" value={charmShop} onChange={event => {
          const shop = event.target.value;
          setCharmShop(shop);
          if (shop && !heroCollectionThemes.includes(charmCollection)) setCharmCollection('');
        }}>
          <option value="">All shops</option>
          {heroCollectionShops.map(shop => <option key={shop.id} value={shop.id}>{shop.name}</option>)}
        </select>
      </label>
      <label className="studio-sticker-selection">Collection
        <select aria-label="Charm collection" value={charmCollection} onChange={event => setCharmCollection(event.target.value)}>
          <option value="">All collections</option>
          {!charmShop && <><option>{hardwareCollection}</option>
            {charmCollections.map(([name]) => <option key={name}>{name}</option>)}</>}
          {heroCollectionThemes.map(theme => <option key={theme}>{theme}</option>)}
        </select>
      </label>
      <input className="studio-library-search" type="search" aria-label="Search charms"
        value={charmSearch} onChange={event => setCharmSearch(event.target.value)} placeholder="Search charms" />
      {!results.length && <p role="status">No charms match your search.</p>}
    </>}
    {tool === 'gems' && <div className="studio-sticker-browse" role="group" aria-label="Browse gems">
      <button type="button" aria-pressed={gemCategory === 'shapes'} onClick={() => setGemCategory('shapes')}>Gem Shapes</button>
      <button type="button" aria-pressed={gemCategory === 'clusters'} onClick={() => setGemCategory('clusters')}>Gem Clusters</button>
    </div>}
    {tool === 'gems' && !layers.length && <p className="studio-gem-prompt">Add a gem or rhinestone to choose its colors.</p>}
    {tool === 'gems' && selectPlacedPiece}
    {gem?.colors && <fieldset className="studio-gem-colors" aria-label="Gem Colors">
      <legend>Gem Colors</legend>
      {Object.entries(gem.colors).map(([region, fallback]) =>
        <label key={region}>{region === 'center' ? 'Center Color' : 'Facet Color'}
          <input type="color" value={selected.payload.gemColors?.[region] ?? fallback}
            onChange={event => onEdit(selected.id, { gemColor: { region, value: event.target.value } })} />
        </label>
      )}
      {selected.payload.gemColors && <button type="button" className="studio-sticker-upload"
        onClick={() => onEdit(selected.id, { gemColor: null })}>Reset Gem Colors</button>}
    </fieldset>}
    <div className="studio-sticker-tray">
      {results.map(asset => <button type="button" key={asset.id} aria-label={'Add ' + asset.name} onClick={() => onAdd(asset, isEmbellishment ? null : newTint)}>
        {asset.tool ? <svg viewBox="-42 -42 84 84" aria-hidden="true"><CatalogArtwork asset={asset} /></svg> :
          <DecalPreview polish={asset.style?.polish}><CatalogArtwork asset={asset} tint={newTint ?? undefined} /></DecalPreview>}
        <span>{browsingLettering ? asset.character : asset.name}</span>
        {isCharm && <small className="studio-decal-credit">{asset.shopName ? <>{asset.shopName}<br /></> : null}{asset.collection}</small>}
        {asset.artist && <small className="studio-decal-credit">{asset.artist.artistName}<br />{asset.artist.shopName}</small>}
      </button>)}
    </div>
    {isCharm ? charmProperties && layers.length > 0 && createPortal(
      <section className="studio-stickers studio-charm-properties" aria-label="Charm Properties">
        <h3>{selected?.name ?? 'Charm Properties'}</h3>
        {adjustment}
      </section>, charmProperties
    ) : adjustment}
  </section>;
}

// Project the decal onto the nail's convex cross-section. The center stays
// anchored while the sides foreshorten and bend towards the tip.
const crownX = x => x - .55 * (x - .5) ** 3;
const crownY = x => .19 * (x - .5) ** 2;
const stripCount = 20;

function surfacePoint(point, bounds) {
  const projectedX = (point.x - bounds.x) / bounds.width;
  let left = -.20;
  let right = 1.20;
  for (let i = 0; i < 14; i++) {
    const middle = (left + right) / 2;
    if (crownX(middle) < projectedX) left = middle;
    else right = middle;
  }
  const x = (left + right) / 2;
  return { x, y: (point.y - bounds.y - crownY(x) * bounds.width) / bounds.height };
}

function surfaceStrips(bounds, clipId) {
  return Array.from({ length: stripCount }, (_, i) => {
    // Extend past the silhouette so wide stickers still reach both sidewalls.
    const unit = 1.4 / stripCount;
    const a = -.20 + i * unit;
    const b = a + unit;
    const x = bounds.x + a * bounds.width;
    const width = unit * bounds.width;
    const sx = (crownX(b) - crownX(a)) / unit;
    const sy = (crownY(b) - crownY(a)) / unit;
    return {
      id: `${clipId}-sticker-strip-${i}`, x, width,
      transform: `matrix(${sx} ${sy} 0 1 ${bounds.x + crownX(a) * bounds.width - sx * x} ${crownY(a) * bounds.width - sy * x})`,
    };
  });
}

function StickerColor({ label, value, onChange, customized = Boolean(value) }) {
  const display = value ?? '#FFFFFF';
  const [draft, setDraft] = useState(display);
  useEffect(() => setDraft(display), [display]);
  return <div className="studio-sticker-position">
    <CreativeColor label={label} value={display} hexValue={draft} colorAriaLabel={label}
      onChange={event => onChange(event.target.value.toUpperCase())}
      onHexChange={event => {
        const next = event.target.value.toUpperCase();
        if (/^#?[0-9A-F]{0,6}$/.test(next)) setDraft(next);
        if (isArtworkColor(next)) onChange(next);
      }} onHexBlur={() => setDraft(display)} />
    {customized && <CreativeAction onClick={() => { setDraft(display); onChange(null); }}>Reset color</CreativeAction>}
  </div>;
}

function StickerTint({ id, color, children }) {
  if (!isArtworkColor(color)) return children;
  return <>
    <filter id={id} colorInterpolationFilters="sRGB">
      <feColorMatrix in="SourceGraphic" type="saturate" values="0" result="luminance" />
      <feFlood floodColor={color} result="tint" />
      <feBlend in="luminance" in2="tint" mode="multiply" result="colored" />
      <feComposite in="colored" in2="SourceAlpha" operator="in" />
    </filter>
    <g filter={`url(#${id})`}>{children}</g>
  </>;
}

function CatalogArtwork({ asset, colors, tint }) {
  if (asset.lettering) return <path d={asset.lettering.path} fill={tint ?? asset.lettering.fill}
    stroke="#22192D" strokeWidth="1.5" strokeLinejoin="round" paintOrder="stroke" />;
  if (asset.tool) return <EmbellishmentArtwork asset={asset} colors={colors} />;
  return <image href={`/decals/${asset.id}.webp`} x="-42" y="-42" width="84" height="84" />;
}

function Sticker({ layer, bounds, editable, onSelect, onChange, strips, clipId, selected, constrainPosition }) {
  const drag = useRef(null);
  const [preview, setPreview] = useState(null);
  const asset = stickerCatalog.get(layer.payload.assetId);
  const { x, y, scaleX, rotation } = { ...layer.transform, ...preview };
  const scale = scaleX * bounds.width / 84;
  const artworkId = `${clipId}-decal-${layer.id}`;
  const centerX = bounds.x + x * bounds.width;
  const radius = scaleX * bounds.width * .71;
  const flipX = layer.payload.flipHorizontal === true ? -1 : 1;
  const flipY = layer.payload.flipVertical === true ? -1 : 1;
  const centerY = bounds.y + y * bounds.height;
  const anchor = asset?.tool && asset.id !== gelAsset.id
    ? `translate(${bounds.x + crownX(x) * bounds.width} ${centerY + crownY(x) * bounds.width})`
    : `translate(${centerX} ${centerY})`;
  const artworkTransform = `${anchor} rotate(${rotation}) scale(${scale * flipX} ${scale * flipY})`;
  const dragPoint = (event, inverse) => {
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse);
    return asset?.id === gelAsset.id
      ? { x: (point.x - bounds.x) / bounds.width, y: (point.y - bounds.y) / bounds.height }
      : surfacePoint(point, bounds);
  };
  const start = event => {
    if (!editable || event.button !== 0 || event.shiftKey || event.ctrlKey || event.metaKey || drag.current) return;
    const node = event.currentTarget;
    const matrix = node.ownerSVGElement.getScreenCTM();
    if (!matrix) return;
    const inverse = matrix.inverse();
    const origin = dragPoint(event, inverse);
    event.stopPropagation();
    event.preventDefault();
    node.closest('[data-testid="nail-slot"]')?.focus({ preventScroll: true });
    node.setPointerCapture(event.pointerId);
    drag.current = { pointer: event.pointerId, inverse, origin, x, y };
    onSelect(layer.id);
  };
  const position = event => {
    const gesture = drag.current;
    const point = dragPoint(event, gesture.inverse);
    const next = {
      x: clampPosition(gesture.x + (point.x - gesture.origin.x)),
      y: clampPosition(gesture.y + (point.y - gesture.origin.y)),
    };
    return constrainPosition ? constrainPosition(layer, next) : next;
  };
  const finish = (event, commit) => {
    if (drag.current?.pointer !== event.pointerId) return;
    event.stopPropagation();
    if (commit) {
      const next = position(event);
      if (next.x !== drag.current.x || next.y !== drag.current.y) onChange(layer.id, next);
    }
    drag.current = null;
    setPreview(null);
  };
  return <g data-sticker-id={layer.id} opacity={layer.opacity}
    filter={selected ? 'drop-shadow(0 0 3px #ff43b6)' : undefined}
    className={editable ? 'studio-sticker-draggable' : undefined}
    data-sticker-transform={artworkTransform}
    data-artwork-selected={selected || undefined}
    pointerEvents={editable ? 'visiblePainted' : 'none'} onPointerDown={start}
    onPointerMove={event => {
      if (drag.current?.pointer !== event.pointerId) return;
      event.stopPropagation();
      setPreview(position(event));
    }}
    onClick={editable ? event => {
      if (!event.shiftKey && !event.ctrlKey && !event.metaKey) {
        event.stopPropagation();
        event.currentTarget.closest('[data-testid="nail-slot"]')?.focus({ preventScroll: true });
        onSelect(layer.id);
      }
    } : undefined}
    onPointerUp={event => finish(event, true)} onPointerCancel={event => finish(event, false)}
    onLostPointerCapture={event => finish(event, false)}>
    {asset?.id === gelAsset.id ? <g transform={artworkTransform}><GelSurface gel={layer.payload.gel}/></g> : asset?.tool ? <>
      {!asset.hardware && !asset.image && !asset.zodiac && asset.tool !== 'gems' && <ellipse transform={anchor} cy={scale * 11} rx={scale * 31} ry={scale * 30}
        fill="#160e20" opacity=".27" pointerEvents="none" />}
      <g transform={artworkTransform} filter={asset.hardware || asset.image || asset.zodiac || asset.tool === 'gems' && !asset.stones
        ? `drop-shadow(${scale * 1.5}px ${scale * 3}px ${scale * 2}px #150e1bb0)`
        : undefined}><CatalogArtwork asset={asset} colors={layer.payload.gemColors} /></g>
    </> : <>
      <defs><g id={artworkId} transform={artworkTransform}>
        <StickerTint id={artworkId + '-tint'} color={asset?.lettering ? null : layer.payload.tint}>
          {asset ? <CatalogArtwork asset={asset} tint={isArtworkColor(layer.payload.tint) ? layer.payload.tint : undefined} /> :
            <image href={layer.payload.src} x="-42" y="-42" width="84" height="84" preserveAspectRatio="xMidYMid meet" />}
        </StickerTint>
      </g></defs>
      {strips.filter(strip => strip.x + strip.width >= centerX - radius && strip.x <= centerX + radius).map(strip =>
        <g key={strip.id} transform={strip.transform} data-sticker-surface-strip="">
          <g clipPath={`url(#${strip.id})`}><use href={`#${artworkId}`} /></g>
        </g>)}
    </>}
  </g>;
}

export function StickerLayer({ layers, clipId, tipClipId, bounds, raised = false, artworkId, ...props }) {
  const visibleLayers = layers?.filter(layer => (stickerTool(layer) !== 'sticker-studio') === raised);
  if (!visibleLayers?.length) return null;
  const strips = raised ? [] : surfaceStrips(bounds, artworkId ? `${clipId}-${artworkId}` : clipId);
  return <g data-sticker-layer="" data-raised-stickers={raised || undefined}>
    <defs>{strips.map(strip => <clipPath key={strip.id} id={strip.id}>
      <rect x={strip.x} y={bounds.y - bounds.height} width={strip.width} height={3 * bounds.height} />
    </clipPath>)}</defs>
    {visibleLayers.map(layer => {
      const tipOnly = layer.payload.target === FRENCH_TIP_TARGET;
      if (tipOnly && !tipClipId) return null;
      return <g key={layer.id} clipPath={tipOnly && raised ? undefined : `url(#${clipId})`}>
        <g clipPath={tipOnly && !raised ? `url(#${tipClipId})` : undefined}>
          <Sticker layer={layer} strips={strips} bounds={bounds} clipId={clipId}
            {...props} selected={props.selectedArtwork === layer.id} editable={props.editable && !layer.locked} />
        </g>
      </g>;
    })}
  </g>;
}
