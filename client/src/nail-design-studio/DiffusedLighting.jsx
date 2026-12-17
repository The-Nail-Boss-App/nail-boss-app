import { createContext, useContext } from 'react';

// Outside the Nail Desk, catalog swatches keep their existing lighting.
export const DeskLight = createContext(null);

export function OriginalGloss({ children }) {
  return useContext(DeskLight) ? null : children;
}

// Keep the gradient in nail coordinates, even when the paint path is only
// a French tip. A separate bounding box would restart the light at the smile.
export function DeskReflection({ path, finish, shine, uid, opacity = 1 }) {
  const light = useContext(DeskLight);
  if (!light) return null;
  const { bounds: { x, y, width, height }, angle, mask } = light;
  finish = finish ?? light.finish;
  shine = shine ?? light.shine ?? .68;
  path = path ?? light.path;
  const shift = Math.sin(angle * Math.PI / 180) * .31;
  const matte = finish === 'Matte';
  const metal = { Chrome: 1, Metallic: .76, 'Chrome-ready': .47, Shimmer: .32 }[finish];
  const gain = metal ? .54 : { Jelly: 1.12, Glass: 1.05, Glitter: .58, 'Cat Eye': .65 }[finish] ?? 1;
  const strength = matte ? .045 : gain * (.06 + .62 * Math.min(1, Math.max(0, shine)));
  const lights = [
    ['key', .31 + shift, .36, matte ? .46 : .195, .49, -9, strength],
    ['fill', .76 + shift * .6, .54, .20, .48, 9, strength * .34],
    ['bounce', .47 + shift, .135, .35, .16, -12, strength * .38],
  ];
  // A moving studio reflection with dark surroundings keeps the colored
  // metal recognizable. The clear-coat softboxes remain a separate pass.
  const horizon = uid + '-environment';
  const cy = y + height * (.44 + shift * .48);
  const cx = x + width * (.5 + shift * .4);
  return <g pointerEvents="none" mask={mask} opacity={opacity} data-diffused-light={finish}>
    {metal && <>
      <defs>
        <linearGradient id={horizon} gradientUnits="userSpaceOnUse"
          x1={cx} x2={cx} y1={cy - height * .55} y2={cy + height * .55}
          gradientTransform={`rotate(-12 ${cx} ${cy})`}>
          <stop stopColor="#101121" stopOpacity=".64"/>
          <stop offset=".21" stopColor="white" stopOpacity=".04"/>
          <stop offset=".34" stopColor="white" stopOpacity=".64"/>
          <stop offset=".395" stopColor="white" stopOpacity=".97"/>
          <stop offset=".47" stopColor="#edf2ff" stopOpacity=".24"/>
          <stop offset=".54" stopColor="#160f24" stopOpacity=".76"/>
          <stop offset=".69" stopColor="#160f24" stopOpacity=".06"/>
          <stop offset=".84" stopColor="white" stopOpacity=".45"/>
          <stop offset="1" stopColor="#101121" stopOpacity=".55"/>
        </linearGradient>
      </defs>
      <path d={path} fill={`url(#${horizon})`} opacity={metal * (.48 + .52 * shine)}/>
    </>}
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
