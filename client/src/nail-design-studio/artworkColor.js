export const isArtworkColor = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

export function tintReflection(reflection, tint, amount) {
  return tint ? `color-mix(in srgb, ${reflection}, ${tint} ${amount}%)` : reflection;
}
