import { createContext, useContext } from 'react';

// Outside the Nail Desk, catalog swatches keep their existing lighting.
export const DeskLight = createContext(null);

export function OriginalGloss({ children }) {
  return useContext(DeskLight) ? null : children;
}

// Keep the gradient in nail coordinates, even when the paint path is only
// a French tip. A separate bounding box would restart the light at the smile.
export function DeskReflection({ path, finish = 'Cream', shine = .68, uid }) {
  const light = useContext(DeskLight);
  if (!light) return null;
  const { bounds: { x, y, width, height }, angle, mask } = light;
  const shift = Math.sin(angle * Math.PI / 180) * .31;
  const matte = finish === 'Matte';
  const gain = { Jelly: 1.12, Glitter: .58, Chrome: .62, Metallic: .68, 'Cat Eye': .65 }[finish] ?? 1;
  const strength = matte ? .045 : gain * (.06 + .62 * Math.min(1, Math.max(0, shine)));
  const lights = [
    ['key', .31 + shift, .36, matte ? .46 : .195, .49, -9, strength],
    ['fill', .76 + shift * .6, .54, .20, .48, 9, strength * .34],
    ['bounce', .47 + shift, .135, .35, .16, -12, strength * .38],
  ];
  return <g pointerEvents="none" mask={mask} data-diffused-light={finish}>
    {lights.map(([name, cx, cy, rx, ry, rotation, opacity]) => {
      const id = `${uid}-soft-${name}`;
      const transform = `translate(${x + width * cx} ${y + height * cy}) scale(${width} ${height}) rotate(${rotation}) scale(${rx} ${ry})`;
      return <g key={id}>
        <defs>
          <radialGradient id={id} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform={transform}>
            <stop stopColor="white"/>
            <stop offset=".32" stopColor="white" stopOpacity=".76"/>
            <stop offset=".68" stopColor="white" stopOpacity=".19"/>
            <stop offset="1" stopColor="white" stopOpacity="0"/>
          </radialGradient>
        </defs>
        <path d={path} fill={`url(#${id})`} opacity={opacity}/>
      </g>;
    })}
  </g>;
}
