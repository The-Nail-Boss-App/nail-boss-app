import { foundingArtists } from '../artist-district/artistDistrictData';

export const heroCollectionShops = [
  ...foundingArtists.map(({ artistId, shopName, artistName }) => ({ id: artistId, name: shopName, owner: artistName })),
  { id: 'nail-haven', name: 'Nail Haven', owner: 'Juan Martinez' },
  { id: 'nails-by-meka', name: 'Nails By Meka', owner: 'Tameka Smith' },
];

export const heroCollectionThemes = ['Butterflies', 'Flowers', 'Tropical', 'Rockstar', 'Animal Print'];
const animals = ['Deer', 'Zebra', 'Tiger', 'Snake', 'Cheetah'];
const motifs = {
  'lani-petal': [
    ["Wisteria Glasswing", "Blush Lace Swallowtail", "Pearl Monarch", "Pressed Lilac Moth", "Rosette Blue Morpho"],
    ["Heirloom Peony", "Wisteria Rain", "Ivory Ranunculus", "Pressed Sweet Pea", "Blush Camellia"],
    ["Porcelain Hibiscus", "Soft Palm Lace", "Pearl Conch", "Orchid Conservatory", "Guava Silk"],
    ["Velvet Guitar", "Rose Stage Mic", "Pearl Lightning", "Lace Drum Kit", "Satin Vinyl"],
    ["Fawn Suede", "Lavender Zebra", "Satin Tiger", "Ivory Snakeskin", "Blush Cheetah"],
  ],
  'ki-ki': [
    ["Spraypaint Monarch", "Cobalt Swallowtail", "Chrome Morpho", "Hot Pink Glasswing", "Lime Pop Butterfly"],
    ["Airbrushed Hibiscus", "Cobalt Daisy", "Tag Wall Rose", "Chrome Sunflower", "Neon Orchid"],
    ["Poolside Palm", "Color Splash Parrot", "Guava Cooler", "Boardwalk Pineapple", "Graffiti Monstera"],
    ["Chrome Boombox", "Hot Pink Guitar", "Block Party Mic", "Neon Drum Set", "Spray Halo Record"],
    ["Speckled Fawn Streetwear", "Cobalt Zebra", "Voltage Tiger", "Holographic Snake", "Hot Pink Cheetah"],
  ],
  'jae-luxe': [
    ["Cognac Monarch", "Gold Filigree Swallowtail", "Onyx Morpho", "Champagne Glasswing", "Marquise Butterfly"],
    ["Gilded Magnolia", "Onyx Calla Lily", "Amber Orchid", "Champagne Dahlia", "Golden Chrysanthemum"],
    ["Bronze Fan Palm", "Cognac Pineapple", "Gold Bird of Paradise", "Amber Conch", "Onyx Monstera"],
    ["Deco Guitar", "Champagne Mic", "Black Tie Drum", "Gilt Lightning", "Onyx Vinyl"],
    ["Cognac Fawn", "Onyx Zebra", "Burnished Tiger", "Gold Viper", "Champagne Cheetah"],
  ],
  'cherry-vale': [
    ["Oxblood Monarch", "Thorn Swallowtail", "Midnight Blue Morpho", "Silver Death’s-head Moth", "Black Lace Glasswing"],
    ["Bruised Velvet Rose", "Nightshade Bloom", "Oxblood Calla", "Silver Thorn Peony", "Midnight Dahlia"],
    ["Black Hibiscus", "Storm Palm", "Oxblood Anthurium", "Tarnished Conch", "After-Dark Bird of Paradise"],
    ["Distressed Bass", "Thorn Mic", "Black Chrome Drum", "Oxblood Lightning", "Shattered Vinyl"],
    ["Midnight Fawn", "Silver Zebra", "Oxblood Tiger", "Blackened Snake", "Vamp Cheetah"],
  ],
  'marisol-tide': [
    ["Lagoon Morpho", "Sea Glass Monarch", "Pearl Glasswing", "Abalone Swallowtail", "Sunlit Blue Butterfly"],
    ["Seafoam Hibiscus", "Lagoon Orchid", "Pearl Plumeria", "Coral Anemone", "Tidewater Lotus"],
    ["Glassy Frangipani", "Sunlit Palm", "Lagoon Sea Turtle", "Nacre Conch", "Turquoise Monstera"],
    ["Ocean Chrome Guitar", "Turquoise Stage Mic", "Opal Drum Kit", "Tidal Lightning", "Sea Glass Vinyl"],
    ["Sand Fawn", "Lagoon Zebra", "Reef Tiger", "Abalone Snake", "Saltwater Cheetah"],
  ],
  'nail-haven': [
    ["Marigold Monarch", "Ceramic Blue Swallowtail", "Turquoise Morpho", "Sunstone Glasswing", "Coral Enamel Butterfly"],
    ["Velvet Marigold", "Glazed Dahlia", "Coral Bougainvillea", "Sunset Hibiscus", "Cobalt Orchid"],
    ["Glazed Guava", "Hammered Palm", "Coral Macaw", "Turquoise Agave", "Sun-Ripe Papaya"],
    ["Gold Stage Guitar", "Turquoise Microphone", "Terracotta Drum", "Sunburst Lightning", "Coral Vinyl"],
    ["Sunbaked Fawn", "Ceramic Zebra", "Marigold Tiger", "Turquoise Snake", "Terracotta Cheetah"],
  ],
  'nails-by-meka': [
    ["Pink Pavé Monarch", "Baddie Bow Swallowtail", "Lilac Chrome Morpho", "Jelly Pink Glasswing", "Rose Gold Butterfly"],
    ["Glossy Pink Peony", "Espresso Rose", "Lilac Jelly Orchid", "Pavé Daisy", "Strawberry Hibiscus"],
    ["Pink Guava Gloss", "Crystal Palm", "Hot Pink Flamingo", "Sweet Pineapple", "Strawberry Plumeria"],
    ["Pink Rhinestone Guitar", "Lip Gloss Microphone", "Charmed Drum Kit", "Bubblegum Lightning", "Rose Gold Vinyl"],
    ["Latte Fawn", "Hot Pink Zebra", "Lilac Tiger", "Glossy Espresso Snake", "Pavé Cheetah"],
  ],
};

const artworkGrids = {
  charm: { columns: 5, rows: 5, cellWidth: 168, cellHeight: 168 },
  'foil-full': { columns: 5, rows: 4, cellWidth: 176, cellHeight: 220 },
  'foil-overlay': { columns: 4, rows: 2, cellWidth: 176, cellHeight: 220 },
};

function atlasEntry(shop, type, index) {
  return {
    ...artworkGrids[type],
    index,
    src: `/assets/hero-shop-collections/${shop.id}-${type}.webp`,
  };
}

function shopAssets(shop, library) {
  let fullIndex = 0;
  let overlayIndex = 0;
  return motifs[shop.id].flatMap((names, themeIndex) => names.map((name, index) => {
    const theme = heroCollectionThemes[themeIndex];
    const animal = theme === 'Animal Print' ? animals[index] : undefined;
    const overlay = library === 'foil' && !animal && index >= 3;
    const type = library === 'charm' ? 'charm' : overlay ? 'foil-overlay' : 'foil-full';
    const slot = library === 'charm' ? themeIndex * 5 + index : overlay ? overlayIndex++ : fullIndex++;
    const atlas = atlasEntry(shop, type, slot);
    const id = `hero-collection-${library}-${shop.id}-${themeIndex + 1}-${index + 1}`;
    const details = { theme, animal, shopId: shop.id, shopName: shop.name, shopOwner: shop.owner, atlas };
    if (library === 'charm') {
      return { ...details, id, name, collection: theme, image: atlas.src, tool: 'charm-studio', size: .38 };
    }
    return { ...details, value: id, label: name, src: atlas.src, collection: theme, overlay,
      tags: [animal, shop.owner, overlay ? 'transparent overlay layover' : 'full coverage realistic'].filter(Boolean).join(' ') };
  }));
}

export const heroCollectionCharms = heroCollectionShops.flatMap(shop => shopAssets(shop, 'charm'));
export const heroCollectionFoils = heroCollectionShops.flatMap(shop => shopAssets(shop, 'foil'));
