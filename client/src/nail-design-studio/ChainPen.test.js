import { bendChain, chainLinks, prepareChainBend } from './ChainPen';
const bounds={x:0,y:0,width:100,height:100};
it('maintains pitch across sparse or dense samples and changes tangent on the turn',()=>{
 const sparse=[{x:0,y:0},{x:.4,y:0},{x:.4,y:.4}];
 const dense=[sparse[0],{x:.1,y:0},{x:.15,y:0},sparse[1],{x:.4,y:.05},sparse[2]];
 const a=chainLinks(sparse,bounds,8),b=chainLinks(dense,bounds,8);
 expect(b).toEqual(a);
 expect(a).toHaveLength(11);
 expect(a[3].angle).toBe(0);
 expect(a[7].angle).toBe(90);
});

it('bends a snapped chain from a mid-link grab while keeping its ends fixed', () => {
  const points = [{ x: .1, y: .4 }, { x: .9, y: .4 }];
  const bent = bendChain(prepareChainBend(points, { x: .33, y: .41 }, 2), 0, .15);
  expect(bent[0]).toEqual(points[0]);
  expect(bent.at(-1)).toEqual(points[1]);
  const grab = bent.find(point => Math.abs(point.x - .33) < .0001);
  expect(grab.y).toBeCloseTo(.55);
  const links = chainLinks(bent, bounds, 8);
  expect(links.some(link => link.angle > 1)).toBe(true);
  expect(links.some(link => link.angle < -1)).toBe(true);
});
