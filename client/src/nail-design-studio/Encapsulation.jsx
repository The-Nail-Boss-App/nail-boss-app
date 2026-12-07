import { createContext, useContext, useId } from 'react';

export const encapsulationMaterials = ['Opal foil', 'Gold foil', 'Glitter', 'Microbeads'];
export const holidayInclusions = {
  Christmas: ['🎄 Tree', '🎁 Gift', '❄ Snowflake', '🔔 Bell', '⭐ Star', '🍬 Candy'],
  Halloween: ['🎃 Pumpkin', '👻 Ghost', '🦇 Bat', '🕷 Spider', '💀 Skull', '🌙 Moon'],
  "Valentine’s Day": ['♥ Heart', '💋 Kiss', '🌹 Rose', '💌 Love note', '🎀 Bow', '🍫 Chocolate'],
  Easter: ['🥚 Egg', '🐇 Bunny', '🐣 Chick', '🌷 Tulip', '🥕 Carrot', '🦋 Butterfly'],
  "New Year’s": ['🎉 Confetti', '🎆 Firework', '✨ Sparkle', '🥂 Toast', '🕛 Midnight', '🎊 Party popper'],
  Thanksgiving: ['🍁 Maple leaf', '🦃 Turkey', '🌽 Corn', '🥧 Pie', '🍂 Fall leaves', '🍎 Apple'],
};
const holidayPieces = Object.values(holidayInclusions).flat();
const validMaterials = [...encapsulationMaterials, ...holidayPieces];
export const validShellTint = tint => ['Clear', 'Teal'].includes(tint) || /^#[a-f0-9]{6}$/i.test(tint);
export const maxShellFills = 12;
export const defaultInclusions = encapsulationMaterials.slice(0, 2);
export const readInclusions = value => value === undefined ? defaultInclusions : value ? value.split('|') : [];

export const ShellViewAngle = createContext(0);
export const featuredInserts = [
  { name: 'Foil flake', x: 39, y: 44, depth: 20, angle: -18, enabled: false },
  { name: 'Pearl bead', x: 61, y: 60, depth: 72, angle: 0, enabled: false },
];
export const encodeInserts = inserts => JSON.stringify(inserts.map(({ enabled, x, y, depth, angle }) =>
  [Number(enabled), x, y, depth, angle]));
export function decodeInserts(value) {
  if (value === undefined) return featuredInserts;
  try {
    const rows = JSON.parse(value);
    if (!Array.isArray(rows) || rows.length !== featuredInserts.length) return null;
    if (!rows.every(row => Array.isArray(row) && row.length === 5 && [0, 1].includes(row[0]) &&
      row.slice(1, 4).every(v => Number.isInteger(v) && v >= 0 && v <= 100) &&
      Number.isInteger(row[4]) && Math.abs(row[4]) <= 180)) return null;
    return rows.map(([enabled, x, y, depth, angle], index) =>
      ({ ...featuredInserts[index], enabled: Boolean(enabled), x, y, depth, angle }));
  } catch {
    return null;
  }
}

export const shellApplication={
  kind:'anitaset.encapsulation',version:1,name:'Encapsulation',maxWidth:100,maxTrackWidth:100,
  validSettings:s=>Number.isInteger(s.seed)&&s.seed>=0&&s.seed<=0xffffffff&&validShellTint(s.tint) && (s.fills === undefined || Number.isInteger(s.fills) && s.fills >= 1 && s.fills <= maxShellFills) &&
    (s.inserts === undefined || typeof s.inserts === 'string' && decodeInserts(s.inserts) !== null) &&
    (s.materials === undefined || typeof s.materials === 'string' &&
      readInclusions(s.materials).every(material => validMaterials.includes(material))),
  tracks:stroke=>[{...stroke,shell:true}],
};

export function inclusions(seed){
  let state=seed>>>0;
  const next=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  return Array.from({length:48},(_,i)=>({
    x:.08+.84*next(),y:.025+.95*next(),size:i<16?.035+.06*next():.012+.028*next(),
    turn:next()*360,depth:i<16?'deep':'shallow',hue:next(),
  }));
}

export function GelChamber({bounds,tint,children}){
  const id=useId(),{x,y,width,height}=bounds;
  const teal = tint === 'Teal';
  const tinted = tint !== 'Clear';
  return <g data-gel-chamber={tint} transform={`translate(${x} ${y})`}>
    <defs>
      <linearGradient id={id+'-body'}><stop stopColor={teal ? "#123641" : "#293548"} stopOpacity={teal ? .4 : .22}/><stop offset=".23" stopColor={teal ? "#70ffe6" : "#ffffff"} stopOpacity=".14"/><stop offset=".52" stopColor="#e7fff9" stopOpacity=".08"/><stop offset="1" stopColor={teal ? "#0e3840" : "#283242"} stopOpacity={teal ? .4 : .23}/></linearGradient>
      <linearGradient id={id+'-shine'} x2=".7" y2="1"><stop stopColor="white" stopOpacity=".08"/><stop offset=".3" stopColor="white" stopOpacity=".78"/><stop offset="1" stopColor="white" stopOpacity="0"/></linearGradient>
    </defs>
    <rect width={width} height={height} fill={teal ? '#00776f' : tinted ? tint : '#d4f4fb'} opacity={tinted ? .54 : .025}/>
    {children}
    <rect width={width} height={height} fill={`url(#${id}-body)`}/>
    <path d={`M${width*.14} ${height*.77} Q${width*.04} ${height*.12} ${width*.37} ${height*.05} Q${width*.18} ${height*.16} ${width*.14} ${height*.77}Z`} fill={`url(#${id}-shine)`}/>
    <path d={`M${width * .23} ${height * .10} Q${width * .5} ${-height * .035} ${width * .77} ${height * .10}`}
      fill="none" stroke="#edfaff" strokeOpacity=".37" strokeWidth={width * .017} />
    <path d={`M${width*.73} ${height*.13} Q${width*.91} ${height*.36} ${width*.78} ${height*.76}`} fill="none" stroke="#e7fffc" strokeOpacity=".42" strokeWidth={width*.012}/>
  </g>;
}

export function EncapsulatedArtwork({ track, bounds }) {
  const { settings } = track;
  const angle = useContext(ShellViewAngle);
  const id = useId();
  const materials = readInclusions(settings.materials);
  const holiday = materials.filter(item => holidayPieces.includes(item));
  const pieces = Array.from({ length: settings.fills ?? 1 }, (_, fill) =>
    inclusions((settings.seed + fill * 2654435761) >>> 0).map((piece, index) => ({
      ...piece, type: index < 6 && holiday.length
        ? holiday[(index + fill * 6) % holiday.length]
        : encapsulationMaterials[index < 16 ? 0 : index < 32 ? 1 : index % 2 ? 2 : 3],
    })).filter(piece => materials.includes(piece.type))).flat();
  const inserts = decodeInserts(settings.inserts).filter(insert => insert.enabled).sort((a, b) => b.depth - a.depth);
  return <GelChamber bounds={bounds} tint={settings.tint}>
    <defs><radialGradient id={id} cx=".28" cy=".22">
      <stop stopColor="#fff"/><stop offset=".48" stopColor="#f9e3ee"/><stop offset="1" stopColor="#88758c"/>
    </radialGradient></defs>
    {['deep', 'shallow'].map(depth => <g key={depth} data-inclusion-depth={depth}>
      {depth === 'shallow' && <rect width={bounds.width} height={bounds.height}
        fill={settings.tint === 'Teal' ? '#089b95' : '#d3e8ee'} opacity=".12" />}
      {pieces.filter(piece => piece.depth === depth).map((piece, index) => (
        <g key={index} data-inclusion={piece.type}
          transform={`translate(${piece.x * bounds.width} ${piece.y * bounds.height}) rotate(${piece.turn}) scale(${piece.size * bounds.width})`}>
          {holidayPieces.includes(piece.type) ?
            <text textAnchor="middle" dominantBaseline="central" fontSize="2.3">{piece.type.split(' ')[0]}</text>
          : piece.type === 'Opal foil' ? <>
            <path d="M-1.5-.35 -.28-1 .83-.58 .65.33 -.5.82Z" fill={piece.hue > .5 ? '#87ead7' : '#d2c1f4'} opacity=".72"/>
            <path d="M-1.5-.35 -.28-1 .65.33Z" fill="#dafff2" opacity=".55"/>
            <path d="M-.28-1 .83-.58 .65.33Z" fill="#7f98df" opacity=".46"/>
          </> : piece.type === 'Gold foil' ? <>
            <path d="M-.9-.12 -.43-.8 .7-.67 .94.1 -.15.72Z" fill="#a56c33"/>
            <path d="M-.9-.12 -.43-.8 .7-.67 -.12.12Z" fill="#fff0a1"/>
          </> : piece.type === 'Glitter' ? <>
            <path d="M-.75 0 -.35-.64 .35-.64 .75 0 .35.64 -.35.64Z" fill={piece.hue > .5 ? '#b1baff' : '#8bf0da'}/>
            <path d="M-.75 0 -.35-.64 .35-.64 0 0Z" fill="#fff" opacity=".7"/>
          </> : <>
            <circle r=".78" cy=".15" fill="#3b2b49" opacity=".56"/>
            <circle r=".69" fill="#dfbadf"/>
            <ellipse cx="-.24" cy="-.25" rx=".28" ry=".19" fill="#fff" opacity=".85"/>
          </>}
        </g>
      ))}
    </g>)}
    {inserts.map(insert => {
      const depth = insert.depth / 100;
      const x = bounds.width * (insert.x / 100 - Math.sin(angle * Math.PI / 180) * depth * .085);
      const y = bounds.height * insert.y / 100;
      return <g key={insert.name} data-featured-insert={insert.name}
        transform={`translate(${x} ${y}) rotate(${insert.angle}) scale(${bounds.width * (1 - depth * .13)})`}
        opacity={1 - depth * .30}>
        {insert.name === 'Foil flake' ? <>
          <path d="M-.073-.023 -.019-.064 .069-.041 .057 .035 -.027 .052Z" fill="#8bcbd5" stroke="#eafff9" strokeWidth=".004"/>
          <path d="M-.073-.023 -.019-.064 .057 .035Z" fill="#f5d5fc"/>
          <path d="M-.019-.064 .069-.041 .057 .035Z" fill="#a4cdfc"/>
        </> : <>
          <ellipse cy=".009" rx=".046" ry=".036" fill="#453051" opacity=".4"/>
          <circle r=".043" fill={`url(#${id})`}/>
        </>}
      </g>;
    })}
  </GelChamber>;
}
