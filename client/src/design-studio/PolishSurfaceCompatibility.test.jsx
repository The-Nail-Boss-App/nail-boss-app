import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildNailPath } from './blueprint';
import { PolishSurface, SharedPolishRealismLayers } from './PolishRenderer';

const nail = { shape: 'Almond', width: 0.52, length: 0.56 };
const path = buildNailPath(nail.shape, nail);
const props = { nail, path, uid: 'fixture', clipId: 'silhouette' };
const color = '#B7103A';
const pigment = '[data-material-layer="base-pigment"]';
const transmission = '[data-material-layer="thickness-transmission"]';
const milky = '[data-material-layer~="milky-builder-gel-veil"]';
const edge = '[data-realism-layer="subtle-edge-catch-lighting"]';
const optics = '[data-optical-gloss]';

function renderSvg(svg) {
  const root = document.createElement('div');
  root.innerHTML = renderToStaticMarkup(svg);
  return root;
}

function surface(polishType, overrides = {}) {
  const data = { colorHex: color, transparency: 0, polishType, ...overrides };
  return renderSvg(<svg><PolishSurface {...props} baseLayer={{ data }} /></svg>);
}

function numberAt(root, selector, name = 'opacity') {
  const element = root.querySelector(selector);
  expect(element.hasAttribute(name)).toBe(true);
  return Number(element.getAttribute(name));
}

test('Cream keeps opaque pigment independent of Shine and respects saved opacity overrides', () => {
  const low = surface('Cream', { shine: 0 });
  const high = surface('Cream', { shine: 1 });
  for (const root of [low, high]) {
    expect(root.querySelector(pigment).getAttribute('fill')).toBe(color);
    expect(numberAt(root, pigment)).toBe(1);
    expect(root.querySelector(transmission)).toBeNull();
  }
  expect(numberAt(high, optics, 'data-optical-reflection')).toBeGreaterThan(numberAt(low, optics, 'data-optical-reflection'));
  for (const saved of [{ pigmentStrength: 0.5 }, { materialProperties: { opacity: 0.5 } }]) {
    const root = surface('Cream', JSON.parse(JSON.stringify(saved)));
    expect(root.querySelector(pigment).getAttribute('fill')).toBe(color);
    expect(numberAt(root, pigment)).toBeCloseTo(0.5);
  }
});

test('Cream base edge lighting orders dark, midtone and light pigments within its scope', () => {
  const [dark, mid, light] = ['#000000', '#808080', '#FFFFFF'].map(colorHex => surface('Cream', { colorHex }));
  for (const attr of ['opacity', 'data-edge-contrast-boost']) {
    expect(numberAt(dark, edge, attr)).toBeGreaterThan(numberAt(mid, edge, attr));
    expect(numberAt(mid, edge, attr)).toBeGreaterThan(numberAt(light, edge, attr));
  }
  const tip = renderSvg(<svg><SharedPolishRealismLayers {...props} colorHex="#000000" polishType="Cream" materialScope="french-tip" /></svg>);
  for (const root of [tip, surface('Matte', { colorHex: '#000000' }), light]) {
    expect(numberAt(root, edge, 'data-edge-contrast-boost')).toBe(0);
  }
});

test.each(['#141414', '#EAA1B8'])('Matte retains pigment %s with diffuse grain and lower gloss than Cream', colorHex => {
  const matte = surface('Matte', { colorHex, shine: 1 });
  const cream = surface('Cream', { colorHex, shine: 1 });
  expect(matte.querySelector(pigment).getAttribute('fill')).toBe(colorHex);
  expect(numberAt(matte, pigment)).toBeGreaterThan(0.5);
  expect(numberAt(matte, '[data-realism-layer="velvet-micro-grain"]')).toBeGreaterThan(0);
  for (const attr of ['data-optical-reflection', 'data-optical-gloss']) {
    expect(numberAt(matte, optics, attr)).toBeLessThan(numberAt(cream, optics, attr));
  }
  const veil = '[data-realism-layer="soft-diffusion-veil"]';
  const effectiveVeil = root => numberAt(root, veil) * Number(root.querySelector(veil).parentElement.getAttribute('opacity'));
  expect(effectiveVeil(matte)).toBeGreaterThan(0);
  expect(effectiveVeil(matte)).toBeLessThan(effectiveVeil(cream));
});

test('Jelly transmits the chosen pigment without adopting the Milky veil', () => {
  const jelly = surface('Jelly');
  const clear = surface('Jelly', { transparency: 1 });
  for (const root of [jelly, clear]) {
    expect(root.querySelector(pigment).getAttribute('fill')).toBe(color);
    expect(numberAt(root, pigment)).toBeLessThan(1);
    expect(numberAt(root, pigment)).toBeGreaterThan(0);
    expect(numberAt(root, transmission)).toBeGreaterThan(0);
    expect(root.querySelector(transmission).getAttribute('d')).toBe(path);
    expect(root.querySelector(milky)).toBeNull();
  }
  expect(numberAt(clear, pigment)).toBeLessThan(numberAt(jelly, pigment));
  const milk = surface('Milky');
  expect(milk.querySelector(pigment).getAttribute('fill')).toBe(color);
  expect(numberAt(milk, milky)).toBeGreaterThan(0);
});

test('Chrome paints a reflective sweep and Glitter paints individual particles', () => {
  const chrome = surface('Chrome');
  const glitter = surface('Glitter');
  const sweep = '[data-realism-layer="chrome-material-preset-iridescent-sweep"]';
  const particles = '[data-realism-layer~="individual-glitter-particles"] circle';
  expect(chrome.querySelector(sweep).getAttribute('d')).toBe(path);
  expect(numberAt(chrome, sweep)).toBeGreaterThan(0);
  expect(chrome.querySelector(particles)).toBeNull();
  expect(glitter.querySelectorAll(particles).length).toBeGreaterThan(1);
  expect(glitter.querySelector(sweep)).toBeNull();
});
