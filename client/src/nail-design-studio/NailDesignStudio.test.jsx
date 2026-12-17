import legacyDiagonal from './__fixtures__/negative-space-pre-415.json';
import { heroArtistFoilCollections } from './HeroArtistFoils';
import { foilHolidays } from './HeroShopSeasonalFoils';
import { bloomingGelApplication } from './BloomingGel';
import { createStroke } from './brushHistory';
import { airbrushTravelDabs } from './Airbrush';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import NailDesignStudio, { canScrollInWheelDirection, creamHeroSurfaceResponse, glitterHeroSurfaceResponse, initialNailDeskHeroState, jellyHeroSurfaceResponse, matteHeroSurfaceResponse, stageLightingOpacity, surfaceMaterialFinish } from './NailDesignStudio';
import { colorBlockEffect, heroEffectForPolish, normalizePersistedAuraEffect, normalizePolishForFinish } from './polishFinish';
import { GLITTER_REFERENCE_BOUNDS, glitterParticleField, MATERIAL_PROFILES, materialProfile } from './MaterialRenderer';
import { createHeroDesignDocument, createMarbleVeinModel } from '../hero-design/index.ts';
import { loadFrenchTips } from './FrenchTip';
import { normalizeMarbleSetCoordination, projectSharedFlowStream } from './marbleSetCoordination';

jest.mock('./deskPaint', () => ({ waitForDeskPaint: async () => {} }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let container;
let root;
const click = async (element) => act(async () => element.dispatchEvent(new MouseEvent('click', { bubbles: true })));
const effectButton = name => container.querySelector(`[aria-label="Effect"] button[value="${name}"]`);
// Retain regression coverage of the shelved editor without exposing it in production.
jest.mock('../config/features', () => {
  const actual = jest.requireActual('../config/features');
  return { ...actual, features: { ...actual.features, marbleEffect: { ...actual.features.marbleEffect } } };
});
const marbleSwitch = require('../config/features').features.marbleEffect;
afterEach(() => { marbleSwitch.enabled = false; });
const chooseEffect = async name => {
  if (name === 'Marble' && !marbleSwitch.enabled) {
    marbleSwitch.enabled = true;
    await act(async () => root.render(<NailDesignStudio />));
  }
  await click(effectButton(name));
};
const keyDown = async (element, key) => act(async () => element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })));
const type = async (input, value) => act(async () => {
  Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(input, value);
  input.dispatchEvent(new Event(input.type === 'color' ? 'change' : 'input', { bubbles: true }));
});
const editHex = async (container, value) => {
  const input = container.querySelector('input[aria-label="Base Color HEX"]');
  await type(input, value);
  await act(async () => input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })));
};

describe('DS-03 Polish Studio repair', () => {
  beforeEach(async () => {
    window.localStorage.removeItem('anitaset.designStudio.polishRack.v2');
    window.localStorage.removeItem('anitaset.hero-design.v1:nail-desk-hero');
    container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
  });

  it('browses 36 items per lettering bundle and reopens independently transformed characters', async () => {
    const button = name => [...container.querySelectorAll('button')].find(item => item.textContent === name);
    await click(container.querySelector('#nail-tool-sticker-studio'));
    await click(button('Lettering'));
    const bundle = container.querySelector('[aria-label="Sticker Studio"] select');
    expect([...bundle.options].map(option => option.textContent)).toEqual([
      'Old English', 'Playful Fairytale Script', 'Varsity Block', 'Bold Rounded', 'Luxury Serif',
    ]);
    for (const option of bundle.options) {
      await act(async () => { bundle.value = option.value; bundle.dispatchEvent(new Event('change', { bubbles: true })); });
      expect([...container.querySelectorAll('.studio-sticker-tray button span')].map(item => item.textContent).join(''))
        .toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789');
    }
    await type(container.querySelector('[aria-label="Color for new stickers HEX"]'), '#3467AB');
    await click(container.querySelector('[aria-label="Add Luxury Serif 7"]'));
    await type(container.querySelector('[aria-label="Sticker horizontal position"]'), '72');
    await type(container.querySelector('[aria-label="Sticker size"]'), '39');
    await type(container.querySelector('[aria-label="Sticker rotation"]'), '35');
    await act(async () => { bundle.value = 'unifrakturmaguntia'; bundle.dispatchEvent(new Event('change', { bubbles: true })); });
    await click(container.querySelector('[aria-label="Add Old English A"]'));
    await type(container.querySelector('[aria-label="Sticker color HEX"]'), '#B3285F');
    const artwork = () => [...container.querySelectorAll('[data-sticker-id]')].map(item =>
      [item.dataset.stickerId, item.dataset.stickerTransform, item.querySelector('defs path')?.getAttribute('d'),
        item.querySelector('defs path')?.getAttribute('fill')]);
    const placed = artwork();
    expect(placed).toHaveLength(2);
    expect(placed[0][1]).toContain('rotate(35)');
    expect(placed.every(item => item[2]?.startsWith('M'))).toBe(true);
    expect(placed.map(item => item[3])).toEqual(['#3467AB', '#B3285F']);
    await click(container.querySelector('[aria-label="Save Design"]'));
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
    expect(artwork()).toEqual(placed);
  });

  it('edits a decal independently, duplicates it, and restores the flipped artwork and order after saving', async () => {
    const button = label => [...container.querySelectorAll('button')].find(item => item.textContent === label);
    const decals = () => [...container.querySelectorAll('[data-sticker-id]')];
    await click(container.querySelector('#nail-tool-sticker-studio'));
    await click(container.querySelector('[aria-label="Add Painted Double Hearts"]'));
    const original = decals()[0];
    const initialTransform = original.dataset.stickerTransform;
    expect(button('Bring Forward').disabled).toBe(true);
    expect(button('Send Backward').disabled).toBe(true);

    await click(button('Flip Horizontal'));
    expect(original.dataset.stickerTransform).toMatch(/scale\(-[\d.]+ [\d.]+\)$/);
    await click(button('Flip Vertical'));
    expect(original.dataset.stickerTransform).toMatch(/scale\(-[\d.]+ -[\d.]+\)$/);
    await type(container.querySelector('input[aria-label="Sticker opacity"]'), '42');
    expect(original.getAttribute('opacity')).toBe('0.42');
    await click(button('Duplicate'));
    const copy = decals()[1];
    expect(copy.dataset.stickerId).not.toBe(original.dataset.stickerId);
    expect(copy.dataset.stickerTransform).not.toBe(original.dataset.stickerTransform);
    expect(copy.getAttribute('opacity')).toBe('0.42');
    await click(button('Flip Horizontal'));
    expect(copy.dataset.stickerTransform).toMatch(/scale\([\d.]+ -[\d.]+\)$/);
    expect(original.dataset.stickerTransform).toMatch(/scale\(-[\d.]+ -[\d.]+\)$/);
    expect(original.dataset.stickerTransform.split(' scale')[0]).toBe(initialTransform.split(' scale')[0]);

    await click(button('Send Backward'));
    expect(decals()).toEqual([copy, original]);
    await click(button('Bring Forward'));
    expect(decals()).toEqual([original, copy]);
    await click(button('Send Backward'));
    const appearance = () => decals().map(decal => [
      decal.dataset.stickerId, decal.dataset.stickerTransform, decal.getAttribute('opacity'),
    ]);
    const savedAppearance = appearance();
    await click(button('Save Design'));
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
    expect(appearance()).toEqual(savedAppearance);
  });

  it('drags an emerald directly on a different nail without opening Layers', async () => {
    await click(container.querySelector('input[value="full"]'));
    const slots = container.querySelectorAll('[data-testid="nail-slot"]');
    await click(slots[1]);
    await click(container.querySelector('#nail-tool-gems'));
    await click(container.querySelector('[aria-label="Add Emerald-Cut Gem"]'));
    await click(slots[0]);
    await click(container.querySelector('#nail-tool-polish'));
    const emerald = slots[1].querySelector('[data-sticker-id]');
    expect(emerald.classList.contains('studio-sticker-draggable')).toBe(true);
    const initial = emerald.dataset.stickerTransform;
    const originalPoint = globalThis.DOMPoint;
    globalThis.DOMPoint = class {
      constructor(x, y) { this.x = x; this.y = y; }
      matrixTransform() { return this; }
    };
    emerald.ownerSVGElement.getScreenCTM = () => ({ inverse: () => ({}) });
    emerald.setPointerCapture = jest.fn();
    const pointer = (type, x) => {
      const event = new MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: 100 });
      Object.defineProperty(event, 'pointerId', { value: 9 });
      return act(async () => emerald.dispatchEvent(event));
    };
    try {
      await pointer('pointerdown', 100);
      await pointer('pointermove', 112);
      await pointer('pointerup', 112);
    } finally {
      globalThis.DOMPoint = originalPoint;
    }
    expect(emerald.dataset.stickerTransform).not.toBe(initial);
    expect(emerald.dataset.artworkSelected).toBe('true');
    expect(slots[1].dataset.active).toBe('true');
    expect(container.querySelector('[aria-label="Nail Layers"]')).toBeNull();
  });

  it('manages only the selected nail artwork from Design Properties', async () => {
    await click(container.querySelector('input[value="full"]'));
    const slots = container.querySelectorAll('[data-testid="nail-slot"]');
    await click(slots[1]);
    await click(container.querySelector('#nail-tool-gems'));
    await click(container.querySelector('[aria-label="Add Emerald-Cut Gem"]'));
    await click(container.querySelector('[aria-label="Add Clear Round Rhinestone"]'));
    const properties = container.querySelector('#design-properties-panel');
    const button = name => [...properties.querySelectorAll('button')].find(item => item.textContent === name);
    const layers = () => properties.querySelector('[aria-label="Nail Layers"]');
    await click(button('Manage Layers'));
    expect(properties.querySelector('h3').textContent).toBe('Left Index');
    expect(layers().querySelectorAll('li')).toHaveLength(2);
    await click(layers().querySelector('li button'));
    await click(button('Move Down'));
    await click(button('Delete Layer'));
    expect(layers().querySelectorAll('li')).toHaveLength(1);
    await click(slots[0]);
    expect(properties.querySelector('h3').textContent).toBe('Left Thumb');
    expect(layers().querySelectorAll('li')).toHaveLength(0);
    await click(slots[1]);
    expect(layers().querySelectorAll('li')).toHaveLength(1);
  });

  it('copies and pastes mixed-color rhinestones across nails with undo and redo', async () => {
    const previousPoint = window.DOMPoint;
    window.DOMPoint = class {
      constructor(x, y) { Object.assign(this, { x, y }); }
      matrixTransform() { return this; }
    };
    const button = name => [...container.querySelectorAll('button')].find(item => item.textContent === name);
    try {
      await click(container.querySelector('#nail-tool-gems'));
      await click(button('Rhinestone Brush'));
      await click(button('Add Stone'));
      await click(button('Mixed Colors'));
      const hit = container.querySelector('.studio-detail-brush-hit');
      hit.setPointerCapture = () => {};
      hit.getScreenCTM = () => ({ inverse: () => ({}) });
      for (const [type, y] of [['pointerdown', 120], ['pointermove', 174], ['pointerup', 220]]) {
        const event = new MouseEvent(type, { bubbles: true, clientX: 100, clientY: y });
        Object.defineProperties(event, { isPrimary: { value: true }, pointerId: { value: 1 } });
        await act(async () => hit.dispatchEvent(event));
      }
      const stroke = () => container.querySelector('[data-rhinestone-stroke]');
      const colors = () => [...new Set([...stroke().querySelectorAll('[data-gem-center]')].map(stone => stone.dataset.gemCenter))];
      const original = colors();
      expect(original).toEqual(['#DCEAFF', '#EDB750']);
      expect(button('Paste Nail').disabled).toBe(true);
      await click(button('Copy Nail'));
      expect(button('Paste Nail').disabled).toBe(false);
      const active = container.querySelector('[aria-label="Active nail"]');
      await act(async () => {
        active.value = '1';
        active.dispatchEvent(new Event('change', { bubbles: true }));
      });
      expect(stroke()).toBeNull();
      await click(button('Paste Nail'));
      expect(colors()).toEqual(original);
      await click(container.querySelector('[aria-label="Undo"]'));
      expect(stroke()).toBeNull();
      await click(container.querySelector('[aria-label="Redo"]'));
      expect(colors()).toEqual(original);
    } finally {
      window.DOMPoint = previousPoint;
    }
  });

  it('gives Chain Pen pointer ownership over existing raised charms until editing resumes', async () => {
    const button = name => [...container.querySelectorAll('button')].find(item => item.textContent === name);
    await click(container.querySelector('#nail-tool-charm-studio'));
    await click(container.querySelector('[aria-label="Add Gold Hoop"]'));
    const piece = () => container.querySelector('[data-sticker-id]');
    const transform = piece().getAttribute('data-sticker-transform');
    await click(container.querySelector('#nail-tool-brush'));
    await click(button('Chain Pen'));
    expect(piece().getAttribute('pointer-events')).toBe('none');
    expect(container.querySelector('.studio-detail-brush-hit')).toBeTruthy();
    expect(piece().getAttribute('data-sticker-transform')).toBe(transform);
    await click(container.querySelector('#nail-tool-charm-studio'));
    expect(piece().getAttribute('pointer-events')).toBe('visiblePainted');
  });

  it('browses charms and restores a zodiac finish and sculpted charm after saving', async () => {
    await click(container.querySelector('#nail-tool-charm-studio'));
    const panel = container.querySelector('[aria-label="Charm Studio"]');
    const tiles = () => panel.querySelectorAll('.studio-sticker-tray button');
    const add = name => click(panel.querySelector(`[aria-label="Add ${name}"]`));
    const change = (select, value) => act(async () => {
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(tiles()).toHaveLength(246);
    await click([...panel.querySelectorAll('button')].find(b => b.textContent === 'Studs, Rivets & Hoops'));
    expect(tiles()).toHaveLength(7);
    const collection = panel.querySelector('select[aria-label="Charm collection"]');
    await change(collection, 'Antique Gothic');
    expect(tiles()).toHaveLength(15);
    await change(collection, 'Soft Sculpture');
    expect(tiles()).toHaveLength(10);
    await add('Axolotl');
    await change(collection, '');
    const search = panel.querySelector('input[type="search"]');
    await type(search, 'zodiac scorpio');
    expect(tiles()).toHaveLength(1);
    await add('Scorpio');
    const properties = container.querySelector('#design-properties-panel');
    const metal = [...properties.querySelectorAll('select')].find(select => select.value === '#d6a14c');
    expect(panel.querySelector('[aria-label="Piece size"]')).toBeNull();
    expect(properties.querySelector('[aria-label="Piece size"]')).not.toBeNull();
    await change(metal, '#bbc5d2');

    const placed = () => [...container.querySelectorAll('[data-sticker-id]')];
    expect(placed()[0].querySelector('image').getAttribute('href')).toBe('/charms/axolotl.webp');
    expect(placed()[1].querySelector('stop[offset=".47"]').getAttribute('stop-color')).toBe('#bbc5d2');
    await click([...container.querySelectorAll('button')].find(item => item.textContent === 'Save Design'));
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
    expect(placed()).toHaveLength(2);
    expect(placed()[0].querySelector('image').getAttribute('href')).toBe('/charms/axolotl.webp');
    expect(placed()[1].querySelector('stop[offset=".47"]').getAttribute('stop-color')).toBe('#bbc5d2');
  });

  it('filters Hero Shop charms and foils and reopens both artworks', async () => {
    const change = (label, value) => act(async () => {
      const field = container.querySelector(`select[aria-label="${label}"]`);
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const button = label => [...container.querySelectorAll('button')].find(item => item.textContent === label);
    await click(container.querySelector('#nail-tool-charm-studio'));
    await change('Charm shop', 'nails-by-meka');
    await change('Charm collection', 'Animal Print');
    expect(container.querySelectorAll('.studio-sticker-tray button')).toHaveLength(5);
    await type(container.querySelector('[aria-label="Search charms"]'), 'meka deer');
    await click(container.querySelector('[aria-label="Add Latte Fawn"]'));
    const charmArt = () => container.querySelector('[data-sticker-id] [data-hero-shop-artwork]');
    expect(charmArt()?.getAttribute('data-hero-shop-artwork')).toBe('20');
    expect(charmArt()?.querySelector('image').getAttribute('href')).toContain('nails-by-meka-charm.webp');

    await click(container.querySelector('#nail-tool-transfer-foils'));
    await click(button('Hero Shops'));
    await change('Foil shop', 'nail-haven');
    await change('Foil theme', 'Butterflies');
    expect(container.querySelectorAll('.studio-foil-card')).toHaveLength(5);
    await change('Foil finish', 'overlay');
    expect(container.querySelectorAll('.studio-foil-card')).toHaveLength(2);
    await click([...container.querySelectorAll('.studio-foil-card')].find(card => card.textContent.includes('Sunstone Glasswing')));
    await click(button('Apply Foil to Nail'));
    const foilArt = () => container.querySelector('[data-printed-transfer] [data-hero-shop-artwork]');
    expect(foilArt()?.closest('pattern').dataset.foilCoverage).toBe('single');
    expect(foilArt()?.querySelector('image').getAttribute('href')).toContain('nail-haven-foil-overlay.webp');

    await click(container.querySelector('[aria-label="Save Design"]'));
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
    expect(charmArt()?.querySelector('image').getAttribute('href')).toContain('nails-by-meka-charm.webp');
    expect(foilArt()?.querySelector('image').getAttribute('href')).toContain('nail-haven-foil-overlay.webp');
  });

  it('deletes selected artwork using either key, preserves text editing and supports undo', async () => {
    await click(container.querySelector('#nail-tool-charm-studio'));
    await click(container.querySelector('[aria-label="Add Gold Crescent Charm"]'));
    const pieces = () => container.querySelectorAll('[data-sticker-id]');
    const search = container.querySelector('[aria-label="Search charms"]');
    await keyDown(search, 'Backspace');
    expect(pieces()).toHaveLength(1);
    await keyDown(document.body, 'Delete');
    expect(pieces()).toHaveLength(0);
    await click(container.querySelector('[aria-label="Undo"]'));
    expect(pieces()).toHaveLength(1);
    await click(pieces()[0]);
    await keyDown(document.activeElement, 'Backspace');
    expect(pieces()).toHaveLength(0);
  });

  it('browses cuts and places an editable crystal formation as one saved layer', async () => {
    await click(container.querySelector('#nail-tool-gems'));
    const panel = container.querySelector('[aria-label="Gems & Rhinestones"]');
    const tiles = () => panel.querySelectorAll('.studio-sticker-tray button');
    const button = text => [...container.querySelectorAll('button')].find(item => item.textContent === text);
    expect(tiles()).toHaveLength(16);
    await click(panel.querySelector('[aria-label="Add Marquise"]'));
    await click(button('Gem Clusters'));
    expect(tiles()).toHaveLength(8);
    await click(panel.querySelector('[aria-label="Add Cuticle Fan"]'));
    const layers = () => [...container.querySelectorAll('[data-sticker-id]')];
    expect(layers()).toHaveLength(2);
    expect(layers()[1].querySelectorAll('image')).toHaveLength(10);
    await type(panel.querySelector('[aria-label="Gem Colors"] input'), '#f22870');
    expect(layers()[1].querySelector('[data-gem-center]').dataset.gemCenter).toBe('#f22870');
    await click(button('Duplicate'));
    expect(layers()).toHaveLength(3);
    await click(button('Save Design'));
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
    expect(layers()).toHaveLength(3);
    expect(layers()[2].querySelector('[data-gem-center]').dataset.gemCenter).toBe('#f22870');
  });

  it('places and edits raised embellishments with independent flips and per-nail history', async () => {
    const button = label => [...container.querySelectorAll('button')].find(item => item.textContent === label);
    const add = name => click(container.querySelector(`[aria-label="Add ${name}"]`));
    const pieces = () => [...container.querySelectorAll('[data-sticker-id]')];
    const undo = () => click(container.querySelector('[aria-label="Undo"]'));
    const redo = () => click(container.querySelector('[aria-label="Redo"]'));

    await click(container.querySelector('[aria-label="Collapse creative tools panel"]'));
    expect(container.querySelector('#creative-tools-panel')).toBeNull();
    await click(container.querySelector('#nail-tool-gems'));
    expect(container.textContent).toContain('Add a gem or rhinestone to choose its colors.');
    await add('Clear Round Rhinestone');
    await add('Emerald-Cut Gem');
    await type(container.querySelector('[aria-label="Gem Colors"] label:first-of-type input'), '#d62b88');
    await type(container.querySelector('[aria-label="Gem Colors"] label:nth-of-type(2) input'), '#04b1e6');
    expect(pieces()[1].innerHTML).toMatch(/#d62b88/i);
    expect(pieces()[1].innerHTML).toMatch(/#04b1e6/i);
    expect(pieces()[0].innerHTML).not.toMatch(/#d62b88|#04b1e6/i);
    await click(container.querySelector('#nail-tool-charm-studio'));
    await add('Gold Crescent Charm');
    expect(pieces()).toHaveLength(3);
    expect(container.querySelector('[data-sticker-surface-strip]')).toBeNull();

    const charm = pieces()[2];
    await type(container.querySelector('[aria-label="Piece size"]'), '40');
    await type(container.querySelector('[aria-label="Piece rotation"]'), '45');
    const initialTransform = charm.dataset.stickerTransform;
    await click(button('Flip Horizontal'));
    const horizontal = charm.dataset.stickerTransform;
    expect(horizontal).toMatch(/scale\(-[\d.]+ [\d.]+\)$/);
    await click(button('Flip Vertical'));
    const both = charm.dataset.stickerTransform;
    expect(both).toMatch(/scale\(-[\d.]+ -[\d.]+\)$/);
    expect(both.split(' scale')[0]).toBe(initialTransform.split(' scale')[0]);

    await undo();
    expect(charm.dataset.stickerTransform).toBe(horizontal);
    await redo();
    expect(charm.dataset.stickerTransform).toBe(both);
    await click(button('Remove piece'));
    expect(pieces()).toHaveLength(2);
    await undo();
    expect(pieces()[2].dataset.stickerTransform).toBe(both);

    await click(container.querySelector('input[value="full"]'));
    const nails = container.querySelectorAll('[data-testid="nail-slot"]');
    await click(nails[1]);
    expect(container.querySelector('[aria-label="Undo"]').disabled).toBe(true);
    await add('Gold Crescent Charm');
    expect(nails[1].querySelectorAll('[data-sticker-id]')).toHaveLength(1);
    await undo();
    expect(nails[1].querySelector('[data-sticker-id]')).toBeNull();
    expect(nails[0].querySelectorAll('[data-sticker-id]')).toHaveLength(3);
    await click(nails[0]);

    const transforms = pieces().map(piece => piece.dataset.stickerTransform);
    await click(button('Save Design'));
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
    expect(pieces().map(piece => piece.dataset.stickerTransform)).toEqual(transforms);
    expect(pieces()[1].innerHTML).toMatch(/#d62b88/i);
    expect(pieces()[1].innerHTML).toMatch(/#04b1e6/i);
    await click(container.querySelector('#nail-tool-gems'));
    const controls = container.querySelector('[aria-label="Gem Colors"]');
    expect(controls.querySelector('label:first-of-type input').value).toBe('#d62b88');
    expect(controls.querySelector('label:nth-of-type(2) input').value).toBe('#04b1e6');
    expect(controls.compareDocumentPosition(container.querySelector('.studio-sticker-tray'))
      & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('paints separate polish layers without covering the base nail', async () => {
    await click(container.querySelector('#nail-tool-polish'));
    await click([...container.querySelectorAll('button')].find(button => button.textContent === 'Polish Brush'));
    const nail = container.querySelector('[data-testid="stage-nail"]');
    const base = nail.dataset.renderColor;
    const hit = nail.querySelector('.studio-detail-brush-hit');
    const color = container.querySelector('[aria-label="Polish Brush controls"] input[type="color"]');
    const originalPoint = window.DOMPoint;
    window.DOMPoint = class {
      constructor(x, y) { Object.assign(this, { x, y }); }
      matrixTransform() { return this; }
    };
    hit.getScreenCTM = () => ({ inverse: () => ({}) });
    hit.setPointerCapture = () => {};
    const pointer = (type, x, y) => {
      const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y });
      Object.defineProperties(event, { isPrimary: { value: true }, pointerId: { value: 1 } });
      return act(async () => hit.dispatchEvent(event));
    };
    try {
      await type(color, '#ff0000');
      expect(nail.dataset.renderColor).toBe(base);
      await pointer('pointermove', 110, 110);
      const cursor = () => nail.querySelector('[data-polish-brush-cursor] circle');
      const originalRadius = Number(cursor().getAttribute('r'));
      await type(container.querySelector('[aria-label="Polish Brush controls"] input[type="range"]'), '32');
      expect(Number(cursor().getAttribute('r'))).toBeCloseTo(originalRadius * 2);
      await pointer('pointerdown', 110, 110);
      await pointer('pointermove', 120, 150);
      expect(Number(cursor().getAttribute('r')) * 2)
        .toBeCloseTo(Number(nail.querySelector('[data-brush-preview] polyline').getAttribute('stroke-width')));
      await pointer('pointerup', 120, 150);
      await type(color, '#0000ff');
      await pointer('pointerdown', 115, 110);
      await pointer('pointerup', 130, 150);
    } finally {
      window.DOMPoint = originalPoint;
    }
    expect(nail.dataset.renderColor).toBe(base);
    expect([...nail.querySelectorAll('[data-brush-marks] polyline')].map(mark => mark.getAttribute('stroke')))
      .toEqual(['#FF0000', '#0000FF']);
    await click([...container.querySelectorAll('button')].find(button => button.textContent === 'Manage Layers'));
    const panel = container.querySelector('[aria-label="Nail Layers"]');
    expect(panel.textContent).toContain('Polish #FF0000');
    expect(panel.textContent).toContain('Polish #0000FF');
  });

  it('rub-applies chrome without changing the base and restores the silver stroke after saving', async () => {
    const previousPoint = window.DOMPoint;
    window.DOMPoint = class {
      constructor(x, y) { Object.assign(this, { x, y }); }
      matrixTransform() { return this; }
    };
    try {
      await click(container.querySelector('#nail-tool-effects'));
      await chooseEffect('Chrome');
      const nail = container.querySelector('[data-testid="stage-nail"]');
      const hit = nail.querySelector('.studio-detail-brush-hit');
      const marks = () => container.querySelectorAll('[data-brush-marks] polyline');
      expect(marks()).toHaveLength(0);
      expect(nail.querySelector('[data-design-layer="polish"]')).toBeNull();

      hit.getScreenCTM = () => ({ inverse: () => ({}) });
      hit.setPointerCapture = () => {};
      const gesture = async (type, x, y) => {
        const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y });
        Object.defineProperties(event, { isPrimary: { value: true }, pointerId: { value: 1 } });
        await act(async () => hit.dispatchEvent(event));
      };
      await gesture('pointerdown', 110, 110);
      await gesture('pointermove', 120, 150);
      const reflectedStroke = 'url(#hero-effect-mask-0-silver-chrome)';
      expect(nail.querySelector('[data-brush-preview] polyline').getAttribute('stroke')).toBe(reflectedStroke);
      expect(marks()).toHaveLength(0);
      await gesture('pointerup', 120, 150);
      expect(nail.querySelector('[data-brush-preview]')).toBeNull();
      expect(marks()[0].getAttribute('stroke')).toBe(reflectedStroke);
      expect(nail.querySelector('pattern[id="hero-effect-mask-0-silver-chrome"]')).toBeTruthy();
      await click(container.querySelector('button[aria-label="Undo"]'));
      expect(marks()).toHaveLength(0);
      await click(container.querySelector('button[aria-label="Redo"]'));
      expect(marks()).toHaveLength(1);
      await type(container.querySelector('[aria-label="Chrome controls"] input[type="color"]'), '#d62b88');
      expect(nail.querySelector('[id="hero-effect-mask-0-silver-chrome-walls"]').innerHTML).toMatch(/#d62b88/i);
      expect(marks()).toHaveLength(1);
      await click(container.querySelector('button[aria-label="Save Design"]'));
      await act(async () => root.unmount());
      root = createRoot(container);
      await act(async () => root.render(<NailDesignStudio />));
      expect(marks()[0].getAttribute('stroke')).toBe(reflectedStroke);
      expect(container.querySelector('[id="hero-effect-mask-0-silver-chrome-walls"]').innerHTML).toMatch(/#d62b88/i);
    } finally {
      window.DOMPoint = previousPoint;
    }
  });

  it('creates a foil in Sticker Studio and transfers the positioned print onto one nail', async () => {
    const previousPoint = window.DOMPoint;
    window.DOMPoint = class {
      constructor(x, y) { Object.assign(this, { x, y }); }
      matrixTransform() { return this; }
    };
    try {
      await click(container.querySelector('#nail-tool-sticker-studio'));
      const button = label => [...container.querySelectorAll('button')].find(item => item.textContent === label);
      await click(button('Create a Floral Foil'));
      const slider = container.querySelector('[aria-label="Foil Print Scale"]');
      await type(slider, '120');
      await click(button('Save as Transfer Foil'));
      expect(container.querySelector('#nail-tool-transfer-foils').getAttribute('aria-selected')).toBe('true');
      expect(container.querySelector('[aria-label="Full foil sheet"]')).toBeTruthy();
      const nail = container.querySelector('[data-testid="stage-nail"]');
      const hit = nail.querySelector('.studio-detail-brush-hit');
      hit.getScreenCTM = () => ({ inverse: () => ({}) });
      hit.setPointerCapture = () => {};
      const pointer = async (eventType, x, y) => {
        const event = new MouseEvent(eventType, { bubbles: true, clientX: x, clientY: y });
        Object.defineProperties(event, { isPrimary: { value: true }, pointerId: { value: 1 } });
        await act(async () => hit.dispatchEvent(event));
      };
      expect(nail.querySelector('[id$="-foil-guide"]')).toBeTruthy();
      await pointer('pointerdown', 108, 100);
      await pointer('pointermove', 124, 112);
      expect(nail.querySelector('[data-brush-preview] [data-printed-transfer] polyline')).toBeTruthy();
      await pointer('pointerup', 124, 112);
      const mark = () => container.querySelector('[data-brush-marks] [data-printed-transfer] polyline');
      const paint = mark().getAttribute('stroke');
      await click(container.querySelector('[aria-label="Undo"]'));
      expect(mark()).toBeNull();
      await click(container.querySelector('[aria-label="Redo"]'));
      expect(mark().getAttribute('stroke')).toBe(paint);
      await click(container.querySelector('[aria-label="Save Design"]'));
      await act(async () => root.unmount());
      root = createRoot(container);
      await act(async () => root.render(<NailDesignStudio />));
      expect(mark().getAttribute('stroke')).toBe(paint);
    } finally {
      window.DOMPoint = previousPoint;
      localStorage.removeItem('anitaset.custom-foils.v1');
    }
  });

  it('finds seasonal Hero Shop foils and applies distinct tiled and untiled layers to nail and tip', async () => {
    const button = name => [...container.querySelectorAll('button')].find(item => item.textContent === name);
    expect(heroArtistFoilCollections).toHaveLength(5);
    for (const { options } of heroArtistFoilCollections) {
      expect(options.filter(item => item.realisticReplacement && item.collection === 'Hero Shop Signature')).toHaveLength(5);
      for (const [holiday] of foilHolidays) expect(options.filter(item => item.realisticReplacement && item.holiday === holiday)).toHaveLength(1);
      expect(new Set(options.map(item => item.value)).size).toBe(options.length);
    }
    await click(container.querySelector('#nail-tool-technique'));
    await click(button('+ Add French Tip'));
    await click(container.querySelector('#nail-tool-transfer-foils'));
    await click(button('Hero Shops'));
    await type(container.querySelector('[aria-label="Search foils"]'), 'velvet petal christmas');
    const cards = [...container.querySelectorAll('.studio-foil-card')];
    expect(cards.map(card => card.textContent)).toEqual(['Sugarplum RibbonsVelvet Petal Studio']);
    expect(cards[0].querySelector('image').getAttribute('href')).toBe('/assets/hero-shop-prints/lani-petal/5.webp');
    await click(cards[0]);
    await click(button('Tile'));
    await click(button('Apply Foil to Nail'));
    const applied = () => [...container.querySelectorAll('[data-brush-marks] [data-printed-transfer]')];
    expect(applied()).toHaveLength(1);
    expect(applied()[0].querySelector('pattern').dataset.foilCoverage).toBe('full-length');
    await click(button('Single Print'));
    const target = container.querySelector('[aria-label="Artwork application target"]');
    await act(async () => { target.value = 'french-tip'; target.dispatchEvent(new Event('change', { bubbles: true })); });
    await click(button('Apply Foil to Tip'));
    expect(applied()).toHaveLength(2);
    expect(applied()[1].querySelector('pattern').dataset.foilCoverage).toBe('single');
    expect(applied()[1].closest('[clip-path]').getAttribute('clip-path')).toContain('hero-artwork-tip');
  });

  it('moves foil over a gem and preserves visual order through undo, redo and reopening', async () => {
    const button = name => [...container.querySelectorAll('button')].find(item => item.textContent === name);
    const nail = () => container.querySelector('[data-testid="stage-nail"]');
    const foilIsAboveGem = () => Boolean(nail().querySelector('[data-sticker-id]')
      .compareDocumentPosition(nail().querySelector('[data-printed-transfer]')) & Node.DOCUMENT_POSITION_FOLLOWING);
    await click(container.querySelector('#nail-tool-gems'));
    await click(container.querySelector('[aria-label="Add Emerald-Cut Gem"]'));
    await click(container.querySelector('#nail-tool-transfer-foils'));
    await click(button('Opal Smoke'));
    await click(button('Apply Foil to Nail'));
    expect(foilIsAboveGem()).toBe(false);
    await click(button('Manage Layers'));
    expect(container.querySelector('[aria-label="Transfer Foils controls"]')).toBeNull();
    expect(nail().querySelector('.studio-detail-brush-hit')).toBeNull();
    await click([...container.querySelectorAll('[aria-label="Nail Layers"] li button')]
      .find(item => item.textContent.startsWith('Transfer Foils')));
    await click(button('Move Up'));
    expect(foilIsAboveGem()).toBe(true);
    await click(container.querySelector('[aria-label="Undo"]'));
    expect(foilIsAboveGem()).toBe(false);
    await click(container.querySelector('[aria-label="Redo"]'));
    expect(foilIsAboveGem()).toBe(true);
    await click(container.querySelector('button[aria-label="Save Design"], button[aria-label="Save Changes"]'));
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
    expect(foilIsAboveGem()).toBe(true);
  });

  it('manages French Tip visibility and deletion from the active nail layer list', async () => {
    const button = name => [...container.querySelectorAll('button')].find(item => item.textContent === name);
    const layer = () => container.querySelector('[aria-label="Nail Layers"] li button');
    const tip = () => container.querySelector('[data-design-layer="french-tip"]');
    await click(container.querySelector('#nail-tool-technique'));
    await click(button('+ Add French Tip'));
    await click(button('Manage Layers'));
    expect(layer().textContent).toBe('French Tip');
    await click(layer());
    await click(button('Hide Layer'));
    expect(tip()).toBeNull();
    await click(container.querySelector('[aria-label="Save Design"]'));
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
    expect(tip()).toBeNull();
    await click(button('Manage Layers'));
    expect(layer().textContent).toBe('French Tip (hidden)');
    await click(layer());
    await click(button('Show Layer'));
    expect(tip()).toBeTruthy();
    await click(button('Edit French Tip'));
    expect(container.querySelector('[data-testid="french-tip-controls"]')).toBeTruthy();
    await click(button('Delete Layer'));
    expect(layer()).toBeNull();
    expect(tip()).toBeNull();
  });

  it('draws freehand embossing and saves a recolored preset on the French tip', async () => {
    const previousPoint = window.DOMPoint;
    window.DOMPoint = class {
      constructor(x, y) { Object.assign(this, { x, y }); }
      matrixTransform() { return this; }
    };
    const button = name => [...container.querySelectorAll('button')].find(item => item.textContent === name);
    const select = async (label, value) => {
      const control = container.querySelector(`select[aria-label="${label}"]`);
      await act(async () => {
        control.value = value;
        control.dispatchEvent(new Event('change', { bubbles: true }));
      });
    };
    try {
      await click(container.querySelector('#nail-tool-technique'));
      await click(button('+ Add French Tip'));
      await click(container.querySelector('#nail-tool-effects'));
      await chooseEffect('Embossing');
      const hit = container.querySelector('.studio-detail-brush-hit');
      hit.getScreenCTM = () => ({ inverse: () => ({}) });
      hit.setPointerCapture = () => {};
      for (const [type, x] of [['pointerdown', 108], ['pointermove', 118], ['pointerup', 128]]) {
        const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: 150 });
        Object.defineProperties(event, { isPrimary: { value: true }, pointerId: { value: 1 } });
        await act(async () => hit.dispatchEvent(event));
      }
      expect(container.querySelectorAll('[data-embossing-relief]')).toHaveLength(1);
      await click(button('Presets'));
      await click(button('Cable-knit braid'));
      const preset = () => [...container.querySelectorAll('[data-artwork-layer]')]
        .find(layer => layer.querySelectorAll('[data-embossing-relief]').length > 1);
      await click(button('Select & Move'));
      const freehandTarget = container.querySelector('g[data-emboss-hit]');
      await click(freehandTarget);
      expect(button('Fit to Nail')).toBeUndefined();
      const presetTarget = preset().querySelector('rect[data-emboss-hit]');
      expect(presetTarget.getAttribute('pointer-events')).toBe('all');
      await click(presetTarget);
      await click(button('Fit to Nail'));
      const ridge = preset().querySelector('[data-embossing-relief] polyline');
      const heights = ridge.getAttribute('points').split(' ').map(point => Number(point.split(',')[1]));
      expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(200);
      const hitGroup = preset().parentElement;
      hitGroup.getScreenCTM = () => ({ inverse: () => ({}) });
      hitGroup.setPointerCapture = () => {};
      for (const [eventType, y] of [['pointerdown', 120], ['pointermove', 130], ['pointerup', 140]]) {
        const event = new MouseEvent(eventType, { bubbles: true, clientX: 112, clientY: y });
        Object.defineProperty(event, 'pointerId', { value: 1 });
        await act(async () => (eventType === 'pointerdown' ? presetTarget : hitGroup).dispatchEvent(event));
      }
      // Pointer capture can dispatch the following click to the wrapper.
      await click(hitGroup);
      expect(container.querySelector('[aria-label="Layer embossing color"]')).toBeTruthy();
      expect(Number(preset().getAttribute('transform').match(/translate\(0 ([^)]+)\)/)[1])).toBeCloseTo(20);
      await click(button('Manage Layers'));
      await select('Artwork application target', 'french-tip');
      await click(button('Presets'));
      await type(container.querySelector('[aria-label="Relief"]'), '80');
      await click(button('Knit diamonds'));
      const presetMarks = () => container.querySelectorAll('[clip-path="url(#hero-artwork-tip-0)"] [data-embossing-relief]');
      expect(presetMarks()).toHaveLength(2);
      await click(button('Manage Layers'));
      expect(presetMarks()[0].dataset.embossingRelief).toBe('80');
      const ridgeWidth = () => presetMarks()[0].querySelectorAll('polyline')[1].getAttribute('stroke-width');
      const widthBefore = ridgeWidth();
      await type(container.querySelector('[aria-label="Layer relief"]'), '94');
      expect(presetMarks()[0].dataset.embossingRelief).toBe('94');
      expect(ridgeWidth()).toBe(widthBefore);
      await type(container.querySelector('[aria-label="Layer embossing color"]'), '#193b59');
      expect(presetMarks()[0].dataset.embossingColor).toBe('#193B59');
      expect(container.querySelector('[data-embossing-relief]').dataset.embossingColor).toBe('#E8A7B9');
      await click(container.querySelector('[aria-label="Save Design"]'));
      await act(async () => root.unmount());
      root = createRoot(container);
      await act(async () => root.render(<NailDesignStudio />));
      expect(presetMarks()).toHaveLength(2);
      expect(presetMarks()[0].dataset.embossingRelief).toBe('94');
      expect(presetMarks()[0].dataset.embossingColor).toBe('#193B59');
    } finally {
      window.DOMPoint = previousPoint;
    }
  });

  it('animates and pauses every visible aquarium fill across nails', async () => {
    const priorPath = window.Path2D;
    const context = jest.spyOn(window.HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({ isPointInPath: (_path, x, y) => x > 55 && x < 185 && y > 65 && y < 270 });
    window.Path2D = class {};
    const button = name => [...container.querySelectorAll('button')].find(item => item.textContent === name);
    const frames = () => [...container.querySelectorAll('[data-aquarium-arrangement]')]
      .map(node => node.dataset.aquariumArrangement);
    try {
      await click(container.querySelector('#nail-tool-effects'));
      await chooseEffect('LiquidAquarium');
      await click(button('Fill Aquarium'));
      await click(button('Fill Aquarium'));
      await click(container.querySelector('input[value="full"]'));
      await click(container.querySelectorAll('[data-testid="nail-slot"]')[1]);
      await click(button('Fill Aquarium'));
      const initial = frames();
      expect(initial).toHaveLength(3);
      await click(button('Preview Motion'));
      await type(container.querySelector('[aria-label="Aquarium Preview"] input'), '38');
      for (let i = 0; i < 10 && frames().some((frame, index) => frame === initial[index]); i++) {
        await act(async () => new Promise(resolve => setTimeout(resolve, 32)));
      }
      const settled = frames();
      expect(settled.every((frame, index) => frame !== initial[index])).toBe(true);
      await click(button('Pause'));
      expect(frames()).toEqual(settled);
    } finally {
      window.Path2D = priorPath;
      context.mockRestore();
    }
  });

  it('uses the encapsulation materials and holiday pieces in independently editable aquarium fills', async () => {
    const priorPath = window.Path2D;
    const context = jest.spyOn(window.HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({ isPointInPath: () => true });
    window.Path2D = class {};
    const button = name => [...container.querySelectorAll('button')].find(item => item.textContent === name);
    const fills = () => [...container.querySelectorAll('[data-aquarium-arrangement]')];
    const items = index => [...new Set([...fills()[index].querySelectorAll('[data-aquarium-inclusion]')]
      .map(piece => piece.dataset.aquariumInclusion))].sort();
    try {
      await click(container.querySelector('#nail-tool-effects'));
      await chooseEffect('LiquidAquarium');
      await click(button('Fill Aquarium'));
      expect(items(0)).toEqual(['Gold foil', 'Star glitter']);
      await click(button('Star glitter'));
      await click(button('Gold foil'));
      await click(button('Microbeads'));
      await click(button('Pearl bead'));
      await click(button('❄ Snowflake'));
      await click(button('Fill Aquarium'));
      expect(items(1)).toEqual(['Microbeads', 'Pearl bead', '❄ Snowflake']);
      const original = fills()[0].dataset.aquariumArrangement;

      const fillPicker = container.querySelector('select[aria-label="Aquarium fill"]');
      await act(async () => {
        fillPicker.value = fillPicker.options[1].value;
        fillPicker.dispatchEvent(new Event('change', { bubbles: true }));
      });
      await click(button('Opal foil'));
      expect(items(0)).toEqual(['Gold foil', 'Opal foil', 'Star glitter']);
      expect(items(1)).toEqual(['Microbeads', 'Pearl bead', '❄ Snowflake']);
      expect(fills()[0].dataset.aquariumArrangement).toBe(original);
      await click(container.querySelector('[aria-label="Undo"]'));
      expect(items(0)).toEqual(['Gold foil', 'Star glitter']);
      await click(container.querySelector('[aria-label="Redo"]'));
      expect(items(0)).toEqual(['Gold foil', 'Opal foil', 'Star glitter']);

      await click(container.querySelector('[aria-label="Save Design"]'));
      await act(async () => root.unmount());
      root = createRoot(container);
      await act(async () => root.render(<NailDesignStudio />));
      expect(items(0)).toEqual(['Gold foil', 'Opal foil', 'Star glitter']);
      expect(items(1)).toEqual(['Microbeads', 'Pearl bead', '❄ Snowflake']);
      expect(fills()[0].dataset.aquariumArrangement).toBe(original);
    } finally {
      window.Path2D = priorPath;
      context.mockRestore();
    }
  });

  it('updates an encapsulation shell in place with selected inclusions', async () => {
    const button = name => [...container.querySelectorAll('button')].find(item => item.textContent === name);
    await click(container.querySelector('#nail-tool-effects'));
    await chooseEffect('Encapsulation');
    await click(button('Apply Encapsulation'));
    expect(container.querySelector('[data-gel-chamber="Teal"] [data-inclusion="Opal foil"]')).toBeTruthy();
    await click(button('Clear'));
    await click(button('Opal foil'));
    await click(button('Glitter'));
    await click(button('Microbeads'));
    await click(button('Update Encapsulation'));
    const shells = container.querySelectorAll('[data-gel-chamber]');
    expect(shells).toHaveLength(1);
    expect(shells[0].dataset.gelChamber).toBe('Clear');
    expect(shells[0].querySelector('[data-inclusion="Opal foil"]')).toBeNull();
    expect(shells[0].querySelector('[data-inclusion="Glitter"]')).toBeTruthy();
    expect(shells[0].querySelector('[data-inclusion="Microbeads"]')).toBeTruthy();
    await click(container.querySelector('[aria-label="Undo"]'));
    expect(container.querySelector('[data-gel-chamber="Teal"]')).toBeTruthy();
    const before = container.querySelectorAll('[data-inclusion]').length;
    await click(button('Fill Encapsulation'));
    expect(container.querySelectorAll('[data-inclusion]').length).toBeGreaterThan(before);
    expect(container.querySelectorAll('[data-gel-chamber]')).toHaveLength(1);
  });

  it('resizes and deletes draft and cured molding gel', async () => {
    const previousPoint = window.DOMPoint;
    window.DOMPoint = class {
      constructor(x, y) { Object.assign(this, { x, y }); }
      matrixTransform() { return this; }
    };
    try {
      await click(container.querySelector('#nail-tool-3d-objects'));
      const surface = container.querySelector('[data-sculpt-surface]');
      surface.getScreenCTM = () => ({ inverse: () => ({}) });
      const place = () => act(async () => surface.dispatchEvent(new MouseEvent('pointerdown', {
        bubbles: true, clientX: 100, clientY: 225,
      })));
      const mark = () => container.querySelector('[data-molded-gel]');
      await place();
      const original = mark().parentElement.getAttribute('transform');
      await type(container.querySelector('[aria-label="Gel bead size"]'), '200');
      expect(mark().parentElement.getAttribute('transform')).not.toBe(original);
      await click(container.querySelector('[aria-label="Undo"]'));
      expect(mark().parentElement.getAttribute('transform')).toBe(original);
      await click(container.querySelector('[aria-label="Redo"]'));
      const resized = mark().parentElement.getAttribute('transform');
      expect(resized).not.toBe(original);
      await click([...container.querySelectorAll('button')].find(button => button.textContent === 'Move bead'));
      surface.setPointerCapture = () => {};
      await place();
      await act(async () => surface.dispatchEvent(new MouseEvent('pointermove', {
        bubbles: true, clientX: 108, clientY: 235,
      })));
      await act(async () => surface.dispatchEvent(new MouseEvent('pointerup', { bubbles: true })));
      expect(mark().parentElement.getAttribute('transform')).not.toBe(resized);
      await click(container.querySelector('[aria-label="Undo"]'));
      expect(mark().parentElement.getAttribute('transform')).toBe(resized);
      await keyDown(surface, 'Delete');
      expect(mark()).toBeNull();

      await place();
      await click([...container.querySelectorAll('button')].find(button => button.textContent === 'Cure & Add Another'));
      await click([...container.querySelectorAll('button')].find(button => button.textContent === 'Gel Tube'));
      await place();
      const cure = [...container.querySelectorAll('button')].find(button => button.textContent === 'Cure Gel');
      await click(cure);
      expect(container.querySelectorAll('[data-molded-gel]')).toHaveLength(2);
      await keyDown(container.querySelector('[data-testid="nail-slot"]'), 'Delete');
      expect(container.querySelectorAll('[data-molded-gel]')).toHaveLength(1);
    } finally {
      window.DOMPoint = previousPoint;
    }
  });

  it('applies Blooming Gel as nail artwork and preserves its color and spread on reopen', async () => {
    const previousPoint = window.DOMPoint;
    window.DOMPoint = class {
      constructor(x, y) { Object.assign(this, { x, y }); }
      matrixTransform() { return this; }
    };
    const control = name => container.querySelector(`[aria-label="${name}"]`);
    const marks = () => container.querySelectorAll('[data-blooming-gel]');
    try {
      await click(container.querySelector('#nail-tool-effects'));
      await chooseEffect('BloomingGel');
      await type(control('Bloom Color HEX'), '#C52768');
      await type(control('Bloom Spread'), '82');
      const hit = container.querySelector('.studio-detail-brush-hit');
      hit.getScreenCTM = () => ({ inverse: () => ({}) });
      hit.setPointerCapture = () => {};
      const paint = async positions => {
        for (const [kind, x, y] of positions) {
          const event = new MouseEvent(kind, { bubbles: true, clientX: x, clientY: y });
          Object.defineProperties(event, { isPrimary: { value: true }, pointerId: { value: 1 } });
          await act(async () => hit.dispatchEvent(event));
        }
      };
      await paint([['pointerdown', 100, 225], ['pointerup', 100, 225]]);
      await paint([['pointerdown', 107, 228], ['pointermove', 120, 241], ['pointerup', 125, 250]]);
      expect(marks()).toHaveLength(2);
      expect(marks()[0].querySelector('circle')).not.toBeNull();
      expect(marks()[1].querySelector('polyline')).not.toBeNull();
      expect(marks()[1].dataset.bloomSpread).toBe('82');
      await click(control('Undo'));
      expect(marks()).toHaveLength(1);
      await click(control('Redo'));
      expect(control('Blooming presets')).toBeNull();
      await click(control('Save Design'));
      const storageKey = 'anitaset.hero-design.v1:nail-desk-hero';
      const saved = JSON.parse(localStorage.getItem(storageKey));
      saved.layers.push(createStroke('left-thumb', {
        color: '#C52768', width: 30, points: [{ x: .5, y: .46 }],
        settings: { spread: 58, preset: 'hibiscus' },
      }, 'legacy-hibiscus', bloomingGelApplication));
      localStorage.setItem(storageKey, JSON.stringify(saved));
      await act(async () => root.unmount());
      root = createRoot(container);
      await act(async () => root.render(<NailDesignStudio />));
      expect(marks()).toHaveLength(3);
      expect(marks()[2].dataset.bloomPreset).toBe('hibiscus');
      expect(marks()[0].dataset.bloomColor).toBe('#C52768');
      expect(marks()[1].dataset.bloomSpread).toBe('82');
    } finally {
      window.DOMPoint = previousPoint;
    }
  });

  it('paints a tip-only Flock layer with visible fiber controls and restores edits', async () => {
    const previousPoint = window.DOMPoint;
    window.DOMPoint = class {
      constructor(x, y) { Object.assign(this, { x, y }); }
      matrixTransform() { return this; }
    };
    const button = name => [...container.querySelectorAll('button')].find(item => item.textContent === name);
    const control = label => container.querySelector(`[aria-label="${label}"]`);
    const select = async (label, value) => act(async () => {
      const input = control(label);
      input.value = value;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const marks = () => container.querySelectorAll('[clip-path="url(#hero-artwork-tip-0)"] [data-flock-texture]');
    try {
      await click(container.querySelector('#nail-tool-technique'));
      await click(button('+ Add French Tip'));
      await click(container.querySelector('#nail-tool-brush'));
      await click(button('Flock Brush'));
      await select('Artwork application target', 'french-tip');
      expect(control('Fiber Length')).toBeTruthy();
      expect(control('Density')).toBeTruthy();
      await click(button('Wispy'));
      await type(control('Brush Width'), '25');
      await type(control('Fiber Length'), '80');
      const hit = container.querySelector('.studio-detail-brush-hit');
      hit.getScreenCTM = () => ({ inverse: () => ({}) });
      hit.setPointerCapture = () => {};
      for (const [type, x] of [['pointerdown', 108], ['pointerup', 128]]) {
        const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: 230 });
        Object.defineProperties(event, { isPrimary: { value: true }, pointerId: { value: 1 } });
        await act(async () => hit.dispatchEvent(event));
      }
      expect(marks()).toHaveLength(1);
      expect(marks()[0].dataset.flockTexture).toBe('wispy');
      await click(button('Manage Layers'));
      await click(marks()[0].closest('[data-artwork-layer]'));
      expect(control('Layer Fiber Length').value).toBe('80');
      expect(control('Layer Brush Width').value).toBe('25');
      await type(control('Layer Flock color HEX'), '#193b59');
      const layerVelvet = control('Layer Texture').querySelector('button');
      await click(layerVelvet);
      expect(marks()[0].dataset.flockColor).toBe('#193B59');
      expect(marks()[0].dataset.flockTexture).toBe('velvet');
      await click(control('Save Design'));
      await act(async () => root.unmount());
      root = createRoot(container);
      await act(async () => root.render(<NailDesignStudio />));
      expect(marks()).toHaveLength(1);
      expect(marks()[0].dataset.flockColor).toBe('#193B59');
      expect(marks()[0].dataset.flockTexture).toBe('velvet');
    } finally {
      window.DOMPoint = previousPoint;
    }
  });

  it('deposits more airbrush pigment for slower motion regardless of input sample rate', () => {
    const bounds = { x: 0, y: 0, width: 100, height: 200 };
    const start = { x: .2, y: .5 };
    const end = { x: .8, y: .5 };
    const fast = airbrushTravelDabs([start, { ...end, travel: 40 }], bounds, 25);
    const slow = airbrushTravelDabs([start, { ...end, travel: 100 }], bounds, 25);
    const split = airbrushTravelDabs([start, { x: .5, y: .5, travel: 50 }, { ...end, travel: 50 }], bounds, 25);
    expect(fast.length).toBeGreaterThan(1);
    expect(fast).toHaveLength(slow.length);
    expect(split).toHaveLength(slow.length);
    slow.forEach((dab, index) => {
      expect(dab.x).toBeCloseTo(fast[index].x);
      expect(dab.dose).toBeGreaterThan(fast[index].dose);
      expect(dab.dose).toBeCloseTo(split[index].dose);
    });
  });

  it('aims the Airbrush nozzle at the pointer and saves a soft spray stroke', async () => {
    const previousPoint = window.DOMPoint;
    window.DOMPoint = class {
      constructor(x, y) { Object.assign(this, { x, y }); }
      matrixTransform() { return this; }
    };
    const control = name => container.querySelector(`[aria-label="${name}"]`);
    const nozzle = () => container.querySelector('[data-airbrush-cursor]');
    const mist = () => container.querySelector('[data-airbrush-mist]');
    try {
      await click(container.querySelector('#nail-tool-brush'));
      await click([...container.querySelectorAll('button')].find(button => button.textContent === 'Airbrush'));
      const hit = container.querySelector('.studio-detail-brush-hit');
      hit.getScreenCTM = () => ({ inverse: () => ({}) });
      hit.setPointerCapture = () => {};
      const pointer = (kind, x, y = 240) => {
        const event = new MouseEvent(kind, { bubbles: true, clientX: x, clientY: y });
        Object.defineProperties(event, { isPrimary: { value: true }, pointerId: { value: 1 }, pointerType: { value: 'mouse' } });
        return act(async () => hit.dispatchEvent(event));
      };
      await pointer('pointermove', 100);
      expect(nozzle().querySelector('[data-airbrush-nozzle]')).not.toBeNull();
      expect(container.querySelector('[data-brush-cursor]')).toBeNull();
      const radius = Number(nozzle().querySelector('circle').getAttribute('r'));
      await type(control('Spray width'), '45');
      expect(Number(nozzle().querySelector('circle').getAttribute('r'))).toBeGreaterThan(radius);
      await type(control('Airbrush Paint Flow'), '38');
      jest.useFakeTimers();
      await pointer('pointerdown', 100);
      expect(mist().querySelector('[data-airbrush-dwell]')).toBeNull();
      await act(async () => jest.advanceTimersByTime(240));
      const buildup = () => Number(mist().querySelector('[data-airbrush-dwell]').getAttribute('opacity'));
      const firstDensity = buildup();
      expect(firstDensity).toBeGreaterThan(0);
      await act(async () => jest.advanceTimersByTime(400));
      expect(buildup()).toBeGreaterThan(firstDensity);
      const heldDensity = buildup();
      await act(async () => jest.advanceTimersByTime(19));
      await pointer('pointermove', 135, 220);
      await act(async () => jest.advanceTimersByTime(32));
      await pointer('pointerup', 110, 250);
      await act(async () => jest.advanceTimersByTime(280));
      expect(buildup()).toBe(heldDensity);
      jest.useRealTimers();
      expect(mist().dataset.airbrushFlow).toBe('38');
      expect(mist().querySelector('feGaussianBlur')).not.toBeNull();
      expect(mist().querySelectorAll('[data-airbrush-travel]').length).toBeGreaterThan(1);
      const sprayMask = mist().querySelector('mask');
      const maskPath = sprayMask.querySelector('path');
      expect(maskPath.getAttribute('d').match(/[ML]/g)).toEqual(['M', 'L', 'L']);
      expect(maskPath.getAttribute('fill')).toBe('none');
      expect(maskPath.getAttribute('stroke')).toBe('#fff');
      expect(maskPath.getAttribute('stroke-linejoin')).toBe('round');
      expect(mist().querySelector('g[mask]').getAttribute('mask')).toBe(`url(#${sprayMask.id})`);
      expect(mist().querySelector('clipPath')).toBeNull();
      await click(control('Undo'));
      expect(mist()).toBeNull();
      await click(control('Redo'));
      const eraser = [...container.querySelectorAll('input[name="detail-brush-mode"]')]
        .find(input => input.closest('label').textContent === 'Eraser');
      await click(eraser);
      await pointer('pointermove', 100);
      expect(nozzle()).toBeNull();
      expect(container.querySelector('[data-brush-cursor]')).not.toBeNull();
      await click(control('Save Design'));
      await act(async () => root.unmount());
      root = createRoot(container);
      await act(async () => root.render(<NailDesignStudio />));
      expect(mist().dataset.airbrushFlow).toBe('38');
      expect(buildup()).toBe(heldDensity);
    } finally {
      jest.useRealTimers();
      window.DOMPoint = previousPoint;
    }
  });

  it('paints five localized Marble Brush streaks and restores the metallic vein and palette', async () => {
    const previousPoint = window.DOMPoint;
    window.DOMPoint = class {
      constructor(x, y) { Object.assign(this, { x, y }); }
      matrixTransform() { return this; }
    };
    const control = name => container.querySelector(`[aria-label="${name}"]`);
    const marks = () => [...container.querySelectorAll('[data-marble-brush-streak]')];
    try {
      await click(container.querySelector('#nail-tool-brush'));
      await click([...container.querySelectorAll('button')].find(button => button.textContent === 'Marble Brush'));
      await type(control('Streak 3 HEX'), '#1645AA');
      await type(control('Metallic Vein HEX'), '#B89556');
      const hit = container.querySelector('.studio-detail-brush-hit');
      hit.getScreenCTM = () => ({ inverse: () => ({}) });
      hit.setPointerCapture = () => {};
      for (const [kind, x, y] of [['pointerdown', 90, 200], ['pointermove', 106, 220], ['pointerup', 91, 246]]) {
        const event = new MouseEvent(kind, { bubbles: true, clientX: x, clientY: y });
        Object.defineProperties(event, { isPrimary: { value: true }, pointerId: { value: 1 } });
        await act(async () => hit.dispatchEvent(event));
      }
      expect(marks()).toHaveLength(5);
      expect(marks()[2].dataset.marbleBrushColor).toBe('#1645AA');
      expect(marks()[4].dataset.marbleBrushStreak).toBe('metallic');
      expect(marks()[0].dataset.marbleBrushFinish).toBe('wet-pigment');
      expect(marks()[4].dataset.marbleBrushFinish).toBe('foil-leaf');
      expect(marks()[4].dataset.marbleBrushColor).toBe('#B89556');
      const outlines = marks().map(mark => mark.querySelector('polygon').getAttribute('points'));
      expect(new Set(outlines).size).toBe(5);
      await click(control('Undo'));
      expect(marks()).toHaveLength(0);
      await click(control('Redo'));
      await click(control('Save Design'));
      await act(async () => root.unmount());
      root = createRoot(container);
      await act(async () => root.render(<NailDesignStudio />));
      expect(marks().map(mark => mark.querySelector('polygon').getAttribute('points'))).toEqual(outlines);
      expect(marks()[4].dataset.marbleBrushColor).toBe('#B89556');
    } finally {
      window.DOMPoint = previousPoint;
    }
  });

  it('moves French Tip above and below foil and saves the rendered layer order', async () => {
    const button = name => [...container.querySelectorAll('button')].find(item => item.textContent === name);
    const tip = () => container.querySelector('[data-design-layer="french-tip"]');
    const foil = () => container.querySelector('[data-brush-marks] [data-printed-transfer]');
    const tipAboveFoil = () => Boolean(foil().compareDocumentPosition(tip()) & Node.DOCUMENT_POSITION_FOLLOWING);
    await click(container.querySelector('#nail-tool-technique'));
    await click(button('+ Add French Tip'));
    await click(container.querySelector('#nail-tool-transfer-foils'));
    await click(button('Opal Smoke'));
    await click(button('Apply Foil to Nail'));
    await click(button('Manage Layers'));
    await click([...container.querySelectorAll('[aria-label="Nail Layers"] li button')]
      .find(item => item.textContent === 'French Tip'));
    expect(tipAboveFoil()).toBe(false);
    await click(button('Move Up'));
    expect(tipAboveFoil()).toBe(true);
    await click(button('Move Down'));
    expect(tipAboveFoil()).toBe(false);
    await click(container.querySelector('[aria-label="Undo"]'));
    expect(tipAboveFoil()).toBe(true);
    await click(container.querySelector('[aria-label="Redo"]'));
    expect(tipAboveFoil()).toBe(false);
    await click(button('Move Up'));
    await click(container.querySelector('[aria-label="Save Design"]'));
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
    expect(tipAboveFoil()).toBe(true);
  });

  it('shares the French Tip target across foil and gems and restores both layers', async () => {
    const button = name => [...container.querySelectorAll('button')].find(item => item.textContent === name);
    const target = () => container.querySelector('[aria-label="Artwork application target"]');
    const tipClip = '[clip-path="url(#hero-artwork-tip-0)"]';
    const foil = () => container.querySelector('[data-brush-marks] [data-printed-transfer]');
    const gem = () => container.querySelector('[data-sticker-id]');
    await click(container.querySelector('#nail-tool-transfer-foils'));
    expect(target().value).toBe('whole-nail');
    expect(target().options[1].disabled).toBe(true);
    await click(container.querySelector('#nail-tool-technique'));
    await click(button('+ Add French Tip'));
    await click(container.querySelector('#nail-tool-transfer-foils'));
    await act(async () => {
      target().value = 'french-tip';
      target().dispatchEvent(new Event('change', { bubbles: true }));
    });
    await click(button('Opal Smoke'));
    expect(container.querySelector('[data-foil-positioning-preview]').closest(tipClip)).toBeTruthy();
    await click(button('Apply Foil to Tip'));
    expect(foil().closest(tipClip)).toBeTruthy();
    await click(container.querySelector('#nail-tool-gems'));
    expect(target().value).toBe('french-tip');
    await click(container.querySelector('[aria-label="Add Emerald-Cut Gem"]'));
    expect(gem().closest('[clip-path]')).toBeNull();
    await click(container.querySelector('[aria-label="Save Design"]'));
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
    expect(foil().closest(tipClip)).toBeTruthy();
    expect(gem().closest('[clip-path]')).toBeNull();
  });

  it('commits the positioned image foil with Apply Foil to Nail and restores it after reload', async () => {
    await click(container.querySelector('#nail-tool-transfer-foils'));
    const button = label => [...container.querySelectorAll('button')].find(item => item.textContent === label);
    const realistic = container.querySelector('.studio-foil-grid[aria-label="Realistic Prints"]');
    expect(realistic.closest('aside').id).toBe('creative-tools-panel');
    expect(button('Apply Foil to Nail').closest('aside').id).toBe('design-properties-panel');
    expect(realistic.querySelectorAll('h4')).toHaveLength(0);
    expect(realistic.querySelectorAll('.studio-foil-collection')).toHaveLength(1);
    expect(realistic.querySelectorAll('button')).toHaveLength(296);
    expect(realistic.textContent).toContain('Torn Headlines');
    const search = container.querySelector('[aria-label="Search foils"]');
    await type(search, 'OPAL smoke');
    expect([...realistic.querySelectorAll('button')].map(item => item.textContent)).toEqual(['Opal Smoke']);
    await type(search, 'no such print');
    expect(container.textContent).toContain('No foils match your search');
    await type(search, '');
    expect(realistic.querySelectorAll('button')).toHaveLength(296);
    await click(button('Opal Smoke'));
    expect(container.querySelector('[data-foil-positioning-preview]')).toBeTruthy();
    await click(button('Apply Foil to Nail'));
    const artwork = () => container.querySelector('[data-brush-marks] [data-printed-transfer]');
    expect(artwork()?.querySelector('image')?.getAttribute('href')).toContain('opal-smoke.webp');
    expect(container.querySelector('[data-foil-positioning-preview]')).toBeNull();
    await click(container.querySelector('[aria-label="Undo"]'));
    expect(artwork()).toBeNull();
    await click(container.querySelector('[aria-label="Redo"]'));
    expect(artwork()).toBeTruthy();
    await click(container.querySelector('[aria-label="Save Design"]'));
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
    expect(artwork()).toBeTruthy();
  });

  it('offers all five Basics prints and reopens a saved houndstooth transfer', async () => {
    const previousPoint = window.DOMPoint;
    window.DOMPoint = class {
      constructor(x, y) { Object.assign(this, { x, y }); }
      matrixTransform() { return this; }
    };
    try {
      await click(container.querySelector('#nail-tool-transfer-foils'));
      const drawers = container.querySelector('[aria-label="Foil Drawers"]');
      await click([...drawers.querySelectorAll('button')].find(button => button.textContent === 'Patterns'));
      const patterns = container.querySelector('[aria-label="Patterns"]');
      const buttons = [...patterns.querySelectorAll('button')].slice(0, 5);
      expect(buttons.map(button => button.textContent)).toEqual([
        'Woodland Camo', 'Wavy Rainbow', 'Tartan Plaid', 'Black & Ivory Stripes', 'Classic Houndstooth',
      ]);
      const previews = new Set();
      for (const button of buttons) {
        await click(button);
        expect(button.getAttribute('aria-pressed')).toBe('true');
        previews.add(container.querySelector('[aria-label="Full foil sheet"]').innerHTML);
      }
      expect(previews.size).toBe(5);

      const hit = container.querySelector('[data-testid="stage-nail"] .studio-detail-brush-hit');
      hit.getScreenCTM = () => ({ inverse: () => ({}) });
      hit.setPointerCapture = () => {};
      for (const eventType of ['pointerdown', 'pointerup']) {
        const event = new MouseEvent(eventType, { bubbles: true, clientX: 108, clientY: 100 });
        Object.defineProperties(event, { isPrimary: { value: true }, pointerId: { value: 1 } });
        await act(async () => hit.dispatchEvent(event));
      }
      const print = () => container.querySelector('[data-brush-marks] [data-printed-transfer] pattern');
      expect(print().querySelectorAll('path[fill="#151515"]')).toHaveLength(20);
      await click(container.querySelector('[aria-label="Save Design"]'));
      await act(async () => root.unmount());
      root = createRoot(container);
      await act(async () => root.render(<NailDesignStudio />));
      expect(print().querySelectorAll('path[fill="#151515"]')).toHaveLength(20);
    } finally {
      window.DOMPoint = previousPoint;
    }
  });

  it('previews and saves four distinct selective top coats on the active nail', async () => {
    const previousPoint = window.DOMPoint;
    window.DOMPoint = class {
      constructor(x, y) { Object.assign(this, { x, y }); }
      matrixTransform() { return this; }
    };
    try {
      await click(container.querySelector('#nail-tool-top-coat'));
      const panel = container.querySelector('[aria-label="Top Coat controls"]');
      const nail = container.querySelector('[data-testid="stage-nail"]');
      const hit = nail.querySelector('.studio-detail-brush-hit');
      const marks = () => Array.from(container.querySelectorAll('[data-brush-marks] polyline'));
      const group = nail.querySelector('[data-design-layer="brush"]');
      expect(group.getAttribute('clip-path')).toBe('url(#hero-effect-mask-0)');
      hit.getScreenCTM = () => ({ inverse: () => ({}) });
      hit.setPointerCapture = () => {};
      const pointer = async (eventType, x, y) => {
        const event = new MouseEvent(eventType, { bubbles: true, clientX: x, clientY: y });
        Object.defineProperties(event, { isPrimary: { value: true }, pointerId: { value: 1 } });
        await act(async () => hit.dispatchEvent(event));
      };

      const finishes = [['Gloss', 'gloss'], ['Matte', 'matte'], ['Gold Glitter', 'gold-glitter'], ['Silver Glitter', 'silver-glitter']];
      for (const [index, [label, key]] of finishes.entries()) {
        await click(Array.from(panel.querySelectorAll('button')).find(button => button.textContent === label));
        const y = 100 + index * 30;
        await pointer('pointerdown', 108, y);
        await pointer('pointermove', 124, y);
        const paint = 'url(#hero-effect-mask-0-top-coat-' + key + ')';
        expect(nail.querySelector('[data-brush-preview] polyline').getAttribute('stroke')).toBe(paint);
        expect(marks()).toHaveLength(index);
        await pointer('pointerup', 124, y);
        expect(marks().at(-1).getAttribute('stroke')).toBe(paint);
      }
      expect(nail.querySelector('[id="hero-effect-mask-0-matte-lighting"] polyline')).toBeTruthy();
      await click(container.querySelector('button[aria-label="Undo"]'));
      expect(marks()).toHaveLength(3);
      await click(container.querySelector('button[aria-label="Redo"]'));
      expect(marks()).toHaveLength(4);
      await click(container.querySelector('input[value="full"]'));
      const secondNail = container.querySelectorAll('[data-testid="nail-slot"]')[1];
      await click(secondNail);
      expect(secondNail.querySelector('[data-brush-marks] polyline')).toBeNull();
      expect(container.querySelector('[aria-label="Undo"]').disabled).toBe(true);
      await click(container.querySelectorAll('[data-testid="nail-slot"]')[0]);

      const paintBeforeReload = marks().map(mark => mark.getAttribute('stroke'));
      await click(container.querySelector('button[aria-label="Save Design"]'));
      await act(async () => root.unmount());
      root = createRoot(container);
      await act(async () => root.render(<NailDesignStudio />));
      expect(marks().map(mark => mark.getAttribute('stroke'))).toEqual(paintBeforeReload);
    } finally {
      window.DOMPoint = previousPoint;
    }
  });

  it('keeps independent Right Middle veins on that nail across Full Set selection changes', async () => {
    await click(container.querySelector('input[value="full"]'));
    const slots = container.querySelectorAll('[data-testid="nail-slot"]');
    await click(slots[7]);
    await click([...container.querySelectorAll('[role="tab"]')].find(tab => tab.textContent === 'Effects'));
    await chooseEffect('Marble');
    await click([...container.querySelectorAll('[role="tab"]')].find(tab => tab.textContent === 'Brush'));
    const paths = index => [...slots[index].querySelectorAll('[data-marble-stream] path[data-vein-component]')]
      .map(path => path.getAttribute('d'));
    const original = paths(7);
    expect(original.length).toBeGreaterThan(0);
    for (const index of [6, 7]) {
      await click(slots[index]);
      expect(slots[index].dataset.active).toBe('true');
      expect(paths(6)).toEqual([]);
      expect(paths(7)).toEqual(original);
    }
  });
  it.each(['Current Nail', 'Left Hand', 'Full Set'])(
    'keeps legacy veins until %s Apply, then restores their geometry only on Undo', async scope => {
      const key = 'anitaset.hero-design.v1:nail-desk-hero';
      const saved = createHeroDesignDocument({ id: 'nail-desk-hero', name: 'Legacy', shapeId: 'Almond', maskId: 'almond-mask' });
      const cream = normalizePolishForFinish({ colorHex: '#425ADE' }, 'Cream');
      const marble = heroEffectForPolish(normalizePolishForFinish(cream, 'Marble'));
      saved.nail.effect = heroEffectForPolish(cream);
      Object.assign(saved.metadata, { defaultNailPolish: cream, polishFormulations: Array(10).fill(cream),
        marbleNailStates: { 'nail-2': marble.parameters, 'nail-7': marble.parameters } });
      await act(async () => root.unmount());
      window.localStorage.setItem(key, JSON.stringify(saved));
      root = createRoot(container);
      await act(async () => root.render(<NailDesignStudio />));
      await click(container.querySelector('input[name="composition"][value="full"]'));
      const slot = index => container.querySelectorAll('[data-testid="nail-slot"]')[index];
      const veins = index => [...slot(index).querySelectorAll('[data-marble-stream] path[data-vein-component]')].map(node => node.getAttribute('d'));
      const left = veins(2), right = veins(7);
      expect(left.length).toBeGreaterThan(0);
      expect(right.length).toBeGreaterThan(0);
      await click(slot(2));
      const tab = name => click([...container.querySelectorAll('[role="tab"]')].find(item => item.textContent === name));
      await tab('Effects');
      expect(effectButton('Marble')).toBeNull();
      expect(container.querySelector('[data-marble-hit-target], [aria-label="Marble workspace mode"]')).toBeNull();
      await tab('Polish');
      expect(window.localStorage.getItem(key)).toBe(JSON.stringify(saved));
      const preview = async () => {
        const finish = container.querySelector('select[aria-label="Finish"]');
        await act(async () => { finish.value = 'Cream'; finish.dispatchEvent(new Event('change', { bubbles: true })); });
      };
      await preview();
      await click(slot(1));
      expect(veins(2)).toEqual(left);
      await click(slot(2));
      await preview();
      await click([...container.querySelectorAll('input[name="polish-scope"]')].find(item => item.parentElement.textContent === scope));
      await click(container.querySelector('.nail-design-studio__apply-polish'));
      for (const action of ['Apply', 'Undo', 'Redo']) {
        if (action !== 'Apply') await click(container.querySelector('button[aria-label="' + action + '"]'));
        for (const index of [1, 2]) {
          await click(slot(index));
          expect(veins(2)).toEqual(action === 'Undo' ? left : []);
          expect(veins(7)).toEqual(scope !== 'Full Set' || action === 'Undo' ? right : []);
        }
      }
    });

  it('mounts missing-version legacy Marble as v1 without changing its seeded paths', () => {
    const saved = createHeroDesignDocument({ id: 'nail-desk-hero', name: 'Legacy Marble', shapeId: 'Almond', maskId: 'almond-mask' });
    saved.nail.effect = { id: 'Marble', version: '1', parameters: { baseColor: '#F2E9E7', veinColor: '#704F59', veinDensity: 1, marbleSeed: 'legacy-nail-desk-layout' } };
    window.localStorage.setItem('anitaset.hero-design.v1:nail-desk-hero', JSON.stringify(saved));
    const hydrated = initialNailDeskHeroState().document.nail.effect;
    expect(hydrated.parameters.marbleGeometryVersion).toBe(1);
    const actual = createMarbleVeinModel(hydrated, 'nail-desk-hero:nail-0').map(({ id, generatedPath }) => ({ id, generatedPath }));
    const expected = createMarbleVeinModel({ ...saved.nail.effect, parameters: { ...saved.nail.effect.parameters, marbleGeometryVersion: 1 } }, 'nail-desk-hero:nail-0').map(({ id, generatedPath }) => ({ id, generatedPath }));
    expect(actual).toEqual(expected);
  });
  it('keeps the real FX-R01F relationship, resolved Flow transform, and detached frame across nail switching and save', async () => {
    await click([...container.querySelectorAll('[role="tab"]')].find((item) => item.textContent === 'Effects'));
    await chooseEffect('Marble');
    await click(container.querySelector('input[value="full"]'));
    await click([...container.querySelectorAll('[aria-label="Marble workspace mode"] button')].find((button) => button.textContent === 'Set'));
    await click([...container.querySelectorAll('[aria-label="Marble Set Style"] button')].find((button) => button.textContent === 'Flow'));
    await click([...container.querySelectorAll('.nail-design-studio__marble-set button')].find((button) => button.textContent === 'Coordinate From This Nail'));
    expect([...container.querySelectorAll('.nail-design-studio__marble-set button')].some((button) => button.textContent === 'Update Set From This Nail')).toBe(true);
    const panel = container.querySelector('.nail-design-studio__marble-set');
    expect(panel.dataset.marbleSetMode).toBe('flow'); expect(panel.dataset.marbleSetMembers.split(',')).toHaveLength(10);
    const flowPaths = [...container.querySelectorAll('[data-effect-layer="marble"]:not(:has([data-marble-hit-target])) [data-stream-id="primary-0"] [data-vein-component="variable-width-ribbon"]')].map((node) => node.getAttribute('d'));
    expect(new Set(flowPaths).size).toBeGreaterThan(1);
    await click([...container.querySelectorAll('[aria-label="Marble Set Style"] button')].find((button) => button.textContent === 'Coordinated'));
    const coordinatedTransforms = [...container.querySelectorAll('[data-effect-layer="marble"]:not(:has([data-marble-hit-target])) [data-marble-transform]')].map((node) => node.getAttribute('transform'));
    expect(panel.dataset.marbleSetMode).toBe('coordinated'); expect(coordinatedTransforms).not.toEqual(flowPaths);
    await click([...container.querySelectorAll('[aria-label="Marble Set Style"] button')].find((button) => button.textContent === 'Flow'));
    expect(panel.dataset.marbleSetMode).toBe('flow');
    expect(container.querySelector('[data-effect-layer="marble"]').getAttribute('clip-path')).toMatch(/^url\(#hero-effect-mask-/);
    const seed = panel.dataset.marbleSetSeed;
    await click(container.querySelectorAll('[data-testid="nail-slot"]')[2]);
    expect(panel.dataset.marbleSetSeed).toBe(seed); expect(panel.dataset.marbleSetMembers.split(',')).toHaveLength(10);
    const activeMarble = container.querySelectorAll('[data-testid="nail-slot"]')[2].querySelector('[data-effect-layer="marble"] [data-marble-transform]');
    const beforeDetach = activeMarble.getAttribute('transform');
    const detach = [...container.querySelectorAll('.nail-design-studio__marble-set button')].find((button) => button.textContent === 'Detach Current Nail');
    expect(detach).toBeTruthy(); await click(detach);
    expect(container.querySelectorAll('[data-testid="nail-slot"]')[2].querySelector('[data-effect-layer="marble"] [data-marble-transform]').getAttribute('transform')).toBe(beforeDetach);
    expect(panel.dataset.marbleSetMembers).not.toContain('nail-2');
    expect([...container.querySelectorAll('.nail-design-studio__marble-set button')].some((button) => button.textContent === 'Detach Current Nail')).toBe(false);
    await click([...container.querySelectorAll('button')].find((button) => ['Save Design', 'Save Changes'].includes(button.textContent)));
    const saved = JSON.parse(window.localStorage.getItem('anitaset.hero-design.v1:nail-desk-hero'));
    expect(saved.nail.effect.parameters.marbleSetCoordination.setSeed).toBe(seed);
    expect(saved.metadata.marbleSetCoordination.participatingNailIds).not.toContain('nail-2');
    expect(saved.metadata.marbleNailStates['nail-2'].marbleSeed).toBeTruthy();
  });
  it('initializes shared ancestry on Coordinated to Flow and randomizes persisted continuation immediately', async () => {
    await click([...container.querySelectorAll('[role="tab"]')].find((item) => item.textContent === 'Effects'));
    await chooseEffect('Marble');
    await click(container.querySelector('input[value="full"]'));
    await click([...container.querySelectorAll('[aria-label="Marble workspace mode"] button')].find((button) => button.textContent === 'Set'));
    await click([...container.querySelectorAll('.nail-design-studio__marble-set button')].find((button) => button.textContent === 'Coordinate From This Nail'));
    expect(container.querySelector('.nail-design-studio__marble-set').dataset.marbleSetMode).toBe('coordinated');
    await click([...container.querySelectorAll('[aria-label="Marble Set Style"] button')].find((button) => button.textContent === 'Flow'));
    const panel = container.querySelector('.nail-design-studio__marble-set'); const firstSeed = panel.dataset.marbleSetSeed;
    const firstPath = container.querySelectorAll('[data-testid="nail-slot"]')[1].querySelector('[data-stream-id="primary-0"] [data-vein-component="variable-width-ribbon"]').getAttribute('d');
    await click([...panel.querySelectorAll('button')].find((button) => button.textContent === 'Randomize'));
    expect(panel.dataset.marbleSetSeed).not.toBe(firstSeed);
    expect(container.querySelectorAll('[data-testid="nail-slot"]')[1].querySelector('[data-stream-id="primary-0"] [data-vein-component="variable-width-ribbon"]').getAttribute('d')).not.toBe(firstPath);
    await click([...container.querySelectorAll('button')].find((button) => ['Save Design', 'Save Changes'].includes(button.textContent)));
    const saved = JSON.parse(window.localStorage.getItem('anitaset.hero-design.v1:nail-desk-hero'));
    expect(saved.metadata.marbleSetCoordination.sharedFlowStreams.length).toBeGreaterThan(0);
    expect(saved.metadata.marbleSetCoordination.sharedFlowStreams.every((stream) => stream.renderStreamId)).toBe(true);
  });
  it.each(['Coordinated', 'Flow'])('hands off the %s source without changing the neighbor frame and persists ownership', async (mode) => {
    await click([...container.querySelectorAll('[role="tab"]')].find((item) => item.textContent === 'Effects'));
    await chooseEffect('Marble');
    await click(container.querySelector('input[value="full"]'));
    await click([...container.querySelectorAll('[aria-label="Marble workspace mode"] button')].find((button) => button.textContent === 'Set'));
    await click([...container.querySelectorAll('[aria-label="Marble Set Style"] button')].find((button) => button.textContent === mode));
    await click([...container.querySelectorAll('.nail-design-studio__marble-set button')].find((button) => button.textContent === 'Coordinate From This Nail'));
    await click(container.querySelectorAll('[data-testid="nail-slot"]')[1]);
    const active = () => container.querySelectorAll('[data-testid="nail-slot"]')[1];
    const frame = () => ({
      path: active().querySelector('[data-stream-id="primary-0"] [data-vein-component="variable-width-ribbon"]').getAttribute('d'),
      transform: active().querySelector('[data-marble-transform]').getAttribute('transform'),
      widthProfile: active().querySelector('[data-stream-id="primary-0"] [data-vein-component="variable-width-ribbon"]').dataset.widthProfile,
    });
    const before = frame();
    await click([...container.querySelectorAll('.nail-design-studio__marble-set button')].find((button) => button.textContent === 'Update Set From This Nail'));
    expect(frame()).toEqual(before);
    await type(container.querySelector('input[aria-label="Selected Vein Opacity"]'), '.63');
    expect(frame()).toEqual(before);
    await click([...container.querySelectorAll('button')].find((button) => ['Save Design', 'Save Changes'].includes(button.textContent)));
    const saved = JSON.parse(window.localStorage.getItem('anitaset.hero-design.v1:nail-desk-hero'));
    expect(saved.metadata.marbleSetCoordination.sourceNailId).toBe('nail-1');
    expect(saved.metadata.marbleSetCoordination.participatingNailIds).toContain('nail-0');
    expect(saved.metadata.marbleNailStates['nail-1'].streamOverrides['primary-0'].opacity).toBe(.63);
    expect(initialNailDeskHeroState().document.nail.effect.parameters.marbleSetCoordination.sourceNailId).toBe('nail-1');
  });
  it('presents the simplified Marble appearance and progressively disclosed set workflow', async () => {
    await click([...container.querySelectorAll('[role="tab"]')].find((item) => item.textContent === 'Effects'));
    await chooseEffect('Marble');
    const effects = container.querySelector('[aria-label="Effects Studio"]');
    expect(effects.querySelector('.polish-bottle-figure')).toBeNull();
    expect(effects.querySelector('input[aria-label="Base Color picker"]')).toBeNull();
    expect(effects.querySelector('input[aria-label="Base Color HEX"]')).toBeNull();
    expect(effects.querySelector('input[aria-label="Marble Horizontal Position"]')).toBeNull();
    expect(effects.querySelector('input[aria-label="Marble Vertical Position"]')).toBeNull();
    expect([...effects.querySelectorAll('.nail-design-studio__marble-add summary')].map((item) => item.textContent)).toEqual(['+ Add Vein']);
    expect([...effects.querySelectorAll('[aria-label="Marble workspace mode"] button')].map((item) => item.textContent)).toEqual(['Independent', 'Set']);
    expect(container.querySelector('[aria-label="Marble Set composition"]')).toBeNull();
    expect(effects.querySelector('input[aria-label="Selected Vein Color"]')).toBeTruthy();
    expect(effects.querySelector('select[aria-label="Selected Vein Finish"]')).toBeTruthy();
    const rightToggle = container.querySelector('.nail-design-studio__panel-toggle--right');
    await click(rightToggle); expect(rightToggle.getAttribute('aria-expanded')).toBe('false');
    await click([...effects.querySelectorAll('[aria-label="Marble workspace mode"] button')].find((item) => item.textContent === 'Set'));
    expect(rightToggle.getAttribute('aria-expanded')).toBe('true');
    const set = container.querySelector('[aria-label="Marble Set composition"]');
    expect([...set.querySelectorAll('[aria-label="Marble Set Style"] button')].map((item) => item.textContent)).toEqual(['Coordinated', 'Flow']);
    expect(set.querySelectorAll('input[aria-label="Marble Set Variation"]')).toHaveLength(1);
    expect([...set.querySelectorAll('button')].some((item) => item.textContent === 'Coordinate From This Nail')).toBe(true);
    expect(set.querySelector('.nail-design-studio__marble-more summary').textContent).toBe('More Choices');
    expect(set.textContent).not.toMatch(/Primary set color|Primary set finish|Secondary set color|Secondary set finish|Hairline set color|Hairline set finish/);
    expect(set.querySelector('.nail-design-studio__marble-more').open).toBe(false);
  });

  it('presents Ombré state on a downward-facing nail result', async () => {
    await click([...container.querySelectorAll('[role="tab"]')].find((item) => item.textContent === 'Effects'));
    await chooseEffect('Gradient');
    const preview = container.querySelector('.nail-design-studio__ombre-preview');
    expect(preview.dataset.tipOrientation).toBe('down');
    expect(preview.getAttribute('aria-label')).toMatch(/selected nail, tip down/);
    const path = () => container.querySelector('svg[data-testid="stage-nail"] clipPath path').getAttribute('d');
    expect(preview.querySelector('path').getAttribute('d')).toBe(path());
    await click([...container.querySelectorAll('button')].find(item => item.textContent === 'Nail Shape'));
    const almond = path();
    await click([...container.querySelectorAll('[role="option"]')].find(item => item.textContent === 'Stiletto'));
    expect(path()).not.toBe(almond);
    expect(preview.querySelector('path').getAttribute('d')).toBe(path());
  });

  it('applies separate whole-nail and tip Ombré layers, edits them and restores them on reopen', async () => {
    const button = name => [...container.querySelectorAll('button')].find(item => item.textContent === name);
    const applied = () => [...container.querySelectorAll('[data-effect-layer="ombre"]')];
    await click(container.querySelector('#nail-tool-technique'));
    await click(button('+ Add French Tip'));
    await click(container.querySelector('#nail-tool-effects'));
    await chooseEffect('Gradient');
    expect(applied()).toHaveLength(0);
    await click(button('Apply Ombré'));
    expect(applied()[0].querySelectorAll('stop')).toHaveLength(2);
    expect(applied()[0].closest('[clip-path]').getAttribute('clip-path')).toContain('hero-effect-mask');
    await click(button('Undo'));
    expect(applied()).toHaveLength(0);
    await click(button('Redo'));
    expect(applied()).toHaveLength(1);
    const target = container.querySelector('[aria-label="Artwork application target"]');
    await act(async () => { target.value = 'french-tip'; target.dispatchEvent(new Event('change', { bubbles: true })); });
    for (let i = 0; i < 3; i++) await click(button('Add color'));
    expect(button('Add color').disabled).toBe(true);
    await click(button('Apply to Tip'));
    expect(applied()).toHaveLength(2);
    expect(applied()[1].querySelectorAll('stop')).toHaveLength(5);
    expect(applied()[1].closest('[clip-path]').getAttribute('clip-path')).toContain('hero-artwork-tip');
    await type(container.querySelector('[aria-label="Layer first color HEX"]'), '#112233');
    expect(applied()[1].querySelector('stop').getAttribute('stop-color')).toBe('#112233');
    await click(container.querySelector('[aria-label="Save Design"]'));
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
    expect(applied()).toHaveLength(2);
    expect(applied()[1].querySelector('stop').getAttribute('stop-color')).toBe('#112233');
    expect(applied()[1].querySelectorAll('stop')).toHaveLength(5);
  });

  it('keeps a non-source shared Flow drag exact through pointer-up, rerender, save, and remount', async () => {
    await click([...container.querySelectorAll('[role="tab"]')].find((item) => item.textContent === 'Effects'));
    await chooseEffect('Marble');
    await click(container.querySelector('input[value="full"]'));
    await click([...container.querySelectorAll('[aria-label="Marble workspace mode"] button')].find((button) => button.textContent === 'Set'));
    await click([...container.querySelectorAll('[aria-label="Marble Set Style"] button')].find((button) => button.textContent === 'Flow'));
    const sourcePath = container.querySelector('[data-marble-hit-target="primary-0"]').getAttribute('d');
    await click([...container.querySelectorAll('.nail-design-studio__marble-set button')].find((button) => button.textContent === 'Coordinate From This Nail'));
    expect(container.querySelector('[data-marble-hit-target="primary-0"]').getAttribute('d')).toBe(sourcePath);
    await click(container.querySelectorAll('[data-testid="nail-slot"]')[1]);
    const identity = { inverse: () => identity }; const originalMatrix = window.SVGElement.prototype.getScreenCTM; const originalPoint = window.SVGSVGElement.prototype.createSVGPoint;
    window.SVGElement.prototype.getScreenCTM = () => identity;
    window.SVGSVGElement.prototype.createSVGPoint = () => ({ x: 0, y: 0, matrixTransform() { return { x: this.x, y: this.y }; } });
    const desk = container.querySelector('[data-testid="nail-stage-container"]'); const target = container.querySelector('[data-marble-hit-target="primary-0"]');
    const adjacentBefore = container.querySelectorAll('[data-testid="nail-slot"]')[0].querySelector('[data-stream-id="primary-0"] path').getAttribute('d');
    await act(async () => target.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 90, clientY: 190 })));
    await act(async () => desk.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, pointerId: 0, clientX: 125, clientY: 170 })));
    const finalMovePath = container.querySelector('[data-marble-hit-target="primary-0"]').getAttribute('d');
    expect(finalMovePath).not.toBe(sourcePath);
    expect(container.querySelectorAll('[data-testid="nail-slot"]')[0].querySelector('[data-stream-id="primary-0"] path').getAttribute('d')).not.toBe(adjacentBefore);
    await act(async () => desk.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, pointerId: 0 })));
    expect(container.querySelector('[data-marble-hit-target="primary-0"]').getAttribute('d')).toBe(finalMovePath);
    await type(container.querySelector('input[aria-label="Selected Vein Opacity"]'), '.66');
    expect(container.querySelector('[data-marble-hit-target="primary-0"]').getAttribute('d')).toBe(finalMovePath);
    await click([...container.querySelectorAll('button')].find((button) => ['Save Design', 'Save Changes'].includes(button.textContent)));
    const savedCoordination = normalizeMarbleSetCoordination(JSON.parse(window.localStorage.getItem('anitaset.hero-design.v1:nail-desk-hero')).metadata.marbleSetCoordination); const savedCurve = savedCoordination.sharedFlowStreams;
    const selectedShared = savedCurve.find(({ sourceStreamId }) => sourceStreamId === 'primary-0');
    expect(selectedShared.deformed).toBe(true); expect(savedCurve.filter(({ id }) => id !== selectedShared.id).every(({ deformed }) => !deformed)).toBe(true);
    const secondProjection = projectSharedFlowStream(selectedShared, savedCoordination, 'nail-1'); const laterProjection = projectSharedFlowStream(selectedShared, savedCoordination, 'nail-5');
    [secondProjection, laterProjection].forEach((projection) => expect(projection.every(({ x, y }) => x >= -30 && x <= 230 && y >= 20 && y <= 310)).toBe(true));
    expect(secondProjection[0].projectedParameterRange).not.toEqual(laterProjection[0].projectedParameterRange);
    await act(async () => root.unmount()); root = createRoot(container); await act(async () => root.render(<NailDesignStudio />));
    expect(initialNailDeskHeroState().document.metadata.marbleSetCoordination.sharedFlowStreams).toEqual(savedCurve);
    window.SVGElement.prototype.getScreenCTM = originalMatrix; window.SVGSVGElement.prototype.createSVGPoint = originalPoint;
  });

  afterEach(() => { act(() => root.unmount()); container.remove(); window.localStorage.removeItem('anitaset.hero-design.v1:nail-desk-hero'); });

  it('uses Cream terminology, a compact safe HEX editor, and the shared premium bottle renderer', async () => {
    const finish = container.querySelector('select[aria-label="Finish"]');
    expect([...finish.options].map((option) => option.textContent)).toEqual(['Cream', 'Matte', 'Jelly', 'Glitter']);
    expect([...finish.options].map((option) => option.textContent)).not.toContain('Solid');
    const card = container.querySelector('[data-testid="active-polish-card"]');
    expect(card).toBeTruthy();
    expect(card.textContent).toContain('Active Polish');
    const bottleRegion = card.querySelector('.nail-design-studio__active-bottle');
    expect(bottleRegion).toBeTruthy();
    expect(bottleRegion.parentElement).toBe(card);
    expect(card.querySelector('.polish-bottle-figure').dataset.polishFinish).toBe('Cream');
    expect(card.querySelector('input[aria-label="Polish name"]')).toBeNull();
    expect(card.querySelector('input[aria-label="Opacity"]')).toBeNull();
    const details = card.querySelector('.nail-design-studio__active-details');
    expect([...details.querySelectorAll('label')].map((label) => label.firstChild.textContent)).toEqual(['Color / HEX', 'Finish']);
    const hex = container.querySelector('input[aria-label="Base Color HEX"]');
    expect(hex.classList.contains('nail-design-studio__hex-input')).toBe(true);
    await type(hex, '#ABCDEF'); await act(async () => hex.dispatchEvent(new FocusEvent('focusout', { bubbles: true })));
    expect(container.querySelector('input[type="color"]').value.toUpperCase()).toBe('#ABCDEF');
    expect(card.querySelector('.polish-bottle-figure').dataset.polishColor).toBe('#ABCDEF');
    await type(hex, '#BAD'); await act(async () => hex.dispatchEvent(new FocusEvent('focusout', { bubbles: true })));
    expect(hex.getAttribute('aria-invalid')).toBe('true');
  });

  it('keeps browser presentation from replacing the black Cream material paint servers', async () => {
    await editHex(container, '#000000');

    const nail = container.querySelector('svg[data-testid="stage-nail"]');
    const base = nail.querySelector('[data-material-layer="base-pigment"]');
    const materialLayers = [
      'base-pigment',
      'curvature-shadow',
      'edge-darkening',
      'material-diffusion',
      'reflection',
      'top-coat',
    ];

    expect(nail.dataset.renderColor).toBe('#000000');
    expect(base.getAttribute('fill')).toMatch(/^url\(#hero-material-0-pigment\)$/);
    // jsdom does not resolve SVG presentation attributes or paint servers into
    // computed style. It does expose author CSS overrides, which is the part of
    // the cascade this regression test is intended to catch.
    const computedBase = getComputedStyle(base);
    expect(computedBase.fill).toBe('');
    expect(computedBase.fill).not.toMatch(/#e990b1|#d94c70|#e8a0bf|rgb\(233, 144, 177\)/i);
    expect(base.getAttribute('opacity')).toBe('1');

    for (const layer of materialLayers) {
      const element = nail.querySelector(`[data-material-layer="${layer}"]`);
      const style = getComputedStyle(element);
      expect(style.fill).not.toMatch(/#e990b1|#d94c70|#e8a0bf|rgb\(233, 144, 177\)/i);
      expect(['', 'none']).toContain(style.filter);
      expect(['', 'normal']).toContain(style.mixBlendMode);
    }

    for (const ancestor of [nail, nail.parentElement, nail.parentElement.parentElement, nail.parentElement.parentElement.parentElement]) {
      const style = getComputedStyle(ancestor);
      expect(['', 'none']).toContain(style.filter);
      expect(['', '1']).toContain(style.opacity);
      expect(['', 'normal']).toContain(style.mixBlendMode);
      expect(['', undefined, 'none']).toContain(style.backdropFilter);
    }
  });

  it('restrains Cream-only Hero body whitening beneath the canonical clear coat', () => {
    const low = creamHeroSurfaceResponse(0);
    const salon = creamHeroSurfaceResponse(.68);
    const high = creamHeroSurfaceResponse(1);
    expect(low).toEqual({ apex: .08, primary: .04, edge: .1 });
    for (const role of ['apex', 'primary', 'edge']) {
      expect(salon[role]).toBeGreaterThan(low[role]);
      expect(high[role]).toBeGreaterThan(salon[role]);
      expect(high[role]).toBeLessThan(.16);
    }
    const nail = container.querySelector('svg[data-testid="stage-nail"]');
    expect(Number(nail.querySelector('[id^="hero-light-primary"] stop:nth-child(2)').getAttribute('stop-opacity'))).toBeLessThan(.05);
    expect(Number(nail.querySelector('[id^="hero-light-apex"] stop').getAttribute('stop-opacity'))).toBeLessThan(.05);
  });

  it('keeps Hero lighting subordinate to the Jelly wet-gel surface', () => {
    const low = jellyHeroSurfaceResponse(0);
    const salon = jellyHeroSurfaceResponse(.74);
    const high = jellyHeroSurfaceResponse(1);
    expect(low).toEqual({ apex: .16, primary: .06, edge: .16 });
    for (const role of ['apex', 'primary', 'edge']) {
      expect(salon[role]).toBeGreaterThan(low[role]);
      expect(high[role]).toBeGreaterThan(salon[role]);
      expect(high[role]).toBeLessThan(.3);
    }
  });

  it('gives dedicated Glitter Cream-family, Shine-responsive final Hero lighting', () => {
    expect(glitterHeroSurfaceResponse(0)).toEqual(creamHeroSurfaceResponse(0));
    expect(glitterHeroSurfaceResponse(1)).toEqual(creamHeroSurfaceResponse(1));
    const low = stageLightingOpacity('Glitter', 0, 'primary', .442);
    const high = stageLightingOpacity('Glitter', 1, 'primary', .442);
    expect(low).toBeCloseTo(.01768, 5);
    expect(high).toBeCloseTo(.03978, 5);
    expect(high).toBeGreaterThan(low * 2);
    expect(stageLightingOpacity('Glitter', .68, 'apex', .399)).toBeLessThan(.05);
    expect(stageLightingOpacity('Glitter', .68, 'primary', .442)).toBeLessThan(.05);
    expect(stageLightingOpacity('Solid', .68, 'primary', .442)).toBe(stageLightingOpacity('Cream', .68, 'primary', .442));
  });

  it('isolates Matte from generic Solid Hero lighting while retaining depth', () => {
    expect(['Solid', 'Marble', 'Cream', 'Jelly', 'Matte', 'Glitter'].map(surfaceMaterialFinish)).toEqual(['Cream', 'Cream', 'Cream', 'Jelly', 'Matte', 'Glitter']);
    expect(matteHeroSurfaceResponse).toEqual({ apex: .08, primary: .035, edge: .08 });
    for (const role of ['apex', 'primary', 'edge']) {
      expect(stageLightingOpacity('Matte', .08, role, 1)).toBeLessThan(stageLightingOpacity('Gradient', .08, role, 1) * .1);
    }
    expect(stageLightingOpacity('Solid', .08, 'primary', .42)).toBe(stageLightingOpacity('Cream', .08, 'primary', .42));
    expect(stageLightingOpacity('Cream', .68, 'primary', .42)).toBe(.42 * creamHeroSurfaceResponse(.68).primary);
    expect(stageLightingOpacity('Marble', .68, 'primary', .42)).toBe(stageLightingOpacity('Cream', .68, 'primary', .42));
    expect(stageLightingOpacity('Jelly', .74, 'primary', .42)).toBe(.42 * jellyHeroSurfaceResponse(.74).primary);

    const depth = container.querySelector('[id^="hero-light-depth"] stop:last-child');
    expect(Number(depth.getAttribute('stop-opacity'))).toBeGreaterThan(0);
  });

  it('saves polish to the single Polish Rack', async () => {
    await click(container.querySelector('button[aria-label="Save polish to Polish Rack"]'));
    expect(container.querySelector('[aria-live="polite"]').textContent).toContain('saved to Polish Rack');
    const lowerNames = [...container.querySelectorAll('.nail-design-studio__lower-polish > span')].map((node) => node.textContent.replace('★ ', ''));
    expect(lowerNames).toContain('#D94C70');
    expect(container.textContent).not.toContain('Blush Royalty');
    expect(container.querySelector('button[aria-label="Remove polish from Polish Rack"]')).toBeTruthy();
    expect(JSON.parse(window.localStorage.getItem('anitaset.designStudio.polishRack.v2'))).toEqual(expect.any(Array));
  });


  it('normalizes incompatible and legacy finish properties before Hero routing', async () => {
    const chrome = normalizePolishForFinish({ colorHex: '#123456', glitterDensity: .9 }, 'Chrome');
    expect(chrome.glitterDensity).toBeUndefined();
    expect(heroEffectForPolish(chrome).parameters.glitterDensity).toBeUndefined();
    const glitter = normalizePolishForFinish({ colorHex: '#123456', glitterDensity: .61, stripeWidth: .4 }, 'Glitter');
    expect(glitter.glitterDensity).toBe(.61);
    expect(glitter.stripeWidth).toBeUndefined();
    expect(heroEffectForPolish(glitter).parameters.glitterDensity).toBeUndefined();
    expect(normalizePolishForFinish({ glitterDensity: .8 }, 'retired-finish').finish).toBe('Cream');
    expect(normalizePolishForFinish({ colorHex: '#F2E9E7', veinColor: 'broken', veinDensity: Number.NaN }, 'Marble')).toMatchObject({ veinColor: '#8A405D', veinDensity: .42, marbleSeed: 'marble-layout-v1' });
    expect(heroEffectForPolish(normalizePolishForFinish({ finish: 'Marble', marbleSeed: 'saved-layout' }, 'Marble')).parameters).toMatchObject({ marbleSeed: 'saved-layout', marbleGeometryVersion: 2 });
    expect(normalizePolishForFinish({ finish: 'Marble', marbleSeed: 'legacy-layout' }, 'Marble', { marbleGeometryFallback: 1 }).marbleGeometryVersion).toBe(1);
    expect(normalizePolishForFinish({ finish: 'Marble', marbleGeometryVersion: 1 }, 'Marble', { marbleGeometryFallback: 1 }).marbleGeometryVersion).toBe(1);
    expect(normalizePolishForFinish({ finish: 'Marble', marbleGeometryVersion: 2 }, 'Marble', { marbleGeometryFallback: 1 }).marbleGeometryVersion).toBe(2);

    const select = container.querySelector('select[aria-label="Finish"]');
    for (const finish of ['Cream', 'Jelly', 'Matte', 'Glitter']) {
      await act(async () => { select.value = finish; select.dispatchEvent(new Event('change', { bubbles: true })); });
      expect(select.value).toBe(finish);
      expect(container.querySelector('[data-design-layer="polish"]')).toBeTruthy();
    }
  });

  it('keeps Glitter base, fleck, and density controls independent', async () => {
    const select = container.querySelector('select[aria-label="Finish"]');
    await act(async () => { select.value = 'Glitter'; select.dispatchEvent(new Event('change', { bubbles: true })); });
    const fleck = container.querySelector('input[aria-label="Fleck Color"]');
    const density = container.querySelector('input[aria-label="Glitter Density"]');
    expect(fleck).toBeTruthy(); expect(density).toBeTruthy();
    await type(fleck, '#7B2CBF');
    await type(density, '0.75');
    await editHex(container, '#A40A30');
    expect(fleck.value.toUpperCase()).toBe('#7B2CBF');
    expect(density.value).toBe('0.75');
    expect(container.querySelector('[data-material-profile="GlitterMaterial"]').dataset.materialBaseColor).toBe('#A40A30');
    expect(container.querySelector('[data-material-profile="GlitterMaterial"]').dataset.glitterFleckColor).toBe('#7B2CBF');
    expect(container.querySelector('[data-material-profile="GlitterMaterial"]').dataset.glitterParticleCount).toBe('3750');
  });

  it('hydrates legacy Glitter safely with a deterministic independent fleck fallback', () => {
    const legacy = normalizePolishForFinish({ finish: 'Glitter', colorHex: '#000000', glitterDensity: .25 }, 'Glitter');
    expect(legacy).toMatchObject({ colorHex: '#000000', fleckColor: '#E8D7A8', glitterDensity: .25 });
    expect(legacy.glitter).toEqual({ baseColor: '#000000', fleckColor: '#E8D7A8', density: .25 });
  });

  it('keeps hidden legacy finishes compatible when reopening a saved design', async () => {
    const legacy = normalizePolishForFinish({ colorHex: '#ABCDEF', metallicReflection: .55 }, 'Chrome-ready');
    expect(legacy).toMatchObject({ finish: 'Chrome-ready', colorHex: '#ABCDEF', metallicReflection: .55 });
    expect(heroEffectForPolish(legacy).id).toBe('Chrome');
  });

  it('updates the compact bottle material for every approved finish', async () => {
    const activeBottle = container.querySelector('.nail-design-studio__active-polish .polish-bottle-figure');
    expect(activeBottle.dataset.bottleRenderer).toBe('anitaset-signature-v1');
    expect(activeBottle.getAttribute('viewBox')).toBe('0 0 100 132');
    expect(activeBottle.querySelector('[data-bottle-layer="cap"]')).toBeTruthy();
    expect(activeBottle.querySelector('[data-bottle-layer="polish-content"]')).toBeTruthy();
    expect(activeBottle.querySelector('[data-bottle-layer="front-reflection"]')).toBeTruthy();
    const select = container.querySelector('select[aria-label="Finish"]');
    for (const finish of ['Cream', 'Matte', 'Jelly', 'Glitter']) {
      await act(async () => { select.value = finish; select.dispatchEvent(new Event('change', { bubbles: true })); });
      expect(container.querySelector('.nail-design-studio__active-polish .polish-bottle-figure').dataset.polishFinish).toBe(finish);
    }
    expect(container.querySelector('[data-bottle-material-layer="suspended-glitter-particles"] circle')).toBeTruthy();
    await click(container.querySelector('button[aria-label="Save polish to Polish Rack"]'));
    const rackBottles = [...container.querySelectorAll('.nail-design-studio__rack-disclosure .polish-bottle-figure')];
    expect(rackBottles.length).toBeGreaterThan(0);
    expect(rackBottles.every((bottle) => bottle.dataset.bottleRenderer === 'anitaset-signature-v1' && bottle.getAttribute('viewBox') === '0 0 100 132')).toBe(true);
  });

  it('separates Project Palette swatches, Recently Used bottles, and the Polish Rack', async () => {
    expect(container.querySelector('[data-testid="project-palette"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="project-palette"] .polish-bottle-figure')).toBeNull();
    expect(container.querySelector('[data-testid="recently-used"]')).toBeTruthy();
    expect(container.querySelector('.nail-design-studio__polish-rack')).toBeNull();
    expect(container.querySelector('.nail-design-studio__rack-disclosure[aria-label="Polish Rack"]')).toBeTruthy();

    const finish = container.querySelector('select[aria-label="Finish"]');
    await act(async () => { finish.value = 'Jelly'; finish.dispatchEvent(new Event('change', { bubbles: true })); });
    await editHex(container, '#AA3366');
    expect(container.querySelectorAll('[data-testid="project-palette-swatch"]')).toHaveLength(0);
    expect(container.querySelector('[data-testid="recently-used"] .polish-bottle-figure').dataset.polishFinish).toBe('Jelly');
    await act(async () => { finish.value = 'Cream'; finish.dispatchEvent(new Event('change', { bubbles: true })); });
    await act(async () => { finish.value = 'Jelly'; finish.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(container.querySelectorAll('[data-testid="project-palette-swatch"]')).toHaveLength(0);
    expect(container.querySelectorAll('[data-testid="recently-used"] .polish-bottle-figure')[0].dataset.polishFinish).toBe('Jelly');
    expect(container.querySelector('.nail-design-studio__rack-disclosure[aria-label="Polish Rack"]')).toBeTruthy();
  });

  it('adds only applied formulations to Project Palette and rejects duplicates', async () => {
    const finish = container.querySelector('select[aria-label="Finish"]');
    await editHex(container, '#AA3366');
    await act(async () => { finish.value = 'Jelly'; finish.dispatchEvent(new Event('change', { bubbles: true })); });
    await editHex(container, '#4455AA');
    await act(async () => { finish.value = 'Matte'; finish.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(container.querySelectorAll('[data-testid="project-palette-swatch"]')).toHaveLength(0);

    const apply = [...container.querySelectorAll('button')].find((item) => item.textContent === 'Apply Polish');
    await click(apply);
    expect(container.querySelectorAll('[data-testid="project-palette-swatch"]')).toHaveLength(1);
    expect(container.querySelector('[data-testid="project-palette-swatch"]').dataset.polishFinish).toBe('Matte');
    expect(container.querySelector('[data-testid="project-palette-swatch"]').getAttribute('aria-label')).toBe('Select #4455AA Matte');
    expect(container.querySelector('[data-testid="project-palette-swatch"]').title).toBe('#4455AA · Matte');
    await click(apply);
    expect(container.querySelectorAll('[data-testid="project-palette-swatch"]')).toHaveLength(1);

    await editHex(container, '#118855');
    await act(async () => { finish.value = 'Cream'; finish.dispatchEvent(new Event('change', { bubbles: true })); });
    await editHex(container, '#EE8844');
    expect(container.querySelectorAll('[data-testid="project-palette-swatch"]')).toHaveLength(1);
    await click(apply);
    expect(container.querySelectorAll('[data-testid="project-palette-swatch"]')).toHaveLength(2);
  });

  it('undoes selected berry coats from Index without losing a bare Thumb or independent Middle Marble', async () => {
    await click(container.querySelector('input[name="composition"][value="full"]'));
    const slots = () => container.querySelectorAll('[data-testid="nail-slot"]');
    const tile = i => slots()[i].querySelector('[data-testid="stage-nail"]');
    const toggle = i => act(async () => slots()[i].dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true })));
    await click(slots()[1]);
    await editHex(container, '#1057BA');
    await click(container.querySelector('.nail-design-studio__apply-polish'));
    await toggle(0);
    await toggle(1);
    await click([...container.querySelectorAll('input[name="polish-scope"]')].find(item => item.parentElement.textContent === 'Selected Nails'));
    await editHex(container, '#B50E48');
    await click(container.querySelector('.nail-design-studio__apply-polish'));
    await click(slots()[2]);
    await click([...container.querySelectorAll('[role="tab"]')].find(item => item.textContent === 'Effects'));
    await chooseEffect('Marble');
    const vein = () => tile(2).querySelector('[data-marble-stream] path')?.getAttribute('d');
    const original = vein();
    expect(original).toBeTruthy();
    await click(slots()[1]);
    await click(container.querySelector('[aria-label="Undo"]'));
    expect(tile(1).dataset.appliedPolishColor).toBe('#1057BA');
    expect(tile(1).dataset.renderColor).toBe('#1057BA');
    expect(tile(0).querySelector('[data-hero-base-surface]')).toBeTruthy();
    expect(vein()).toBe(original);
    await click(slots()[0]);
    await click(container.querySelector('[aria-label="Redo"]'));
    for (const index of [0, 1]) {
      expect(tile(index).dataset.renderColor).toBe('#B50E48');
      expect(tile(index).dataset.appliedPolishColor).toBe('#B50E48');
    }
    expect(vein()).toBe(original);
  });

  it.each([['Left Hand', 0, 5], ['Right Hand', 5, 5], ['Full Set', 0, 10]])(
    'restores all bare targets for %s in one step', async (scope, start, count) => {
      await click(container.querySelector('input[name="composition"][value="full"]'));
      await click(container.querySelectorAll('[data-testid="nail-slot"]')[start]);
      await click([...container.querySelectorAll('input[name="polish-scope"]')].find(item => item.parentElement.textContent === scope));
      await editHex(container, '#B50E48');
      await click(container.querySelector('.nail-design-studio__apply-polish'));
      const colors = () => [...container.querySelectorAll('[data-testid="stage-nail"]')].map(tile =>
        tile.querySelector('[data-hero-base-surface]') ? null : tile.dataset.renderColor);
      const expected = Array(10).fill(null).fill('#B50E48', start, start + count);
      expect(colors()).toEqual(expected);
      await click(container.querySelector('[aria-label="Undo"]'));
      expect(colors()).toEqual(Array(10).fill(null));
      await click(container.querySelector('[aria-label="Redo"]'));
      expect(colors()).toEqual(expected);
    });

  it('restores the bare nail on Undo after previewing and applying a first coat', async () => {
    const stage = () => container.querySelector('[data-testid="stage-nail"]');
    const command = label => container.querySelector(`button[aria-label="${label}"]`);
    expect(stage().querySelector('[data-hero-base-surface]')).toBeTruthy();
    await editHex(container, '#B50E48');
    await click([...container.querySelectorAll('button')].find(button => button.textContent === 'Apply Polish'));
    expect(stage().querySelector('[data-design-layer="polish"]')).toBeTruthy();
    await click(command('Undo'));
    expect(stage().querySelector('[data-hero-base-surface]')).toBeTruthy();
    expect(stage().querySelector('[data-design-layer="polish"]')).toBeNull();
    await click(command('Redo'));
    expect(stage().querySelector('[data-design-layer="polish"]')).toBeTruthy();
  });

  it('keeps same-color applied material formulations distinct and restores them from Project Palette', async () => {
    const finish = container.querySelector('select[aria-label="Finish"]');
    const apply = [...container.querySelectorAll('button')].find((item) => item.textContent === 'Apply Polish');
    await editHex(container, '#CC6699');
    await type(container.querySelector('input[aria-label="Opacity"]'), '0.61');
    await click(apply);
    await act(async () => { finish.value = 'Jelly'; finish.dispatchEvent(new Event('change', { bubbles: true })); });
    await click(apply);

    const swatches = [...container.querySelectorAll('[data-testid="project-palette-swatch"]')];
    expect(swatches).toHaveLength(2);
    expect(swatches.map((swatch) => swatch.dataset.polishFinish)).toEqual(['Cream', 'Jelly']);

    await act(async () => { finish.value = 'Glitter'; finish.dispatchEvent(new Event('change', { bubbles: true })); });
    await editHex(container, '#123456');
    expect(container.querySelectorAll('[data-testid="project-palette-swatch"]')).toHaveLength(2);
    await click(swatches[0]);
    expect(finish.value).toBe('Cream');
    expect(container.querySelector('input[aria-label="Base Color HEX"]').value).toBe('#CC6699');
    expect(container.querySelector('input[aria-label="Opacity"]').value).toBe('0.61');
    expect(container.querySelector('.nail-design-studio__active-polish .polish-bottle-figure').dataset.polishFinish).toBe('Cream');
  });

  it('relocates opacity to the material properties while keeping the shared Hero polish state', async () => {
    const properties = container.querySelector('[data-testid="polish-material-properties"]');
    expect(properties.getAttribute('aria-label')).toBe('Polish material properties');
    expect([...properties.querySelectorAll(':scope > label')].slice(0, 3).map((label) => label.firstChild.textContent)).toEqual(['Opacity', 'Shine', 'Viscosity']);
    const opacity = properties.querySelector('input[aria-label="Opacity"]');
    await type(opacity, '0.43');
    expect(properties.querySelector('label output').textContent).toBe('43%');
    expect(container.querySelector('.nail-design-studio__active-polish .polish-bottle-figure').dataset.polishOpacity).toBe('0.43');
    expect(container.querySelector('[data-design-layer="polish"]').getAttribute('opacity')).toBe('0.43');
  });

  it('renders all finishes through reusable, ordered material layers', async () => {
    expect(Object.keys(MATERIAL_PROFILES)).toEqual(['Cream', 'Matte', 'Jelly', 'Glitter']);
    expect(materialProfile('Matte').reflection).toBeLessThan(materialProfile('Cream').reflection);
    expect(materialProfile('Jelly').transmission).toBeGreaterThan(0);
    const select = container.querySelector('select[aria-label="Finish"]');
    for (const finish of ['Cream', 'Matte', 'Jelly', 'Glitter']) {
      await act(async () => { select.value = finish; select.dispatchEvent(new Event('change', { bubbles: true })); });
      const renderer = container.querySelector('[data-testid="stage-nail"] [data-material-renderer]');
      expect(renderer.dataset.materialProfile).toBe(finish === 'Jelly' ? 'HybridJelly' : `${finish}Material`);
      const layers = [...renderer.querySelectorAll('[data-material-layer]')].map((node) => node.dataset.materialLayer);
      expect(layers.slice(0, 3)).toEqual(finish === 'Jelly'
        ? ['shape-mask', 'base-pigment', 'curvature-shadow']
        : ['base-pigment', 'curvature-shadow', 'edge-darkening']);
      expect(layers).toContain('reflection');
      expect(layers).toContain('top-coat');
      const stage = container.querySelector('[data-testid="stage-nail"]');
      expect(stage.dataset.lightingColorModel).toBe(finish === 'Cream' ? 'neutral-achromatic' : 'hero-environment');
      expect([...stage.querySelectorAll('[id^="hero-light-apex"] stop, [id^="hero-light-primary"] stop, [id^="hero-light-edge"] stop')].every((stop) => stop.getAttribute('stop-color') === '#ffffff' || stop.getAttribute('stop-color') === '#FFFFFF')).toBe(true);
    }
    expect(container.querySelector('[data-material-layer="glitter-particle-field"] ellipse')).toBeTruthy();
  });

  it('uses the filled star to unsave the active formulation from both racks', async () => {
    await click(container.querySelector('button[aria-label="Save polish to Polish Rack"]'));
    expect(container.querySelectorAll('button[aria-label="#D94C70 #D94C70 Cream polish bottle preview"]')).toHaveLength(1);
    await click(container.querySelector('button[aria-label="Remove polish from Polish Rack"]'));
    expect(container.querySelector('button[aria-label="Save polish to Polish Rack"]')).toBeTruthy();
    expect(container.textContent).toContain('removed from Polish Rack');
    expect(container.querySelector('button[aria-label="Favorite Blush Royalty"]')).toBeNull();
  });
  it('applies one formulation to each explicit scope as a logical undoable action', async () => {
    await click(container.querySelector('input[name="composition"][value="full"]'));
    for (const scope of ['current', 'left', 'right', 'full']) {
      await click(container.querySelector(`.nail-design-studio__apply-scope input[name="polish-scope"]:nth-of-type(1)`) || container.querySelector(`input[name="polish-scope"]`));
      const radio = [...container.querySelectorAll('input[name="polish-scope"]')].find((item) => item.parentElement.textContent === ({ current: 'Current Nail', left: 'Left Hand', right: 'Right Hand', full: 'Full Set' }[scope]));
      await click(radio); await click([...container.querySelectorAll('button')].find((item) => item.textContent === 'Apply Polish'));
    }
    expect(container.querySelectorAll('.nail-design-studio__nail-polish[data-polish-finish="Cream"]')).toHaveLength(10);
    await click(container.querySelector('button[aria-label="Undo"]'));
    await click(container.querySelector('button[aria-label="Redo"]'));
    expect(container.querySelectorAll('.nail-design-studio__nail-polish[data-polish-finish="Cream"]')).toHaveLength(10);
    await click(container.querySelectorAll('[data-testid="nail-slot"]')[1]);
    await click([...container.querySelectorAll('input[name="polish-scope"]')].find((item) => item.parentElement.textContent === 'Selected Nails'));
    await click([...container.querySelectorAll('button')].find((item) => item.textContent === 'Apply Polish'));
    expect(container.querySelector('[aria-live="polite"]').textContent).toContain('Select at least one nail');
    await act(async () => container.querySelectorAll('[data-testid="nail-slot"]')[1].dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true })));
    await click([...container.querySelectorAll('button')].find((item) => item.textContent === 'Apply Polish'));
    expect(container.querySelector('[aria-live="polite"]').textContent).toContain('to 1 nail');
    await click(container.querySelector('button[aria-label="Save Design"],button[aria-label="Save Changes"]'));
    const reopened = JSON.parse(window.localStorage.getItem('anitaset.hero-design.v1:nail-desk-hero')).metadata;
    expect(reopened.polishFormulations).toHaveLength(10);
    expect(reopened.activePolishFormulation).toMatchObject({ name: 'Blush Royalty', finish: 'Cream' });
  });

  it('live-previews the editing color on the real stage nail before Apply and commits it only on Apply', async () => {
    await editHex(container, '#E8A0BF');
    await click(container.querySelector('.nail-design-studio__apply-polish'));
    let stageNail = container.querySelector('svg[data-testid="stage-nail"]');
    expect(stageNail.dataset.appliedPolishColor).toBe('#E8A0BF');

    await editHex(container, '#030303');
    stageNail = container.querySelector('svg[data-testid="stage-nail"]');
    expect(container.querySelector('.nail-design-studio__active-details input[aria-label="Base Color HEX"]').value).toBe('#030303');
    expect(stageNail.dataset.activePolishColor).toBe('#030303');
    expect(stageNail.dataset.renderColor).toBe('#030303');
    expect(stageNail.dataset.appliedPolishColor).toBe('#E8A0BF');
    expect(stageNail.querySelector('[data-material-renderer] stop').getAttribute('stop-color')).toBe('#030303');
    expect(stageNail.querySelector('[data-material-renderer]').dataset.materialBaseColor).toBe('#030303');
    expect(stageNail.dataset.effectOverlayCount).toBe('0');
    expect(stageNail.dataset.lightingColorModel).toBe('neutral-achromatic');
    expect([...stageNail.querySelectorAll('[id^="hero-light-"] stop')].every((stop) => ['#FFFFFF', '#000000'].includes(stop.getAttribute('stop-color')))).toBe(true);

    await click(container.querySelector('.nail-design-studio__apply-polish'));
    stageNail = container.querySelector('svg[data-testid="stage-nail"]');
    expect(stageNail.dataset.renderColor).toBe('#030303');
    expect(stageNail.dataset.appliedPolishColor).toBe('#030303');
  });

  it('routes continuous Shine changes into the real stage Cream clear coat', async () => {
    const shine = container.querySelector('input[aria-label="Shine"]');
    const samples = [];
    for (const value of ['0', '.25', '.5', '.75', '1']) {
      await type(shine, value);
      const material = container.querySelector('svg[data-testid="stage-nail"] [data-material-profile="CreamMaterial"]');
      samples.push(Number(material.dataset.clearCoatReflection));
      expect(material.dataset.materialShine).toBe(Number(value).toFixed(2));
      expect(Number(material.dataset.clearCoatTopCoat)).toBeGreaterThan(0);
    }
    expect(samples).toEqual([...samples].sort((a, b) => a - b));
    expect(new Set(samples)).toHaveProperty('size', 5);
  });

  it('keeps the saved color on every nail when a legacy design has no polish metadata', async () => {
    const saved = createHeroDesignDocument({ id: 'nail-desk-hero', name: 'Legacy polish', shapeId: 'Almond', maskId: 'almond-mask' });
    saved.nail.effect = heroEffectForPolish(normalizePolishForFinish({ colorHex: '#123456' }, 'Cream'));
    window.localStorage.setItem('anitaset.hero-design.v1:nail-desk-hero', JSON.stringify(saved));
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
    await click(container.querySelector('input[name="composition"][value="full"]'));
    expect([...container.querySelectorAll('[data-testid="stage-nail"]')].map(nail => nail.dataset.renderColor))
      .toEqual(Array(10).fill('#123456'));
  });

  it('applies Ombré to the current nail without replacing any base polish', async () => {
    const button = name => [...container.querySelectorAll('button')].find(item => item.textContent === name);
    await click(container.querySelector('input[name="composition"][value="full"]'));
    await click([...container.querySelectorAll('input[name="polish-scope"]')]
      .find(item => item.parentElement.textContent === 'Full Set'));
    await click(button('Apply Polish'));
    await click(container.querySelector('#nail-tool-effects'));
    await chooseEffect('Gradient');
    await click(button('Apply Ombré'));
    await click(container.querySelector('#nail-tool-polish'));
    expect(container.querySelectorAll('[data-design-layer="polish"][data-hero-effect="Solid"]')).toHaveLength(10);
    expect(container.querySelectorAll('[data-effect-layer="ombre"]')).toHaveLength(1);
  });

  it('keeps the other thumb unchanged while previewing and applying scoped polish', async () => {
    const button = name => [...container.querySelectorAll('button')].find(item => item.textContent === name);
    await click(container.querySelector('input[name="composition"][value="full"]'));
    const thumbs = () => [0, 5].map(index => container.querySelectorAll('[data-testid="stage-nail"]')[index]);
    const rightColor = thumbs()[1].dataset.renderColor;
    await editHex(container, '#336699');
    await click(button('Apply Polish'));
    expect(thumbs().map(nail => nail.dataset.renderColor)).toEqual(['#336699', rightColor]);
    const rightThumb = container.querySelectorAll('[data-testid="nail-slot"]')[5];
    await act(async () => rightThumb.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true })));
    await click([...container.querySelectorAll('input[name="polish-scope"]')]
      .find(item => item.parentElement.textContent === 'Selected Nails'));
    await editHex(container, '#AA5577');
    expect(thumbs().map(nail => nail.dataset.renderColor)).toEqual(['#336699', '#AA5577']);
    await click(button('Apply Polish'));
    expect(thumbs()[1].dataset.appliedPolishColor).toBe('#AA5577');
    await click(rightThumb);
    expect(thumbs().map(nail => nail.dataset.renderColor)).toEqual(['#336699', '#AA5577']);
  });

  it('keeps repeated colors and finish changes live while isolating stored colors across a full set', async () => {
    for (const color of ['#000000', '#FFFFFF', '#991435', '#07152F', '#E8A0BF']) {
      await editHex(container, color);
      expect(container.querySelector('svg[data-testid="stage-nail"]').dataset.renderColor).toBe(color);
    }
    const finish = container.querySelector('select[aria-label="Finish"]');
    await act(async () => { finish.value = 'Jelly'; finish.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(container.querySelector('svg[data-testid="stage-nail"]').dataset.renderColor).toBe('#E8A0BF');
    await click(container.querySelector('.nail-design-studio__apply-polish'));

    await click(container.querySelector('input[name="composition"][value="full"]'));
    await click(container.querySelectorAll('[data-testid="nail-slot"]')[1]);
    await editHex(container, '#07152F');
    await click(container.querySelector('.nail-design-studio__apply-polish'));
    await editHex(container, '#991435');
    const nails = container.querySelectorAll('svg[data-testid="stage-nail"]');
    expect(nails[0].dataset.renderColor).toBe('#E8A0BF');
    expect(nails[1].dataset.renderColor).toBe('#991435');
    expect(nails[1].dataset.appliedPolishColor).toBe('#07152F');

    await click(container.querySelectorAll('[data-testid="nail-slot"]')[0]);
    expect(container.querySelectorAll('svg[data-testid="stage-nail"]')[0].dataset.renderColor).toBe('#E8A0BF');
    await click(container.querySelectorAll('[data-testid="nail-slot"]')[1]);
    expect(container.querySelectorAll('svg[data-testid="stage-nail"]')[1].dataset.renderColor).toBe('#07152F');
  });
});

describe('MAT-F02C finish-gated stage lighting', () => {
  const LIGHT_COLOR = '#34A6C8';

  const renderLoadedFinish = async (finish) => {
    const formulation = normalizePolishForFinish({ colorHex: '#030303', finish }, finish);
    const heroDocument = createHeroDesignDocument({ id: 'nail-desk-hero', name: 'Lighting test', shapeId: 'Almond', maskId: 'almond-mask' });
    heroDocument.nail.effect = heroEffectForPolish(formulation);
    heroDocument.lighting = { ...heroDocument.lighting, color: LIGHT_COLOR };
    heroDocument.metadata.activePolishFormulation = formulation;
    window.localStorage.setItem('anitaset.hero-design.v1:nail-desk-hero', JSON.stringify(heroDocument));
    container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
    return container.querySelector('svg[data-testid="stage-nail"]');
  };

  afterEach(() => {
    act(() => root.unmount()); container.remove();
    window.localStorage.removeItem('anitaset.hero-design.v1:nail-desk-hero');
  });

  it('keeps Cream lighting achromatic when a loaded design configures colored light', async () => {
    const nail = await renderLoadedFinish('Cream');
    expect(nail.dataset.renderColor).toBe('#030303');
    expect(nail.dataset.lightingColorModel).toBe('neutral-achromatic');
    for (const id of ['apex', 'primary', 'edge']) {
      expect([...nail.querySelectorAll(`[id^="hero-light-${id}"] stop`)].every((stop) => stop.getAttribute('stop-color') === '#FFFFFF')).toBe(true);
    }
    expect([...nail.querySelectorAll('[id^="hero-light-depth"] stop')].every((stop) => stop.getAttribute('stop-color') === '#000000')).toBe(true);
  });

  it.each(['Matte', 'Glitter', 'Jelly'])('preserves configured Hero Lighting colors for %s', async (finish) => {
    const nail = await renderLoadedFinish(finish);
    expect(nail.dataset.lightingColorModel).toBe('hero-environment');
    for (const id of ['apex', 'primary', 'edge']) {
      expect([...nail.querySelectorAll(`[id^="hero-light-${id}"] stop`)].every((stop) => stop.getAttribute('stop-color') === LIGHT_COLOR)).toBe(true);
    }
    expect([...nail.querySelectorAll('[id^="hero-light-depth"] stop')].every((stop) => stop.getAttribute('stop-color') === '#000000')).toBe(true);
  });
});

describe('new Nail Design Studio command bar', () => {
  beforeEach(async () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    jest.useRealTimers();
  });

  it('renders the stacked studio title without an AnitaSet logo', () => {
    const bar = container.querySelector('[data-testid="nail-design-studio-command-bar"]');
    const titleLines = [...bar.querySelectorAll('h1 > span')].map((node) => node.textContent);
    expect(titleLines).toEqual(['Nail', 'Design Studio™']);
    expect(bar.querySelector('img[alt="AnitaSet"]')).toBeNull();
    expect(container.querySelector('.nail-design-studio__tool-ribbon').compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
  });

  it('keeps every command in its approved group with accessible controls', () => {
    const expected = {
      Design: ['New Design', 'Open Saved Design', 'Save Design', 'Save As'],
      Edit: ['Undo', 'Redo'],
      Publish: ['Preview', 'Export'],
    };
    const bar = container.querySelector('[data-testid="nail-design-studio-command-bar"]');
    Object.entries(expected).forEach(([groupName, commands]) => {
      const group = bar.querySelector(`section[aria-label="${groupName}"]`);
      expect(group.querySelector('h2').textContent).toBe(groupName);
      expect([...group.querySelectorAll('.nail-design-studio__command-button')].map((button) => button.getAttribute('aria-label'))).toEqual(commands);
      group.querySelectorAll('button').forEach((button) => {
        expect(button.type).toBe('button');
        expect(button.title).toBeTruthy();
      });
    });
  });

  it('opens and closes Saved Designs and exposes the separate inline nameplate', async () => {
    await click(container.querySelector('button[aria-label="Open Saved Design"]'));
    expect(container.querySelector('[role="dialog"][aria-label="Saved Designs"]')).toBeTruthy();
    expect(container.querySelector('button[aria-label="Open current design menu"]').getAttribute('aria-expanded')).toBe('true');
    await click(container.querySelector('button[aria-label="Close Saved Designs"]'));
    expect(container.querySelector('[role="dialog"][aria-label="Saved Designs"]')).toBeNull();
    expect(container.querySelector('.nail-design-studio__design-control')).toBeTruthy();
  });

  it('renames inline with Enter and Escape while retaining save and history behavior', async () => {
    const nameplate = () => container.querySelector('.nail-design-studio__design-name');
    const originalName = nameplate().textContent;
    const edit = container.querySelector('section[aria-label="Edit"]');
    const undo = edit.querySelector('[aria-label="Undo"]');
    const redo = edit.querySelector('[aria-label="Redo"]');
    await click(container.querySelector('.nail-design-studio__design-name'));
    let input = container.querySelector('input[aria-label="Rename design"]');
    await type(input, 'Summer Chrome Collection');
    await keyDown(input, 'Enter');
    expect(container.querySelector('.nail-design-studio__design-name').textContent).toBe('Summer Chrome Collection');
    expect(container.querySelector('button[aria-label="Save Design"],button[aria-label="Save Changes"]')).toBeTruthy();
    expect(container.querySelector('button[aria-label="Undo"]').disabled).toBe(false);

    await click(container.querySelector('.nail-design-studio__design-name'));
    input = container.querySelector('input[aria-label="Rename design"]');
    await type(input, 'Cancelled name');
    await keyDown(input, 'Escape');
    expect(container.querySelector('.nail-design-studio__design-name').textContent).toBe('Summer Chrome Collection');
    expect(redo.disabled).toBe(true);
    await click(undo);
    expect(nameplate().textContent).toBe(originalName);
    expect(undo.disabled).toBe(true);
    expect(redo.disabled).toBe(false);
    await click(redo);
    expect(nameplate().textContent).toBe('Summer Chrome Collection');
    expect(undo.disabled).toBe(false);
    expect(redo.disabled).toBe(true);
  });

  it('represents saving and saved states and correctly disables unavailable history', async () => {
    jest.useFakeTimers();
    expect(container.querySelector('button[aria-label="Undo"]').disabled).toBe(true);
    expect(container.querySelector('button[aria-label="Redo"]').disabled).toBe(true);
    await click(container.querySelector('button[aria-label="Save As"]'));
    await click(container.querySelector('button[aria-label="Save Design"],button[aria-label="Save Changes"]'));
    expect(container.querySelector('button[aria-label="Saving…"]')).toBeNull();
    expect(container.querySelector('button[aria-label="Save Changes"]').disabled).toBe(true);
  });

  it('keeps Design Details and the inspiration pinboard in Design Properties', () => {
    const properties = container.querySelector('#design-properties-panel');
    expect(properties.querySelector('details[aria-label="Design Details"]')).toBeTruthy();
    expect(properties.querySelector('input[type="file"][multiple]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Info"]')).toBeNull();
    expect(container.querySelector('[aria-label="Asset Library shortcuts"]')).toBeNull();
    expect(container.querySelector('main [aria-label="Workspace View selector"]')).toBeTruthy();
  });

  it('saves and reopens an uploaded design reference', async () => {
    const input = container.querySelector('#design-properties-panel input[type="file"]');
    const image = 'data:image/webp;base64,YQ==';
    const NativeImage = window.Image;
    const createUrl = URL.createObjectURL;
    const revokeUrl = URL.revokeObjectURL;
    const getContext = jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: jest.fn() });
    const toDataURL = jest.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(image);
    window.Image = class {
      naturalWidth = 800;
      naturalHeight = 400;
      async decode() {}
    };
    URL.createObjectURL = jest.fn(() => 'blob:reference');
    URL.revokeObjectURL = jest.fn();
    try {
      Object.defineProperty(input, 'files', { value: [new File(['x'], 'client-look.webp', { type: 'image/webp' })] });
      await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
      expect(container.querySelector('[aria-label="Preview client-look"]')).toBeTruthy();
      await click(container.querySelector('button[aria-label="Save Design"], button[aria-label="Save Changes"]'));
      await act(async () => root.unmount());
      root = createRoot(container);
      await act(async () => root.render(<NailDesignStudio />));
      await click(container.querySelector('[aria-label="Preview client-look"]'));
      expect(container.querySelector('img[alt="client-look"]').getAttribute('src')).toBe(image);
      await click(container.querySelector('[aria-label="Remove client-look"]'));
      expect(container.querySelector('[aria-label="Preview client-look"]')).toBeNull();
    } finally {
      window.Image = NativeImage;
      URL.createObjectURL = createUrl;
      URL.revokeObjectURL = revokeUrl;
      getContext.mockRestore();
      toDataURL.mockRestore();
    }
  });
});

describe('Founder-approved Nail Tool Kit', () => {
  const labels = ['Polish', 'French Tip', 'Brush', 'Sticker Studio™', 'Charm Studio™', 'Gems', 'Effects', '3D Objects', 'Transfer Foils', 'Top Coat'];
  const accents = ['#FF2DA0', '#F5C04A', '#FF7A45', '#B96CFF', '#34E5F2', '#68B7FF', '#C8FF4A', '#22F0C7', '#F0CE82', '#FF6FCF'];

  beforeEach(async () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const tabs = () => [...container.querySelectorAll('[role="tab"]')];

  it('renders all categories in order with distinct approved accents and compact semantics', () => {
    expect(tabs().map((tab) => tab.textContent)).toEqual(labels);
    expect(tabs().map((tab) => tab.dataset.accent)).toEqual(accents);
    expect(new Set(tabs().map((tab) => tab.dataset.accent)).size).toBe(labels.length);
    expect(container.querySelector('.nail-design-studio__tool-list').getAttribute('role')).toBe('tablist');
    tabs().forEach((tab) => {
      expect(tab.getAttribute('aria-controls')).toBe('creative-tools-panel');
      expect(tab.querySelector('svg').getAttribute('aria-hidden')).toBe('true');
    });
  });

  it('defaults to Polish and updates the Creative Tools tab panel without replacing studio state', async () => {
    expect(tabs()[0].getAttribute('aria-selected')).toBe('true');
    expect(container.querySelector('[role="tabpanel"] h2').textContent).toBe('Polish');
    await click(tabs()[4]);
    expect(tabs()[4].getAttribute('aria-selected')).toBe('true');
    expect(tabs()[0].getAttribute('aria-selected')).toBe('false');
    expect(container.querySelector('[role="tabpanel"] h2').textContent).toBe('Charm Studio™');
    expect(container.querySelector('[aria-label="Nail Desk"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Design properties panel"]')).toBeTruthy();
  });

  it('supports roving focus with arrows, Home, and End, then activation with Enter and Space', async () => {
    tabs()[0].focus();
    await keyDown(tabs()[0], 'ArrowRight');
    expect(document.activeElement.textContent).toBe('French Tip');
    expect(tabs()[1].getAttribute('aria-selected')).toBe('false');
    await keyDown(tabs()[1], 'Enter');
    expect(tabs()[1].getAttribute('aria-selected')).toBe('true');
    await keyDown(tabs()[1], 'End');
    expect(document.activeElement.textContent).toBe('Top Coat');
    await keyDown(tabs().at(-1), ' ');
    expect(tabs().at(-1).getAttribute('aria-selected')).toBe('true');
    await keyDown(tabs().at(-1), 'Home');
    expect(document.activeElement.textContent).toBe('Polish');
    await keyDown(tabs()[0], 'ArrowLeft');
    expect(document.activeElement.textContent).toBe('Top Coat');
  });

  it('keeps the Tool Kit immediately beneath the locked Command Bar', () => {
    const studio = container.querySelector('[data-testid="new-nail-design-studio"]');
    const bar = container.querySelector('[data-testid="nail-design-studio-command-bar"]');
    const ribbon = container.querySelector('.nail-design-studio__tool-ribbon');
    expect([...studio.children].indexOf(ribbon)).toBe([...studio.children].indexOf(bar) + 1);
  });
});

describe('DS-TK01A French Tip integration', () => {
  beforeEach(async () => {
    window.localStorage.removeItem('anitaset.hero-design.v1:nail-desk-hero');
    container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
  });
  afterEach(() => { act(() => root.unmount()); container.remove(); window.localStorage.removeItem('anitaset.hero-design.v1:nail-desk-hero'); });

  it('replaces Technique navigation with working French Tip controls', async () => {
    expect([...container.querySelectorAll('[role="tab"]')].some((tab) => tab.textContent === 'Technique')).toBe(false);
    const tab = [...container.querySelectorAll('[role="tab"]')].find((item) => item.textContent === 'French Tip');
    await click(tab);
    expect(container.querySelector('[data-testid="french-tip-controls"]')).toBeTruthy();
    expect(container.querySelector('[role="tabpanel"] h2').textContent).toBe('French Tip');
  });

  it('enables, edits, targets, renders, and disables the legacy French Tip region', async () => {
    await click([...container.querySelectorAll('[role="tab"]')].find((item) => item.textContent === 'French Tip'));
    const enabled = [...container.querySelectorAll('button')].find((button) => button.textContent === '+ Add French Tip');
    await click(enabled);
    let region = container.querySelector('[data-design-layer="french-tip"]');
    expect(region).toBeTruthy();
    expect(region.dataset.frenchTipStyle).toBe('classic');

    const color = container.querySelector('input[aria-label="French Tip color"]');
    await act(async () => { Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(color, '#123456'); color.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(container.querySelector('[data-design-layer="french-tip"] [data-material-renderer]').dataset.materialInputColor).toBe('#123456');

    await click(container.querySelector('input[name="french-scope"][value="full"]') || [...container.querySelectorAll('input[name="french-scope"]')].at(-1));
    await click([...container.querySelectorAll('button')].find((button) => button.textContent === 'Apply French Tip'));
    await click([...container.querySelectorAll('input[name="composition"]')].find((input) => input.value === 'full'));
    expect(container.querySelectorAll('[data-design-layer="french-tip"]')).toHaveLength(10);

    await click([...container.querySelectorAll('button')].find((button) => button.textContent === 'Remove French Tip'));
    expect(container.querySelectorAll('[data-design-layer="french-tip"]')).toHaveLength(9);
  });

  it('paints transparent gold Marble beneath an uninterrupted blue Glitter French Tip', async () => {
    await editHex(container, '#000000');
    await click([...container.querySelectorAll('[role="tab"]')].find((item) => item.textContent === 'French Tip'));
    await click([...container.querySelectorAll('button')].find((button) => button.textContent === '+ Add French Tip'));
    const frenchControls = container.querySelector('[data-testid="french-tip-controls"]');
    await click([...frenchControls.querySelectorAll('button')].find((button) => button.textContent === 'Glitter'));
    const tipColor = frenchControls.querySelector('input[aria-label="French Tip color"]');
    await act(async () => { Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(tipColor, '#164E9B'); tipColor.dispatchEvent(new Event('change', { bubbles: true })); });
    const creamDepthStop = container.querySelector('[id^="hero-light-depth"] stop:last-child').getAttribute('stop-opacity');
    const creamDepthOpacity = container.querySelector('[data-hero-lighting-layer="full-surface-depth"]').getAttribute('opacity');

    await click([...container.querySelectorAll('[role="tab"]')].find((item) => item.textContent === 'Effects'));
    await chooseEffect('Marble');
    const veinColor = container.querySelector('input[aria-label="Selected Vein Color"]');
    await act(async () => { Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(veinColor, '#D4AF37'); veinColor.dispatchEvent(new Event('change', { bubbles: true })); });

    const nail = container.querySelector('svg[data-testid="stage-nail"]');
    const material = nail.querySelector('[data-design-layer="polish"]');
    const marble = nail.querySelector('[data-effect-layer="marble"]');
    const french = nail.querySelector('[data-design-layer="french-tip"]');
    const depth = nail.querySelector('[data-hero-lighting-layer="full-surface-depth"]');
    expect(nail.dataset.renderColor).toBe('#000000');
    expect(nail.dataset.lightingColorModel).toBe('neutral-achromatic');
    expect(material.closest('[data-material-renderer]').dataset.materialProfile).toBe('CreamMaterial');
    expect(material.dataset.polishFinish).toBe('Cream');
    expect(material.dataset.heroEffect).toBe('Marble');
    expect(material.getAttribute('fill')).toMatch(/^url\(#hero-material-0-pigment\)$/);
    expect(marble.dataset.marbleAlpha).toBe('localized-stream-geometry-only');
    expect(marble.querySelector('[data-stream-id="primary-0"] [data-vein-component="variable-width-ribbon"]')).toBeTruthy();
    expect(marble.querySelector('[data-stream-id="primary-0"] [data-material-profile="CreamMaterial"]').dataset.materialInputColor).toBe('#D4AF37');
    expect(french.dataset.frenchTipType).toBe('Glitter');
    expect(french.querySelector('[data-material-renderer]').dataset.materialInputColor).toBe('#164E9B');
    expect(marble.compareDocumentPosition(french) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(french.compareDocumentPosition(marble) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    expect(depth.dataset.surfaceFinish).toBe('Solid');
    expect(depth.getAttribute('opacity')).toBe(creamDepthOpacity);
    expect(nail.querySelector('[id^="hero-light-depth"] stop:last-child').getAttribute('stop-opacity')).toBe(creamDepthStop);
    expect(french.compareDocumentPosition(depth) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('keeps every transformed, softened, and metallic Marble component inside the stationary Hero clip', async () => {
    await click([...container.querySelectorAll('[role="tab"]')].find((item) => item.textContent === 'Effects'));
    await chooseEffect('Marble');
    const veinColor = container.querySelector('input[aria-label="Selected Vein Color"]');
    await act(async () => { Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(veinColor, '#D4AF37'); veinColor.dispatchEvent(new Event('change', { bubbles: true })); });

    await click([...container.querySelectorAll('details summary')].find((summary) => summary.textContent === 'Transform'));
    const cases = [['Marble Scale', '2.5'], ['Marble Rotation', '47']];
    for (const [label, value] of cases) {
      await type(container.querySelector(`input[aria-label="${label}"]`), value);
      const marble = container.querySelector('[data-effect-layer="marble"]');
      const transformed = marble.firstElementChild;
      expect(marble.dataset.marbleClipAuthority).toBe('hero-nail-mask');
      expect(marble.getAttribute('clip-path')).toBe('url(#hero-effect-mask-0)');
      expect(marble.hasAttribute('transform')).toBe(false);
      expect(transformed.hasAttribute('transform')).toBe(true);
      expect([...marble.querySelectorAll('path')].every((path) => transformed.contains(path))).toBe(true);
    }

    const softness = container.querySelector('input[aria-label="Selected Vein Softness"]');
    await type(softness, softness.max || '4');
    const marble = container.querySelector('[data-effect-layer="marble"]');
    const localizedBlur = marble.querySelector('[data-vein-component="localized-diffusion"]');
    expect(localizedBlur.getAttribute('style')).toContain('blur');
    expect(marble.contains(localizedBlur)).toBe(true);
    expect(marble.querySelector('[data-vein-component="metallic-highlight"]')).toBeTruthy();
    expect(marble.querySelector('[data-vein-component="mineral-fragments"]')).toBeTruthy();
    expect(marble.querySelectorAll('[data-vein-component="variable-width-ribbon"]').length).toBeGreaterThan(0);
  });

  it('synchronizes direct Marble selection and local formulation/taper controls without painting hit targets', async () => {
    await click([...container.querySelectorAll('[role="tab"]')].find((item) => item.textContent === 'Effects'));
    await chooseEffect('Marble');
    const hit = container.querySelector('[data-marble-hit-target="primary-1"]');
    expect(hit.getAttribute('stroke')).toBe('transparent'); expect(hit.getAttribute('fill')).toBe('none');
    await act(async () => hit.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })));
    expect(container.querySelector('[role="option"][aria-selected="true"]').textContent).toContain('Primary 2');
    expect(container.querySelector('[data-marble-selection="primary-1"]')).toBeTruthy();
    const finish = container.querySelector('select[aria-label="Selected Vein Finish"]');
    await act(async () => { finish.value = 'Glitter'; finish.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(container.querySelector('[data-stream-id="primary-1"] [data-material-profile="GlitterMaterial"]')).toBeTruthy();
    await click([...container.querySelectorAll('details summary')].find((summary) => summary.textContent === 'Accessible geometry'));
    await type(container.querySelector('input[aria-label="Start Width"]'), '2.5'); await type(container.querySelector('input[aria-label="End Width"]'), '.25');
    const ribbon = container.querySelector('[data-stream-id="primary-1"] [data-vein-component="variable-width-ribbon"]');
    expect(ribbon.dataset.widthProfile).toBe('2.5,1,0.25');
    expect(ribbon.getAttribute('d')).toMatch(/Z$/);
    expect(container.querySelectorAll('[data-stream-id="primary-1"] [data-marble-control-point]').length).toBeGreaterThanOrEqual(4);
    expect(container.querySelectorAll('[data-stream-id="primary-1"] [data-marble-width-handle]').length).toBe(3);
    expect(container.querySelector('[data-marble-hit-target="primary-1"]').closest('[data-effect-layer="marble"]')).toBe(container.querySelectorAll('[data-effect-layer="marble"]')[1]);
    expect([...container.querySelectorAll('details summary')].some((summary) => summary.textContent === 'Accessible geometry')).toBe(true);
  });

  it('adds, duplicates, hides, and deletes independently persisted Marble streams', async () => {
    await click([...container.querySelectorAll('[role="tab"]')].find((item) => item.textContent === 'Effects'));
    await chooseEffect('Marble');
    await click([...container.querySelectorAll('.nail-design-studio__marble-add button')].find((button) => button.textContent.includes('Secondary')));
    const selected = container.querySelector('[role="option"][aria-selected="true"]'); expect(selected.textContent).toContain('Custom Secondary');
    const customId = selected.closest('button').getAttribute('key') || container.querySelector('[data-stream-id^="custom-secondary-"]').dataset.streamId;
    expect(container.querySelector(`[data-stream-id="${customId}"] [data-marble-width-handle]`)).toBeTruthy();
    const finish = container.querySelector('select[aria-label="Selected Vein Finish"]'); await act(async () => { finish.value = 'Glitter'; finish.dispatchEvent(new Event('change', { bubbles: true })); });
    await click([...container.querySelectorAll('button')].find((button) => button.textContent === 'Duplicate'));
    const customStreams = container.querySelectorAll('[data-stream-id^="custom-secondary-"]'); expect(customStreams.length).toBeGreaterThanOrEqual(2);
    expect([...customStreams].some((stream) => stream.querySelector('[data-material-profile="GlitterMaterial"]'))).toBe(true);
    await click([...container.querySelectorAll('button')].find((button) => button.textContent === 'Hide Vein')); expect([...container.querySelectorAll('[role="option"]')].find((option) => option.getAttribute('aria-selected') === 'true').textContent).toContain('Off');
    await click([...container.querySelectorAll('button')].find((button) => button.textContent === 'Show Vein'));
    const confirm = jest.spyOn(window, 'confirm').mockReturnValue(true); await click([...container.querySelectorAll('button')].find((button) => button.textContent === 'Delete')); expect(confirm).toHaveBeenCalled(); confirm.mockRestore();
  });

  it('removes deleted generated veins from active selection while keeping Hide reversible', async () => {
    await click([...container.querySelectorAll('[role="tab"]')].find((item) => item.textContent === 'Effects'));
    await chooseEffect('Marble');
    await act(async () => container.querySelector('[data-marble-hit-target="primary-1"]').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 })));
    await click([...container.querySelectorAll('button')].find((button) => button.textContent === 'Hide Vein'));
    expect([...container.querySelectorAll('[role="option"]')].some((option) => option.textContent.includes('Primary 2') && option.textContent.includes('Off'))).toBe(true);
    await click([...container.querySelectorAll('button')].find((button) => button.textContent === 'Show Vein'));
    const confirm = jest.spyOn(window, 'confirm').mockReturnValue(true); await click([...container.querySelectorAll('button')].find((button) => button.textContent === 'Delete')); confirm.mockRestore();
    expect([...container.querySelectorAll('[role="option"]')].some((option) => option.textContent.includes('Primary 2'))).toBe(false);
    expect(container.querySelector('[data-stream-id="primary-1"]')).toBeNull(); expect(container.querySelector('[data-marble-hit-target="primary-1"]')).toBeNull(); expect(container.querySelector('[data-marble-selection="primary-1"]')).toBeNull();
    expect(container.querySelector('[role="option"][aria-selected="true"]')).toBeTruthy();
    expect(container.querySelector('[data-stream-id="primary-1"]')).toBeNull();
  });

  it('moves one selected vein and edits the authoritative width profile in Marble coordinates', async () => {
    await click([...container.querySelectorAll('[role="tab"]')].find((item) => item.textContent === 'Effects'));
    await chooseEffect('Marble');
    const identity = { inverse: () => identity };
    const originalMatrix = window.SVGElement.prototype.getScreenCTM; const originalPoint = window.SVGSVGElement.prototype.createSVGPoint;
    window.SVGElement.prototype.getScreenCTM = () => identity;
    window.SVGSVGElement.prototype.createSVGPoint = () => ({ x: 0, y: 0, matrixTransform() { return { x: this.x, y: this.y }; } });
    const desk = container.querySelector('[data-testid="nail-stage-container"]');
    const target = container.querySelector('[data-marble-hit-target="primary-1"]');
    const before = target.getAttribute('d');
    const otherBefore = container.querySelector('[data-stream-id="primary-0"] [data-vein-component="variable-width-ribbon"]').getAttribute('d');
    const transformBefore = container.querySelector('[data-marble-transform]').dataset.marbleTransform;
    await act(async () => target.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 10, clientY: 10 })));
    await act(async () => desk.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, button: 0, clientX: 22, clientY: 4 })));
    expect(container.querySelector('[data-marble-hit-target="primary-1"]').getAttribute('d')).not.toBe(before);
    const finalLivePath = container.querySelector('[data-marble-hit-target="primary-1"]').getAttribute('d');
    expect(container.querySelector('[data-stream-id="primary-0"] [data-vein-component="variable-width-ribbon"]').getAttribute('d')).toBe(otherBefore);
    expect(container.querySelector('[data-marble-transform]').dataset.marbleTransform).toBe(transformBefore);
    await act(async () => desk.dispatchEvent(new MouseEvent('pointerup', { bubbles: true })));
    expect(container.querySelector('[data-marble-hit-target="primary-1"]').getAttribute('d')).toBe(finalLivePath);
    await type(container.querySelector('input[aria-label="Selected Vein Opacity"]'), '.61');
    expect(container.querySelector('[data-marble-hit-target="primary-1"]').getAttribute('d')).toBe(finalLivePath);
    await click([...container.querySelectorAll('button')].find((button) => ['Save Design', 'Save Changes'].includes(button.textContent)));
    const saved = JSON.parse(window.localStorage.getItem('anitaset.hero-design.v1:nail-desk-hero'));
    expect(createMarbleVeinModel(saved.nail.effect, 'nail-desk-hero:nail-0').find(({ id }) => id === 'primary-1').path).toBe(finalLivePath);
    const width = container.querySelector('[data-marble-width-handle="start"] rect');
    const profileBefore = container.querySelector('[data-stream-id="primary-1"] [data-vein-component="variable-width-ribbon"]').dataset.widthProfile;
    await act(async () => width.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 10, clientY: 10 })));
    await act(async () => desk.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, button: 0, clientX: 40, clientY: 40 })));
    expect(container.querySelector('[data-stream-id="primary-1"] [data-vein-component="variable-width-ribbon"]').dataset.widthProfile).not.toBe(profileBefore);
    expect(container.querySelectorAll('[data-marble-width-handle]').length).toBe(3);
    window.SVGElement.prototype.getScreenCTM = originalMatrix; window.SVGSVGElement.prototype.createSVGPoint = originalPoint;
  });

  it('lists only rendered veins plus intentional hidden/custom streams', async () => {
    await click([...container.querySelectorAll('[role="tab"]')].find((item) => item.textContent === 'Effects'));
    await chooseEffect('Marble');
    const listed = () => [...container.querySelectorAll('[aria-label="Marble Veins"] [role="option"]')];
    const renderedIds = new Set([...container.querySelectorAll('[data-effect-layer="marble"]:not(:has([data-marble-hit-target])) [data-stream-id]')].map((node) => node.dataset.streamId));
    expect(listed()).toHaveLength(renderedIds.size);
    expect(listed().every((option) => option.dataset.visible === 'true')).toBe(true);
    expect(listed().some((option) => option.textContent.includes('Secondary 4'))).toBe(false);
    await click([...container.querySelectorAll('.nail-design-studio__marble-add button')].find((button) => button.textContent.includes('Hairline')));
    expect(listed().some((option) => option.textContent.includes('Custom Hairline'))).toBe(true);
    await click([...container.querySelectorAll('button')].find((button) => button.textContent === 'Hide Vein'));
    expect(listed().some((option) => option.textContent.includes('Custom Hairline') && option.textContent.includes('Off'))).toBe(true);
  });

  it('projects width drags through the unrotated Marble group coordinate space', async () => {
    await click([...container.querySelectorAll('[role="tab"]')].find((item) => item.textContent === 'Effects'));
    await chooseEffect('Marble');
    const scale = container.querySelector('input[aria-label="Marble Scale"]');
    const rotation = container.querySelector('input[aria-label="Marble Rotation"]');
    await type(scale, '2'); await type(rotation, '60');

    const radians = Math.PI / 3; const globalScale = 2;
    const toScreen = ({ x, y }) => ({ x: globalScale * (x * Math.cos(radians) - y * Math.sin(radians)), y: globalScale * (x * Math.sin(radians) + y * Math.cos(radians)) });
    const groupInverse = { apply: ({ x, y }) => ({ x: (x * Math.cos(radians) + y * Math.sin(radians)) / globalScale, y: (-x * Math.sin(radians) + y * Math.cos(radians)) / globalScale }) };
    const rotatedDiamondInverse = { apply: ({ x, y }) => ({ x: (x + y) / Math.SQRT2, y: (y - x) / Math.SQRT2 }) };
    const originalMatrix = window.SVGElement.prototype.getScreenCTM; const originalPoint = window.SVGSVGElement.prototype.createSVGPoint;
    const groupMatrix = jest.fn(() => ({ inverse: () => groupInverse })); const diamondMatrix = jest.fn(() => ({ inverse: () => rotatedDiamondInverse }));
    window.SVGSVGElement.prototype.createSVGPoint = () => ({ x: 0, y: 0, matrixTransform(matrix) { return matrix.apply(this); } });
    const desk = container.querySelector('[data-testid="nail-stage-container"]');
    const ribbonProfile = () => container.querySelector('[data-stream-id="primary-0"] [data-vein-component="variable-width-ribbon"]').dataset.widthProfile.split(',').map(Number);
    const dragWidth = async (position, localDelta) => {
      const handle = container.querySelector(`[data-marble-width-handle="${position}"]`); const diamond = handle.querySelector('rect');
      handle.getScreenCTM = groupMatrix; diamond.getScreenCTM = diamondMatrix;
      const screenDelta = toScreen(localDelta);
      await act(async () => diamond.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 0, clientY: 0 })));
      await act(async () => desk.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, button: 0, clientX: screenDelta.x, clientY: screenDelta.y })));
      await act(async () => desk.dispatchEvent(new MouseEvent('pointerup', { bubbles: true })));
      return diamond;
    };
    const handleDirection = (position) => {
      const handle = container.querySelector(`[data-marble-width-handle="${position}"]`); const line = handle.querySelector('line');
      const x = Number(line.getAttribute('x2')) - Number(line.getAttribute('x1')); const y = Number(line.getAttribute('y2')) - Number(line.getAttribute('y1')); const length = Math.hypot(x, y);
      return { normal: { x: x / length, y: y / length }, tangent: { x: -y / length, y: x / length } };
    };

    for (const [position, index] of [['start', 0], ['middle', 1], ['end', 2]]) {
      const before = ribbonProfile(); const { normal } = handleDirection(position);
      const diamond = await dragWidth(position, { x: normal.x * 4, y: normal.y * 4 }); const after = ribbonProfile();
      expect(diamond.getAttribute('transform')).toMatch(/^rotate\(45 /);
      expect(after[index]).toBeGreaterThan(before[index]);
      expect(after.filter((_, profileIndex) => profileIndex !== index)).toEqual(before.filter((_, profileIndex) => profileIndex !== index));
    }
    const increased = ribbonProfile(); const { normal, tangent } = handleDirection('start');
    await dragWidth('start', { x: -normal.x * 4, y: -normal.y * 4 });
    expect(ribbonProfile()[0]).toBeLessThan(increased[0]);
    const beforeTangent = ribbonProfile(); await dragWidth('start', { x: tangent.x * 8, y: tangent.y * 8 });
    const afterTangent = ribbonProfile();
    expect(Math.abs(afterTangent[0] - beforeTangent[0])).toBeLessThan(.1);
    expect(afterTangent.slice(1)).toEqual(beforeTangent.slice(1));
    expect(groupMatrix).toHaveBeenCalled(); expect(diamondMatrix).not.toHaveBeenCalled();
    expect(container.querySelector('[data-marble-transform]').getAttribute('transform')).toContain('rotate(60) scale(2)');
    window.SVGElement.prototype.getScreenCTM = originalMatrix; window.SVGSVGElement.prototype.createSVGPoint = originalPoint;
  });

  it('gives Move Marble precedence over the direct vein editing overlay and restores editing afterward', async () => {
    await click([...container.querySelectorAll('[role="tab"]')].find((item) => item.textContent === 'Effects'));
    await chooseEffect('Marble');
    const pointer = (type, pointerId, clientX, clientY) => {
      const event = new MouseEvent(type, { bubbles: true, button: 0, clientX, clientY });
      Object.defineProperty(event, 'pointerId', { value: pointerId });
      return event;
    };

    // Direct selection and handles remain authoritative while Move Marble is off.
    await act(async () => container.querySelector('[data-marble-hit-target="primary-1"]').dispatchEvent(pointer('pointerdown', 1, 100, 100)));
    expect(container.querySelector('[role="option"][aria-selected="true"]').textContent).toContain('Primary 2');
    const controlPoint = container.querySelector('[data-stream-id="primary-1"] [data-marble-control-point]');
    expect(controlPoint).toBeTruthy();

    const selectedPath = container.querySelector('[data-stream-id="primary-1"] [data-vein-component="variable-width-ribbon"]').getAttribute('d');
    const nailSvg = controlPoint.ownerSVGElement;
    nailSvg.createSVGPoint = () => ({ x: 0, y: 0, matrixTransform: () => ({ x: 130, y: 190 }) });
    controlPoint.getScreenCTM = () => ({ inverse: () => ({}) });
    controlPoint.setPointerCapture = jest.fn();
    controlPoint.hasPointerCapture = jest.fn(() => true);
    controlPoint.releasePointerCapture = jest.fn();
    await act(async () => controlPoint.dispatchEvent(pointer('pointerdown', 6, 100, 100)));

    const moveButton = [...container.querySelectorAll('button')].find((button) => button.textContent === 'Move Marble');
    await click(moveButton);
    expect(controlPoint.releasePointerCapture).toHaveBeenCalledWith(6);
    expect(moveButton.getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelector('[data-marble-hit-target]')).toBeNull();
    expect(container.querySelector('[data-marble-control-point]')).toBeNull();
    expect(container.querySelector('[data-marble-selection]')).toBeNull();

    const stage = container.querySelector('[data-testid="nail-stage-container"]');
    const nail = container.querySelector('svg[data-testid="stage-nail"]');
    nail.setPointerCapture = jest.fn();
    await act(async () => nail.dispatchEvent(pointer('pointerdown', 7, 100, 100)));
    await act(async () => stage.dispatchEvent(pointer('pointermove', 7, 124, 116)));
    expect(container.querySelector('[data-marble-transform]').getAttribute('transform')).toContain('translate(24 16)');
    expect(container.querySelector('[data-stream-id="primary-1"] [data-vein-component="variable-width-ribbon"]').getAttribute('d')).toBe(selectedPath);

    // Empty nail space uses that same established stage-level Marble transform.
    await act(async () => stage.dispatchEvent(pointer('pointerup', 7, 124, 116)));
    await act(async () => nail.dispatchEvent(pointer('pointerdown', 8, 40, 40)));
    await act(async () => stage.dispatchEvent(pointer('pointermove', 8, 46, 49)));
    expect(container.querySelector('[data-marble-transform]').getAttribute('transform')).toContain('translate(30 25)');

    await click(moveButton);
    expect(container.querySelector('[data-marble-hit-target="primary-1"]')).toBeTruthy();
    expect(container.querySelector('[data-marble-selection="primary-1"]')).toBeTruthy();
  });

  it('composes selected-vein opacity once across every localized material child', async () => {
    await click([...container.querySelectorAll('[role="tab"]')].find((item) => item.textContent === 'Effects'));
    await chooseEffect('Marble');
    const finish = container.querySelector('select[aria-label="Selected Vein Finish"]');
    const opacity = container.querySelector('input[aria-label="Selected Vein Opacity"]');
    const initialPath = container.querySelector('[data-stream-id="primary-0"] [data-vein-component="variable-width-ribbon"]').getAttribute('d');
    for (const formulation of ['Cream', 'Jelly', 'Matte', 'Glitter']) {
      await act(async () => { finish.value = formulation; finish.dispatchEvent(new Event('change', { bubbles: true })); });
      await type(opacity, '0');
      const group = container.querySelector('[data-stream-id="primary-0"] [data-vein-component="localized-formulation"]');
      expect(group.getAttribute('opacity')).toBe('0');
      expect(group.querySelector('[data-material-renderer]')).toBeTruthy();
      if (formulation === 'Glitter') expect(group.querySelectorAll('[data-material-layer="glitter-particle-field"] ellipse').length).toBeGreaterThan(0);
      expect(container.querySelector('[data-stream-id="primary-0"] [data-vein-component="variable-width-ribbon"]').getAttribute('d')).toBe(initialPath);
    }
    await type(opacity, '.5');
    const half = container.querySelector('[data-stream-id="primary-0"] [data-vein-component="localized-formulation"]');
    expect(half.getAttribute('opacity')).toBe('0.5');
    expect(half.querySelector('[data-vein-component="variable-width-ribbon"]').getAttribute('opacity')).toBe('1');
    await type(opacity, '1');
    expect(container.querySelector('[data-stream-id="primary-0"] [data-vein-component="localized-formulation"]').getAttribute('opacity')).toBe('1');
    expect(container.querySelector('[data-stream-id="primary-0"] [data-vein-component="variable-width-ribbon"]').getAttribute('d')).toBe(initialPath);
  });

  it('generates deterministic Glitter populations from independent ribbon-local bounds', async () => {
    await click([...container.querySelectorAll('[role="tab"]')].find((item) => item.textContent === 'Effects'));
    await chooseEffect('Marble');
    const makeGlitter = async () => { const finish = container.querySelector('select[aria-label="Selected Vein Finish"]'); await act(async () => { finish.value = 'Glitter'; finish.dispatchEvent(new Event('change', { bubbles: true })); }); };
    await makeGlitter();
    const first = container.querySelector('[data-stream-id="primary-0"]');
    const firstMaterial = first.querySelector('[data-material-profile="GlitterMaterial"]');
    const firstCount = Number(firstMaterial.dataset.glitterParticleCount);
    const fullCount = glitterParticleField('#8A405D', '#FFFFFF', .46, GLITTER_REFERENCE_BOUNDS).length;
    expect(firstCount).toBeGreaterThan(0); expect(firstCount).toBeLessThan(fullCount / 2);
    expect(first.querySelector('[data-material-layer="glitter-particle-field"]').getAttribute('clip-path')).toMatch(/glitter-mask/);
    const firstBounds = first.querySelector('[data-vein-component="localized-formulation"]').dataset.localBounds;
    await click([...container.querySelectorAll('[role="option"]')].find((option) => option.textContent.includes('Primary 2'))); await makeGlitter();
    const second = container.querySelector('[data-stream-id="primary-1"]');
    expect(second.querySelector('[data-vein-component="localized-formulation"]').dataset.localBounds).not.toBe(firstBounds);
    expect(Number(second.querySelector('[data-material-profile="GlitterMaterial"]').dataset.glitterParticleCount)).toBeLessThan(fullCount / 2);
    expect(container.querySelector('[data-effect-layer="marble"]').getAttribute('clip-path')).toMatch(/hero-effect-mask/);
  });

  it('loads both mounted metadata and legacy French Tip layer persistence', () => {
    expect(loadFrenchTips({ metadata: { frenchTips: [{ style: 'v', colorHex: '#ABCDEF', tipType: 'Matte' }] } })[0]).toMatchObject({ style: 'v', colorHex: '#ABCDEF', tipType: 'Matte' });
    expect(loadFrenchTips({ nails: [{ layers: [{ type: 'frenchTip', visible: true, data: { preset: 'deep', colorHex: '#FEDCBA' } }] }] })[0]).toMatchObject({ preset: 'deep', colorHex: '#FEDCBA', tipType: 'Cream' });
  });

  it('offers material and geometry separately without changing the base nail material', async () => {
    await click([...container.querySelectorAll('button')].find(button => button.textContent === 'Apply Polish'));
    await click([...container.querySelectorAll('[role="tab"]')].find((item) => item.textContent === 'French Tip'));
    await click([...container.querySelectorAll('button')].find((button) => button.textContent === '+ Add French Tip'));
    const controls = container.querySelector('[data-testid="french-tip-controls"]');
    expect(controls.textContent).not.toContain('Preset');
    expect(['Cream', 'Jelly', 'Matte', 'Glitter'].every((type) => controls.querySelector(`button[aria-pressed][type="button"]`) && controls.textContent.includes(type))).toBe(true);
    expect(['Classic', 'Deep', 'Angled', 'V-French', 'Reverse'].every((style) => controls.textContent.includes(style))).toBe(true);
    const base = container.querySelector('[data-design-layer="polish"]');
    const baseFinish = base.dataset.polishFinish;
    for (const type of ['Cream', 'Jelly', 'Matte', 'Glitter']) {
      await click([...controls.querySelectorAll('button')].find((button) => button.textContent === type));
      expect(container.querySelector('[data-design-layer="french-tip"]').dataset.frenchTipType).toBe(type);
      expect(container.querySelector('[data-design-layer="polish"]')).toBe(base);
      expect(base.dataset.polishFinish).toBe(baseFinish);
    }
    await click([...controls.querySelectorAll('button')].find((button) => button.textContent === 'V-French'));
    expect(container.querySelector('[data-design-layer="french-tip"]').dataset.frenchTipStyle).toBe('v');
  });
});

describe('adaptive Nail Desk', () => {
  beforeEach(async () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    localStorage.clear();
  });

  const button = (label) => [...container.querySelectorAll('button')].find((item) => item.textContent === label);

  it('places Nail Shape immediately before the existing Nail Desk view controls', async () => {
    const controls = container.querySelector('[aria-label="Nail Desk view controls"]');
    expect([...controls.querySelectorAll('button, output')].map((control) => control.textContent)).toEqual(['Nail Shape', 'Nail Size', 'Fit to View', 'Copy Nail', 'Paste Nail', 'Clear Nail', 'Diffused Light', 'Angle Preview', '−', '100%', '+', 'Focus Mode']);
    expect(container.querySelector('[data-testid="nail-design-studio-command-bar"] button[aria-haspopup="listbox"]')).toBeNull();

    await click(button('Nail Shape'));
    await click(button('Square'));
    expect(container.querySelector('[data-testid="stage-nail"]').dataset.nailShape).toBe('square');
  });

  it('bridges Polish Studio controls directly to the Hero engines', async () => {
    const studio = container.querySelector('[aria-label="Polish Studio"]');
    expect(studio.dataset.heroMaterialEngine).toBe('Hero Material Engine');
    expect(studio.dataset.heroEffectEngine).toBe('Hero Effect Engine');
    expect(container.querySelector('[aria-label="Polish panel"]')).toBeNull();
    expect(['Active Polish', 'Project Palette', 'Recently Used'].every((label) => studio.textContent.includes(label))).toBe(true);
    const finish = container.querySelector('select[aria-label="Finish"]');
    await act(async () => { finish.value = 'Glitter'; finish.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(container.querySelector('[data-design-layer="polish"]').dataset.heroEffect).toBe('Solid');

    const color = container.querySelector('input[aria-label="Base Color picker"]');
    await act(async () => { color.value = '#123456'; color.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(container.querySelector('[data-design-layer="polish"]').dataset.heroEffect).toBe('Solid');
    expect(container.querySelector('button[aria-label="Save Design"],button[aria-label="Save Changes"]')).toBeTruthy();

    const viscosity = container.querySelector('input[aria-label="Viscosity"]');
    expect(viscosity.disabled).toBe(false);
    await type(viscosity, '0.35');
    expect(container.querySelector('input[aria-label="Viscosity"]').value).toBe('0.35');
  });

  it('uses one Hero effect document from both Polish and Effects Studio', async () => {
    const polish = container.querySelector('[aria-label="Polish Studio"]');
    const documentId = polish.dataset.heroDocumentId;
    await click(button('Effects'));
    const effects = container.querySelector('[aria-label="Effects Studio"]');
    await chooseEffect('Gradient');
    expect(effects.dataset.heroDocumentId).toBe(documentId);
    expect(effectButton('Gradient').getAttribute('aria-pressed')).toBe('true');
    expect(effects.querySelector('input[aria-label="Direction"]')).toBeTruthy();
    expect(container.querySelector('[data-design-layer="polish"]')).toBeNull();
  });

  it('gives Effects exclusive ownership of existing treatments without changing polish history', async () => {
    const applyPolish = [...container.querySelectorAll('button')].find((item) => item.textContent === 'Apply Polish');
    await click(applyPolish);
    const paletteCount = container.querySelectorAll('[data-testid="project-palette-swatch"]').length;
    const recentCount = container.querySelectorAll('[data-testid="recently-used"] [role="listitem"]').length;

    await click(button('Effects'));
    const effects = container.querySelector('[aria-label="Effects Studio"]');
    expect([...effects.querySelectorAll('[aria-label="Effect"] button')].map(button => button.textContent)).toEqual(['Ombré', 'Chrome', 'Cat Eye', 'Aura', 'Color Block', 'Etching Tip', 'Embossing', 'Liquid Aquarium', 'Encapsulation', 'Blooming Gel']);
    expect(effects.querySelector('[aria-label="Project Palette"]')).toBeNull();
    expect(effects.querySelector('[aria-label="Recently Used"]')).toBeNull();
    expect([...effects.querySelectorAll('button')].some((item) => item.textContent === 'Apply Polish')).toBe(false);

    for (const [index, [value, expectedControl]] of [['Gradient', 'Direction'], ['Marble', 'Selected Vein Opacity'], ['Chrome', 'Sponge Width'], ['Cat Eye', 'Stripe strength']].entries()) {
      await chooseEffect(value);
      expect(container.querySelector('[data-design-layer="polish"]').dataset.heroEffect).toBe(['Chrome', 'Cat Eye'].includes(value) ? 'Marble' : value === 'Gradient' ? 'Solid' : value);
      expect(effects.querySelector(`[aria-label="${expectedControl}"]`)).toBeTruthy();
      if (value === 'Marble') {
        const marble = container.querySelector('[data-effect-layer="marble"]');
        expect(marble.dataset.marbleAlpha).toBe('localized-stream-geometry-only');
        expect(marble.getAttribute('clip-path')).toMatch(/hero-effect-mask/);
        expect(marble.querySelector('[data-vein-component="variable-width-ribbon"]')).toBeTruthy();
        expect(marble.querySelector('[data-vein-component="localized-formulation"]')).toBeTruthy();
        expect(marble.querySelector('[data-vein-component="fracture"]')).toBeTruthy();
        expect(marble.querySelector('[data-vein-component="mineral-fragments"]')).toBeTruthy();
      }
      const effectColor = effects.querySelector('input[aria-label="Base Color picker"]');
      if (['Gradient', 'Marble', 'Chrome'].includes(value)) expect(effectColor).toBeNull();
      else if (value !== 'Cat Eye') {
        const color = `#${String(index + 1).repeat(6)}`;
        await act(async () => { Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(effectColor, color); effectColor.dispatchEvent(new Event('change', { bubbles: true })); });
        expect(container.querySelector('svg[data-testid="stage-nail"]').dataset.activePolishColor).toBe(color);
      }
    }

    await chooseEffect('ColorBlock');
    expect(container.querySelector('[data-design-layer="polish"]').dataset.heroEffect).toBe('Marble');
    const block = effects.querySelector('[aria-label="Color Block controls"]');
    expect(block.querySelector('input[aria-label="Color A"]')).toBeTruthy();
    expect(block.querySelector('input[aria-label="Color B"]')).toBeTruthy();
    for (const direction of ['vertical', 'horizontal', 'diagonal']) {
      await click([...block.querySelectorAll('[aria-label="Block Direction"] button')]
        .find(control => control.textContent.startsWith(direction.charAt(0).toUpperCase() + direction.slice(1))));
      expect(block.querySelector('[data-effect-layer="color-block"]').dataset.blockDirection).toBe(direction);
    }

    await click(button('Polish'));
    expect(container.querySelectorAll('[data-testid="project-palette-swatch"]').length).toBe(paletteCount);
    expect(container.querySelectorAll('[data-testid="recently-used"] [role="listitem"]').length).toBe(recentCount);

    const polishFinish = container.querySelector('select[aria-label="Finish"]');
    await act(async () => { polishFinish.value = 'Cream'; polishFinish.dispatchEvent(new Event('change', { bubbles: true })); });
    const beforePolishColorCount = container.querySelectorAll('[data-testid="recently-used"] [role="listitem"]').length;
    const polishColor = container.querySelector('input[aria-label="Base Color picker"]');
    await act(async () => { Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(polishColor, '#A1B2C3'); polishColor.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(container.querySelectorAll('[data-testid="recently-used"] [role="listitem"]').length).toBe(beforePolishColorCount + 1);
    expect(container.querySelectorAll('[data-testid="project-palette-swatch"]').length).toBe(paletteCount);
    await click([...container.querySelectorAll('button')].find((item) => item.textContent === 'Apply Polish'));
    expect(container.querySelectorAll('[data-testid="project-palette-swatch"]').length).toBe(paletteCount + 1);
  });

  it('reopens the pre-415 diagonal reveal without changing the artwork or neighboring nails', async () => {
    // Fictional document authored using the Negative Space controls on 61425fb2.
    const key = 'anitaset.hero-design.v1:nail-desk-hero';
    localStorage.setItem(key, JSON.stringify(legacyDiagonal));
    const open = async name => {
      await click(button('Open Saved Design'));
      const dialog = container.querySelector('[aria-label="Saved Designs"]');
      await click([...dialog.querySelectorAll('li button')].find(item => item.getAttribute('aria-label') === name || item.textContent.includes(name)));
    };
    const checkReveal = () => {
      const nail = container.querySelector('[data-testid="nail-slot"][data-active="true"]');
      const region = nail.querySelector('mask [data-negative-space-region="diagonal-band"]');
      expect(nail.getAttribute('aria-label')).toBe('Select Left Thumb');
      expect(['x', 'y', 'width', 'height', 'transform'].map(attr => region.getAttribute(attr)))
        .toEqual(['120.88', '-44.5', '65.12', '435', 'rotate(65 153.44 173)']);
    };
    await open(legacyDiagonal.metadata.name);
    checkReveal();
    expect(JSON.parse(localStorage.getItem(key))).toEqual(legacyDiagonal);
    await click(container.querySelector('.nail-design-studio__design-name'));
    const input = container.querySelector('input[aria-label="Rename design"]');
    const newName = legacyDiagonal.metadata.name + ' Resaved';
    await type(input, newName);
    await keyDown(input, 'Enter');
    await click(button('Save Changes'));
    await open(newName);
    checkReveal();
    const saved = JSON.parse(localStorage.getItem(key));
    expect(saved).toEqual({
      ...legacyDiagonal, revision: legacyDiagonal.revision + 1,
      metadata: { ...legacyDiagonal.metadata, name: newName, updatedAt: expect.any(String) },
    });
  });

  const drawAtY = async y => {
    const hit = container.querySelector('.studio-detail-brush-hit');
    hit.getScreenCTM = () => ({ inverse: () => ({}) });
    hit.setPointerCapture = () => {};
    // Simulate browsers that reject a generic DOMPoint in isPointInFill.
    const svgPoint = {};
    hit.ownerSVGElement.createSVGPoint = () => svgPoint;
    hit.isPointInFill = point => point === svgPoint && Number.isFinite(point.x) && Number.isFinite(point.y);
    for (const [eventType, x] of [['pointerdown', 108], ['pointerup', 128]]) {
      const event = new MouseEvent(eventType, { bubbles: true, clientX: x, clientY: y });
      Object.defineProperties(event, { isPrimary: { value: true }, pointerId: { value: 1 } });
      await act(async () => hit.dispatchEvent(event));
    }
  };

  it('keeps the index erasure through toolbar undo, redo and reopen after a new thumb tip', async () => {
    const originalPoint = window.DOMPoint;
    window.DOMPoint = class {
      constructor(x, y) { Object.assign(this, { x, y }); }
      matrixTransform() { return this; }
    };
    const slot = i => container.querySelectorAll('[data-testid="nail-slot"]')[i];
    const mask = () => slot(1).querySelector('[data-brush-marks] g[mask*="-erase-"]');
    const command = name => container.querySelector('button[aria-label="' + name + '"]');
    try {
      await click(container.querySelector('input[name="composition"][value="left"]'));
      await click(button('Brush'));
      await drawAtY(186);
      await click(slot(1));
      await drawAtY(186);
      await click([...container.querySelectorAll('input[name="detail-brush-mode"]')]
        .find(input => input.closest('label').textContent === 'Eraser'));
      await drawAtY(186);
      expect(mask()).not.toBeNull();
      await click(button('Manage Layers'));
      await click(container.querySelector('#design-nail-layers li button'));
      await click(button('Hide Layer'));
      expect(mask()).toBeNull();
      await click(slot(0));
      await click(command('Undo'));
      await click(button('French Tip'));
      await click(button('+ Add French Tip'));
      expect(command('Redo').disabled).toBe(true);
      await click(slot(1));
      await click(command('Undo'));
      expect(mask()).not.toBeNull();
      await click(command('Redo'));
      expect(mask()).toBeNull();
      await click(command('Undo'));
      await click(command('Save Design'));
      await act(async () => root.unmount());
      root = createRoot(container);
      await act(async () => root.render(<NailDesignStudio />));
      await click(container.querySelector('input[name="composition"][value="left"]'));
      expect(mask()).not.toBeNull();
      expect(slot(0).querySelector('[data-design-layer="french-tip"]')).not.toBeNull();
    } finally {
      window.DOMPoint = originalPoint;
    }
  });

  it('etches flock on one nail without creating an automatic stripe or cutting the polish beneath it', async () => {
    const originalPoint = window.DOMPoint;
    window.DOMPoint = class {
      constructor(x, y) { Object.assign(this, { x, y }); }
      matrixTransform() { return this; }
    };
    const nail = () => container.querySelector('svg[data-testid="stage-nail"]');
    const cut = () => nail().querySelector('[data-flock-texture]').closest('[data-artwork-layer]').getAttribute('mask');
    try {
      await click(button('Apply Polish'));
      await click(button('Brush'));
      await click(button('Flock Brush'));
      await drawAtY(186);
      await click(button('Effects'));
      await chooseEffect('EtchingTip');
      const tipWidth = container.querySelector('[aria-label="Etching Tip width"]');
      expect(tipWidth.value).toBe('3');
      await type(tipWidth, '6');
      expect(tipWidth.value).toBe('6');
      expect(nail().querySelector('[data-negative-space-region]')).toBeNull();
      expect(cut()).toBeNull();
      await drawAtY(186);
      expect(cut()).toMatch(/-erase-/);
      expect(nail().querySelector('[data-design-layer="polish"]').closest('[data-design-coverage]')).toBeNull();
      await click(container.querySelector('[aria-label="Undo"]'));
      expect(cut()).toBeNull();
      await click(container.querySelector('[aria-label="Redo"]'));
      expect(cut()).toMatch(/-erase-/);
      await click(button('Full Nail Polish'));
      await drawAtY(170);
      expect(nail().querySelector('[data-design-coverage]')).toBeTruthy();
      await click(container.querySelector('[aria-label="Save Design"]'));
      await act(async () => root.unmount());
      root = createRoot(container);
      await act(async () => root.render(<NailDesignStudio />));
      expect(cut()).toMatch(/-erase-/);
      expect(nail().querySelector('[data-design-coverage]')).toBeTruthy();
    } finally {
      window.DOMPoint = originalPoint;
    }
  });

  it('clears only the active nail, restores its contents with Undo, and saves the bare default', async () => {
    await click(button('Apply Polish'));
    await click(button('Nail Shape'));
    await click([...container.querySelectorAll('[role="option"]')].find(item => item.textContent === 'Stiletto'));
    await click(container.querySelector('#nail-tool-technique'));
    await click(button('+ Add French Tip'));
    const nail = () => container.querySelector('svg[data-testid="stage-nail"]');
    expect(nail().dataset.nailShape).toBe('stiletto');
    expect(nail().querySelector('[data-design-layer="polish"]')).toBeTruthy();
    await click(button('Clear Nail'));
    expect(nail().dataset.nailShape).toBe('almond');
    expect(nail().querySelector('[data-design-layer="polish"]')).toBeNull();
    expect(nail().querySelector('[data-french-tip]')).toBeNull();
    await click(container.querySelector('[aria-label="Undo"]'));
    expect(nail().dataset.nailShape).toBe('stiletto');
    expect(nail().querySelector('[data-design-layer="polish"]')).toBeTruthy();
    await click(container.querySelector('[aria-label="Redo"]'));
    await click(container.querySelector('[aria-label="Save Design"]'));
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
    expect(nail().dataset.nailShape).toBe('almond');
    expect(nail().querySelector('[data-design-layer="polish"]')).toBeNull();
  });

  it.each([
    [true, 0, null], [true, 1, null], [false, 0, null], [false, 1, null],
    [true, 0, '#6842B1'], [true, 1, '#6842B1'],
  ])('keeps inherited diagonal Color Block across selection, save and reopen (override %s, active %i, base %s)', async (override, active, base) => {
    const saved = createHeroDesignDocument({ id: 'nail-desk-hero', name: 'Diagonal', shapeId: 'Almond', maskId: 'almond-mask' });
    saved.nail.effect = colorBlockEffect({ primaryColor: '#123456', secondaryColor: '#ABCDEF', direction: 'diagonal', splitPosition: .34 });
    if (override) saved.metadata.polishFormulations = [null, normalizePolishForFinish({ colorHex: '#139447' }, 'Cream')];
    if (base) saved.metadata.defaultNailPolish = normalizePolishForFinish({ colorHex: base }, 'Cream');
    const expectedBase = base ?? '#D94C70';
    const key = 'anitaset.hero-design.v1:nail-desk-hero';
    const mount = async () => {
      await act(async () => root.unmount());
      root = createRoot(container);
      await act(async () => root.render(<NailDesignStudio />));
      await click(container.querySelector('input[name="composition"][value="full"]'));
      await click(button('Brush'));
    };
    localStorage.setItem(key, JSON.stringify(saved));
    await mount();
    const slot = i => container.querySelectorAll('[data-testid="nail-slot"]')[i];
    const check = () => {
      for (const i of [0, 1, 2]) {
        const block = slot(i).querySelector('[data-effect-layer="color-block"]');
        if (override && i === 1) {
          expect(block).toBeNull();
          expect(slot(i).querySelector('[data-testid="stage-nail"]').dataset.renderColor).toBe('#139447');
        } else {
          expect(slot(i).querySelector('[data-testid="stage-nail"]').dataset.renderColor).toBe(expectedBase);
          expect(block?.dataset.splitPosition).toBe('0.34');
          expect([...block.querySelectorAll('[data-color-block-region]')].map(n => n.getAttribute('fill'))).toEqual(['#ABCDEF', '#123456']);
        }
      }
    };
    check();
    for (const i of [1, 0, 1, active]) { await click(slot(i)); check(); }
    expect(localStorage.getItem(key)).toBe(JSON.stringify(saved));
    await click(container.querySelector('.nail-design-studio__design-name'));
    const input = container.querySelector('input[aria-label="Rename design"]');
    await type(input, 'Diagonal Resaved');
    await keyDown(input, 'Enter');
    await click(button('Save Changes'));
    const reopened = JSON.parse(localStorage.getItem(key));
    expect(reopened.metadata.name).toBe('Diagonal Resaved');
    expect(reopened.metadata.activePolishFormulation.colorHex).toBe(override && active === 1 ? '#139447' : expectedBase);
    expect(reopened.metadata.defaultNailPolish.colorHex).toBe(expectedBase);
    if (override) expect(reopened.metadata.polishFormulations[1]).toEqual(saved.metadata.polishFormulations[1]);
    expect(reopened.nail.effect).toEqual(saved.nail.effect);
    await click(button('Open Saved Design'));
    await click(container.querySelector('[aria-label="Saved Designs"] li button'));
    await click(container.querySelector('input[name="composition"][value="full"]'));
    check();
    await mount();
    check();
    await click(slot(0));
    check();
    await click(button('Polish'));
    const finish = container.querySelector('select[aria-label="Finish"]');
    await act(async () => { finish.value = 'Cream'; finish.dispatchEvent(new Event('change', { bubbles: true })); });
    await click(container.querySelector('.nail-design-studio__apply-polish'));
    expect(slot(0).querySelector('[data-effect-layer="color-block"]')).toBeNull();
    await click(container.querySelector('button[aria-label="Undo"]'));
    check();
    await click(container.querySelector('button[aria-label="Redo"]'));
    expect(slot(0).querySelector('[data-effect-layer="color-block"]')).toBeNull();
  });

  it('mounts saved legacy Color Block designs and stages new artwork from their original colors', async () => {
    const saved = createHeroDesignDocument({ id: 'nail-desk-hero', name: 'Legacy Color Block', shapeId: 'Almond', maskId: 'almond-mask' });
    saved.nail.effect = colorBlockEffect({ primaryColor: '#123456', secondaryColor: '#ABCDEF', direction: 'diagonal', splitPosition: .34 });
    window.localStorage.setItem('anitaset.hero-design.v1:nail-desk-hero', JSON.stringify(saved));
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
    const existing = container.querySelector('svg[data-testid="stage-nail"] [data-effect-layer="color-block"]');
    expect(existing.dataset.splitPosition).toBe('0.34');
    expect(existing.querySelector('[data-color-block-region="b"]').getAttribute('fill')).toBe('#ABCDEF');
    await click(button('Effects'));
    await chooseEffect('ColorBlock');
    const draft = container.querySelector('[aria-label="Color Block controls"]');
    expect(draft.querySelector('[aria-label="Color A HEX"]').value).toBe('#123456');
    expect(draft.querySelector('[aria-label="Color B HEX"]').value).toBe('#ABCDEF');
  });

  it('applies crisp Color Block regions to nail and tip with layer order, history and reopening', async () => {
    const named = name => [...container.querySelectorAll('button')].find(item => item.textContent === name);
    const painted = () => [...container.querySelectorAll('[data-brush-marks] [data-effect-layer="color-block"]')];
    await click(container.querySelector('#nail-tool-technique'));
    await click(named('+ Add French Tip'));
    await click(button('Effects'));
    await chooseEffect('ColorBlock');
    const block = container.querySelector('[aria-label="Color Block controls"]');
    const hex = block.querySelector('[aria-label="Color A HEX"]');
    const preview = block.querySelector('[data-effect-layer="color-block"]');
    await type(hex, '#1234');
    expect(preview.querySelector('[data-color-block-region="a"]').getAttribute('fill')).toBe('#D94C70');
    await type(hex, '#123456');
    await act(async () => hex.dispatchEvent(new FocusEvent('focusout', { bubbles: true })));
    await type(block.querySelector('[aria-label="Color B"]'), '#abcdef');
    await click([...block.querySelectorAll('[aria-label="Block Direction"] button')].find(control => control.textContent.startsWith('Diagonal')));
    await type(block.querySelector('[aria-label="Split Position"]'), '0.25');
    expect(painted()).toHaveLength(0);
    await click(named('Apply Color Block'));
    expect(painted()[0].dataset.blockDirection).toBe('diagonal');
    expect(painted()[0].dataset.splitPosition).toBe('0.25');
    expect(painted()[0].querySelector('[data-color-block-region="a"]').getAttribute('fill')).toBe('#123456');
    expect(painted()[0].querySelector('[data-color-block-region="b"]').getAttribute('fill')).toBe('#ABCDEF');
    const target = container.querySelector('[aria-label="Artwork application target"]');
    await act(async () => { target.value = 'french-tip'; target.dispatchEvent(new Event('change', { bubbles: true })); });
    await click(named('Apply to Tip'));
    const tipClip = '[clip-path*="hero-artwork-tip"]';
    const isTip = item => Boolean(item.closest(tipClip));
    expect(painted().map(isTip)).toEqual([false, true]);
    await click(named('Move Down'));
    expect(painted().map(isTip)).toEqual([true, false]);
    await click(named('Undo'));
    expect(painted().map(isTip)).toEqual([false, true]);
    await click(named('Redo'));
    expect(painted().map(isTip)).toEqual([true, false]);
    await click(container.querySelector('[aria-label="Save Design"]'));
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
    expect(painted().map(isTip)).toEqual([true, false]);
    expect(painted()[0].dataset.splitPosition).toBe('0.25');
  });

  it('places and reopens Aura and Cat Eye with independent controls and live angle response', async () => {
    const named = name => [...container.querySelectorAll('button')].find(item => item.textContent === name);
    const placed = effect => [...container.querySelectorAll('[data-brush-marks] [data-surface-effect]')]
      .filter(node => node.dataset.surfaceEffect === effect);
    await click(container.querySelector('#nail-tool-technique'));
    await click(named('+ Add French Tip'));
    await click(button('Effects'));
    await chooseEffect('Aura');
    const controls = () => container.querySelector('[aria-label="Aura controls"]');
    await type(controls().querySelector('[aria-label="Aura center horizontal"]'), '0.32');
    await type(controls().querySelector('[aria-label="Aura size"]'), '0.72');
    await type(controls().querySelector('[aria-label="Aura softness"]'), '0.42');
    await click(named('Apply Aura'));
    const gradient = () => placed('Aura')[0].querySelector('radialGradient');
    expect(gradient().getAttribute('cx')).toBe('0.32');
    expect(gradient().getAttribute('r')).toBe('0.72');
    const manage = container.querySelector('[aria-label="Nail Layers"]');
    await type(manage.querySelector('[aria-label="Aura center vertical"]'), '0.73');
    expect(gradient().getAttribute('cy')).toBe('0.73');
    await chooseEffect('Cat Eye');
    const target = container.querySelector('[aria-label="Artwork application target"]');
    await act(async () => { target.value = 'french-tip'; target.dispatchEvent(new Event('change', { bubbles: true })); });
    const cat = container.querySelector('[aria-label="Cat Eye controls"]');
    await type(cat.querySelector('[aria-label="Stripe direction"]'), '70');
    await click(named('Apply to Tip'));
    const shimmer = () => placed('Cat Eye')[0];
    expect(shimmer().closest('[clip-path]').getAttribute('clip-path')).toContain('hero-artwork-tip');
    await type(manage.querySelector('[aria-label="Stripe position"]'), '0.65');
    expect(shimmer().dataset.magneticPosition).toBe('0.65');
    await click(named('Angle Preview'));
    expect(Number(shimmer().dataset.magneticAngle)).not.toBe(70);
    expect(Number(shimmer().dataset.anglePreview)).not.toBe(0);
    await click(container.querySelector('[aria-label="Save Design"]'));
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
    expect(gradient().getAttribute('cy')).toBe('0.73');
    expect(shimmer().dataset.magneticPosition).toBe('0.65');
  });

  it('normalizes persisted legacy Aura gradient data into the mounted contract', () => {
    const aura = normalizePersistedAuraEffect({ type: 'gradient', opacity: .68, data: { direction: 'aura', colorA: '#FFEAF2', colorB: '#FF5EA8', softness: .86, gradientStops: [{ color: '#FFEAF2' }, { color: '#FF9BC7' }, { color: '#FF5EA8' }] } });
    expect(aura).toEqual({ id: 'Aura', version: '1', parameters: { baseColor: '#FF5EA8', centerColor: '#FFEAF2', auraColor: '#FF9BC7', softness: .86, intensity: .68, opacity: 1, viscosity: .62, shine: .68 } });
    expect(normalizePersistedAuraEffect(aura)).toEqual(aura);
  });

  it('keeps the legacy Gradient identifier behind the Ombré presentation label', () => {
    const legacyGradient = normalizePolishForFinish({ finish: 'Gradient', colorA: '#123456', colorB: '#ABCDEF', direction: 135 }, 'Gradient');
    expect(legacyGradient.finish).toBe('Gradient');
    expect(heroEffectForPolish(legacyGradient)).toMatchObject({ id: 'Gradient', parameters: { colorA: '#123456', colorB: '#ABCDEF', direction: 135 } });
  });

  it('uses the Hero document as the shared source for both Nail Size controls', async () => {
    await click(container.querySelector('[aria-label="Nail Desk view controls"] button:nth-of-type(2)'));
    const deskSize = container.querySelector('#desk-nail-size');
    await type(deskSize, '175');
    expect(container.querySelector('#nail-length').value).toBe('175');
    expect(container.querySelector('.nail-design-studio__nail-stage').style.getPropertyValue('--nail-length')).toBe('1.75');
  });

  it('renders every enabled selection through its distinct resolved Hero mask and hides Duck', async () => {
    const approved = ['Almond', 'Coffin', 'Square', 'Oval', 'Round', 'Stiletto', 'Lipstick'];
    const paths = new Set();

    await click(button('Nail Shape'));
    const shapeMenu = container.querySelector('[role="listbox"][aria-label="Nail Shape options"]');
    const visibleShapes = Array.from(shapeMenu.querySelectorAll('[role="option"]'), (option) => option.textContent);
    expect(visibleShapes.sort()).toEqual([...approved].sort());
    expect(button('Duck')).toBeUndefined();
    await click(button('Nail Shape'));

    for (const shape of approved) {
      await click(button('Nail Shape'));
      await click(button(shape));
      const nail = container.querySelector('[data-testid="stage-nail"]');
      expect(nail.dataset.nailShape).toBe(shape.toLowerCase());
      expect(nail.dataset.heroMask).toBe(`${shape.toLowerCase()}-mask`);
      expect(nail.dataset.heroRenderer).toBe('Hero Surface Rendering Engine');
      expect(nail.getAttribute('viewBox').split(' ').map(Number)).toHaveLength(4);
      expect(nail.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
      paths.add(nail.querySelector('[data-hero-base-surface]').getAttribute('d'));
    }

    expect(paths.size).toBe(approved.length);
  });

  it('renders one premium Hero Nail in Single Nail mode without a finger asset', () => {
    expect(container.querySelectorAll('[data-testid="stage-nail"]')).toHaveLength(1);
    expect(container.querySelector('[data-testid="stage-nail"]').getAttribute('aria-label')).toBe('Hero Nail 1');
    expect(container.querySelector('[data-design-layer-parent="true"]')).toBeTruthy();
    expect(container.querySelector('[data-hero-base-surface]')).toBeTruthy();
    expect(container.querySelector('[data-design-layer="polish"]')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
  });

  it('keeps a selected finger when opening Single Nail mode', async () => {
    await click(container.querySelector('input[value="left"]'));
    await click(container.querySelector('[aria-label="Select Index"]'));
    await click(container.querySelector('input[value="single"]'));
    expect(container.querySelector('[aria-label="Active nail"]').value).toBe('1');
    expect(container.querySelector('[data-testid="stage-nail"]').getAttribute('aria-label')).toBe('Hero Nail 2');
  });

  it('renders five Hero Nails in Left Hand mode', async () => {
    await click(container.querySelector('input[value="left"]'));
    expect(container.querySelectorAll('[data-testid="stage-nail"]')).toHaveLength(5);
  });

  it('renders five Hero Nails in Right Hand mode', async () => {
    await click(container.querySelector('input[value="right"]'));
    expect(container.querySelectorAll('[data-testid="stage-nail"]')).toHaveLength(5);
  });

  it('offers every composition and renders exactly ten Hero Nails in Full Set mode', async () => {
    const labels = [...container.querySelectorAll('fieldset label')].map((label) => label.textContent);
    expect(labels).toEqual(['Single Nail', 'Left Hand', 'Right Hand', 'Full Set', 'Spread View']);
    await click(container.querySelector('input[value="full"]'));
    expect(container.querySelector('[aria-label="Full Set nail stage"]')).toBeTruthy();
    expect(container.querySelectorAll('[data-testid="stage-nail"]')).toHaveLength(10);
    expect(container.querySelectorAll('[data-testid="nail-slot"]')).toHaveLength(10);
    expect([...container.querySelectorAll('.nail-design-studio__finger-label')].map((label) => label.textContent)).toEqual([
      'Thumb', 'Index', 'Middle', 'Ring', 'Pinky', 'Thumb', 'Index', 'Middle', 'Ring', 'Pinky',
    ]);
    expect(container.querySelector('.nail-design-studio__nail-stage--full')).toBeTruthy();
  });

  it('uses the shared upper-middle composition region in every Nail Desk view', async () => {
    for (const view of ['single', 'left', 'right', 'full', 'spread']) {
      await click(container.querySelector(`input[value="${view}"]`));
      const stage = container.querySelector('.nail-design-studio__nail-stage');
      expect(stage.classList.contains(`nail-design-studio__nail-stage--${view}`)).toBe(true);
      expect(stage.parentElement).toBe(container.querySelector('[data-testid="nail-stage-container"]'));
      expect(container.querySelectorAll('.nail-design-studio__finger-label')).toHaveLength(view === 'single' ? 1 : view === 'left' || view === 'right' ? 5 : 10);
    }
  });

  it('keeps the Hero Nail composition in safe centered stage bounds', () => {
    const stage = container.querySelector('.nail-design-studio__nail-stage--single');
    const slot = container.querySelector('[data-testid="nail-slot"]');
    const heroNail = container.querySelector('[data-testid="stage-nail"]');
    expect(stage).toBeTruthy();
    expect(slot).toBeTruthy();
    expect(heroNail).toBeTruthy();
    expect(stage.style.getPropertyValue('--stage-x')).toBe('0px');
    expect(stage.style.getPropertyValue('--stage-y')).toBe('0px');
    expect(slot.contains(heroNail)).toBe(true);
  });

  it('shares zoom, fit, and pointer pan while composition changes reset the camera', async () => {
    await click(container.querySelector('button[aria-label="Zoom in"]'));
    expect(container.querySelector('output[aria-label="Zoom level"]').textContent).toBe('125%');
    const surface = container.querySelector('[data-testid="nail-stage-container"]');
    await act(async () => {
      surface.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 20, clientY: 20 }));
      surface.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 50, clientY: 45 }));
    });
    expect(container.querySelector('.nail-design-studio__nail-stage').style.getPropertyValue('--stage-x')).toBe('30px');
    await click(container.querySelector('input[value="left"]'));
    expect(container.querySelector('output[aria-label="Zoom level"]').textContent).toBe('100%');
    expect(container.querySelector('.nail-design-studio__nail-stage').style.getPropertyValue('--stage-x')).toBe('0px');
    expect(container.querySelectorAll('[data-testid="stage-nail"]')).toHaveLength(5);
  });

  it('Fit to View resets zoom and translation for the complete composition', async () => {
    await click(container.querySelector('button[aria-label="Zoom in"]'));
    const surface = container.querySelector('[data-testid="nail-stage-container"]');
    await act(async () => {
      surface.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 10, clientY: 10 }));
      surface.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 42, clientY: 31 }));
    });
    await click(button('Fit to View'));
    const stage = container.querySelector('.nail-design-studio__nail-stage');
    expect(container.querySelector('output[aria-label="Zoom level"]').textContent).toBe('100%');
    expect(stage.style.getPropertyValue('--stage-x')).toBe('0px');
    expect(stage.style.getPropertyValue('--stage-y')).toBe('0px');
    expect(stage.style.getPropertyValue('--stage-zoom')).toBe('1');
  });

  it('keeps the explicit Zoom In, Zoom Out, and Fit to View controls working', async () => {
    await click(container.querySelector('button[aria-label="Zoom in"]'));
    expect(container.querySelector('output[aria-label="Zoom level"]').textContent).toBe('125%');
    await click(container.querySelector('button[aria-label="Zoom out"]'));
    expect(container.querySelector('output[aria-label="Zoom level"]').textContent).toBe('100%');
    await click(container.querySelector('button[aria-label="Zoom in"]'));
    await click(button('Fit to View'));
    expect(container.querySelector('output[aria-label="Zoom level"]').textContent).toBe('100%');
  });

  it('keeps wheel events owned by the creative-tools panel while it can scroll', async () => {
    const panel = container.querySelector('#creative-tools-panel');
    Object.defineProperties(panel, { clientHeight: { configurable: true, value: 200 }, scrollHeight: { configurable: true, value: 600 } });
    panel.scrollTop = 100;
    const workspace = container.querySelector('.nail-design-studio__workspace');
    const workspaceWheel = jest.fn();
    workspace.addEventListener('wheel', workspaceWheel);
    const wheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 180 });

    await act(async () => panel.querySelector('[aria-label="Polish Studio"]').dispatchEvent(wheel));

    expect(workspaceWheel).not.toHaveBeenCalled();
    expect(wheel.defaultPrevented).toBe(false);
    expect(panel.classList.contains('nail-design-studio__creative-tools')).toBe(true);
    expect(container.querySelector('[aria-label="Project Palette"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Recently Used"]')).toBeTruthy();
  });

  it('releases creative-tools wheel input to the page at either scroll boundary', async () => {
    const panel = container.querySelector('#creative-tools-panel');
    Object.defineProperties(panel, { clientHeight: { configurable: true, value: 200 }, scrollHeight: { configurable: true, value: 600 } });
    const workspaceWheel = jest.fn();
    panel.parentElement.addEventListener('wheel', workspaceWheel);

    panel.scrollTop = 400;
    expect(canScrollInWheelDirection(panel, 120)).toBe(false);
    await act(async () => panel.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 120 })));
    panel.scrollTop = 0;
    expect(canScrollInWheelDirection(panel, -120)).toBe(false);
    await act(async () => panel.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -120 })));

    expect(workspaceWheel).toHaveBeenCalledTimes(2);
  });

  it('keeps the Nail Desk camera and composition stable through repeated panel scrolling', async () => {
    await click(container.querySelector('button[aria-label="Zoom in"]'));
    const panel = container.querySelector('#creative-tools-panel');
    const stage = container.querySelector('.nail-design-studio__nail-stage');
    const readVisualState = () => ({
      zoom: stage.style.getPropertyValue('--stage-zoom'),
      x: stage.style.getPropertyValue('--stage-x'),
      y: stage.style.getPropertyValue('--stage-y'),
      length: stage.style.getPropertyValue('--nail-length'),
      composition: stage.getAttribute('aria-label'),
      background: container.querySelector('[data-testid="nail-stage-container"]').style.backgroundImage,
    });
    const before = readVisualState();

    await act(async () => {
      for (let index = 0; index < 8; index += 1) {
        panel.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: index % 2 ? -120 : 120 }));
      }
    });

    expect(readVisualState()).toEqual(before);
    expect(container.querySelector('output[aria-label="Zoom level"]').textContent).toBe('125%');
  });

  it('shares scroll ownership behavior with the Effects panel', async () => {
    await click(container.querySelector('#nail-tool-effects'));
    const panel = container.querySelector('#creative-tools-panel');
    Object.defineProperties(panel, { clientHeight: { configurable: true, value: 200 }, scrollHeight: { configurable: true, value: 600 } });
    panel.scrollTop = 100;
    const workspaceWheel = jest.fn();
    panel.parentElement.addEventListener('wheel', workspaceWheel);
    const wheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 100 });

    await act(async () => panel.querySelector('[aria-label="Effects Studio"]').dispatchEvent(wheel));

    expect(workspaceWheel).not.toHaveBeenCalled();
    expect(wheel.defaultPrevented).toBe(false);
    expect(container.querySelector('output[aria-label="Zoom level"]').textContent).toBe('100%');
  });

  it('releases wheel input from the Nail Desk root, background surface, and visible nail to the page', async () => {
    const studio = container.querySelector('.nail-design-studio');
    const pageWheel = jest.fn();
    studio.addEventListener('wheel', pageWheel);
    const stage = container.querySelector('.nail-design-studio__nail-stage');
    const visualState = () => [stage.style.getPropertyValue('--stage-zoom'), stage.style.getPropertyValue('--stage-x'), stage.style.getPropertyValue('--stage-y'), stage.style.getPropertyValue('--nail-length'), stage.getAttribute('aria-label')];
    const before = visualState();
    const targets = [
      container.querySelector('[aria-label="Nail Desk"]'),
      container.querySelector('[data-testid="nail-stage-container"]'),
      container.querySelector('[data-testid="stage-nail"]'),
    ];

    for (let repetition = 0; repetition < 4; repetition += 1) {
      for (const target of targets) {
        const wheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: repetition % 2 ? -120 : 120 });
        await act(async () => target.dispatchEvent(wheel));
        expect(wheel.defaultPrevented).toBe(false);
      }
    }

    expect(pageWheel).toHaveBeenCalledTimes(targets.length * 4);
    expect(visualState()).toEqual(before);
    expect(container.querySelector('output[aria-label="Zoom level"]').textContent).toBe('100%');
  });

  it('leaves properties-panel wheel propagation unchanged', async () => {
    const studio = container.querySelector('.nail-design-studio');
    const pageWheel = jest.fn();
    studio.addEventListener('wheel', pageWheel);
    const wheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 120 });

    await act(async () => container.querySelector('.nail-design-studio__properties').dispatchEvent(wheel));

    expect(pageWheel).toHaveBeenCalledTimes(1);
    expect(wheel.defaultPrevented).toBe(false);
  });

  it('expands into independently released panels and supports Focus Mode', async () => {
    const workspace = container.querySelector('.nail-design-studio__workspace');
    await click(container.querySelector('button[aria-label="Collapse creative tools panel"]'));
    expect(workspace.classList.contains('nail-design-studio__workspace--left-closed')).toBe(true);
    expect(container.querySelector('#creative-tools-panel')).toBeNull();
    await click(container.querySelector('button[aria-label="Collapse design properties panel"]'));
    expect(workspace.classList.contains('nail-design-studio__workspace--right-closed')).toBe(true);
    await click(button('Focus Mode'));
    expect(button('Focus Mode').getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelectorAll('.nail-design-studio__panel')).toHaveLength(0);
  });

  it('interleaves Extendo lengths and preserves shape, selection and length when saved', async () => {
    const fullSet = container.querySelector('input[name="composition"][value="full"]');
    await click(fullSet);
    await click(button('Nail Shape'));
    await click(button('Coffin'));
    await click(button('Nail Size'));
    await click(button('Medium'));
    expect(container.querySelector('#desk-nail-size').getAttribute('aria-valuetext')).toBe('1 in');
    await click(button('Extendo'));
    const slider = container.querySelector('#desk-nail-size');
    expect(slider.value).toBe('300');
    await type(slider, '275');
    expect(slider.getAttribute('aria-valuetext')).toBe('2.75 in');
    await type(slider, '300');
    const stage = () => container.querySelector('.nail-design-studio__nail-stage--interleaved');
    expect([...stage().querySelectorAll('[data-testid="nail-slot"]')].map(slot => slot.getAttribute('aria-label'))).toEqual([
      'Select Left Thumb', 'Select Right Thumb', 'Select Left Index', 'Select Right Index',
      'Select Left Middle', 'Select Right Middle', 'Select Left Ring', 'Select Right Ring',
      'Select Left Pinky', 'Select Right Pinky',
    ]);
    const nail = stage().querySelector('svg[data-nail-shape="coffin"]');
    const [, , , height] = nail.getAttribute('viewBox').split(' ').map(Number);
    expect(height).toBeGreaterThan(720);
    expect([...stage().querySelectorAll('.nail-design-studio__hand-badge')].map(badge => badge.textContent))
      .toEqual(['L', 'R', 'L', 'R', 'L', 'R', 'L', 'R', 'L', 'R']);
    await click(stage().querySelector('[aria-label="Select Right Ring"]'));
    await click(container.querySelector('input[name="composition"][value="single"]'));
    expect(container.querySelector('[data-testid="nail-slot"]').getAttribute('aria-label')).toBe('Select Right Ring');
    await click(container.querySelector('[aria-label="Save Design"]'));
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
    expect(container.querySelector('[data-extended-length]')).toBeTruthy();
  });

  it('applies geometry per nail or selection and restores the mixed set after saving', async () => {
    const chooseScope = async value => {
      const select = container.querySelector('#design-properties-panel .nail-design-studio__geometry-scope select');
      await act(async () => {
        select.value = value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      });
    };
    const nail = index => container.querySelector(`[aria-label="Hero Nail ${index + 1}"]`);
    await click(container.querySelector('input[name="composition"][value="full"]'));
    await type(container.querySelector('#nail-length'), '50');
    await chooseScope('current');
    await click(button('Nail Shape'));
    await click(button('Stiletto'));
    await type(container.querySelector('#nail-length'), '300');
    expect(nail(0).dataset).toMatchObject({ nailShape: 'stiletto', nailLength: '3' });
    expect(nail(1).dataset).toMatchObject({ nailShape: 'almond', nailLength: '0.5' });
    expect(container.querySelector('.nail-design-studio__nail-stage--interleaved')).toBeTruthy();

    for (const label of ['Select Left Index', 'Select Right Index']) {
      await act(async () => container.querySelector(`[aria-label="${label}"]`)
        .dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true })));
    }
    await chooseScope('selected');
    await click(button('Nail Shape'));
    await click(button('Coffin'));
    expect(nail(1).dataset.nailShape).toBe('coffin');
    expect(nail(6).dataset.nailShape).toBe('coffin');
    expect(nail(0).dataset.nailShape).toBe('stiletto');
    expect(nail(5).dataset.nailShape).toBe('almond');
    await chooseScope('full');
    await type(container.querySelector('#nail-length'), '75');
    expect(nail(0).dataset).toMatchObject({ nailShape: 'stiletto', nailLength: '0.75' });

    await click(container.querySelector('[aria-label="Save Design"]'));
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<NailDesignStudio />));
    await click(container.querySelector('input[name="composition"][value="full"]'));
    expect(nail(0).dataset).toMatchObject({ nailShape: 'stiletto', nailLength: '0.75' });
    expect(nail(1).dataset).toMatchObject({ nailShape: 'coffin', nailLength: '0.75' });
    expect(nail(5).dataset).toMatchObject({ nailShape: 'almond', nailLength: '0.75' });
  });

  it('provides the full nail-length range and approved workspace surfaces', async () => {
    const length = container.querySelector('#nail-length');
    expect([length.min, length.max, length.value]).toEqual(['50', '300', '100']);
    await type(length, '250');
    expect(container.querySelector('.nail-design-studio__nail-stage').style.getPropertyValue('--nail-length')).toBe('2.5');
    const longNailViewBox = container.querySelector('[data-testid="stage-nail"]').getAttribute('viewBox').split(' ').map(Number);
    expect(longNailViewBox[1]).toBeLessThan(0);
    expect(longNailViewBox[3]).toBeGreaterThan(455);
    expect(container.querySelector('[data-testid="stage-nail"]').closest('[data-testid="nail-slot"]')).toBeTruthy();
    const surface = container.querySelector('#workspace-surface');
    expect([...surface.options].map((option) => option.textContent)).toEqual(['Signature', 'Cherry Lacquer', "Kiki's"]);
    expect(container.querySelector('[data-testid="nail-stage-container"]').style.backgroundImage).toContain('/assets/anitaset/design-studio/workspace-surfaces/signature-workspace.png');
    await act(async () => {
      Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(surface, 'kikis');
      surface.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.querySelector('[data-testid="nail-stage-container"]').style.backgroundImage).toContain('/assets/anitaset/design-studio/workspace-surfaces/kikis-workspace.png');
  });
});
