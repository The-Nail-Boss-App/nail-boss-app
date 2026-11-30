import { renderToStaticMarkup } from 'react-dom/server';
import { DetailBrushLayer, normalizePoint } from './DetailBrush';

const bounds = { x: 10, y: 20, width: 80, height: 160 };
test('normalizes against nail bounds and retains crossing samples for silhouette clipping', () => {
  expect(normalizePoint(50, 100, bounds)).toEqual({ x: .5, y: .5 });
  expect(normalizePoint(110, 100, bounds)).toEqual({ x: 1.25, y: .5 });
});

test('committed geometry follows the nail bounds while a non-active nail has no pointer owner', () => {
  const stroke = { points: [{ x: .5, y: .5 }, { x: 1.25, y: .5 }], color: '#123ABC', width: 5 };
  const root = document.createElement('div');
  root.innerHTML = renderToStaticMarkup(<svg><DetailBrushLayer strokes={[stroke]} bounds={bounds} clipId="nail-4"/></svg>);
  expect(root.querySelector('polyline').getAttribute('points')).toBe('50,100 110,100');
  expect(root.querySelector('polyline').getAttribute('stroke-width')).toBe('4');
  expect(root.querySelector('g').getAttribute('clip-path')).toBe('url(#nail-4)');
  expect(root.querySelector('[pointer-events="fill"]')).toBeNull();
});
