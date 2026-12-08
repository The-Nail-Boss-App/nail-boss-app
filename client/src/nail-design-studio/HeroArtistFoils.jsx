import { heroShopNewFoils } from './HeroShopSeasonalFoils';
import { foundingArtists } from '../artist-district/artistDistrictData';

const collections = {
  'lani-petal': {
    preview: ['Blush Peonies', 'Pink Silk Moiré', 'Satin Bows', 'Vintage Perfume'],
    palette: ['#f6dfdc', '#b04f72', '#96643d', '#fff6ee'],
    motifs: [
      ['Cameo Portrait', 'M0-20C18-20 22 20 0 21S-19-20 0-20ZM-8 11Q-4 4-5 0Q-10-11 1-13Q10-13 9-3L12 1 8 3 7 8 13 13Z'],
      ['Rosewater Drops', 'M0-20C7-9 14-3 14 6A14 14 0 0 1-14 6C-14-3-7-9 0-20ZM-6 2Q-10 8-4 12'],
      ['Love Letter', 'M-18-12H18V12H-18ZM-18-12 0 2 18-12M-18 12-7-3M18 12 7-3'],
      ['Ballet Slippers', 'M-9-19Q-15-15-9-5Q-20 13-12 20Q-5 22-2 13L2-6ZM9-19Q15-15 9-5Q20 13 12 20Q5 22 2 13L-2-6Z'],
      ['Locket Hearts', 'M0 16-16 0Q-22-11-10-14Q-5-15 0-9Q5-15 10-14Q22-11 16 0ZM0 8V-4'],
      ['Petal Confetti', 'M0 0C-16-4-14-18-5-18Q4-17 0 0ZM0 0Q9-20 17-11Q24-3 0 0ZM0 0Q20 7 12 17Q6 24 0 0ZM0 0Q-8 23-18 12Q-24 3 0 0Z'],
      ['Tea Rose Lattice', 'M0-21 20 0 0 21-20 0ZM0-12 12 0 0 12-12 0ZM-5 0Q0-8 5 0Q0 8-5 0Z'],
      ['Porcelain Butterflies', 'M0 5C-22 6-24-17-14-16Q-7-17 0-4Q7-17 14-16C24-17 22 6 0 5ZM0 3Q-18 10-11 16Q-5 20 0 3Q5 20 11 16Q18 10 0 3Z'],
      ['Vanity Mirrors', 'M0 10A11 15 0 1 0 0-20A11 15 0 1 0 0 10ZM0 10V21M-5-8-1-13M-3-4 4-13'],
      ['Silk Tassels', 'M0-20Q-6-14 0-9Q6-14 0-20ZM0-9V-3M-5-2H5L11 17H-11ZM-4 1-4 14M4 1 4 14'],
      ['Scalloped Lace', 'M-22-7Q-17-20-11-7Q-5-20 0-7Q5-20 11-7Q17-20 22-7M-22-7H22M-22 7Q-17 20-11 7Q-5 20 0 7Q5 20 11 7Q17 20 22 7M-22 7H22'],
    ],
  },
  'ki-ki': {
    preview: ['Cobalt Brushwork', 'Hot Pink Flames', 'Marker Doodles', 'Freehand Checks'],
    palette: ['#242047', '#ff608f', '#f5df43', '#4cf1d8'],
    motifs: [
      ['Lightning Jam', 'M4-21-16 4H-1L-6 21 17-6H3Z'],
      ['Paint Splatter', 'M-15-4-9-9-13-16-4-12 2-20 5-8 15-12 12-2 21 6 9 7 8 17 1 11-7 20-10 8-21 5Z'],
      ['Boombox', 'M-19-10H19V13H-19ZM-9-10V-17H9V-10M-12-3A5 5 0 1 0-12 7A5 5 0 1 0-12-3ZM12-3A5 5 0 1 0 12 7A5 5 0 1 0 12-3ZM-4-1H4V5H-4Z'],
      ['Bubble Crowns', 'M-18-9-8-1 0-15 8-1 18-9 14 12H-14ZM-12 6H12'],
      ['Graffiti Arrows', 'M-18 13 7-12H-4M7-12V-1M-8 17 18-9M18-9V4M18-9H6'],
      ['Disco Eyes', 'M-22 0Q0-23 22 0Q0 23-22 0ZM0-7A7 7 0 1 0 0 7A7 7 0 1 0 0-7ZM0-11V-19M-10-9-15-15M10-9 15-15'],
      ['Sticker-Starburst', 'M0-21 4-6 18-14 11-1 22 5 7 7 8 21-1 10-14 20-11 7-22 1-7-1-11-16-2-8Z'],
      ['Double Dutch Ribbons', 'M-20 14C-10 25 0-20 10-18Q24-16 16 0C9 19-13 18-12 1Q-9-16 20 12'],
      ['Popping Tape', 'M-13-16 19-7 13 16-19 7ZM-11-5 12 2M-13 1 10 8'],
      ['Arcade Ghosts', 'M-16 15V-1A16 16 0 0 1 16-1V15L11 9 5 15 0 9-5 15-11 9ZM-8-2H-4M4-2H8'],
      ['Mix Tape', 'M-21-14H21V14H-21ZM-13-6H13V3H-13ZM-12 14-8 7H8L12 14'],
    ],
  },
  'jae-luxe': {
    preview: ['Gold Filigree', 'Champagne Deco Fans', 'Pearl Strands', 'Tortoiseshell'],
    palette: ['#322320', '#dcae61', '#f6e5c0', '#a16d4e'],
    motifs: [
      ['Signet Crests', 'M0-20 15-12V4Q10 16 0 20Q-10 16-15 4V-12ZM0-10 7 0 0 10-7 0Z'],
      ['Diamond Settings', 'M-18-7-10-15H10L18-7 0 17ZM-18-7H18M-10-15 0 17 10-15'],
      ['Evening Pinstripes', 'M-20-21V21M-16-21V21M-5-21V21M0-21V21M5-21V21M16-21V21M20-21V21'],
      ['Engraved Laurel', 'M-17-15Q-19 9 0 17Q19 9 17-15M-17-8Q-2-15-6-4L-17 0Q-4-8-4 4L-13 8Q-1 4 1 14M17-8Q2-15 6-4L17 0Q4-8 4 4L13 8Q1 4-1 14'],
      ['Opera Chandelier', 'M0-19V10M-18-6Q-15 10 0 7Q15 10 18-6M-10-10Q-7 4 0 4Q7 4 10-10M-18-6V-12M18-6V-12M0 10 4 15 0 20-4 15Z'],
      ['Baguette Row', 'M-20-8-16-13H16L20-8V8L16 13H-16L-20 8ZM-13-7H13V7H-13ZM-20-8-13-7 16-13M20 8 13 7-16 13'],
      ['Fine Chain', 'M-18 0A9 6 0 1 0 0 0A9 6 0 1 0-18 0ZM0 0A9 6 0 1 0 18 0A9 6 0 1 0 0 0ZM-8 0H8'],
      ['Woven Gold', 'M-22-12H22M-22 0H22M-22 12H22M-12-20V20M0-20V20M12-20V20M-16-8-8-16M8 16 16 8'],
      ['Solar Medallions', 'M0-11A11 11 0 1 0 0 11A11 11 0 1 0 0-11ZM0-20V-14M0 14V20M-20 0H-14M14 0H20M-14-14-10-10M14 14 10 10M14-14 10-10M-14 14-10 10'],
      ['Silk Pleats', 'M-22-17Q0-7 22-17M-22-11Q0-1 22-11M-22-4Q0 6 22-4M-22 3Q0 13 22 3M-22 10Q0 20 22 10'],
      ['Black Tie Bows', 'M-4-4H4V4H-4ZM-4-3-20-11V11L-4 3M4-3 20-11V11L4 3'],
    ],
  },
  'cherry-vale': {
    preview: ['Barbed-Wire Hearts', 'Oxblood Safety Pins', 'Torn Black Lace', 'Distressed Punk Plaid'],
    palette: ['#23141f', '#b13b54', '#d4c5cd', '#6b6279'],
    motifs: [
      ['Thorn Cherries', 'M0-19Q-12-8-11 5M0-19Q9-13 12 3M-11 4A8 8 0 1 0-11 20A8 8 0 1 0-11 4ZM12 2A8 8 0 1 0 12 18A8 8 0 1 0 12 2ZM-7-10-17-12M7-12 16-11'],
      ['Gothic Keys', 'M-10-15A8 8 0 1 0-10 1A8 8 0 1 0-10-15ZM-4-2 15 17M7 9 12 4M11 13 16 8'],
      ['Spiderweb Alley', 'M0 0V-20M0 0 18-18M0 0H22M0 0 18 18M0 0V20M0 0-18 18M0 0H-22M0 0-18-18M0-14Q6-8 12-12Q9-4 16 0Q9 5 12 12Q5 9 0 14Q-5 9-12 12Q-9 5-16 0Q-9-5-12-12Q-5-9 0-14Z'],
      ['Broken Chains', 'M-15-12Q-24-5-15 4L-8 9Q-3 10-3 5M15 12Q24 5 15-4L8-9Q3-10 3-5M-7-3-13-8M7 3 13 8M-2-13-1-7M3 7 5 13'],
      ['Fanged Lips', 'M-21 0Q-11-15 0-8Q11-15 21 0Q0 18-21 0ZM-21 0Q0 5 21 0M-11 2-8 12-4 4M11 2 8 12 4 4'],
      ['Studded Diamonds', 'M0-18 18 0 0 18-18 0ZM0-18V18M-18 0H18M-21-15H-17M17 15H21'],
      ['Bats at Midnight', 'M0 8Q-4-4-12 8Q-13-4-22-6Q-12-10-5-5L-4-11 0-7 4-11 5-5Q12-10 22-6Q13-4 12 8Q4-4 0 8Z'],
      ['Corset Lacing', 'M-15-20V20M15-20V20M-15-16 15-6-15 4 15 14M15-16-15-6 15 4-15 14'],
      ['Ripped Poster Stars', 'M0-20 5-5 20-6 8 4 12 19 0 10-12 19-8 4-20-6-5-5ZM-20 14-10 10M9-12 20-16'],
      ['Crescent Daggers', 'M-9-18Q-27-3-8 13Q-13-1-9-18ZM7-17 14-3 7 15 0-3ZM-2-2H16M7 16V21'],
      ['Split Vinyl', 'M0-20A20 20 0 1 0 0 20A20 20 0 1 0 0-20ZM0-11A11 11 0 1 0 0 11A11 11 0 1 0 0-11ZM-6-20 1-7-4 0 6 17'],
    ],
  },
  'marisol-tide': {
    preview: ['Iridescent Mermaid Scales', 'Inked Teal Scales', 'Pearl Seashells', 'Sunlit Water Ripples'],
    palette: ['#124657', '#78dec9', '#f6e2b6', '#f79a93'],
    motifs: [
      ['Sea Glass Mosaic', 'M-20-10-8-20 3-14 0-1-13 3ZM8-13 21-8 16 8 5 5ZM-14 8 0 5 10 15 1 21-13 19Z'],
      ['Tide Pool Stars', 'M0-21 5-6 21-5 9 5 12 20 0 12-12 20-9 5-21-5-5-6ZM0 0V-9M0 0 10-2M0 0 5 8M0 0-5 8M0 0-10-2'],
      ['Sand Dollars', 'M0-19A19 19 0 1 0 0 19A19 19 0 1 0 0-19ZM0-12Q5-11 0-2Q-5-11 0-12ZM11-4Q12 2 2 0Q10-9 11-4ZM7 10Q3 14 1 2Q11 5 7 10ZM-7 10Q-11 5-1 2Q-3 14-7 10ZM-11-4Q-10-9-2 0Q-12 2-11-4Z'],
      ['Coral Branches', 'M0 20Q3-7-6-18M0 15Q2 4 13-3L17-14M5 8 17 7 22-3M-1 15Q-3 3-13-1L-19-13M-9 2-18 5M-4-10 4-17'],
      ['Sea Turtle Trails', 'M0-11C19-11 17 16 0 17C-17 16-19-11 0-11ZM0-11Q-9-22 0-22Q9-22 0-11M-13-5-22-9-19 4-13 7M13-5 22-9 19 4 13 7M-10 12-14 20M10 12 14 20M0-5 7 0 5 8-5 8-7 0Z'],
      ['Vintage Parasols', 'M-20 2Q-15-22 0-13Q15-22 20 2ZM0-14V17Q5 23 10 17M0-14Q-9-8-9 2M0-14Q9-8 9 2'],
      ['Dolphin Breakers', 'M-22 10Q-9-6 0-9L-5-17 9-9Q19-10 22 0L16 4Q5-3-2 6L-11 16-12 9Z'],
      ['Kelp Ribbons', 'M-8 21Q-15 10-8 2Q1-7-7-20Q10-13 2 1Q-5 10-1 20M6 21Q8 9 15 4Q22-1 15-16Q27-2 20 7Q12 12 12 21'],
      ['Surfboard Wax', 'M-21 15Q-22 2 2-17Q16-25 20-21Q24-17 16-3Q-3 21-21 15ZM-14 12 17-18M-3 14 20-8'],
      ['Moon Jellyfish', 'M-18 0Q-19-18 0-19Q19-18 18 0ZM-12 0Q-22 8-9 16M-6 0Q4 8-5 21M1 0Q11 9 4 19M9 0Q21 7 13 17'],
      ['Seafoam Bubbles', 'M-10-15A6 6 0 1 0-10-3A6 6 0 1 0-10-15ZM10-9A10 10 0 1 0 10 11A10 10 0 1 0 10-9ZM-9 5A7 7 0 1 0-9 19A7 7 0 1 0-9 5Z'],
    ],
  },
};

export const heroArtistFoilCollections = foundingArtists.flatMap(({ artistId, shopName }) => {
  const collection = collections[artistId];
  if (!collection) return [];
  const { preview, palette, motifs } = collection;
  const seasonal = heroShopNewFoils(artistId);
  const print = (sheet, file) => ({
    label: sheet.label, tags: sheet.tags, holiday: sheet.holiday, collection: sheet.collection,
    src: `/assets/hero-shop-prints/${artistId}/${file}.webp`, realisticReplacement: true,
  });
  const options = [
    ...preview.map((label, index) => ({ label, src: `/assets/hero-artist-foils/${artistId}-${index}.webp` })),
    ...motifs.map(([label, path], index) => ({ label, path, palette, index, archived: label === 'Mix Tape' })),
    ...seasonal.map((sheet, index) => ({ ...sheet, palette, index: index + motifs.length, archived: true })),
    ...seasonal.map((sheet, index) => print(sheet, index)),
    ...(artistId === 'ki-ki' ? [print({ label: 'Mix Tape', tags: 'cassette mixtape music' }, 'mix-tape')] : []),
  ].map(sheet => ({
    ...sheet,
    value: `artist-${artistId}-${sheet.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}${sheet.realisticReplacement ? '-realistic' : ''}`,
  }));
  return [{ artistId, shopName, options }];
});

export const heroArtistFoils = new Map(heroArtistFoilCollections.flatMap(({ options }) =>
  options.map(sheet => [sheet.value, sheet])));

const repeatPositions = [[25, 27], [87, 28], [142, 31], [52, 77], [113, 79],
  [24, 124], [86, 126], [141, 129], [54, 174], [115, 175]];

export function HeroArtistFoilArtwork({ sheet, settings = {} }) {
  if (sheet.src) return <image href={sheet.src} width="160" height="200" preserveAspectRatio="xMidYMid slice" />;
  const [paper, ...inks] = sheet.palette;
  return <>
    <rect width="160" height="200" fill={settings.ink0 ?? paper} />
    {repeatPositions.map(([x, y], position) =>
      <path key={position} d={sheet.path} fill="none" strokeLinejoin="round" strokeLinecap="round"
        stroke={settings[`ink${(position + sheet.index) % inks.length + 1}`] ?? inks[(position + sheet.index) % inks.length]} strokeWidth={sheet.index % 3 === 0 ? 2.15 : 1.65}
        transform={`translate(${x} ${y}) rotate(${(position % 3 - 1) * (8 + sheet.index % 4 * 5)})`} />)}
  </>;
}
