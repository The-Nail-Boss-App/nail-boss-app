import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { AquariumArtwork, AquariumPreview, aquariumApplication, decodeArrangement, encodeArrangement, fillChamber, settleTargets } from './LiquidAquarium';
import { createStroke, brushArtwork } from './brushHistory';
it('settles along the lower edge and restores the exact paused particles',()=>{
 const contains=(x,y)=> x>=0 && x<=1 && y>=0 && y<=1;
 const original=fillChamber(487,contains);
 const points=decodeArrangement(original);
 const targets=settleTargets(points,0,2,contains);
 expect(targets.every((p,i)=>p.y>=points[i].y && p.y<=1)).toBe(true);
 const arrangement=encodeArrangement(targets);
 expect(arrangement).not.toBe(original);
 const layer=createStroke('left-thumb',{color:'#168E85',width:100,points:[{x:.5,y:.5}],settings:{seed:487,tilt:0,tint:'Clear',arrangement}},'chamber',aquariumApplication);
 const current=brushArtwork(JSON.parse(JSON.stringify([layer])))['left-thumb'][0].stroke;
 expect(current.settings.arrangement).toBe(arrangement);
 expect(encodeArrangement(decodeArrangement(arrangement))).toBe(arrangement);
});

it('lets settled aquarium particles slide along the chamber after a second tilt', () => {
  const contains = (x, y) => x >= 0 && x <= 1 && y >= 0 && y <= 1;
  const [first] = settleTargets([{ x: .5, y: .5 }], 0, 2, contains);
  const [tilted] = settleTargets([first], 55, 2, contains);
  expect(tilted.x).toBeGreaterThan(first.x + .2);
});


it('moves identical fills at different speeds during the same preview frame', () => {
  const container = document.createElement('div');
  const root = createRoot(container);
  const priorAct = globalThis.IS_REACT_ACT_ENVIRONMENT;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const scheduled = new Map();
  let nextFrame = 0;
  const raf = jest.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
    scheduled.set(++nextFrame, callback);
    return nextFrame;
  });
  const cancel = jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(id => scheduled.delete(id));
  const clock = jest.spyOn(performance, 'now').mockReturnValue(1000);
  const arrangement = encodeArrangement(Array.from({ length: 32 }, () => ({ x: .5, y: .5 })));
  const track = { settings: { seed: 487, tint: 'Clear', arrangement } };
  const bounds = { x: 0, y: 0, width: 100, height: 200 };
  const ids = ['first-fill', 'second-fill'];
  const contains = (x, y) => x >= 0 && x <= 1 && y >= 0 && y <= 1;
  const preview = { playing: true, angle: 0, chambers: new Map(ids.map(id => [id, contains])),
    snapshot: { current: new Map() } };
  try {
    act(() => root.render(<svg><AquariumPreview.Provider value={preview}>
      {ids.map(id => <AquariumArtwork key={id} track={track} bounds={bounds} layerId={id} />)}
    </AquariumPreview.Provider></svg>));
    const callbacks = [...scheduled.values()];
    scheduled.clear();
    act(() => callbacks.forEach(callback => callback(1060)));
    const [first, second] = ids.map(id => decodeArrangement(preview.snapshot.current.get(id))[0]);
    expect(first.y).toBeGreaterThan(.5);
    expect(second.y).toBeGreaterThan(first.y);
  } finally {
    act(() => root.unmount());
    raf.mockRestore();
    cancel.mockRestore();
    clock.mockRestore();
    globalThis.IS_REACT_ACT_ENVIRONMENT = priorAct;
  }
});
