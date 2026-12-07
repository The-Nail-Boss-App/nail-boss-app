import { useId } from 'react';
import { charmCatalog, CharmArtwork } from './CharmCatalog';
import { GemArtwork } from './GemArtwork';

export const embellishments = [
  { id: 'rhinestone-clear-round', name: 'Clear Round Rhinestone', tool: 'gems', size: .23, colors: { center: '#DCEAFF', facets: '#EDF8FF' } },
  { id: 'gem-emerald-cut', name: 'Emerald-Cut Gem', tool: 'gems', size: .35, colors: { center: '#16AA80', facets: '#7FFFD2' } },
  { id: 'charm-gold-crescent', name: 'Gold Crescent Charm', tool: 'charm-studio', collection: 'Celestial Metalwork', size: .36 },
  ...charmCatalog,
];

export function EmbellishmentArtwork({ asset, colors }) {
  const finish = useId();
  if (asset.image || asset.zodiac) return <CharmArtwork asset={asset} metal={colors?.center} />;
  if (asset.tool === 'gems') return <GemArtwork asset={asset} colors={colors} />;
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
