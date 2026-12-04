import { isArtworkColor, tintReflection } from './artworkColor';

export const chromeColor = '#C8CCD2';

export const chromeApplication = {
  kind: 'anitaset.chrome-sponge',
  version: 1,
  name: 'Chrome Sponge',
  maxWidth: 48,
  maxTrackWidth: 48,
  tracks: stroke => [{ ...stroke, material: 'silver-chrome' }],
};

// The reflection field lives in nail coordinates. Every sponge pass reveals
// the same reflections at a given point on the nail.
export function ChromeReflection({ id, bounds, color = chromeColor }) {
  const tint = isArtworkColor(color) && color.toUpperCase() !== chromeColor ? color : null;
  const lit = (reflection, strength) => tintReflection(reflection, tint, strength);
  return <defs>
    <linearGradient id={id + '-walls'}>
      <stop offset="0" stopColor={lit("#202832", 22)} />
      <stop offset=".09" stopColor={lit("#d7e0e8", 49)} />
      <stop offset=".18" stopColor={lit("#737f8c", 48)} />
      <stop offset=".32" stopColor={lit("#343e4b", 27)} />
      <stop offset=".54" stopColor={lit("#afb8c4", 48)} />
      <stop offset=".73" stopColor={lit("#eff4f7", 34)} />
      <stop offset=".86" stopColor={lit("#586575", 35)} />
      <stop offset=".95" stopColor={lit("#c4ced7", 43)} />
      <stop offset="1" stopColor={lit("#313b47", 23)} />
    </linearGradient>
    <linearGradient id={id + '-depth'} x2="0" y2="1">
      <stop stopColor="#fff" stopOpacity=".24" />
      <stop offset=".38" stopColor="#eef4fd" stopOpacity="0" />
      <stop offset=".68" stopColor="#0d1724" stopOpacity=".30" />
      <stop offset="1" stopColor="#101824" stopOpacity=".05" />
    </linearGradient>
    <pattern id={id} patternUnits="userSpaceOnUse" {...bounds} viewBox="0 0 100 100" preserveAspectRatio="none">
      <rect width="100" height="100" fill={`url(#${id}-walls)`} />
      <path d="M10 0H28C19 27 23 66 43 100H31C12 65 8 27 10 0Z" fill={lit("#eff6ff", 26)} opacity=".87" />
      <path d="M15 0H19C14 26 17 54 29 80C17 62 10 31 15 0Z" fill="#fff" />
      <path d="M58 0H84C90 29 85 64 64 100H51C72 55 73 26 58 0Z" fill={lit("#25303e", 23)} opacity=".66" />
      <path d="M79 0H82C91 30 84 68 65 100H62C80 66 87 29 79 0Z" fill={lit("#f5f9ff", 19)} opacity=".84" />
      <rect width="100" height="100" fill={`url(#${id}-depth)`} />
    </pattern>
  </defs>;
}

export function ChromeSample({ path, bounds, color }) {
  const id = 'studio-silver-chrome-sample';
  return <svg viewBox={`${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`} width="100%" height="94"
    role="img" aria-label="Mirror chrome sample">
    <ChromeReflection id={id} bounds={bounds} color={color} />
    <path d={path} fill={`url(#${id})`} />
  </svg>;
}
