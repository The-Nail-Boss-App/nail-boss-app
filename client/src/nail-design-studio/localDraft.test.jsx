import { act } from 'react';
import { createRoot } from 'react-dom/client';
import NailDesignStudio from './NailDesignStudio';

global.IS_REACT_ACT_ENVIRONMENT = true;
const key = 'anitaset.hero-design.v1:nail-desk-hero';
let host, root;
const button = name => Array.from(host.querySelectorAll('button')).find(el => (el.getAttribute('aria-label') || el.textContent) === name);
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
  await click('Save Changes');
  expect(button('Open Saved Design').disabled).toBe(true);
  await act(async () => jest.advanceTimersByTime(150));
  return localStorage.getItem(key);
}

test.each(['empty', 'malformed', 'unavailable'])('reports %s local storage without replacing its contents', async state => {
  if (state === 'malformed') localStorage.setItem(key, '{');
  if (state === 'unavailable') jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw Error('blocked'); });
  const write = jest.spyOn(Storage.prototype, 'setItem');
  await mount();
  await click('Open Saved Design');
  const dialog = host.querySelector('[role=dialog]');
  expect(dialog.textContent).toMatch({ empty: /No local draft/, malformed: /unreadable/, unavailable: /unavailable/ }[state]);
  expect(write).not.toHaveBeenCalled();
});

test('New leaves the saved slot intact and confirms a named replacement; failed writes can retry', async () => {
  const original = await saveFirst();
  await click('New Design');
  expect(localStorage.getItem(key)).toBe(original);
  await click('Save As');
  await click('Save Changes');
  expect(host.querySelector('[role=alertdialog]').textContent).toContain(JSON.parse(original).metadata.name);
  const write = jest.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => { throw Error('quota'); });
  await click('Replace Local Draft');
  expect(localStorage.getItem(key)).toBe(original);
  expect(button('Save Changes').disabled).toBe(false);
  expect(host.querySelector('[role=alert]').textContent).toMatch(/Save failed/);
  write.mockRestore();
  await click('Save Changes');
  await click('Replace Local Draft');
  expect(button('Saving…')).toBeTruthy();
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
