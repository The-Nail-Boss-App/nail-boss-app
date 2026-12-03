import { useId } from 'react';

export const loveNotes = [
  { id: 'love-notes-cherry-ink', name: 'Cherry Ink Heart' },
  { id: 'love-notes-gold-foil', name: 'Gold Foil Heart' },
  { id: 'love-notes-dotted', name: 'Dotted Heart' },
  { id: 'love-notes-lace', name: 'Lace Heart' },
  { id: 'love-notes-brushstroke', name: 'Brushstroke Hearts' },
  { id: 'love-notes-mini-trio', name: 'Mini Heart Trio' },
];

const heart = 'M0 33C-11 22-38 5-36-13C-35-31-13-37 0-20C13-37 35-31 36-13C38 5 11 22 0 33Z';
const outline = 'M0 33C-12 21-35 3-34-14C-33-30-12-34 0-19C13-34 34-30 35-14C36 3 12 21 0 33Z';
const dots = [[0,-18],[-9,-26],[-19,-27],[-28,-22],[-33,-13],[-31,-3],[-26,6],[-19,14],[-11,22],[0,32],[11,22],[19,14],[26,6],[31,-3],[33,-13],[28,-22],[19,-27],[9,-26]];

// Deterministic print irregularities. These are flat pigment details, shared
// between the catalog swatch and the surface-projected sticker on the desk.
const marks = Array.from({ length: 240 }, (_, i) => ({
  x: (i * 137 % 751) / 10 - 37.5,
  y: (i * 271 % 691) / 10 - 34.5,
  size: .3 + (i * 13 % 23) / 10,
}));

const inkGrain = [false, true].map(light => marks
  .filter((_, i) => (i % 3 === 0) === light)
  .map(({x,y,size}) => `M${x} ${y}l${size} ${-size * .35} ${size} ${size * .35} ${-size} ${size * .52}Z`).join(' '));
const foilGrain = ['#ffe8a0','#d9a749','#f8cf70','#85511e'].map((color, index) => ({
  color,
  path: marks.filter((_, i) => i % 4 === index)
    .map(({x,y,size}) => `M${x} ${y}l${size * 2.3} ${-size} ${size} ${size * 2} ${-size * 2.7} ${size * .6}Z`).join(' '),
}));

export function LoveNotesArtwork({ asset }) {
  const id = useId();
  switch (asset.id) {
    case 'love-notes-cherry-ink':
      return <>
        <defs>
          <clipPath id={id}><path d={heart} /></clipPath>
          <linearGradient id={id + '-ink'} x2=".7" y2="1">
            <stop stopColor="#780b2e" />
            <stop offset=".48" stopColor="#b51c42" stopOpacity=".77" />
            <stop offset=".8" stopColor="#d44e6e" stopOpacity=".56" />
            <stop offset="1" stopColor="#961038" stopOpacity=".85" />
          </linearGradient>
        </defs>
        <path d={heart} fill={`url(#${id}-ink)`} />
        <g clipPath={`url(#${id})`}>
          <path d="M-37-13Q-22-25-8-12T14-16Q27-26 38-11L35-37H-38Z" fill="#6c0b28" opacity=".24" />
          <path d="M-36 0Q-17 21 0 9T29 7L36 22 3 36-11 26Z" fill="#8e1437" opacity=".23" />
          <path d={inkGrain[0]} fill="#7f1435" opacity=".14" />
          <path d={inkGrain[1]} fill="#ffd9ca" opacity=".14" />
        </g>
      </>;
    case 'love-notes-gold-foil':
      return <>
        <defs><clipPath id={id}><path d={heart} /></clipPath></defs>
        <g clipPath={`url(#${id})`}>
          <path d="M-38-21-22-32-9-26-17-11-31-8ZM-8-31 1-18 16-30 29-26 19-14 1-12ZM26-23 38-19 37-4 28 3 21-7ZM-32-5-21-9-13 4-18 14-29 9ZM-16-10-5-14 6-6 2 9-10 6ZM10-10 22-13 29-2 19 10 8 6ZM-17 14-7 8 2 16-2 29ZM6 13 19 11 13 23 2 33Z" fill="#ac7027" />
          {foilGrain.map(({color, path}) => <path key={color} d={path} fill={color} opacity=".84" />)}
        </g>
      </>;
    case 'love-notes-dotted':
      return dots.map(([x,y], i) => <circle key={x + ',' + y} cx={x} cy={y} r={i % 3 === 0 ? 3.4 : 2.8} fill={i % 2 ? '#fff0d8' : '#b32f54'} />);
    case 'love-notes-lace':
      return <g fill="none" stroke="#fff1d8" strokeWidth="1.65" strokeLinejoin="round">
        <path d={outline} />
        <path d={outline} transform="scale(.81)" strokeDasharray="2 1.6" />
        {dots.map(([x,y], i) => <g key={i} transform={`translate(${x * .96} ${y * .96})`}>
          <path d="M0 0Q-6-8-5-1T0 0Q6-8 5-1T0 0Q-3 6 0 5T0 0" />
          <circle r=".9" fill="#fff1d8" />
        </g>)}
        <path d="M-20-11Q-10-11-2 15M20-11Q10-11 2 15M-14-7q-12-1-7 7M14-7q12-1 7 7M-8 2q-12-1-5 7M8 2q12-1 5 7M0 8v-24m0 6q-15-8-4-8l4 8q15-8 4-8l-4 8" />
      </g>;
    case 'love-notes-brushstroke':
      return <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <g transform="translate(-10 -8) rotate(-13) scale(.76)">
          <path d={outline} stroke="#a72451" strokeWidth="6" opacity=".81" />
          <path d={outline} stroke="#ee7295" strokeWidth="2" strokeDasharray="29 4 10 3 18 5" />
        </g>
        <g transform="translate(14 12) rotate(14) scale(.53)">
          <path d={outline} stroke="#f978a2" strokeWidth="8" />
          <path d={outline} stroke="#ffe2e8" strokeWidth="2" strokeDasharray="26 4 15 2 9 5" />
        </g>
      </g>;
    case 'love-notes-mini-trio':
      return <>
        <path d={outline} transform="translate(14 -18) rotate(11) scale(.37)" fill="none" stroke="#a21138" strokeWidth="8" />
        <path d={outline} transform="translate(-15 3) rotate(-15) scale(.30)" fill="none" stroke="#fff3dc" strokeWidth="8" />
        <path d={heart} transform="translate(7 23) rotate(6) scale(.27)" fill="#8d1238" />
      </>;
    default:
      return null;
  }
}

export function DecalPreview({ children, polish }) {
  const id = useId();
  return <svg className="studio-love-notes-preview" viewBox="0 0 64 104" aria-hidden="true">
    <defs>
      <linearGradient id={id}>
        <stop stopColor="#a45f72" />
        <stop offset=".44" stopColor={polish || "#eab0b4"} />
        <stop offset=".76" stopColor={polish || "#e7a6ae"} />
        <stop offset="1" stopColor="#ac697b" />
      </linearGradient>
    </defs>
    <path d="M32 3C54 3 61 16 59 37C57 63 46 91 34 100Q32 102 30 100C18 91 7 63 5 37C3 16 10 3 32 3Z" fill={`url(#${id})`} />
    <g transform="translate(32 45) scale(.57)">{children}</g>
    <path d="M39 8Q53 8 53 25Q53 52 45 73Q48 42 46 25Q44 13 39 8Z" fill="#fff8fa" opacity=".35" />
  </svg>;
}
