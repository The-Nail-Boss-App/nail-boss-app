import { applicationTracks } from './creativeApplication';
import { brushArtwork, brushReducer, createStroke, initialBrushHistory, presentLayers } from './brushHistory';
import { eraseTargets } from './brushErase';
import { canonicalFanPoints, fanApplication } from './fanBrush';

const bounds = { x: 0, y: 0, width: 100, height: 200 };
const nail = 'left-index';
const stroke = {
  points: [{ x: .5, y: .15 }, { x: .5, y: .85 }],
  width: 12, color: '#C31B86',
  settings: { aspect: 2, seed: 37, spread: 100, opacity: 100 },
};

test('renders deterministic separate bristles and preserves their exact geometry on reopen', () => {
  const fan = createStroke(nail, stroke, 'fan', fanApplication);
  const detail = createStroke(nail, stroke, 'detail');
  const tracks = applicationTracks(fanApplication, stroke);
  expect(tracks).toHaveLength(28);
  expect(tracks.every(track => track.opacity > 0 && track.width < stroke.width / 10)).toBe(true);
  const reopened = brushArtwork(JSON.parse(JSON.stringify([detail, fan])))[nail];
  expect(reopened.map(record => record.tracks.length)).toEqual([1, 28]);
  expect(reopened[1].tracks).toEqual(tracks);
  const history = brushReducer(initialBrushHistory([detail]), { type: 'commit', layer: fan, nailId: nail });
  expect(presentLayers(brushReducer(history, { type: 'undo', nailId: nail }))).toEqual([detail]);
  expect(presentLayers(brushReducer(history, { type: 'new' }))).toEqual([]);
});

test('shared eraser hits thin outer ink and ignores a swept path in a clean dry gap', () => {
  const fan = createStroke(nail, stroke, 'fan', fanApplication);
  const records = brushArtwork([fan])[nail];
  const [,before,after] = records[0].tracks;
  const ink = before.points[0];
  const gap = { x: ink.x, y: (before.points.at(-1).y + after.points[0].y) / 2 };
  expect(eraseTargets(records, { points: [ink], width: 1 }, bounds, () => true)).toEqual(['fan']);
  expect(eraseTargets(records, { points: [gap, { ...gap, y: gap.y + .003 }], width: 1 }, bounds, () => true)).toEqual([]);
});

test('coalesces collinear samples, keeps reversals and rejects over-budget geometry', () => {
  const [start, end] = stroke.points;
  const line = Array.from({ length: 500 }, (_, i) => ({ x: start.x, y: start.y + i / 499 * (end.y - start.y) }));
  expect(canonicalFanPoints([...line, start], 2)).toEqual([start, end, start]);
  const reverse = applicationTracks(fanApplication, { ...stroke, points: [start, end, start] });
  expect(reverse.length).toBeGreaterThan(28);
  expect(reverse.slice(0, 4).every(track => track.points.every(point => point.x > .5))).toBe(true);
  const zigzag = Array.from({ length: 400 }, (_, i) => ({ x: i % 2 ? .6 : .4, y: i / 400 }));
  expect(canonicalFanPoints(zigzag, 2)).toEqual([]);
  expect(applicationTracks(fanApplication, { ...stroke, points: zigzag })).toEqual([]);
});

test('extending a new swipe does not move an earlier dry gap', () => {
  const start = { x: .5, y: .15 };
  const settings = { ...stroke.settings, anchoredGaps: true };
  const draw = y => applicationTracks(fanApplication, {
    ...stroke, points: [start, { ...start, y }], settings,
  });
  const paused = draw(.45);
  const extended = draw(.85);
  expect(paused).toHaveLength(28);
  expect(extended).toHaveLength(28);
  for (let lane = 0; lane < 7; lane++) {
    const near = lane * 4 + 1;
    const far = lane * 4 + 2;
    expect(paused[near].points.at(-1).y).toBeCloseTo(extended[near].points.at(-1).y, 12);
    expect(paused[far].points[0].y).toBeCloseTo(extended[far].points[0].y, 12);
  }
});

test('new fan strokes open outward and finish wider than saved legacy strokes', () => {
  const settings = { ...stroke.settings, anchoredGaps: true, splayed: true };
  const draw = options => applicationTracks(fanApplication, { ...stroke, settings: options });
  const legacy = draw({ ...stroke.settings, anchoredGaps: true });
  const fan = draw(settings);
  const span = (tracks, at) => Math.abs(tracks[at].points[0].x - tracks[at + 24].points[0].x);
  expect(fan).toHaveLength(28);
  expect(span(fan, 2)).toBeGreaterThan(span(fan, 0) * 2);
  expect(span(fan, 2)).toBeGreaterThan(span(legacy, 2) * 2);
  expect(span(draw({ ...settings, spread: 100 }), 2)).toBeGreaterThan(span(draw({ ...settings, spread: 25 }), 2));
});

test('broad fan strokes paint multiple substantial bands and preserve narrow legacy output', () => {
  const settings = { ...stroke.settings, anchoredGaps: true, splayed: true };
  const draw = options => applicationTracks(fanApplication, { ...stroke, settings: options });
  const broad = draw({ ...settings, broad: true });
  const legacy = draw(settings);
  const bands = broad.filter(track => track.width >= stroke.width / 4);
  expect(bands.length).toBeGreaterThanOrEqual(7);
  expect(Math.max(...bands.map(track => track.width))).toBeGreaterThan(4 * Math.max(...legacy.map(track => track.width)));
  expect(legacy.every(track => track.width < stroke.width / 10)).toBe(true);
});

test('frayed fan strands split and end at distinct distances on both ends of each band', () => {
  const settings = { ...stroke.settings, anchoredGaps: true, splayed: true, broad: true, frayed: true };
  const tracks = applicationTracks(fanApplication, { ...stroke, settings });
  const [bodyStart, bodyEnd, leadA, tailA, leadB, tailB] = tracks;
  expect(tracks).toHaveLength(42);
  for (const tip of [leadA, leadB, tailA, tailB]) expect(tip.width).toBeLessThan(bodyStart.width / 4);
  expect(leadA.points[0].x).not.toBeCloseTo(leadB.points[0].x, 4);
  expect(leadA.points[0].y).not.toBeCloseTo(leadB.points[0].y, 4);
  expect(tailA.points.at(-1).y).not.toBeCloseTo(tailB.points.at(-1).y, 4);
  expect(Math.max(...leadA.points.map(point => point.y))).toBeGreaterThan(bodyStart.points[0].y);
  expect(Math.min(...tailA.points.map(point => point.y))).toBeLessThan(bodyEnd.points.at(-1).y);
});
