import glyphs from './lettering/glyphs.json';

const styles = [
  ['unifrakturmaguntia', 'Old English', '#FFF4DD'],
  ['princess-sofia', 'Playful Fairytale Script', '#FFBBDC'],
  ['graduate', 'Varsity Block', '#F5F2FF'],
  ['lilita-one', 'Bold Rounded', '#A6F6EE'],
  ['bodoni-moda', 'Luxury Serif', '#F5D586'],
];

const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export const letteringBundles = styles.map(([font, label, fill]) => ({
  id: font,
  label,
  assets: [...characters].map(character => ({
    id: `lettering-${font}-${character.toLowerCase()}`,
    name: `${label} ${character}`,
    character,
    lettering: { path: glyphs[font][character], fill },
    size: .28,
  })),
}));
