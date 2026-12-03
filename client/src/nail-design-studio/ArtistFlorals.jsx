import { useId } from 'react';
import { foundingArtists } from '../artist-district/artistDistrictData';

const styles = [
  { id: 'lani-petal', names: ['Blush Peony', 'Peony Bud & Sage Sprig', 'Blush Petal Trio'], polish: '#e9a5a8', colors: ['#ffe0cc','#d55264','#953b45','#777847'], count: 9, tags: 'pink blush coral watercolor sage' },
  { id: 'ki-ki', names: ['Freestyle Daisy', 'Tangerine Daisy Bud', 'Fuchsia & Teal Petal Flicks'], polish: '#ebdcc9', colors: ['#f13a9a','#f47a15','#15418d','#068e92'], count: 11, tags: 'orange fuchsia teal cobalt brushwork painted' },
  { id: 'jae-luxe', names: ['Gilded Magnolia', 'Champagne Magnolia Branch', 'Gold Magnolia Petal'], polish: '#b2785b', colors: ['#fff2ad','#e6ae61','#ffd886','#eac272'], count: 6, tags: 'gold champagne metallic foil linework' },
  { id: 'cherry-vale', names: ['Oxblood Rose', 'Thorn & Bud Sprig', 'Mini Oxblood Petals'], polish: '#926072', colors: ['#bd4a51','#6c1025','#2d1220','#311522'], count: 8, tags: 'red burgundy black gothic engraved' },
  { id: 'marisol-tide', names: ['Sea Glass Hibiscus', 'Teal Hibiscus Bud & Leaf', 'White Hibiscus Petal Trio'], polish: '#9fc9d4', colors: ['#e0fff9','#27a6b8','#155c6c','#338b7a'], count: 5, tags: 'blue turquoise teal white coastal watercolor' },
];

export const artistFlorals = styles.flatMap(style => {
  const artist = foundingArtists.find(item => item.artistId === style.id);
  return style.names.map((name, index) => ({
    id: `florals-${style.id}-${['flower', 'sprig', 'accent'][index]}`,
    name, variant: index, style, artist,
  }));
});

const petalShapes = [
  'M0 2C-12-1-15-12-17-21Q-15-29-11-26Q-8-35-4-30Q1-36 5-29Q10-33 12-25Q18-25 15-18C13-9 8-4 0 2Z',
  'M0 3Q-8-7-6-20L-9-28-4-33-1-31 4-35 6-31 9-30 7-23 10-25Q8-7 0 3Z',
  'M0 2C-15-3-18-20-2-34C13-29 18-10 0 2Z',
  'M0 3C-14 2-23-11-18-23Q-7-18 0-33Q10-30 17-21C22-10 10-2 0 3Z',
  'M0 3C-11-3-17-10-15-20Q-20-25-12-27Q-11-34-5-31Q0-37 6-30Q15-32 15-25Q21-22 14-15C13-6 8-1 0 3Z',
];
const leaf = 'M0 0C4-14 16-16 23-16Q20-4 0 0Z';

export function ArtistFloralArtwork({ asset }) {
  const id = useId();
  const { style, variant } = asset;
  const [light, color, ink, leafColor] = style.colors;
  const petal = petalShapes[styles.indexOf(style)];
  const foil = style.id === 'jae-luxe';
  const engraved = style.id === 'cherry-vale';
  const painted = style.id === 'ki-ki';
  const rose = style.id === 'lani-petal' || engraved;

  const drawPetal = (transform, index) => <g key={index} transform={transform}>
    <path d={petal} fill={foil ? light : painted ? index % 2 ? light : color : `url(#${id})`}
      fillOpacity={foil ? .14 : .91} stroke={foil ? light : engraved ? ink : 'none'} strokeWidth={foil ? .9 : 1.25} />
    <path d="M0-2Q-9-12-7-24M1-4Q5-13 5-26M-2-10Q-5-19-3-26M3-8Q9-17 9-23"
      fill="none" stroke={foil ? light : engraved ? ink : light} strokeWidth={painted ? 1.2 : .7}
      opacity={engraved ? .82 : .56} strokeDasharray={painted ? '7 2 3' : undefined} />
  </g>;

  return <g>
    <defs><radialGradient id={id} cx=".58" cy=".25" r=".88">
      <stop stopColor={light} />
      <stop offset=".62" stopColor={color} />
      <stop offset="1" stopColor={ink} />
    </radialGradient></defs>
    {variant !== 2 && <g fill="none" stroke={leafColor} strokeWidth="1.35" strokeLinecap="round">
      <path d="M-12 39Q-12 17 3-3L9-15" />
      {['translate(-8 27) rotate(-15)', 'translate(-8 23) scale(-.85 .9) rotate(4)', 'translate(-1 14) scale(.62)'].map(transform =>
        <g key={transform} transform={transform}>
          <path d={leaf} fill={leafColor} fillOpacity={foil ? .12 : .42} strokeWidth=".8" />
          <path d="M1 0L20-14M5-3L8-11M8-5L16-6M12-8L14-13" strokeWidth=".55" />
        </g>)}
      {engraved && <path d="M-9 31l-5-6m7-3l6 2m-2-10l-4-6" />}
    </g>}
    {variant === 0 && <g transform="translate(0 -10) scale(.94)">
      {Array.from({ length: style.count }, (_, i) => drawPetal(`rotate(${360 * i / style.count}) scale(${.78 + i % 3 * .06})`, i))}
      {rose && Array.from({ length: 7 }, (_, i) => drawPetal(`rotate(${24 + i * 360 / 7}) scale(${.43 + i % 2 * .07})`, i + 12))}
      {!rose && <circle r="5" fill={ink} />}
      {Array.from({ length: 13 }, (_, i) => <circle key={i} cx={Math.cos(i * 2.4) * (3 + i % 5)} cy={Math.sin(i * 2.4) * (3 + i % 5)} r=".85" fill={foil ? '#ffeda8' : '#ffd27e'} />)}
    </g>}
    {variant === 1 && <g transform="translate(6 -6)">
      {[-29, 28, 0].map((angle, i) => drawPetal(`rotate(${angle}) scale(${i === 2 ? '.64 .88' : '.48 .77'})`, i))}
      <path d="M-7-5L0 2 7-5 4 0 0 6-4 0Z" fill={leafColor} />
    </g>}
    {variant === 2 && (foil
      ? drawPetal('translate(0 16) rotate(29) scale(.83)', 0)
      : [[-11,8,-40],[0,1,2],[12,10,42]].map(([x,y,angle],i) => style.id === 'marisol-tide'
        ? <path key={i} d={petal} transform={`translate(${x} ${y}) rotate(${angle}) scale(.52)`} fill="#f4f8ee" opacity=".9" />
        : drawPetal(`translate(${x} ${y}) rotate(${angle}) scale(.52)`, i)))}
  </g>;
}
