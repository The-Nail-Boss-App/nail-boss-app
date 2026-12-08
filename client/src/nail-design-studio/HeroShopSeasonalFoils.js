// Original vector foil sheets. Each entry lists its name, its repeating artwork,
// and search terms. Coordinates are centered around the local origin.
const collections = {
  'lani-petal': {
    signature: [
      ['Wisteria Tendrils', 'M-13-17Q8-10 10 17M-6-13q-13 7 5 7m0 0q14-5 6 7m-3-3q-12 9 6 9m-2-1q11-7 5 5', 'wisteria botanical'],
      ['Garden Conservatory', 'M-15 20V-3a15 15 0 0 1 30 0v23ZM0-18v38M-15 0h30M-9 4q15 0 12 12', 'greenhouse arches'],
      ['Gilded Ribbon Script', 'M-21 7q16-30 29-16q7 10-14 10q-9 0-5-6q3-4 9 5l8 11q8 10 13-3', 'ribbon lettering'],
      ['Primrose Garland', 'M-22 10q20 19 44-2M-10 13q-11-18 0-13q5-12 8 0q10-3 5 6q7 7-5 7', 'floral primrose'],
      ['Porcelain Swans', 'M-21 11q13-13 28 0q-16 12-28 0Zm22-2q9-8 3-12q-8-6-1-11q6-3 10 1l6 4h-9q-5 3 2 10q5 6-2 10', 'swan porcelain'],
    ],
    seasonal: [
      ['Sugarplum Ribbons', 'M0-20v39M-10-17q-13 12 10 10q23 2 10-10Q0-20 0-7M-16 0h32v17h-32Z'],
      ['Haunted Conservatory', 'M-20 17h40M-15 17V-2l15-15 15 15v19M-9 17V1h18v16M0-4v12M-9 5H9'],
      ['Blush Paper Valentines', 'M0 15-15 1q-9-14 4-14q7 0 11 7q5-7 11-7q13 0 4 14ZM-5 2l10 8m-9-2l7-9'],
      ['Bluebell Egg Hunt', 'M0-18c9 0 15 20 15 25a15 15 0 0 1-30 0c0-5 6-25 15-25ZM-13 4q13-12 26 0M-12 12q12-12 24 0'],
      ['Midnight Camellias', 'M0 0q-13-24-19-9Q-23 2 0 0q-22 9-10 18Q0 24 0 0q13 22 20 9Q23 0 0 0q21-10 9-18Q0-23 0 0Z'],
      ['Heirloom Pear Harvest', 'M4-19q-8 4-8 9q-1 5-9 13q-12 16 13 17q22-1 13-17q-7-6-8-11q0-5-9-2M4-17q9-9 14-3q-5 6-14 3'],
    ],
  },
  'ki-ki': {
    signature: [
      ['Wildstyle Sparks', 'M-22 11-10-11-4-2 1-19 5-2 17-11 14 4 22 4 7 19 3 9-9 20-10 10Z', 'graffiti sparks'],
      ['Block Party Speakers', 'M-19-15h38v30h-38Z M-8-10a8 8 0 1 0 0 16a8 8 0 1 0 0-16Zm19 1a4 4 0 1 0 0 8a4 4 0 1 0 0-8Zm0 13v5', 'speaker bass'],
      ['Spray Can Relay', 'M-9-9h18v27h-18zm4 0v-5h10v5m-7-5v-5h4m5 0 10-3m-9 7 12 2M-9 2h18', 'spray paint can'],
      ['Roller Rink Stars', 'M-19 10v-5h8v-18H0v13l20 7v6h-39Zm6 3a4 4 0 1 0 0 8a4 4 0 1 0 0-8Zm25 0a4 4 0 1 0 0 8a4 4 0 1 0 0-8Z', 'roller skate'],
      ['Beat Match Checks', 'M-20-12h40v24h-40ZM-20 0h40m-30-12v24M0-12v24m10-24v24m-30-6h40m-40 12h40', 'checkerboard dance'],
    ],
    seasonal: [
      ['Candy Cane Tags', 'M-6 19v-27a8 8 0 0 1 16 0v4h-6v-4a2 2 0 0 0-4 0v27ZM-6 4l6-6m-6 13 6-6m-6 13 6-6M11 5l9-6m-8 12 9 6'],
      ['Skate Park Pumpkins', 'M-19 0q5-16 19-9q14-7 19 9q0 15-19 15q-19 0-19-15ZM0-10l3-8h7M-11-1l3 6 3-6zm15 0 3 6 3-6zm-12 10h17'],
      ['Heart Beat Graffiti', 'M0 16-17 0q-8-13 4-14q8 0 13 8q6-8 13-8q12 1 4 14ZM-21 4h13l5-7 5 10 4-4h15'],
      ['Neon Egg Beats', 'M0-20q15 0 15 27a15 15 0 0 1-30 0q0-27 15-27ZM-13-1l7 5 6-5 6 5 7-5m-26 11 7 5 6-5 6 5 7-5'],
      ['Countdown Confetti', 'M-21 14l9-14H-21V-15h13V0m15-15h13L9 1v13M-4 20l8-8m-9-28 6-5M20 9l-3 6'],
      ['Harvest Block Party', 'M-22-3h44V8h-44Zm5 11v9m34-9v9M-16-3q-7-14 3-13q9-2 12 13m1 0q4-16 14-13q10 1 3 13M-7 3h14'],
    ],
  },
  'jae-luxe': {
    signature: [
      ['Deco Sun Doors', 'M-20 18v-23L0-20l20 15v23Zm7 0v-19L0-11l13 10v19ZM0-11v29M-20 8h40', 'art deco architecture'],
      ['Onyx Marquise', 'M0-22q23 22 0 44q-23-22 0-44Zm0 5L10 0 0 17-10 0ZM0-17v34M-10 0h20', 'onyx marquise gemstone'],
      ['Lacquered Columns', 'M-20-18h40v5h-40zm4 5h32v26h-32Zm-4 26h40v5h-40Zm12-23v20m8-20v20m8-20v20', 'fluted columns'],
      ['Champagne Flutes', 'M-19-18h14v9q0 7-7 7t-7-7Zm7 16v20m-7 0h14m10-36h14v9q0 7-7 7t-7-7Zm7 16v20m-7 0h14', 'champagne glass'],
      ['Monogram Cartouches', 'M-22 0q0-17 22-17t22 17q0 17-22 17T-22 0Zm14 8-4-17L0 4 12-9 8 8', 'engraved crest monogram'],
    ],
    seasonal: [
      ['Gilt Ornament Salon', 'M-5-15h10v4H-5ZM0-11a14 14 0 1 0 0 28a14 14 0 1 0 0-28Zm-14 14 14-9L14 3 0 12Z'],
      ['Onyx Masquerade', 'M-22-4q11-7 22 0q11-7 22 0l-4 13q-11 9-18-3q-7 12-18 3Zm8 2 8 5-8 2zm28 0-8 5 8 2z'],
      ['Diamond Valentine Locks', 'M0 19-17 3q-7-12 5-13q8 0 12 7q5-7 12-7q11 1 5 13ZM-7-7v-7a7 7 0 0 1 14 0v7m-7 10v7'],
      ['Jeweled Fabergé Hunt', 'M0-21q12 0 15 28a15 15 0 0 1-30 0q3-28 15-28ZM-13 1 0-10 13 1 0 12ZM0-10v22M-13 1h26'],
      ['Midnight Deco Toast', 'M-18-16h15l-3 11q-4 8-9 0Zm8 15v17m-8 0h16m15-34v15m-7-8h14m-2 19v10m-4-5h8'],
      ['Cognac Grain Crown', 'M-19 14q12-4 19-22q8 18 19 22m-5-5 2-12m-8 7 2-14m-6 9 1-16m-19 26-2-12m8 7-2-14m6 9-1-16M-6 16H6'],
    ],
  },
  'cherry-vale': {
    signature: [
      ['Velvet Coffin', 'M-13-11-7-20H7l6 9-5 30H-8Zm6 1h14M0-16v26m-5-11H5', 'gothic coffin velvet'],
      ['Spiked Roses', 'M0 19Q-5 4 0-9m-2 14-9-4m10 10 12-7M0-7q-17 1-11-9q3-5 11 0q8-5 11 0Q17-6 0-7Z', 'punk roses thorns'],
      ['Corset Pins', 'M-18-16h7v32h-7Zm29 0h7v32h-7ZM-11-12 11-6-11 0 11 6-11 12M11-12-11-6 11 0-11 6 11 12', 'corset lace'],
      ['Batwing Chokers', 'M-22 6q10-8 16-7l2-7L0-5l4-3 2 7q8-1 16 7Q12 4 11 11q-8-6-11 0q-3-6-11 0Q-12 4-22 6Z', 'bat choker'],
      ['Broken Mirror Shards', 'M-19-13-1-20 18-12 20 11 0 18-20 9Zm5 2 13 10-1-17M-1-1 17-9m-18 8 18 10m-18-10 1 16m-1-16-17 8', 'broken mirror glass'],
    ],
    seasonal: [
      ['Thorned Yule Wreath', 'M0-14a14 14 0 1 0 0 28a14 14 0 1 0 0-28Zm0 0-5-7m19 13 6-3m-5 13 7 3m-18 9 3 7m-16-9-5 9m0-19-8 2m11-15-6-6'],
      ['Cracked Skull Carnival', 'M-18-4a18 14 0 1 1 36 0q0 9-9 10v10H-9V6q-9-1-9-10Zm8 0h6m8 0h6M0-17-4-10l6 5M-5 9v7m10-7v7'],
      ['Oxblood Corset Hearts', 'M0 18-18 1q-7-12 4-14q8 0 14 8q6-8 14-8q11 2 4 14Zm-7-14 14 5m-14 0 14-5m-12 8 10 3'],
      ['Midnight Rabbit Cameos', 'M0-21a17 21 0 1 0 0 42a17 21 0 1 0 0-42ZM-9 8q2-5 9-9q-8-15-2-15q5 1 7 13q7-13 10-8q1 6-7 13q10 5 0 10H-9Z'],
      ['Blackout Disco Countdown', 'M0-14a14 14 0 1 0 0 28a14 14 0 1 0 0-28Zm-14 14h28m-14-14v28m-10-24 20 20m-20 0 20-20M0-21v7'],
      ['Withered Harvest Roses', 'M-16 13q35 12 33-29M-12 7q-11-8-3-15q7-3 10 4q10-5 10 2q1 9-17 9M3 15q-9-10 0-11q7-1 8-12'],
    ],
  },
  'marisol-tide': {
    signature: [
      ['Abalone Spirals', 'M17 12Q-2 26-17 9q-12-17 5-27q15-7 24 5q7 11-3 18q-8 5-13-1q-3-4 3-6', 'abalone spiral shell'],
      ['Pearl Current', 'M-22-10q12 16 23 2q14-14 21 0M-22 4q12 16 23 2q14-14 21 0m-38 7q14 13 27-2', 'pearls water current'],
      ['Sea Fan Chiffon', 'M0 19Q-3-15-18-17M0 19Q2-9-12-20M0 19Q6-9-3-18M0 19Q10-4 7-21M0 19Q17-6 18-17m-34 9q16 18 32 1m-29-9q14 16 26 0', 'sea fan coral'],
      ['Blue Lagoon Refractions', 'M-22-7-13-17-4-7 6-13 20-2 9 17-5 10-17 13ZM-22-7-5 10-4-7 9 17m-13-24 24 5m-33-15 8 27', 'water light caustic'],
      ['Pelican Postcards', 'M-20 10q12-13 25-8q-7-14-1-17q8-3 10 2l9 5-12 1q-5 1-4 8q-7 16-27 9Zm5-2q12 6 16-3', 'seabird pelican'],
    ],
    seasonal: [
      ['Pearl Tide Trees', 'M0-20-10-6h5l-11 11h7l-12 10h42L9 5h7L5-6h5ZM0 15v6'],
      ['Deep Sea Ghosts', 'M-16 5q-2-22 16-22T16 5q-6-3-7 7q-5-10-9 5q-5-10-10-4q-1-9-6-8ZM-6-5v3m12-3v3'],
      ['Sea Glass Sweethearts', 'M0 17-18 0q-9-11 5-14q8 0 13 8q5-8 13-8q14 3 5 14ZM-13-14-7 8 15-10M-7 8l21-4'],
      ['Lagoon Egg Shells', 'M0-20q13 2 14 27q-2 14-14 14T-14 7q1-25 14-27ZM-13 0q6-8 13 0q8 8 13 0M-13 11q6-7 13 0q8 7 13 0'],
      ['Bioluminescent Fireworks', 'M0 0Q-20-20-12-21M0 0Q-10-14 0-23M0 0Q5-20 13-19M0 0Q19-14 22-8M0 0Q16-1 22 6M0 0Q10 9 15 17M0 0Q0 15-5 21M0 0Q-13 14-20 10'],
      ['Seagrass Gathering', 'M0 18Q-14 11-18-13Q-3-4 0 18Zm0 0Q4 2 16-16q5 20-16 34Zm0 0Q-5-6 0-20q10 16 0 38'],
    ],
  },
};

export const foilHolidays = [
  ['Christmas', 'winter yuletide noel'],
  ['Halloween', 'spooky october'],
  ['Valentine’s Day', 'valentine valentines love romance'],
  ['Easter', 'spring easter eggs'],
  ['New Year’s', 'new year new years nye countdown'],
  ['Thanksgiving', 'thanksgiving harvest fall autumn'],
];

export function heroShopNewFoils(artistId) {
  const { signature, seasonal } = collections[artistId];
  return [
    ...signature.map(([label, path, tags]) => ({
      label, path, tags: `signature ${tags}`, collection: 'Hero Shop Signature',
    })),
    ...seasonal.map(([label, path], index) => ({
      label, path, holiday: foilHolidays[index][0], tags: foilHolidays[index][1], collection: foilHolidays[index][0],
    })),
  ];
}
