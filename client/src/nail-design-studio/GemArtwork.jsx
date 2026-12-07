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

function GemStone({ shape, tint }) {
  const id = useId();
  const source = '/gems/' + shape.id + '.webp';
  return <>
    <defs>
      <radialGradient id={id + '-fade'}>
        <stop offset=".58" stopColor="white" />
        <stop offset="1" stopColor="black" />
      </radialGradient>
      <mask id={id + '-table'} x="-42" y="-42" width="84" height="84" maskUnits="userSpaceOnUse">
        <ellipse rx={shape.tableWidth} ry="27" fill={`url(#${id}-fade)`} />
      </mask>
    </defs>
    <image href={source} x="-41" y="-41" width="82" height="82" filter={`url(#${tint}-facets)`} />
    <image href={source} x="-41" y="-41" width="82" height="82" filter={`url(#${tint}-center)`} mask={`url(#${id}-table)`} />
  </>;
}

export function GemArtwork({ asset, colors }) {
  const id = useId();
  const center = isArtworkColor(colors?.center) ? colors.center : asset.colors.center;
  const facets = isArtworkColor(colors?.facets) ? colors.facets : asset.colors.facets;
  if (asset.pearl) return <g data-gem-center={center} data-gem-facets={facets}>
    <defs><radialGradient id={id} cx="32%" cy="25%" r="74%">
      <stop stopColor="#fff"/><stop offset=".38" stopColor={center}/><stop offset=".81" stopColor={facets}/>
      <stop offset="1" stopColor="#685263"/>
    </radialGradient></defs>
    <circle r="35" fill={`url(#${id})`}/>
    <ellipse cx="-12" cy="-13" rx="8" ry="5" fill="#fff" opacity=".62"/>
  </g>;
  return <g data-gem-center={center} data-gem-facets={facets}>
    <defs>
      <GemTint id={id + '-center'} color={center} />
      <GemTint id={id + '-facets'} color={facets} />
    </defs>
    {asset.stones ? asset.stones.map(({ shape, x, y, rotation, size }) =>
      <g key={`${x},${y}`} transform={`translate(${x} ${y}) rotate(${rotation}) scale(${size / 82})`}
        filter="drop-shadow(2px 4px 3px #150e1ba0)">
        <GemStone shape={shape} tint={id} />
      </g>
    ) : <GemStone shape={asset} tint={id} />}
  </g>;
}
