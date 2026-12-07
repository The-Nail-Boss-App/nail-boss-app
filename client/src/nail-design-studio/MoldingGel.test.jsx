import { bead, sculpt, validGel } from './MoldingGel';
import { createSticker, stickerArtwork } from './StickerStudio';
import { gelAsset } from './MoldingGel';

it('keeps successive edge edits and round-trips one cured layer', () => {
  const radius = bead();
  const pulled = sculpt(radius,{x:21,y:0},{x:38,y:0},'Push / Pull');
  const pinched = sculpt(pulled,{x:0,y:21},{x:2,y:15},'Pinch edge');
  const smooth = sculpt(pinched,{x:36,y:0},{x:40,y:0},'Smooth');
  expect(radius[0]).toBe(21);
  const tube = bead('tube');
  expect(tube[0]).toBeGreaterThan(tube[12] * 2);
  expect(validGel({ color: '#C779A2', radii: tube })).toBe(true);
  expect(pulled[0]).toBeGreaterThan(30);
  expect(pinched[12]).toBeLessThan(pulled[12]);
  expect(smooth[0]).toBeLessThan(pinched[0]);
  const layer = createSticker(gelAsset,'left-thumb','petal');
  layer.payload.gel={color:'#C779A2',radii:smooth};
  expect(stickerArtwork(JSON.parse(JSON.stringify([layer])))['left-thumb']).toEqual([layer]);
  expect(validGel({...layer.payload.gel,radii:[Infinity]})).toBe(false);
});

it('pulls a bead well beyond the former radius limit', () => {
  let radii = bead();
  for (let x = 21; x < 180; x += 3) {
    radii = sculpt(radii, { x, y: 0 }, { x: x + 3, y: 0 }, 'Push / Pull');
  }
  expect(radii[0]).toBeGreaterThan(175);
  expect(validGel({ color: '#C779A2', radii })).toBe(true);
});
