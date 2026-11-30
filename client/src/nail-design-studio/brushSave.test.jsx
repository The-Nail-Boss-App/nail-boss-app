import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { HeroLocalStoragePersistenceAdapter } from '../hero-design/persistence';
import NailDesignStudio from './NailDesignStudio';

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
    await act(async () => command('Save Changes').click());
    await act(async () => command('Save As').click());
    await act(async () => acknowledge());
    await act(async () => jest.advanceTimersByTime(150));
    expect(command('Save Changes').disabled).toBe(false);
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
