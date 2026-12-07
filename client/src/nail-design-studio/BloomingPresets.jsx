import { useId } from 'react';

export const bloomingPresets = [
  { id: 'hibiscus', name: 'Tropical Hibiscus' },
  { id: 'cherry-blossom', name: 'Cherry Blossom' },
  { id: 'rose', name: 'Watercolor Rose' },
  { id: 'butterfly', name: 'Butterfly Wings' },
  { id: 'reptile', name: 'Reptile Bloom' },
  { id: 'watercolor', name: 'Watercolor Drops' },
];

const hibiscusPetal = "M-2 1C-4-8-22-13-28-24C-31-30-27-36-20-37C-19-45-9-47-3-42C4-49 14-44 15-38C24-36 26-29 20-22C14-14 6-11 2 1Z";
const blossomPetal = "M0 1C-11-8-23-21-17-31C-13-39-5-39 0-31C5-39 13-38 17-32C24-22 11-8 0 1Z";
const rosePetals = [
  "M-5-3Q-2-14 10-9Q16-4 8 3Q5-4-5-3Z",
  "M-16 2Q-14-10-6-12Q-10 0 5 7Q-5 13-16 2Z",
  "M-6-17Q10-25 21-12Q26-4 17 4Q19-13-6-17Z",
  "M-22 3Q-11 17 2 13Q16 11 24 2Q24 20 7 25Q-17 26-22 3Z",
  "M-29 7Q-40-9-25-22Q-15-31 1-27Q-25-21-29 7Z",
  "M4-31Q24-36 37-19Q45-5 31 10Q34-15 4-31Z",
  "M-38 3Q-23 32 3 30Q28 28 40 11Q39 34 16 41Q-11 48-31 29Q-40 20-38 3Z",
];

export function BloomingPresetArt({ preset, color, spread = .58 }) {
  const id = useId();
  const paint = suffix => `url(#${id}-${suffix})`;
  return <g fill={color}>
    <defs>
      <linearGradient id={id + '-petal'} x1="0" y1="1" x2=".35" y2="0">
        <stop stopColor="#49102a" />
        <stop offset=".28" stopColor={color} />
        <stop offset=".72" stopColor={color} stopOpacity=".88" />
        <stop offset="1" stopColor={color} stopOpacity={.63 - spread * .16} />
      </linearGradient>
      <radialGradient id={id + '-wash'}>
        <stop stopColor={color} stopOpacity=".97" />
        <stop offset=".69" stopColor={color} stopOpacity=".72" />
        <stop offset="1" stopColor={color} stopOpacity={.34 - spread * .16} />
      </radialGradient>
    </defs>
    {preset === 'hibiscus' && <>
      {[-12, 60, 132, 203, 276].map((angle, index) => <g key={angle}
        transform={`rotate(${angle}) scale(${[1, .94, .87, .95, 1][index]})`}>
        <path d={hibiscusPetal} fill={paint('petal')} />
        <path d="M-1-2Q-7-23-24-29M0-3Q-7-23-6-39M2-4Q4-22 13-36"
          fill="none" stroke="#ffe1e9" strokeWidth="1.25" strokeLinecap="round" opacity=".55" />
        <path d="M-12-25Q-19-32-23-33M3-25L7-36" fill="none" stroke="#fff0e3"
          strokeWidth=".85" strokeLinecap="round" opacity=".6" />
      </g>)}
      <path d="M-2 4Q4-15 24-24" fill="none" stroke="#fff1c7" strokeWidth="2.1" strokeLinecap="round" />
      <g fill="#ffdc76">
        <circle cx="22" cy="-27" r="1.9" /><circle cx="26" cy="-25" r="2" />
        <circle cx="28" cy="-22" r="1.5" /><circle cx="20" cy="-23" r="1.2" />
      </g>
    </>}
    {preset === 'cherry-blossom' && <>
      <path d="M-38 36Q-8 19 32-32M7 1Q18 5 35 0" fill="none" stroke="#652d3b" strokeWidth="2" />
      {[[ -15, 4, .63 ], [ 19, -19, .46 ], [ 31, 2, .27 ]].map(([x, y, size]) =>
        <g key={x} transform={`translate(${x} ${y}) scale(${size})`}>
          {[0, 70, 144, 217, 289].map(angle => <path key={angle} d={blossomPetal}
            fill={paint('petal')} transform={`rotate(${angle})`} />)}
          <path d="M0 0L-8-13M0 0L1-16M0 0L14-8M0 0L-10 9M0 0L9 10" stroke="#fff4dc" strokeWidth="1.8" />
          <circle r="3" fill="#ffdeb1" />
        </g>)}
      <path d="M34-32q0-9 8-7q2 6-8 7M-28-18q-7-4-5-9q7 0 5 9" fill={paint('wash')} />
    </>}
    {preset === 'rose' && rosePetals.map((path, index) =>
      <path key={path} d={path} fill={paint(index % 2 ? 'wash' : 'petal')} />)}
    {preset === 'butterfly' && <>
      {[1, -1].map(side => <g key={side} transform={`scale(${side} 1)`}>
        <path d="M3 5C4-12 13-38 38-40C51-42 48-23 40-13C32-1 22 8 6 10Z" fill={paint('petal')} />
        <path d="M4 9C20 2 39 8 37 21C35 31 27 35 17 34C9 33 4 24 4 9Z" fill={paint('wash')} />
        <path d="M5 7Q19-8 39-31M7 8Q22-1 41-16M7 12Q25 11 33 20M7 14Q13 25 22 31"
          stroke="#54233e" strokeWidth="1.5" fill="none" />
        <path d="M40-34l2-1m-5 9 2-1m-9 51 2-1m-9 6 2-1" stroke="#fff2e5" strokeWidth="2" strokeLinecap="round" />
      </g>)}
      <path d="M0-5Q-3-15-10-20M0-5Q3-15 10-20M0-7v29"
        stroke="#54233e" strokeWidth="2.3" fill="none" strokeLinecap="round" />
    </>}
    {preset === 'reptile' && Array.from({ length: 19 }, (_, index) => {
      const row = Math.floor(index / 4);
      const x = (index % 4) * 22 - 37 + (row % 2 ? 8 : 0);
      const y = row * 18 - 36;
      return <path key={index} d="M-10-3Q-9-8-2-8Q4-10 9-5Q13 0 7 5Q4 9-3 7Q-11 6-10-3Z"
        transform={`translate(${x} ${y}) rotate(${(index * 17 % 29) - 14}) scale(${.86 + index % 3 * .07})`}
        fill={paint('wash')} opacity={.72 + index % 4 * .08} />;
    })}
    {preset === 'watercolor' && <>
      <path d="M-41-15Q-38-27-26-29Q-14-35-6-26Q4-16-5-7Q-9 3-20 0Q-37 4-41-15Z" fill={paint('wash')} />
      <path d="M-8 10Q-7-4 6-11Q19-18 29-8Q44-6 41 7Q44 19 31 25Q25 37 13 32Q1 35-3 22Q-15 20-8 10Z" fill={paint('wash')} />
      <path d="M-35 22Q-35 14-27 14Q-17 15-18 24Q-20 34-28 32Q-37 30-35 22Z" fill={paint('wash')} />
      <path d="M23-28q4-8 11-4q7 4 1 10q-8 4-12-6M1 37q6-4 9 2q1 5-5 6q-6-1-4-8" fill={paint('wash')} />
    </>}
  </g>;
}

export function BloomingPresetPicker({ color, onPlace }) {
  return <div className="studio-sticker-tray" role="group" aria-label="Blooming presets">
    {bloomingPresets.map(({ id, name }) => <button type="button" key={id} onClick={() => onPlace(id)}
      aria-label={`Apply ${name}`}>
      <svg viewBox="-48 -48 96 96" aria-hidden="true"><BloomingPresetArt preset={id} color={color} /></svg>
      <span>{name}</span>
    </button>)}
  </div>;
}
