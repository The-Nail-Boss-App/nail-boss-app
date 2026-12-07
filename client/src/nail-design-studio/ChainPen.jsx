import { useId } from 'react';
export const chainStyles=['Fine cable','Curb','Rope','Ball'];
export const chainMetals={Gold:'#D6A14C',Silver:'#BBC5D2',Gunmetal:'#525761'};
export const chainApplication={
  kind:'anitaset.chain',version:1,name:'Chain Pen',maxWidth:16,maxTrackWidth:16,
  validSettings:s=>chainStyles.includes(s.style),tracks:stroke=>[{...stroke,chain:true}],
};

// Carry unused spacing across samples so slow and fast input use the same pitch.
export function chainLinks(points,bounds,pitch){
  const local=p=>({x:bounds.x+p.x*bounds.width,y:bounds.y+p.y*bounds.height});
  const first=local(points[0]), links=[{...first,angle:0}];
  let prev=first,remaining=pitch,hasDirection=false;
  for(const point of points.slice(1)){
    const next=local(point),dx=next.x-prev.x,dy=next.y-prev.y,length=Math.hypot(dx,dy);
    if(!length)continue;
    const angle=Math.atan2(dy,dx)*180/Math.PI;
    if(!hasDirection){links[0].angle=angle;hasDirection=true;}
    // Off-nail samples can be very distant. Only materialize visible links.
    const pad=pitch*2;
    let low=0,high=1;
    for(const [v,delta,min,max] of [[prev.x,dx,bounds.x-pad,bounds.x+bounds.width+pad],[prev.y,dy,bounds.y-pad,bounds.y+bounds.height+pad]]){
      if(!delta){if(v<min||v>max)high=-1;continue;}
      const a=(min-v)/delta,b=(max-v)/delta;
      low=Math.max(low,Math.min(a,b));high=Math.min(high,Math.max(a,b));
    }
    const begin=remaining+Math.max(0,Math.ceil((low*length-remaining)/pitch))*pitch;
    for(let offset=begin;offset<=high*length;offset+=pitch){
      links.push({x:prev.x+dx*offset/length,y:prev.y+dy*offset/length,angle});
    }
    remaining=remaining>length?remaining-length:pitch-(length-remaining)%pitch;
    prev=next;
  }
  return links;
}

export function ChainMarks({track,bounds}){
  const id=useId(),style=track.settings.style,size=track.width*bounds.width/100;
  const links=chainLinks(track.points,bounds,size*(style==='Ball'?.9:.74));
  return <g data-chain-style={style}><defs><linearGradient id={id} x2=".35" y2="1">
    <stop stopColor="#302d32"/><stop offset=".24" stopColor={track.color}/><stop offset=".42" stopColor="#fff9eb"/><stop offset=".59" stopColor={track.color}/><stop offset="1" stopColor="#46414b"/>
  </linearGradient></defs>{links.map(({x,y,angle},i)=><g key={i} data-chain-link="" transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`}>
    {style==='Ball'?<circle r=".43" fill={`url(#${id})`}/>:
    style==='Rope'?<path d="M-.5 .2Q-.1-.55 .5-.18M-.5 .38Q0-.35 .5 0" fill="none" stroke={`url(#${id})`} strokeWidth=".23" strokeLinecap="round"/>:
    <ellipse rx=".52" ry={style==='Curb'?.26:i%2?.16:.34} transform={style==='Curb'?'rotate(-24)':undefined} fill="none" stroke={`url(#${id})`} strokeWidth=".18"/>}
  </g>)}</g>;
}

export function ChainControls({value,onChange}){
  return <fieldset><legend>Chain Pen</legend><label>Chain style<select value={value.style} onChange={e=>onChange({...value,style:e.target.value})}>{chainStyles.map(s=><option key={s}>{s}</option>)}</select></label>
    <label>Chain metal<select value={value.color} onChange={e=>onChange({...value,color:e.target.value})}>{Object.entries(chainMetals).map(([name,v])=><option value={v} key={name}>{name}</option>)}</select></label>
    <label>Link size<input type="range" min="2" max="16" value={value.width} onChange={e=>onChange({...value,width:e.target.valueAsNumber})}/></label></fieldset>;
}
