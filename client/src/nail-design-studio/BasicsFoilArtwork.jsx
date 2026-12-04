export const basicsFoils = [
  { value: 'woodland-camo', label: 'Woodland Camo' },
  { value: 'wavy-rainbow', label: 'Wavy Rainbow' },
  { value: 'tartan-plaid', label: 'Tartan Plaid' },
  { value: 'ivory-stripes', label: 'Black & Ivory Stripes' },
  { value: 'classic-houndstooth', label: 'Classic Houndstooth' },
];

const camoLayers = [
  ['#aaa06a', 'M0 10C15 22 25 9 39 11S56 35 48 41 21 42 18 57 5 65 0 60ZM80 6C96-2 107 20 122 16S143 0 160 10V60C144 55 152 40 133 42S110 63 96 53 111 31 95 27 68 20 80 6Z'],
  ['#34372b', 'M0 73C13 62 27 70 34 60S48 42 61 49 60 65 75 69 99 64 102 77 87 91 74 85 57 98 43 92 35 79 23 87 8 95 0 93ZM115 60C134 48 145 75 160 73V93C149 92 143 95 134 82S104 74 115 60Z'],
  ['#24382d', 'M0 0H160V8C151 8 142 16 130 12S102 3 91 10 70 18 59 8 24 5 13 12 0 9 0 0ZM14 37C31 23 43 43 53 28S74 24 83 37 70 53 59 47 46 60 37 52 7 55 14 37ZM110 89C117 82 128 92 138 87S153 85 160 91V100H83C89 92 101 98 110 89Z'],
];

const rainbow = ['#e83450', '#ff7625', '#ffcf36', '#51b846', '#148dda', '#5146bb', '#a336a5'];
const plaidBands = [[8, 10, '#15213a'], [23, 2, '#f2d9b1'], [27, 3, '#f2d9b1'], [55, 22, '#17213b'], [62, 2, '#f2d9b1'], [66, 2, '#f2d9b1']];
const houndstoothCells = Array.from({ length: 64 }, (_, index) => {
  const x = index % 8;
  const y = Math.floor(index / 8);
  const dark = x < 4 && y < 4 || (x < 4) !== (y < 4) && (x + y) % 4 < 2;
  return dark ? `M${x * 5} ${y * 5}h5v5h-5Z` : '';
}).join('');

const houndstoothTiles = Array.from({ length: 20 }, (_, index) =>
  `translate(${index % 4 * 40} ${Math.floor(index / 4) * 40})`);

export const basicsFoilPalettes = {
  'woodland-camo': ['#646941', ...camoLayers.map(([ink]) => ink)],
  'wavy-rainbow': rainbow,
  'tartan-plaid': ['#a2263c', ...new Set(plaidBands.map(([, , ink]) => ink))],
  'ivory-stripes': ['#f6f0df', '#18171a'],
  'classic-houndstooth': ['#ffffff', '#151515'],
};

export function BasicsFoilArtwork({ foil, settings = {} }) {
  const color = ink => settings[`ink${basicsFoilPalettes[foil]?.indexOf(ink === '#fff' ? '#ffffff' : ink)}`] ?? ink;
  switch (foil) {
    case 'woodland-camo':
      return <>
        <rect width="160" height="200" fill={color('#646941')} />
        {[0, 100].map(y => <g key={y} transform={`translate(0 ${y})`}>
          {camoLayers.map(([ink, path]) => <path key={ink} fill={color(ink)} d={path} />)}
        </g>)}
      </>;
    case 'wavy-rainbow':
      return <>
        <rect width="160" height="200" fill={color(rainbow[0])} />
        {Array.from({ length: 28 }, (_, index) =>
          <path key={index} transform={`translate(0 ${index * 16 - 48})`}
            d="M-1 12C27 18 32 12 52-7S85-24 104-30 141-55 161-49V-33C141-39 124-20 104-14S72-10 52 9 27 34-1 28Z"
            fill={color(rainbow[index % rainbow.length])} />)}
      </>;
    case 'tartan-plaid':
      return <>
        <rect width="160" height="200" fill={color('#a2263c')} />
        {[0, 40, 80, 120, 160].map(offset => <g key={offset}>
          {plaidBands.map(([start, size, ink]) =>
            <rect key={start} x={start / 2 + offset} width={size / 2} height="200" fill={color(ink)} opacity=".82" />)}
          {plaidBands.map(([start, size, ink]) =>
            <rect key={start} y={start / 2 + offset} height={size / 2} width="160" fill={color(ink)} opacity=".76" />)}
        </g>)}
      </>;
    case 'ivory-stripes':
      return <>
        <rect width="160" height="200" fill={color('#f6f0df')} />
        {[[9, 18], [34, 5], [45, 8], [71, 27], [105, 7], [119, 5], [138, 15]].map(([x, width]) =>
          <rect key={x} x={x} width={width} height="200" fill={color('#18171a')} />)}
      </>;
    case 'classic-houndstooth':
      return <>
        <rect width="160" height="200" fill={color('#fff')} />
        {houndstoothTiles.map(transform => <path key={transform} transform={transform} d={houndstoothCells} fill={color('#151515')} />)}
      </>;
    default:
      return null;
  }
}
