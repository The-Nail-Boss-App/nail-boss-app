import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { HeroLocalStoragePersistenceAdapter } from '../hero-design/persistence';
import NailDesignStudio from './NailDesignStudio';

jest.mock('./deskPaint', () => ({ waitForDeskPaint: async () => {} }));

global.IS_REACT_ACT_ENVIRONMENT = true;

test('an edit made after the adapter takes its save snapshot stays dirty', async () => {
  jest.useFakeTimers();
  const write = HeroLocalStoragePersistenceAdapter.prototype.save;
  let acknowledge;
  const spy = jest.spyOn(HeroLocalStoragePersistenceAdapter.prototype, 'save')
    .mockImplementation(async function (doc) {
      const snapshot = await write.call(this, doc);
      await new Promise(resolve => { acknowledge = resolve; });
      return snapshot;
    });
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  const command = label => host.querySelector('[data-testid="nail-design-studio-command-bar"] button[aria-label="' + label + '"]');
  try {
    await act(async () => root.render(<NailDesignStudio/>));
    await act(async () => command('Save As').click());
    await act(async () => command('Save Design').click());
    await act(async () => command('Save As').click());
    await act(async () => acknowledge());
    await act(async () => jest.advanceTimersByTime(150));
    expect(command('Save Design').disabled).toBe(false);
    const saved = JSON.parse(localStorage.getItem('anitaset.hero-design.v1:nail-desk-hero'));
    expect(saved.metadata.name).toBe('Untitled Design Copy');
    expect(host.querySelector('.nail-design-studio__design-name').textContent).toBe('Untitled Design Copy Copy');
  } finally {
    act(() => root.unmount());
    host.remove();
    spy.mockRestore();
    localStorage.clear();
    jest.useRealTimers();
  }
});

test.each([
  ...['commit', 'undo', 'redo', 'erase', 'undo erase', 'redo erase'].map(operation => ['Detail', operation]),
  ['Fan', 'commit'],
  ['Fan', 'erase'],
])('%s Brush %s during Save remains pending until a second save', async (profile, operation) => {
  jest.useFakeTimers();
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  const studio = { current: null };
  const command = label => host.querySelector(`[data-testid="nail-design-studio-command-bar"] button[aria-label="${label}"]`);
  const click = element => act(async () => {
    expect(element.disabled).toBe(false);
    element.click();
  });
  const stored = () => JSON.parse(localStorage.getItem('anitaset.hero-design.v1:nail-desk-hero'));
  const marks = () => Array.from(host.querySelectorAll('[data-brush-marks] polyline'), line => line.getAttribute('points'));
  const strokeCount = () => host.querySelectorAll('[data-brush-marks] > g').length;
  const finishTransition = () => act(async () => jest.advanceTimersByTime(150));
  const originalPoint = window.DOMPoint;
  const originalCrypto = window.crypto;
  if (!originalCrypto) window.crypto = { getRandomValues: values => values.fill(37) };
  // jsdom lacks the SVG coordinate and capture APIs. Gestures still run the mounted handlers.
  window.DOMPoint = class {
    constructor(x, y) { Object.assign(this, { x, y }); }
    matrixTransform() { return this; }
  };
  async function draw(x) {
    const hit = host.querySelector('.studio-detail-brush-hit');
    hit.getScreenCTM = () => ({ inverse: () => ({}) });
    hit.setPointerCapture = () => {};
    hit.isPointInFill = () => true;
    for (const [type, dx] of [['pointerdown', 0], ['pointerup', 5]]) {
      const event = new MouseEvent(type, { bubbles: true, clientX: x + dx, clientY: 60 });
      Object.defineProperties(event, { isPrimary: { value: true }, pointerId: { value: 1 } });
      await act(async () => hit.dispatchEvent(event));
    }
  }
  const write = HeroLocalStoragePersistenceAdapter.prototype.save;
  const save = jest.spyOn(HeroLocalStoragePersistenceAdapter.prototype, 'save');
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
  try {
    await act(async () => root.render(<NailDesignStudio ref={studio}/>));
    await click(host.querySelector('#nail-tool-brush'));
    if (profile === 'Fan') {
      const selector = host.querySelector('.studio-detail-brush select');
      await act(async () => {
        selector.value = 'anitaset.fan-brush';
        selector.dispatchEvent(new Event('change', { bubbles: true }));
      });
    }
    await draw(40);
    await draw(50);
    const eraseCase = operation.includes('erase');
    const eraseMode = () => click(Array.from(host.querySelectorAll('label')).find(label => label.textContent === 'Eraser').querySelector('input'));
    if (eraseCase) await eraseMode();
    if (operation.endsWith(' erase')) await draw(50);
    let beforeUndo;
    if (operation.startsWith('redo')) {
      if (!eraseCase) await draw(60);
      await click(command(stored() ? 'Save Changes' : 'Save Design'));
      await finishTransition();
      beforeUndo = stored();
      await click(command('Undo'));
    }
    expect(strokeCount()).toBe(2);
    const oldDocument = stored();
    let release, start;
    save.mockImplementationOnce(async function (doc) {
      start = JSON.parse(JSON.stringify(doc));
      await new Promise(resolve => { release = resolve; });
      return write.call(this, doc);
    });
    await click(command(stored() ? 'Save Changes' : 'Save Design'));
    expect(command('Saving…').disabled).toBe(true);
    if (operation === 'erase') await draw(50);
    else if (operation === 'commit') await draw(60);
    else await click(command(operation.startsWith('undo') ? 'Undo' : 'Redo'));
    const edited = marks();
    const editedCount = strokeCount();
    expect(editedCount).toBe(eraseCase ? 2 : operation === 'undo' ? 1 : 3);
    expect(stored()).toEqual(oldDocument);
    await act(async () => release());
    await finishTransition();
    expect(stored()).toEqual(start);
    if (profile === 'Fan') expect(start.layers[0].payload.kind).toBe('anitaset.fan-brush');
    expect(start.layers).toHaveLength(operation === 'undo erase' ? 3 : 2);
    expect(command('Save Changes').disabled).toBe(false);
    expect(await studio.current.prepareToLeave()).toBe(false);
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('unsaved'));
    await click(command(stored() ? 'Save Changes' : 'Save Design'));
    await finishTransition();
    const final = stored();
    expect(final).toEqual({ ...start, layers: final.layers, revision: start.revision + 1,
      metadata: { ...start.metadata, updatedAt: final.metadata.updatedAt } });
    expect(final.layers).toHaveLength(eraseCase ? operation === 'undo erase' ? 2 : 3 : editedCount);
    if (operation === 'undo erase') expect(final.layers).toEqual(start.layers.slice(0,2));
    else if (operation.startsWith('redo')) expect(final.layers).toEqual(beforeUndo.layers);
    else if (operation === 'undo') expect(final.layers).toEqual(start.layers.slice(0, 1));
    else {
      expect(final.layers.slice(0, 2)).toEqual(start.layers);
      expect(new Set(final.layers.map(layer => layer.id)).size).toBe(3);
    }
    if (eraseCase && operation !== 'undo erase') expect(final.layers[2].payload).toMatchObject({kind:'anitaset.detail-erase',targets:expect.arrayContaining([final.layers[1].id])});
    expect(command('Save Changes').disabled).toBe(true);
    await act(async () => root.render(<NailDesignStudio key="reopen" ref={studio}/>));
    expect(marks()).toEqual(edited);
    expect(await studio.current.prepareToLeave()).toBe(true);
  } finally {
    act(() => root.unmount());
    host.remove();
    save.mockRestore();
    confirm.mockRestore();
    if (originalPoint) window.DOMPoint = originalPoint;
    else delete window.DOMPoint;
    if (!originalCrypto) delete window.crypto;
    localStorage.clear();
    jest.useRealTimers();
  }
});
