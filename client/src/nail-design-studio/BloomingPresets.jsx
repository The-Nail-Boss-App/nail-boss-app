export const bloomingPresets = [
  { id: 'hibiscus', name: 'Tropical Hibiscus' },
  { id: 'cherry-blossom', name: 'Cherry Blossom' },
  { id: 'rose', name: 'Watercolor Rose' },
  { id: 'butterfly', name: 'Butterfly Wings' },
  { id: 'reptile', name: 'Reptile Bloom' },
  { id: 'watercolor', name: 'Watercolor Drops' },
];

function Petals({ count, path }) {
  return Array.from({ length: count }, (_, index) =>
    <path key={index} d={path} transform={`rotate(${index * 360 / count}) scale(${[1, .91, 1.02, .94, 1][index]})`}
      opacity={index % 2 ? '.77' : '.93'} />);
}

export function BloomingPresetArt({ preset, color }) {
  return <g fill={color}>
    {preset === 'hibiscus' && <>
      <Petals count={5} path="M-4 2C-5-9-26-15-23-31C-21-43-1-49 11-41C25-33 15-19 6-12C2-7 3-1 3 3Z" />
      <path d="M-3 3Q8-5 15-22" fill="none" stroke="#ffe0a5" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M12-21l4-3m-1 6 5-5" stroke="#ffe0a5" strokeWidth="1.7" strokeLinecap="round" />
    </>}
    {preset === 'cherry-blossom' && <>
      <Petals count={5} path="M0 4C-8-8-29-23-16-36Q-9-43-1-34Q6-45 14-38C29-27 13-10 0 4Z" />
      <circle r="4" fill="#fff1de" opacity=".85" />
      <path d="M-10-9l8 8m12-9L2-1m-2 3 2 9" stroke="#fff1de" strokeWidth="1.2" opacity=".8" />
    </>}
    {preset === 'rose' && <>
      <path d="M-41-1Q-47-25-29-33Q-8-45 10-39Q39-38 43-13Q49 10 31 30Q15 45-7 39Q-36 43-43 17Z" opacity=".52" />
      <path d="M-30-10Q-31-28-9-32Q14-38 28-20M-27 3Q-37 21-16 30Q13 43 31 16M32-14Q37 3 18 13Q9 20-10 11Q-24 5-17-12Q-13-23 4-21Q17-17 17-5Q12 9-3 4Q-10 0-5-8Q1-12 8-7"
        fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" opacity=".85" />
    </>}
    {preset === 'butterfly' && <>
      {[1, -1].map(side => <g key={side} transform={`scale(${side} 1)`}>
        <path d="M4 0C6-15 21-31 41-35C49-35 46-22 39-11C31 1 18 9 5 7Z" opacity=".76" />
        <path d="M5 8Q27 1 35 14Q44 30 23 34Q9 34 4 19Z" opacity=".89" />
        <path d="M9 4Q21-1 33-19M9 10Q19 15 26 23" stroke="#fff6ed" strokeWidth="1.5" opacity=".6" fill="none" />
        <circle cx="33" cy="-20" r="3" fill="#fff6ed" opacity=".76" />
        <circle cx="26" cy="23" r="2.2" fill="#fff6ed" opacity=".76" />
      </g>)}
      <path d="M0-6Q-4-17-10-20m10 14q4-11 10-14M0-7v29" stroke={color} strokeWidth="2" fill="none" strokeLinecap="round" />
    </>}
    {preset === 'reptile' && Array.from({ length: 16 }, (_, index) => {
      const x = (index % 4) * 18 - 30 + (index % 8 > 3 ? 7 : 0);
      const y = Math.floor(index / 4) * 18 - 29;
      return <path key={index} d="M-8-2q1-7 8-6q6 1 8 7q-2 7-8 8q-6-1-8-7Z"
        transform={`translate(${x} ${y}) rotate(${(index * 29 % 23) - 11})`} opacity={.55 + (index % 4) * .1} />;
    })}
    {preset === 'watercolor' && <g>
      <path d="M-36-16Q-28-36-9-32Q5-39 17-24Q35-24 37-6Q46 4 30 15Q33 29 13 29Q-7 42-18 25Q-42 23-37 5Q-49-5-36-16Z" opacity=".43" />
      <path d="M-17-14Q-8-25 5-19Q22-15 18-4Q22 9 7 14Q-11 19-18 7Q-25 2-17-14Z" opacity=".71" />
      <circle cx="29" cy="-23" r="5" opacity=".53" /><circle cx="-28" cy="24" r="4" opacity=".65" />
    </g>}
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
