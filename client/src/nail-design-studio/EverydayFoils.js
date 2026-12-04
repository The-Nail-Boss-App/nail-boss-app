const cards = entries => entries.map(([slug, label]) => ({
  value: `everyday-${slug}`,
  label,
  src: `/assets/everyday-foils/${slug}.webp`,
}));

export const everydayPrints = cards([
  ['leopard', 'Leopard'], ['zebra', 'Zebra'],
  ['oxblood-hardware', 'Oxblood Hardware'], ['champagne-quilt', 'Champagne Quilt'],
  ['wine-tartan', 'Wine Tartan'], ['caramel-windowpane', 'Caramel Windowpane'],
  ['ivory-gold-tweed', 'Ivory & Gold Tweed'], ['pink-black-tweed', 'Pink & Black Tweed'],
  ['sunset-dunes', 'Sunset Dunes'], ['blue-mountains', 'Blue Mountains'],
  ['gold-constellation', 'Gold Constellation'], ['silver-sprig', 'Silver Sprig'],
]);

export const layeringPatterns = cards([
  ['pressed-violets', 'Pressed Violets'], ['chamomile', 'Chamomile'],
  ['lilac-sprigs', 'Lilac Sprigs'], ['fern-tips', 'Fern Tips'],
  ['cherry-blossoms', 'Cherry Blossoms'], ['pearl-bows', 'Pearl Bows'],
  ['tiny-conch-shells', 'Tiny Conch Shells'], ['monarch-wings', 'Monarch Wings'],
  ['blue-porcelain-fragments', 'Blue Porcelain Fragments'], ['lace-corners', 'Lace Corners'],
  ['espresso-cow-spots', 'Espresso Cow Spots'], ['fine-windowpane', 'Fine Windowpane'],
  ['scattered-ink-stars', 'Scattered Ink Stars'], ['embroidered-hearts', 'Embroidered Hearts'],
  ['gold-honeycomb-fragments', 'Gold Honeycomb Fragments'],
]);

export const metallicTransfers = cards([
  ['rose-gold-leaf', 'Rose Gold Leaf'], ['burnished-copper', 'Burnished Copper'],
  ['brushed-platinum', 'Brushed Platinum'], ['oil-slick-chrome', 'Oil Slick Chrome'],
  ['champagne-flake', 'Champagne Flake'],
]);
