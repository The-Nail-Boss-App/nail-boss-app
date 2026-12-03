import { angledApplication } from './angledBrush';
import { applicationTracks } from './creativeApplication';

const stroke = {
  width: 12, color: '#AD236B',
  settings: { aspect: 1.7, secondColor: '#FFE7F3' },
  points: [{ x: .4, y: .2 }, { x: .48, y: .42 }, { x: .4, y: .2 }],
};

test('keeps the two loaded colors on their original sides through a reversal', () => {
  const tracks = applicationTracks(angledApplication, stroke);
  expect(tracks.slice(0, 4).map(track => track.color)).toEqual(Array(4).fill(stroke.color));
  expect(tracks.slice(4).map(track => track.color)).toEqual(Array(4).fill(stroke.settings.secondColor));
  for (const track of tracks) expect(track.points[0]).toEqual(track.points.at(-1));
  expect(tracks[0].points[1].x).toBeGreaterThan(tracks[7].points[1].x);
});

test('rejects invalid or missing second-color load data', () => {
  expect(applicationTracks(angledApplication, { ...stroke, settings: { aspect: 1.7 } })).toEqual([]);
  expect(applicationTracks(angledApplication, { ...stroke, settings: { aspect: 1.7, secondColor: 'red' } })).toEqual([]);
});
