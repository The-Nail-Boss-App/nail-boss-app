import { readFileSync } from 'fs';
import { join } from 'path';
import { heroCollectionShops, heroCollectionThemes, heroCollectionFoils, heroCollectionCharms } from './HeroShopCollections';
import { marbleBrushApplication } from './marbleBrushGeometry';
import { heroArtistFoilCollections } from './HeroArtistFoils';
import { foilSettings, PrintedFoilPaint, transferFoilApplication } from './TransferFoil';
import { renderToStaticMarkup } from 'react-dom/server';
import { createHeroDesignDocument } from '../hero-design/contracts';
import { HeroLocalStoragePersistenceAdapter } from '../hero-design/persistence';
import { ApplicationMarks, DetailBrushLayer } from './DetailBrush';
import { applicationTracks, MAX_POINTS } from './creativeApplication';
import { brushArtwork, brushReducer, createErase, createStroke, initialBrushHistory, presentLayers } from './brushHistory';
import { eraseTargets } from './brushErase';

// Diagnostic geometry only. The source gesture runs through an empty channel.
const profile = {
  kind: 'fixture.separated', version: 1, name: 'Fixture',
  validSettings: settings => Object.keys(settings).length === 1 && [.1, .2].includes(settings.offset),
  tracks: stroke => [-stroke.settings.offset, stroke.settings.offset].map(offset => ({
    color: stroke.color, width: stroke.width,
    points: stroke.points.map(({ x, y }) => ({ x, y: y + offset })),
  })),
};
const bounds = { x: 0, y: 0, width: 100, height: 200 };
const left = 'left-thumb', right = 'right-index';
const ink = { points: [{ x: .1, y: .5 }, { x: .9, y: .5 }], width: 4, color: '#AA2288', settings: { offset: .1 } };
const stroke = (id, nail = left) => createStroke(nail, ink, id, profile);
const tap = y => ({ points: [{ x: .5, y }], width: 2 });
const records = layers => brushArtwork(layers, [profile])[left];
const hit = (layers, y) => eraseTargets(records(layers), tap(y), bounds, () => true);

test('preview and decoded paint share disjoint tracks, including empty space between them', () => {
  const layer = stroke('original');
  const preview = renderToStaticMarkup(<ApplicationMarks tracks={applicationTracks(profile, ink)} bounds={bounds}/>);
  const committed = renderToStaticMarkup(<DetailBrushLayer strokes={records([layer])} bounds={bounds} clipId="fixture"/>);
  expect(committed).toContain(preview);
  expect(preview).toContain('10,80 90,80');
  expect(preview).toContain('10,120 90,120');
  expect(hit([layer], .41)).toEqual(['original']);
  expect(hit([layer], .5)).toEqual([]);
  expect(brushArtwork([layer])).toEqual({});
});

test('visible tracks respect masks, later ink, nail history and complete Hero save/reopen', async () => {
  const first = stroke('first'), second = stroke('second'), other = stroke('other', right);
  const erase = createErase(left, { ...tap(.4), targets: hit([first], .4) }, 'mask');
  const opaque = { ...first, id: 'future', payload: { ...first.payload, version: 2 } };
  let state = initialBrushHistory([opaque]);
  for (const layer of [first, other, erase, second]) {
    state = brushReducer(state, { type: 'commit', layer, nailId: layer.payload.nailId });
  }
  expect(hit(presentLayers(state), .4)).toEqual(['second']);
  state = brushReducer(state, { type: 'undo', nailId: left });
  expect(hit(presentLayers(state), .4)).toEqual([]);
  expect(hit(presentLayers(state), .6)).toEqual(['first']);
  expect(presentLayers(state)).toContain(other);
  state = brushReducer(state, { type: 'redo', nailId: left });
  const doc = createHeroDesignDocument({ id: 'tracks', name: 'Fixture', shapeId: 'Almond', maskId: 'almond-mask' });
  const adapter = new HeroLocalStoragePersistenceAdapter(localStorage);
  const layers = presentLayers(state);
  await adapter.save({ ...doc, layers });
  const restored = await adapter.load('tracks');
  expect(restored.layers).toEqual([opaque, first, other, erase, second]);
  expect(hit(restored.layers, .4)).toEqual(['second']);
  expect(hit(restored.layers, .5)).toEqual([]);
});

test('invalid samples and over-budget derived geometry cannot create a partial operation', () => {
  for (const bad of [{ ...ink, width: 0 }, { ...ink, points: [{ x: NaN, y: .5 }] },
    { ...ink, points: Array(MAX_POINTS / 2 + 1).fill(ink.points[0]) }]) {
    expect(applicationTracks(profile, bad)).toEqual([]);
    expect(createStroke(left, bad, 'bad', profile)).toBeNull();
  }
  expect(records([{ ...stroke('bad'), payload: { ...stroke('bad').payload, nailId: 'foreign' } }])).toBeUndefined();
});

test('a non-default track offset is captured independently and survives complete save and reopen', async () => {
  const chosen = { ...ink, settings: { offset: .2 } };
  const preview = applicationTracks(profile, chosen);
  expect(preview.map(track => track.points[0].y)).toEqual([.3, .7]);
  const layer = createStroke(left, chosen, 'wide', profile);
  chosen.settings.offset = .1;
  expect(layer.payload.settings).toEqual({ offset: .2 });
  expect(records([layer])[0].tracks).toEqual(preview);
  const doc = createHeroDesignDocument({ id: 'offset', name: 'Fixture', shapeId: 'Almond', maskId: 'almond-mask' });
  const adapter = new HeroLocalStoragePersistenceAdapter(localStorage);
  await adapter.save({ ...doc, layers: [layer] });
  const { layers } = await adapter.load('offset');
  expect(layers).toEqual([layer]);
  expect(records(layers)[0].tracks).toEqual(preview);
  expect(hit(layers, .31)).toEqual(['wide']);
  expect(hit(layers, .4)).toEqual([]);
  expect(hit(layers, .5)).toEqual([]);
  expect(brushArtwork(layers)).toEqual({});
});

test('invalid stored or proposed settings never generate partial paint', () => {
  for (const settings of [undefined, null, [], { offset: .3 }, { offset: Infinity },
    { offset: { nested: .2 } }, { offset: .2, extra: 'x'.repeat(300) }]) {
    const proposed = { ...ink, settings };
    expect(applicationTracks(profile, proposed)).toEqual([]);
    expect(createStroke(left, proposed, 'invalid', profile)).toBeNull();
    const layer = stroke('saved');
    expect(records([{ ...layer, payload: { ...layer.payload, settings } }])).toBeUndefined();
  }
});

test('foil press and swipe use the saved pattern, width, and active nail', async () => {
  const foil = { ...ink, width: 36, settings: { foil: 'opal' } };
  const press = createStroke(left, { ...foil, points: [foil.points[0]] }, 'press', transferFoilApplication);
  const swipe = createStroke(left, foil, 'swipe', transferFoilApplication);
  let state = initialBrushHistory([press]);
  state = brushReducer(state, { type: 'commit', layer: swipe, nailId: left });
  state = brushReducer(state, { type: 'undo', nailId: left });
  expect(presentLayers(state)).toEqual([press]);
  state = brushReducer(state, { type: 'redo', nailId: left });
  const doc = createHeroDesignDocument({ id: 'foil', name: 'Foil', shapeId: 'Almond', maskId: 'almond-mask' });
  const adapter = new HeroLocalStoragePersistenceAdapter(localStorage);
  await adapter.save({ ...doc, layers: presentLayers(state) });
  const { layers } = await adapter.load('foil');
  const artwork = brushArtwork(layers);
  expect(artwork[right]).toBeUndefined();
  expect(artwork[left][1].tracks).toEqual(applicationTracks(transferFoilApplication, foil));
  const markup = renderToStaticMarkup(<DetailBrushLayer strokes={artwork[left]} bounds={bounds} clipId="foil-test" />);
  expect(markup).toContain('fill="url(#foil-test-foil-opal)"');
  expect(markup).toContain('stroke="url(#foil-test-foil-opal)"');
  expect(markup).toContain('clip-path="url(#foil-test)"');
  expect(createStroke(left, { ...foil, settings: { foil: 'unknown' } }, 'invalid', transferFoilApplication)).toBeNull();
});

test('foil opacity is captured per gesture and legacy transfers remain opaque', () => {
  const foil = { ...ink, width: 36, settings: { foil: 'gold', opacity: 35 } };
  const layer = createStroke(left, foil, 'translucent-foil', transferFoilApplication);
  foil.settings.opacity = 70;
  const artwork = brushArtwork([layer])[left];
  expect(artwork[0].tracks[0].opacity).toBe(.35);
  expect(renderToStaticMarkup(<DetailBrushLayer strokes={artwork} bounds={bounds} clipId="foil-opacity" />))
    .toContain('opacity="0.35"');
  expect(applicationTracks(transferFoilApplication, { ...foil, settings: { foil: 'gold' } })[0].opacity).toBe(1);
  expect(applicationTracks(transferFoilApplication, { ...foil, settings: { foil: 'gold', opacity: 101 } })).toEqual([]);
});

test('realistic and archived artist prints remain distinct and survive stroke decoding', () => {
  expect(heroArtistFoilCollections).toHaveLength(5);
  const identifiers = new Set();
  for (const { artistId, options } of heroArtistFoilCollections) {
    const artwork = new Set();
    expect(options).toHaveLength(artistId === 'ki-ki' ? 38 : 37);
    for (const sheet of options) {
      const settings = foilSettings(sheet.value, [], { x: 0, y: 0, scale: 100, opacity: 45 });
      const layer = createStroke(left, { ...ink, settings }, sheet.value, transferFoilApplication);
      const [record] = brushArtwork([JSON.parse(JSON.stringify(layer))])[left];
      expect(record.stroke.settings).toEqual(settings);
      expect(record.tracks[0].opacity).toBe(.45);
      const markup = renderToStaticMarkup(<svg><PrintedFoilPaint id="sample" bounds={bounds} settings={settings} /></svg>);
      expect(markup).toContain(sheet.src || sheet.path);
      identifiers.add(sheet.value);
      artwork.add(markup);
    }
    expect(artwork.size).toBe(options.length);
  }
  expect(identifiers.size).toBe(186);
});

test('every Hero Shop has five packaged pieces per theme in each library', () => {
  expect(heroCollectionShops).toHaveLength(7);
  const slots = new Set();
  for (const collection of [heroCollectionFoils, heroCollectionCharms]) {
    for (const shop of heroCollectionShops) {
      for (const theme of heroCollectionThemes) {
        const assets = collection.filter(asset => asset.shopId === shop.id && asset.theme === theme);
        expect(assets).toHaveLength(5);
        if (theme === 'Animal Print') {
          expect(assets.map(asset => asset.animal)).toEqual(['Deer', 'Zebra', 'Tiger', 'Snake', 'Cheetah']);
        } else if (collection === heroCollectionFoils) {
          expect(assets.filter(asset => asset.overlay)).toHaveLength(2);
        }
        for (const { atlas } of assets) {
          const signature = `${atlas.src}#${atlas.index}`;
          expect(slots.has(signature)).toBe(false);
          slots.add(signature);
        }
      }
    }
  }
  const filenames = new Set([...heroCollectionFoils, ...heroCollectionCharms].map(asset => asset.atlas.src));
  expect(filenames.size).toBe(21);
  for (const filename of filenames) {
    const bytes = readFileSync(join(__dirname, '../../public', filename));
    expect(bytes.toString('ascii', 8, 12)).toBe('WEBP');
  }
});

test('older foil sheets can be recolored and transfers retain their original settings', () => {
  const settings = { x: 0, y: 0, scale: 100, opacity: 100 };
  const pattern = 'classic-houndstooth';
  const original = createStroke(left, { ...ink, settings: foilSettings(pattern, [], settings) }, 'original-print', transferFoilApplication);
  const recolored = createStroke(left, {
    ...ink, settings: foilSettings(pattern, [], { ...settings, ink0: '#eeddee', ink1: '#220066' }),
  }, 'recolored-print', transferFoilApplication);
  const render = layers => renderToStaticMarkup(<svg><DetailBrushLayer strokes={brushArtwork(layers)[left]}
    bounds={bounds} clipId="foil-colors" /></svg>);
  expect(render([original])).toContain('fill="#151515"');
  const updated = render(JSON.parse(JSON.stringify([recolored])));
  expect(updated).toContain('fill="#eeddee"');
  expect(updated).toContain('fill="#220066"');
  expect(updated).toContain('opacity="1"');

  const image = heroArtistFoilCollections.find(collection => collection.artistId === 'ki-ki').options[1];
  const tinted = createStroke(left, { ...ink, settings: foilSettings(image.value, [], { ...settings, tint: '#44ff99' }) },
    'tinted-print', transferFoilApplication);
  expect(render([tinted])).toContain(image.src);
  expect(render([tinted])).toContain('color-interpolation-filters="sRGB"');
  expect(createStroke(left, { ...ink, settings: { ...settings, foil: pattern, ink0: 'invalid' } },
    'invalid-print', transferFoilApplication)).toBeNull();
});

test('image foil spans long nail bounds once in preview and transfer while legacy foils retain their layout', () => {
  const longBounds = { x: 12, y: 20, width: 80, height: 400 };
  const settings = foilSettings('realistic-shoreline-foam', [], { x: 0, y: 0, scale: 100, opacity: 100, coverage: 'single' });
  const render = (selection, guide) => renderToStaticMarkup(<svg>
    <PrintedFoilPaint id="shoreline" bounds={longBounds} settings={selection} guide={guide} />
  </svg>);
  for (const guide of [true, false]) {
    const markup = render(settings, guide);
    expect(markup).toContain('width="80" height="400" viewBox="0 0 80 400" x="12" y="20"');
    expect(markup).toContain('translate(4 155) scale(0.45)');
    expect(markup).not.toContain('xMidYMid slice');
    expect(markup.match(/shoreline-foam\.webp/g)).toHaveLength(1);
  }
  for (const scale of [10, 250]) {
    expect(transferFoilApplication.validSettings({ ...settings, scale })).toBe(true);
  }
  expect(transferFoilApplication.validSettings({ ...settings, scale: 9 })).toBe(false);
  const { continuous, framing, ...legacy } = settings;
  expect(framing).toBe('fit');
  expect(render({ ...legacy, continuous }, false)).toContain('translate(-120 0) scale(2)');
  expect(continuous).toBe(true);
  expect(render(legacy, false)).toContain('width="80" height="100" viewBox="0 0 160 200"');
  expect(render({ ...settings, foil: 'classic-houndstooth' }, false))
    .toContain('width="80" height="100" viewBox="0 0 160 200"');
});

test('repeat coverage holds the tile size as the nail length changes', () => {
  const settings = foilSettings('everyday-ivory-gold-tweed', [], {
    scale: 100, x: 0, y: 0, opacity: 100, coverage: 'repeat',
  });
  expect(transferFoilApplication.validSettings(settings)).toBe(true);
  for (const height of [200, 400]) {
    for (const guide of [true, false]) {
      const markup = renderToStaticMarkup(<svg><PrintedFoilPaint id="tweed"
        bounds={{ x: 0, y: 0, width: 80, height }} settings={settings} guide={guide} /></svg>);
      expect(markup).toContain('width="72" height="90" viewBox="0 0 160 200"');
      expect(markup).toContain('ivory-gold-tweed.webp');
    }
  }
});


test('optional tile coverage holds the texture scale on longer nails', () => {
  const position = { scale: 100, x: 0, y: 0, opacity: 100 };
  const settings = foilSettings('urban-gold-green-kente', [], position);
  expect(settings.coverage).toBe('fit-nail');
  expect(foilSettings('urban-torn-headlines', [], position).coverage).toBe('single');
  expect(foilSettings('urban-gold-green-kente', [], { ...position, coverage: 'single' }).coverage).toBe('single');
  const markupAt = height => renderToStaticMarkup(<svg><PrintedFoilPaint id="kente"
    bounds={{ x: 0, y: 0, width: 80, height }} settings={{ ...settings, coverage: 'full-length' }} /></svg>);
  expect(markupAt(250)).toBe(markupAt(650));
  expect(markupAt(650)).toContain('width="144" height="180" viewBox="0 0 320 400"');
});


test('full nail coverage uses one image, and reducing print scale shrinks it without adding tiles', () => {
  const settings = foilSettings('realistic-tidal-garden', [], { scale: 100, x: 0, y: 0, opacity: 100 });
  expect(settings.coverage).toBe('fit-nail');
  for (const height of [160, 400]) {
    const render = scale => renderToStaticMarkup(<svg><PrintedFoilPaint id="coral"
      bounds={{ x: 12, y: 20, width: 80, height }} settings={{ ...settings, scale }} /></svg>);
    expect(render(100)).toContain(`width="80" height="${height}" preserveAspectRatio="xMidYMid slice"`);
    expect(render(100)).toContain('translate(0 0) scale(1)');
    expect(render(50)).toContain(`translate(20 ${height / 4}) scale(0.5)`);
    expect(render(50).match(/<image /g)).toHaveLength(1);
    expect(render(50)).not.toContain('<use');
  }
});

test('new marble passes break the leaf into clusters while saved first-release passes keep their continuous vein', () => {
  const stroke = {
    color: '#000000', width: 32,
    points: [{ x: .52, y: .15 }, { x: .56, y: .33 }, { x: .43, y: .61 }, { x: .54, y: .86 }],
    settings: { aspect: 4, streak2: '#FCF8F5', streak3: '#47B896', streak4: '#DA829D', metal: '#E9E10C' },
  };
  const original = applicationTracks(marbleBrushApplication, stroke);
  const wet = applicationTracks(marbleBrushApplication, { ...stroke, settings: { ...stroke.settings, wetBlend: true } });
  expect(wet).toHaveLength(5);
  expect(wet[4].widths).toContain(0);
  expect(wet[4].widths.some(width => width > 0)).toBe(true);
  expect(original[4].widths.every(width => width > 0)).toBe(true);
  expect(wet[0].points).not.toEqual(original[0].points);
});
