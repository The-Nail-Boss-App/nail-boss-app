import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { HeroLocalStoragePersistenceAdapter } from '../hero-design/persistence';
import NailDesignStudio from './NailDesignStudio';

jest.mock('./deskPaint', () => ({ waitForDeskPaint: async () => {} }));

global.IS_REACT_ACT_ENVIRONMENT = true;
const key = 'anitaset.hero-design.v1:nail-desk-hero';
let host, root;
const button = name => Array.from((host.querySelector('[role=alertdialog]') || host).querySelectorAll('button')).find(el => (el.getAttribute('aria-label') || el.textContent) === name);
const click = name => act(async () => {
  const target = button(name);
  expect(target.disabled).toBe(false);
  target.click();
});
const mount = () => act(async () => root.render(<NailDesignStudio />));
beforeEach(() => {
  jest.useFakeTimers();
  localStorage.clear();
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  jest.restoreAllMocks();
  jest.useRealTimers();
});
async function saveFirst() {
  await mount();
  await click('Save As');
  await click('Save Design');
  expect(button('Open Saved Design').disabled).toBe(false);
  return localStorage.getItem(key);
}

test.each(['empty', 'malformed', 'unavailable'])('reports %s local storage without replacing its contents', async state => {
  if (state === 'malformed') localStorage.setItem(key, '{');
  if (state === 'unavailable') jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw Error('blocked'); });
  const write = jest.spyOn(Storage.prototype, 'setItem');
  await mount();
  await click('Open Saved Design');
  const dialog = host.querySelector('[role=dialog]');
  expect(dialog.textContent).toMatch({ empty: /No design has been saved/, malformed: /unreadable/, unavailable: /unavailable/ }[state]);
  expect(write).not.toHaveBeenCalled();
});

test('New saves a separate design, preserves the original, and can retry a failed write', async () => {
  const original = await saveFirst();
  await click('New Design');
  expect(localStorage.getItem(key)).toBe(original);
  await click('Save As');
  const write = jest.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => { throw Error('quota'); });
  await click('Save Design');
  expect(localStorage.getItem(key)).toBe(original);
  expect(button('Save Design').disabled).toBe(false);
  expect(host.querySelector('[role=alert]').textContent).toMatch(/Save failed/);
  write.mockRestore();
  await click('Save Design');
  expect(button('Saving…')).toBeUndefined();
  expect(localStorage.getItem(key)).toBe(original);
  await click('Open Saved Design');
  expect(host.querySelectorAll('.studio-saved-design-list li')).toHaveLength(2);
});

test('an external change blocks ordinary save and also invalidates a pending discard', async () => {
  const original = await saveFirst();
  await click('Rename current design: Untitled Design Copy');
  const input = host.querySelector('[aria-label="Rename design"]');
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Edited');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => input.blur());
  const changed = original + ' ';
  localStorage.setItem(key, changed);
  await click('Save Changes');
  expect(host.querySelector('[role=alert]').textContent).toMatch(/changed/);
  await click('Open Saved Design');
  await click('Untitled Design Copy');
  expect(document.activeElement).toBe(button('Keep Editing'));
  localStorage.setItem(key, original);
  await click('Discard and Open');
  expect(button('Rename current design: Edited')).toBeTruthy();
  expect(localStorage.getItem(key)).toBe(original);
});

test('a new design saved during a newer edit becomes an ordinary update to its own slot', async () => {
  const original = await saveFirst();
  await click('New Design');
  const write = HeroLocalStoragePersistenceAdapter.prototype.save;
  let acknowledge;
  jest.spyOn(HeroLocalStoragePersistenceAdapter.prototype, 'save').mockImplementationOnce(async function (doc) {
    await new Promise(resolve => { acknowledge = resolve; });
    return write.call(this, doc);
  });
  await click('Save Design');
  expect(localStorage.getItem(key)).toBe(original);
  await click('Rename current design: Untitled Design');
  const input = host.querySelector('[aria-label="Rename design"]');
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Fictional Late Edit');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => input.blur());
  await act(async () => acknowledge());
  await act(async () => jest.advanceTimersByTime(150));
  expect(host.querySelector('.studio-save-notice strong').textContent).toBe('Design Saved');
  const newKey = Object.keys(localStorage).find(item => item.includes('nail-desk-set-'));
  expect(JSON.parse(localStorage.getItem(newKey)).metadata.name).toBe('Untitled Design');
  expect(localStorage.getItem(key)).toBe(original);
  await click('Save Changes');
  expect(host.querySelector('[role=alertdialog]')).toBeNull();
  expect(host.querySelector('.studio-save-notice p').textContent).toBe('Your latest changes have been saved.');
  expect(JSON.parse(localStorage.getItem(newKey)).metadata.name).toBe('Fictional Late Edit');
  expect(localStorage.getItem(key)).toBe(original);
  await act(async () => jest.advanceTimersByTime(4000));
  expect(host.querySelector('.studio-save-notice')).toBeNull();
});

test('a shape edit during a pending save keeps its own dirty version and snapshot', async () => {
  await saveFirst();
  const shape = async name => { await click('Nail Shape'); await click(name); };
  await shape('Square');
  const write = HeroLocalStoragePersistenceAdapter.prototype.save;
  let acknowledge;
  jest.spyOn(HeroLocalStoragePersistenceAdapter.prototype, 'save').mockImplementationOnce(async function (doc) {
    await new Promise(resolve => { acknowledge = resolve; });
    return write.call(this, doc);
  });
  await click('Save Changes');
  await shape('Oval');
  await act(async () => acknowledge());
  await act(async () => jest.advanceTimersByTime(150));
  expect(JSON.parse(localStorage.getItem(key)).nail.shape.id).toBe('Square');
  await click('Open Saved Design');
  await click('Untitled Design Copy');
  await click('Keep Editing');
  await click('Save Changes');
  await act(async () => jest.advanceTimersByTime(150));
  expect(JSON.parse(localStorage.getItem(key)).nail.shape.id).toBe('Oval');
  await shape('Oval');
  expect(button('Save Changes').disabled).toBe(true);
});

test('Save As creates a copy that reopens independently from the legacy design', async () => {
  await saveFirst();
  const original = localStorage.getItem(key);
  await click('Save As');
  await click('Nail Shape');
  await click('Square');
  await click('Save Design');
  await act(async () => jest.advanceTimersByTime(150));
  expect(localStorage.getItem(key)).toBe(original);
  await click('Open Saved Design');
  await click('Untitled Design Copy');
  expect(host.querySelector('[data-testid="stage-nail"]').dataset.nailShape).toBe('almond');
  await click('Open Saved Design');
  await click('Untitled Design Copy Copy');
  expect(host.querySelector('[data-testid="stage-nail"]').dataset.nailShape).toBe('square');
});

test('autosave waits for a pause, lights only the desk during the write, and saves subsequent edits', async () => {
  await mount();
  const shape = async name => { await click('Nail Shape'); await click(name); };
  const advance = ms => act(async () => jest.advanceTimersByTime(ms));
  const lamp = () => host.querySelector('[data-testid="desk-curing-light"]');
  const write = HeroLocalStoragePersistenceAdapter.prototype.save;
  let finish;
  const save = jest.spyOn(HeroLocalStoragePersistenceAdapter.prototype, 'save')
    .mockImplementationOnce(async function (doc) {
      await new Promise(resolve => { finish = resolve; });
      return write.call(this, doc);
    });
  await advance(2500);
  expect(save).not.toHaveBeenCalled();
  await shape('Square');
  await advance(1500);
  await shape('Oval');
  await advance(1999);
  expect(save).not.toHaveBeenCalled();
  expect(lamp()).toBeNull();
  await advance(1);
  expect(lamp().parentElement.dataset.testid).toBe('nail-stage-container');
  expect(button('Saving…').disabled).toBe(true);
  await shape('Coffin');
  await advance(2500);
  expect(save).toHaveBeenCalledTimes(1);
  expect(lamp()).not.toBeNull();
  await act(async () => finish());
  expect(lamp()).toBeNull();
  expect(JSON.parse(localStorage.getItem(key)).nail.shape.id).toBe('Oval');
  await advance(2000);
  expect(save).toHaveBeenCalledTimes(2);
  expect(JSON.parse(localStorage.getItem(key)).nail.shape.id).toBe('Coffin');
  expect(lamp()).toBeNull();
  await act(async () => root.render(<NailDesignStudio key="reopen" />));
  expect(host.querySelector('[data-testid="stage-nail"]').dataset.nailShape).toBe('coffin');
});

test('a failed autosave turns off the lamp and leaves the latest edits available for manual retry', async () => {
  await saveFirst();
  const original = localStorage.getItem(key);
  let fail;
  const save = jest.spyOn(HeroLocalStoragePersistenceAdapter.prototype, 'save')
    .mockImplementationOnce(() => new Promise((_, reject) => { fail = reject; }));
  await click('Nail Shape');
  await click('Oval');
  await act(async () => jest.advanceTimersByTime(2000));
  expect(host.querySelector('[data-testid="desk-curing-light"]')).not.toBeNull();
  await act(async () => fail(Error('quota')));
  expect(host.querySelector('[data-testid="desk-curing-light"]')).toBeNull();
  expect(host.querySelector('[role=alert]').textContent).toMatch(/edits are still here/);
  expect(localStorage.getItem(key)).toBe(original);
  await act(async () => jest.advanceTimersByTime(5000));
  expect(save).toHaveBeenCalledTimes(1);
  await click('Save Changes');
  expect(JSON.parse(localStorage.getItem(key)).nail.shape.id).toBe('Oval');
});
