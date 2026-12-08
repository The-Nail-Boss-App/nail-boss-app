import { HeroShopArtwork } from './HeroShopArtwork';
import { heroCollectionCharms } from './HeroShopCollections';
import { useId } from 'react';

export const charmCollections = [
  ['Bows & Ribbons', ['Silver Ribbon Bow', 'Crystal Bow', 'Sculpted Resin Bow']],
  ['Jewelry & Chrome', ['Bezel-Set Gemstone', 'Gold Hoop', 'Silver Chrome Studs']],
  ['Pearls & Crystals', ['Half Pearl', 'Pearl Cluster', 'Crystal Cluster']],
  ['Florals & Butterflies', ['Pearl-Center Flower', 'Chrome Flower', 'Iridescent Butterfly']],
  ['Hearts, Stars & Crosses', ['Puffy Heart', 'Crystal Starburst', 'Jeweled Cross']],
  ['Antique Gothic', ['Antique Silver Skull', 'Black Crystal Skull', 'Sugar Skull', 'Skull With a Bow', 'Skeletal Hand', 'Tiny Coffin', 'Bat', 'Spider', 'Spiderweb', 'Black Rose', 'Raven', 'Gargoyle', 'Dripping Heart', 'Dagger', 'Baroque Cross']],
  ['Celestial Metalwork', ['Saturn', 'North Star', 'Sun-and-Moon Medallion']],
  ['Soft Sculpture', ['Teddy Bear', 'Floppy-Ear Bunny', 'Black Cat', 'Panda', 'Froggy', 'Tiny Duck', 'Fox', 'Puppy', 'Baby Penguin', 'Axolotl']],
  ['Kawaii Jelly', ['Gummy Bear', 'Smiling Cloud', 'Strawberry Milk Carton', 'Pastel Game Controller', 'Jelly Star', 'Frosted Cupcake']],
  ['Seasonal', ['Crystal Snowflake', 'Jeweled Tree', 'Reindeer', 'Pearlescent Shell']],
];

const zodiacPaths = {
  Aries: 'M0 28C0 5-8-22-22-22c-10 0-13 11-7 17M0 28C0 5 8-22 22-22c10 0 13 11 7 17',
  Taurus: 'M-16 5a16 16 0 1 0 32 0 16 16 0 1 0-32 0M-9-9C-22-11-15-27-29-27M9-9c13-2 6-18 20-18',
  Gemini: 'M-24-25Q0-14 24-25M-24 25Q0 14 24 25M-12-20v40M12-20v40',
  Cancer: 'M-26-9a10 10 0 1 0 20 0 10 10 0 1 0-20 0M-17-19Q5-27 25-12M26 9a10 10 0 1 0-20 0 10 10 0 1 0 20 0M17 19Q-5 27-25 12',
  Leo: 'M-26 9a10 10 0 1 0 20 0 10 10 0 1 0-20 0M-7 3C-20-29 14-36 17-18 20-7 2 10 7 20c4 7 12 7 20-1',
  Virgo: 'M-30-21q9 0 9 10v29m0-28q9-16 17-4v29m0-25q11-17 17-5V6c0 13 6 21 17 21M13-5C36-24 38 5 23 14l-11 7',
  Libra: 'M-29 21h58M-29 7h17a17 17 0 1 1 24 0h17',
  Scorpio: 'M-31-21q9 0 9 10v28m0-25q9-17 17-5v30m0-25q10-18 17-5V9q0 20 18 11m-10-4 11 3-5 10',
  Sagittarius: 'M-25 25 25-25M4-25h21v21M-22-5 5 22',
  Capricorn: 'M-31-17q7-10 13 0l8 30 8-29q5-12 12 0l3 20c25-20 31 15 12 20-9 2-18-2-22-11',
  Aquarius: 'M-31-5l12-15 12 15L5-20 17-5l12-15M-31 18l12-15 12 15L5 3l12 15L29 3',
  Pisces: 'M-23-25q28 25 0 50M23-25Q-5 0 23 25M-27 0h54',
};

const makeCharm = (name, collection, zodiac) => {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return {
    id: 'charm-' + slug,
    name,
    collection,
    tool: 'charm-studio',
    size: zodiac ? .28 : .32,
    zodiac,
    image: zodiac ? undefined : '/charms/' + slug + '.webp',
  };
};

export const charmCatalog = [
  ...charmCollections.flatMap(([collection, names]) => names.map(name => makeCharm(name, collection))),
  ...Object.entries(zodiacPaths).map(([sign, path]) => makeCharm(sign, 'Celestial Metalwork', path)),
  ...heroCollectionCharms,
];

export const charmMetals = { Gold: '#d6a14c', Silver: '#bbc5d2' };

export function CharmArtwork({ asset, metal }) {
  const gradient = useId();
  if (asset.atlas) return <HeroShopArtwork atlas={asset.atlas} x={-40} y={-40} width={80} height={80} />;
  if (asset.image) {
    return <image href={asset.image} x="-40" y="-40" width="80" height="80" />;
  }
  const silver = metal === charmMetals.Silver;
  return <>
    <defs>
      <linearGradient id={gradient} x1="10%" y1="0%" x2="80%" y2="100%">
        <stop stopColor={silver ? '#697586' : '#7a451a'} />
        <stop offset=".26" stopColor="#fff9ec" />
        <stop offset=".47" stopColor={silver ? charmMetals.Silver : charmMetals.Gold} />
        <stop offset=".7" stopColor={silver ? '#455163' : '#71451e'} />
        <stop offset="1" stopColor={silver ? '#f0f8ff' : '#ffdf9b'} />
      </linearGradient>
    </defs>
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={asset.zodiac} stroke={silver ? '#3b4655' : '#634224'} strokeWidth="10" />
      <path d={asset.zodiac} stroke={`url(#${gradient})`} strokeWidth="7" />
    </g>
  </>;
}
