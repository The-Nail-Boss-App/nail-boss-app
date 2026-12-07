import { useId } from 'react';
import { charmCatalog, CharmArtwork } from './CharmCatalog';
import { isArtworkColor, tintReflection } from './artworkColor';

export const embellishments = [
  { id: 'rhinestone-clear-round', name: 'Clear Round Rhinestone', tool: 'gems', size: .23, colors: { center: '#DCEAFF', facets: '#EDF8FF' } },
  { id: 'gem-emerald-cut', name: 'Emerald-Cut Gem', tool: 'gems', size: .35, colors: { center: '#16AA80', facets: '#7FFFD2' } },
  { id: 'charm-gold-crescent', name: 'Gold Crescent Charm', tool: 'charm-studio', collection: 'Celestial Metalwork', size: .36 },
  ...charmCatalog,
];

export function EmbellishmentArtwork({ asset, colors }) {
  const finish = useId();
  if (asset.image || asset.zodiac) return <CharmArtwork asset={asset} metal={colors?.center} />;
  const center = isArtworkColor(colors?.center) ? colors.center : null;
  const facets = isArtworkColor(colors?.facets) ? colors.facets : null;
  const core = (color, amount) => tintReflection(color, center, amount);
  const edge = (color, amount) => tintReflection(color, facets, amount);
  if (asset.id === 'rhinestone-clear-round') return <>
    <defs><radialGradient id={finish} cx="31%" cy="24%" r="77%">
      <stop stopColor="#fff" /><stop offset=".42" stopColor={center || "#dceaff"} />
      <stop offset="1" stopColor={center ? core("#273144", 38) : "#445676"} />
    </radialGradient></defs>
    <path d="M0-37 22-30 35-12 35 12 22 30 0 37-22 30-35 12-35-12-22-30Z" fill={`url(#${finish})`} stroke="#c1d1e3" strokeWidth="2" />
    <path d="M0-37 13-16-14-16-22-30ZM35-12 16-4 13-16 22-30ZM35 12 16-4 15 15 22 30ZM0 37-14 15 15 15 22 30ZM-35 12-18-4-14 15-22 30Z" fill={facets ? edge("#fff", 59) : "#edf8ff"} />
    <path d="M-35-12-18-4-14-16-22-30ZM35 12 15 15 22 30ZM0 37-14 15-22 30Z" fill={facets ? edge("#293b58", 41) : "#607b9e"} />
    <path d="M-14-16H13L16-4 15 15H-14L-18-4Z" fill={`url(#${finish})`} stroke={edge("#afc6df", 51)} />
    <path d="m-25-29 2 7 7 2-7 2-2 7-2-7-7-2 7-2Z" fill="white" />
  </>;
  if (asset.id === 'gem-emerald-cut') return <>
    <defs><linearGradient id={finish} x2="65%" y2="100%">
      <stop stopColor={center ? core("#fff", 41) : "#b9ffdf"} /><stop offset=".35" stopColor={center || "#16aa80"} />
      <stop offset=".75" stopColor={center ? core("#111e24", 43) : "#075545"} /><stop offset="1" stopColor={center ? core("#6b8d92", 67) : "#24d8a9"} />
    </linearGradient></defs>
    <path d="M-17-38H17L30-25V25L17 38H-17L-30 25V-25Z" fill={`url(#${finish})`} stroke="#163f37" strokeWidth="2" />
    <path d="M-17-38H17L11-27H-11L-20-19-30-25ZM20 19 30 25 17 38H-17l6-11h22Z" fill={facets || "#7fffd2"} opacity=".72" />
    <path d="M-11-27H11L20-19V19L11 27H-11L-20 19V-19Z" fill="none" stroke={edge("#86e3c4", 67)} strokeWidth="2" />
    <path d="M-8-20H8L14-14V14L8 20H-8L-14 14V-14Z" fill={`url(#${finish})`} stroke="#0a6c54" />
    <path d="M-17-36 8-36M-28-23v13" stroke="#e0fff0" strokeWidth="2" strokeLinecap="round" />
  </>;
  return <>
    <defs><linearGradient id={finish} x2="55%" y2="100%">
      <stop stopColor="#935619" /><stop offset=".27" stopColor="#fff2b1" />
      <stop offset=".53" stopColor="#d8a448" /><stop offset=".79" stopColor="#805019" />
      <stop offset="1" stopColor="#ffe29b" />
    </linearGradient></defs>
    <path d="M7-35C-38-39-48 21-9 35 6 41 26 34 33 21 2 32-14 5 7-35Z" fill={`url(#${finish})`} stroke="#986527" strokeWidth="2" />
    <path d="M-2-31C-30-30-40 1-28 19" fill="none" stroke="#fff3ba" strokeWidth="2.5" strokeLinecap="round" />
    <path d="m21-21 3 7 8 1-6 5 1 8-6-4-7 4 2-8-6-5 8-1Z" fill={`url(#${finish})`} stroke="#a36c29" strokeWidth="1.5" />
  </>;
}
