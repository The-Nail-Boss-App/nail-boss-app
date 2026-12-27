import { initialMockup, placements, plates, services, tones, models, photoKey } from './mockups';

const nails = (length) => Array.from({ length: 10 }, () => ({ length }));
test('service defaults and approved profiles', () => {
  expect(initialMockup.pose).toBe('check');
  expect(Object.values(services).map((ids) => ids[0])).toEqual(['check', 'both', 'combo']);
  expect(Object.keys(models)).toEqual(['adult', 'masculine', 'mature', 'kids']);
  expect(tones).toHaveLength(6);
  expect(tones[5]).toEqual([79, 47, 40]);
});

test('all templates point down and stay clear of the stamp at every length', () => {
  const rendered = new Set();
  for (const pose of Object.values(services).flat()) {
    for (const model of Object.keys(models)) {
      const options = { ...initialMockup, pose, model };
      const key = photoKey(options);
      if (rendered.has(key)) continue;
      rendered.add(key);
      for (const length of [0.5, 0.75, 1, 1.5, 2, 2.5, 3]) {
        const slots = placements(options, nails(length));
        for (const { angle, x, y, width, height, short } of slots) {
          const rad = (angle * Math.PI) / 180;
          expect(Math.cos(rad)).toBeGreaterThan(0);
          for (const dx of [-width / 2, width / 2])
            for (const dy of [0, height]) {
              const u = x + dx * Math.cos(rad) - dy * Math.sin(rad),
                v = y + dx * Math.sin(rad) + dy * Math.cos(rad);
              expect(u > 0 && u < 561 && v > 0 && v < 657).toBe(true);
            }
          if (short) expect(height).toBeLessThan(width * 1.32);
        }
      }
    }
  }
  expect([...rendered].sort()).toEqual(Object.keys(plates).sort());
});

test('paired views keep independent rows and matching art uses the selected side', () => {
  const get = (pose, side = 0) =>
    placements({ ...initialMockup, pose, side }, nails(3)).map((p) => p.index);
  for (const pose of ['flat', 'both']) expect(get(pose)).toEqual([5, 6, 7, 8, 9, 0, 1, 2, 3, 4]);
  expect(get('perfume', 1)).toEqual([6]);
  expect(get('clutch')).toEqual([0]);
  expect(get('single')).toEqual([0, 1, 2, 3, 4]);
  expect(get('combo', 1)).toEqual([5, 6, 7, 8, 9, 6, 7, 8, 9]);
  expect(get('close', 1)).toEqual([5]);
});
