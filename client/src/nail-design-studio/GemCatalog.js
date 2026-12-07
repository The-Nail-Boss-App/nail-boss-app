const clear = { center: '#DCEAFF', facets: '#EDF8FF' };

const shapes = [
  ['rhinestone-clear-round', 'Clear Round Rhinestone', .23, 25],
  ['gem-emerald-cut', 'Emerald-Cut Gem', .35, 19, { center: '#16AA80', facets: '#7FFFD2' }],
  ['gem-oval', 'Oval Brilliant', .29, 21],
  ['gem-marquise', 'Marquise', .29, 17],
  ['gem-pear', 'Pear Cut', .29, 20],
  ['gem-heart', 'Heart Cut', .28, 24],
  ['gem-princess', 'Princess Cut', .27, 25],
  ['gem-trillion', 'Trillion Cut', .28, 23],
  ['gem-hexagon', 'Hexagon Cut', .28, 25],
  ['gem-cushion', 'Cushion Cut', .28, 25],
  ['gem-baguette', 'Baguette', .28, 16],
  ['gem-tapered-baguette', 'Tapered Baguette', .28, 18],
  ['gem-star', 'Star Cut', .28, 22],
  ['gem-lozenge', 'Lozenge Cut', .29, 18],
].map(([id, name, size, tableWidth, colors = clear]) => ({
  id, name, size, tableWidth, colors, tool: 'gems',
}));

const sourceById = new Map(shapes.map(shape => [shape.id, shape]));
const round = 'rhinestone-clear-round';
const pear = 'gem-pear';
const marquise = 'gem-marquise';
const stone = (id, x, y, size, rotation = 0) => ({ shape: sourceById.get(id), x, y, size, rotation });
const arc = (width, depth, count, size) => Array.from({ length: count }, (_, index) => {
  const offset = 2 * index / (count - 1) - 1;
  return stone(round, offset * width, offset ** 2 * depth, size + (1 - Math.abs(offset)) * 2);
});
const radial = (count, radius, cut, size) => Array.from({ length: count }, (_, index) => {
  const angle = index * 2 * Math.PI / count;
  return stone(cut, Math.sin(angle) * radius, -Math.cos(angle) * radius, size, index * 360 / count);
});

const clusters = [
  ['cuticle-fan', 'Cuticle Fan', .66, .22, [
    ...arc(32, 12, 5, 10).filter((_, index) => index !== 2), stone(pear, 0, 0, 22, 180),
  ]],
  ['french-crescent', 'French Crescent', .74, .76, arc(35, -13, 9, 7)],
  ['french-chevron', 'French Chevron', .70, .76, [-3, -2, -1, 0, 1, 2, 3]
    .map(step => stone(round, step * 10, 12 - Math.abs(step) * 7, step === 0 ? 11 : 8))],
  ['diagonal-sweep', 'Diagonal Sweep', .64, .47, [
    stone(round, -29, 26, 8), stone(round, -21, 17, 11), stone(marquise, -10, 5, 19, 42),
    stone(pear, 5, -6, 24, 42), stone(round, 23, -17, 13), stone(round, 33, -27, 8),
  ]],
  ['crystal-waterfall', 'Crystal Waterfall', .70, .47, [
    stone(pear, 0, -24, 25, 180), stone(round, -13, -12, 9), stone(round, 12, -11, 10),
    stone(marquise, 2, 1, 18, -8), stone(round, -7, 17, 10), stone(round, 1, 28, 8), stone(round, -3, 36, 5),
  ]],
  ['crystal-flower', 'Crystal Flower', .54, .45, [
    ...radial(6, 17, marquise, 20), stone(round, 0, 0, 14),
  ]],
  ['gem-halo', 'Gem Halo', .54, .45, [
    ...radial(10, 25, round, 9), stone('gem-oval', 0, 0, 35),
  ]],
  ['three-stone-crown', 'Three-Stone Crown', .57, .25, [
    stone(marquise, -22, 8, 23, -42), stone(pear, 0, -1, 31), stone(marquise, 22, 8, 23, 42),
  ]],
].map(([id, name, size, placementY, stones]) => ({
  id: 'gem-cluster-' + id, name, size, placementY, stones, colors: clear, tool: 'gems',
}));

export const gemCatalog = [...shapes, ...clusters,
  { id: 'gem-ivory-pearl', name: 'Ivory Pearl', size: .23, pearl: true, colors: { center: '#FFF0D8', facets: '#D3AEC4' }, tool: 'gems' },
  { id: 'gem-pink-pearl', name: 'Blush Pearl', size: .23, pearl: true, colors: { center: '#F4C2CF', facets: '#A2769C' }, tool: 'gems' },
];
