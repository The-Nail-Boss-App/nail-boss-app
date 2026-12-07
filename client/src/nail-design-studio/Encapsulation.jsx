import { useId } from 'react';

export const encapsulationMaterials = ['Opal foil', 'Gold foil', 'Glitter', 'Microbeads'];
export const defaultInclusions = encapsulationMaterials.slice(0, 2);
export const readInclusions = value => value === undefined ? defaultInclusions : value ? value.split('|') : [];

export const shellApplication={
  kind:'anitaset.encapsulation',version:1,name:'Encapsulation',maxWidth:100,maxTrackWidth:100,
  validSettings:s=>Number.isInteger(s.seed)&&s.seed>=0&&s.seed<=0xffffffff&&['Clear','Teal'].includes(s.tint) &&
    (s.materials === undefined || typeof s.materials === 'string' &&
      readInclusions(s.materials).every(material => encapsulationMaterials.includes(material))),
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
  return <g data-gel-chamber={tint} transform={`translate(${x} ${y})`}>
    <defs>
      <linearGradient id={id+'-body'}><stop stopColor={teal ? "#123641" : "#293548"} stopOpacity={teal ? .4 : .22}/><stop offset=".23" stopColor={teal ? "#70ffe6" : "#ffffff"} stopOpacity=".14"/><stop offset=".52" stopColor="#e7fff9" stopOpacity=".08"/><stop offset="1" stopColor={teal ? "#0e3840" : "#283242"} stopOpacity={teal ? .4 : .23}/></linearGradient>
      <linearGradient id={id+'-shine'} x2=".7" y2="1"><stop stopColor="white" stopOpacity=".08"/><stop offset=".3" stopColor="white" stopOpacity=".78"/><stop offset="1" stopColor="white" stopOpacity="0"/></linearGradient>
    </defs>
    <rect width={width} height={height} fill={tint==='Teal'?'#00776f':'#d4f4fb'} opacity={teal ? .65 : .025}/>
    {children}
    <rect width={width} height={height} fill={`url(#${id}-body)`}/>
    <path d={`M${width*.14} ${height*.77} Q${width*.04} ${height*.12} ${width*.37} ${height*.05} Q${width*.18} ${height*.16} ${width*.14} ${height*.77}Z`} fill={`url(#${id}-shine)`}/>
    <path d={`M${width*.73} ${height*.13} Q${width*.91} ${height*.36} ${width*.78} ${height*.76}`} fill="none" stroke="#e7fffc" strokeOpacity=".42" strokeWidth={width*.012}/>
  </g>;
}

export function EncapsulatedArtwork({ track, bounds }) {
  const { settings } = track;
  const materials = readInclusions(settings.materials);
  const pieces = inclusions(settings.seed).map((piece, index) => ({
    ...piece, type: encapsulationMaterials[index < 16 ? 0 : index < 32 ? 1 : index % 2 ? 2 : 3],
  })).filter(piece => materials.includes(piece.type));
  return <GelChamber bounds={bounds} tint={settings.tint}>
    {['deep', 'shallow'].map(depth => <g key={depth} data-inclusion-depth={depth}>
      {depth === 'shallow' && <rect width={bounds.width} height={bounds.height}
        fill={settings.tint === 'Teal' ? '#089b95' : '#d3e8ee'} opacity=".12" />}
      {pieces.filter(piece => piece.depth === depth).map((piece, index) => (
        <g key={index} data-inclusion={piece.type}
          transform={`translate(${piece.x * bounds.width} ${piece.y * bounds.height}) rotate(${piece.turn}) scale(${piece.size * bounds.width})`}>
          {piece.type === 'Opal foil' ? <>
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
  </GelChamber>;
}
