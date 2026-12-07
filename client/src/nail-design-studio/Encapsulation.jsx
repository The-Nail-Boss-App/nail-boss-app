import { useId } from 'react';

export const shellApplication={
  kind:'anitaset.encapsulation',version:1,name:'Encapsulation',maxWidth:100,maxTrackWidth:100,
  validSettings:s=>Number.isInteger(s.seed)&&s.seed>=0&&s.seed<=0xffffffff&&['Clear','Teal'].includes(s.tint),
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
  return <g data-gel-chamber={tint} transform={`translate(${x} ${y})`}>
    <defs>
      <linearGradient id={id+'-body'}><stop stopColor="#123641" stopOpacity=".4"/><stop offset=".23" stopColor="#70ffe6" stopOpacity=".14"/><stop offset=".52" stopColor="#e7fff9" stopOpacity=".08"/><stop offset="1" stopColor="#0e3840" stopOpacity=".4"/></linearGradient>
      <linearGradient id={id+'-shine'} x2=".7" y2="1"><stop stopColor="white" stopOpacity=".08"/><stop offset=".3" stopColor="white" stopOpacity=".78"/><stop offset="1" stopColor="white" stopOpacity="0"/></linearGradient>
    </defs>
    <rect width={width} height={height} fill={tint==='Teal'?'#00776f':'#d4f4fb'} opacity={tint==='Teal'?.65:.14}/>
    {children}
    <rect width={width} height={height} fill={`url(#${id}-body)`}/>
    <path d={`M${width*.14} ${height*.77} Q${width*.04} ${height*.12} ${width*.37} ${height*.05} Q${width*.18} ${height*.16} ${width*.14} ${height*.77}Z`} fill={`url(#${id}-shine)`}/>
    <path d={`M${width*.73} ${height*.13} Q${width*.91} ${height*.36} ${width*.78} ${height*.76}`} fill="none" stroke="#e7fffc" strokeOpacity=".42" strokeWidth={width*.012}/>
  </g>;
}

export function EncapsulatedArtwork({track,bounds}){
  const {settings}=track, pieces=inclusions(settings.seed);
  return <GelChamber bounds={bounds} tint={settings.tint}>
    {['deep','shallow'].map(depth=><g key={depth} data-inclusion-depth={depth}>
      {depth==='shallow' && <rect width={bounds.width} height={bounds.height} fill={settings.tint==='Teal'?'#089b95':'#d3e8ee'} opacity=".18"/>}
      {pieces.filter(p=>p.depth===depth).map((p,i)=><g key={i} transform={`translate(${p.x*bounds.width} ${p.y*bounds.height}) rotate(${p.turn}) scale(${p.size*bounds.width})`}>
        {depth==='deep'?<><path d="M-1-.35 -.28-1 .83-.58 .65.33 -.5.82Z" fill={p.hue>.5?'#87ead7':'#d2c1f4'} opacity=".84"/><path d="M-1-.35 -.28-1 .65.33Z" fill="#dafff2" opacity=".65"/></>:
        <><path d="M-.9-.12 -.43-.8 .7-.67 .94.1 -.15.72Z" fill="#c79740"/><path d="M-.9-.12 -.43-.8 .7-.67 -.12.12Z" fill="#fff0a1"/></>}
      </g>)}
    </g>)}
  </GelChamber>;
}
