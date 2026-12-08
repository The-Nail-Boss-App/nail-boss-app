export function HeroShopArtwork({ atlas, x = 0, y = 0, width, height, cover = false }) {
  const { columns, rows, cellWidth, cellHeight, index, src } = atlas;
  const left = index % columns * cellWidth;
  const top = Math.floor(index / columns) * cellHeight;
  return <svg x={x} y={y} width={width} height={height} overflow="hidden"
    viewBox={`0 0 ${cellWidth} ${cellHeight}`}
    preserveAspectRatio={cover ? 'xMidYMid slice' : 'xMidYMid meet'}
    data-hero-shop-artwork={index}>
    <svg width={cellWidth} height={cellHeight} overflow="hidden">
      <image href={src} x={-left} y={-top} width={columns * cellWidth} height={rows * cellHeight} />
    </svg>
  </svg>;
}
