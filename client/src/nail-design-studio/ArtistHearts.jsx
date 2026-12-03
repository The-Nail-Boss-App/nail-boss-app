import { useId } from 'react';
import { foundingArtists } from '../artist-district/artistDistrictData';

const styles = [
  { id: 'lani-petal', names: ['Blush Watercolor Heart', 'Rose Lace Heart', 'Blush Heart Trio'], polish: '#d88f9c', colors: ['#ffd5cd', '#b9365e', '#fff0dc'], tags: 'pink blush watercolor lace romantic' },
  { id: 'ki-ki', names: ['Freestyle Color Heart', 'Painted Double Hearts', 'Neon Heart Flicks'], polish: '#dfc9b7', colors: ['#ec156b', '#f78519', '#078490'], tags: 'fuchsia orange teal neon hand painted brushstroke' },
  { id: 'jae-luxe', names: ['Champagne Foil Heart', 'Gilded Filigree Heart', 'Gold Micro Heart'], polish: '#a96c53', colors: ['#fff0b6', '#a66929', '#f5cb70'], tags: 'champagne gold metallic foil filigree' },
  { id: 'cherry-vale', names: ['Oxblood Ink Heart', 'Thorn Heart Outline', 'Oxblood Micro Hearts'], polish: '#8d586f', colors: ['#ba3145', '#591127', '#2b1320'], tags: 'oxblood red burgundy black gothic thorn ink' },
  { id: 'marisol-tide', names: ['Sea Glass Wash Heart', 'Tidal Double Heart', 'Seafoam Heart Trio'], polish: '#9ac5ca', colors: ['#dcfff6', '#138ba0', '#f4fff8'], tags: 'turquoise teal blue seafoam coastal watercolor' },
];

export const artistHearts = styles.flatMap(style => {
  const artist = foundingArtists.find(item => item.artistId === style.id);
  return style.names.map((name, variant) => ({
    id: `hearts-${style.id}-${['statement', 'detail', 'accent'][variant]}`,
    name, variant, style, artist,
  }));
});

const heart = 'M0 33C-12 22-37 6-35-13C-33-30-13-35 0-19C13-35 33-30 35-13C37 6 12 22 0 33Z';

const grain = Array.from({ length: 140 }, (_, i) => {
  const x = (i * 131 % 723) / 10 - 36;
  const y = (i * 217 % 661) / 10 - 32;
  const size = .25 + (i * 7 % 13) / 10;
  return `M${x} ${y}l${size} ${-size * .35} ${size} ${size} ${-size * 1.7} 0Z`;
}).join(' ');

export function ArtistHeartArtwork({ asset }) {
  const id = useId();
  const { style, variant } = asset;
  const [light, color, detail] = style.colors;
  const painted = style.id === 'ki-ki';
  const foil = style.id === 'jae-luxe';
  const gothic = style.id === 'cherry-vale';

  if (variant === 2) {
    const accents = foil ? [[0,0,-10,.36]] : [[-16,4,-16,.31],[0,-13,7,.37],[16,8,18,.26]];
    return <g>{accents.map(([x,y,angle,scale], i) =>
      <path key={x} d={heart} transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}
        fill={i === 1 ? detail : light} stroke={foil || i === 1 ? color : 'none'} strokeWidth="2.5" />)}</g>;
  }

  if (variant === 1) {
    if (painted || style.id === 'marisol-tide') return <g fill="none" strokeLinecap="round">
      <path d={heart} stroke={color} opacity=".92" strokeWidth="5.2" transform="translate(-9 -7) rotate(-16) scale(.74)" />
      <path d={heart} stroke={detail} opacity=".82" strokeWidth="5.5" transform="translate(11 8) rotate(14) scale(.56)" />
      <path d={heart} stroke={light} strokeWidth="1.25" strokeDasharray="18 7 9 5" transform="translate(-9 -7) rotate(-16) scale(.74)" />
    </g>;
    return <g fill="none" stroke={detail} strokeWidth={gothic ? 2.2 : 1.65} strokeLinecap="round" strokeLinejoin="round">
      <path d={heart} />
      {gothic
        ? <path d="M-33-8l-6-3 4 9m9 12l-10-2 6 7m17 9l-9-1 6 5M34-10l5-4-4 10m-9 14l10-3-6 8m-20 12l9-1-6 5M-24-18q11-9 21 2q10 11 18-1q5-7-4-8" stroke={color} />
        : <>
          <path d={heart} transform="scale(.8)" strokeDasharray="2 2.2" />
          <path d="M0 23Q-8 14-15 7Q-31-7-23-15Q-16-22-11-14Q-7-6-14-7Q-19-8-17-12M0 23Q8 14 15 7Q31-7 23-15Q16-22 11-14Q7-6 14-7Q19-8 17-12M0 10Q-12-2 0-13Q12-2 0 10Z" />
        </>}
    </g>;
  }

  return <>
    <defs>
      <clipPath id={id}><path d={heart} /></clipPath>
      <linearGradient id={id + '-color'} x2=".78" y2="1">
        <stop stopColor={light} />
        <stop offset=".48" stopColor={color} stopOpacity={foil || gothic ? 1 : .7} />
        <stop offset="1" stopColor={foil ? detail : color} stopOpacity=".86" />
      </linearGradient>
    </defs>
    <path d={heart} fill={`url(#${id}-color)`} />
    <g clipPath={`url(#${id})`}>
      <path d={grain} fill={foil ? detail : light} opacity={foil ? '.86' : '.27'} />
      {painted
        ? <path d="M-38 2Q-11-20 33-16M-31 12Q-2-8 35-5M-25 24Q3 6 33 5" fill="none" stroke={detail} strokeWidth="5" strokeDasharray="17 3 5 2" />
        : <path d="M-35-16Q-20-26-4-13T17-12Q26-19 35-10M-33 0Q-18 17-4 6T24 6L36 22 2 36-19 28Z" fill={gothic ? detail : light} opacity=".23" />}
    </g>
  </>;
}
