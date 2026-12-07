import { useId } from 'react';
import { isArtworkColor } from './artworkColor';

function GemTint({ id, color }) {
  const channels = color.slice(1).match(/../g).map(hex => parseInt(hex, 16) / 255);
  const curve = value => [0, value * .22, value * .58, .27 + value * .63, 1].join(' ');
  return <filter id={id} colorInterpolationFilters="sRGB">
    <feComponentTransfer>
      <feFuncR type="table" tableValues={curve(channels[0])} />
      <feFuncG type="table" tableValues={curve(channels[1])} />
      <feFuncB type="table" tableValues={curve(channels[2])} />
    </feComponentTransfer>
  </filter>;
}

export function GemArtwork({ asset, colors }) {
  const id = useId();
  const center = isArtworkColor(colors?.center) ? colors.center : asset.colors.center;
  const facets = isArtworkColor(colors?.facets) ? colors.facets : asset.colors.facets;
  const source = '/gems/' + asset.id + '.webp';
  return <g data-gem-center={center} data-gem-facets={facets}>
    <defs>
      <GemTint id={id + '-center'} color={center} />
      <GemTint id={id + '-facets'} color={facets} />
      <radialGradient id={id + '-fade'}>
        <stop offset=".58" stopColor="white" />
        <stop offset="1" stopColor="black" />
      </radialGradient>
      <mask id={id + '-table'} x="-42" y="-42" width="84" height="84" maskUnits="userSpaceOnUse">
        <ellipse rx={asset.id === 'gem-emerald-cut' ? 19 : 25} ry="27" fill={`url(#${id}-fade)`} />
      </mask>
    </defs>
    <image href={source} x="-41" y="-41" width="82" height="82" filter={`url(#${id}-facets)`} />
    <image href={source} x="-41" y="-41" width="82" height="82" filter={`url(#${id}-center)`} mask={`url(#${id}-table)`} />
  </g>;
}
