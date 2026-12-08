export function HeroShopArtwork({ atlas, x = 0, y = 0, width, height, cover = false }) {
  const { columns, rows, cellWidth, cellHeight, index, src } = atlas;
  const left = index % columns * cellWidth;
  const top = Math.floor(index / columns) * cellHeight;
  return <svg x={x} y={y} width={width} height={height} overflow="hidden"
    viewBox={`${left} ${top} ${cellWidth} ${cellHeight}`}
    preserveAspectRatio={cover ? 'xMidYMid slice' : 'xMidYMid meet'}
    data-hero-shop-artwork={index}>
    <image href={src} width={columns * cellWidth} height={rows * cellHeight} />
  </svg>;
}
