import { useId } from 'react';
import { CreativeModeSelector, CreativeSlider } from './StudioPrimitives';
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

// Project the grab onto the path and bend around that point in nail coordinates.
export function prepareChainBend(points, grab, aspect) {
  const path = [points[0]];
  const arc = [0];
  let closest = Infinity;
  let anchor = 0;
  let anchorPoint = points[0];
  let anchorIndex = 1;
  let length = 0;
  for (const end of points.slice(1)) {
    const start = path.at(-1);
    const dx = end.x - start.x, dy = (end.y - start.y) * aspect;
    const span = Math.hypot(dx, dy);
    if (!span) continue;
    const fraction = Math.max(0, Math.min(1,
      ((grab.x - start.x) * dx + (grab.y - start.y) * aspect * dy) / span ** 2));
    const point = { x: start.x + fraction * dx, y: start.y + fraction * dy / aspect };
    const distance = Math.hypot(grab.x - point.x, (grab.y - point.y) * aspect);
    if (distance < closest) {
      closest = distance;
      anchor = length + span * fraction;
      anchorPoint = point;
      anchorIndex = path.length;
    }
    length += span;
    path.push(end);
    arc.push(length);
  }
  if (!length) return null;
  const weight = distance => {
    const fraction = distance <= anchor ? distance / (anchor || 1) : (length - distance) / (length - anchor || 1);
    const t = distance === anchor ? 1 : fraction;
    return t * t * (3 - 2 * t);
  };
  const segment = arc[anchorIndex - 1] < anchor && anchor < arc[anchorIndex];
  if (segment && path.length < 4096) {
    path.splice(anchorIndex, 0, anchorPoint);
    arc.splice(anchorIndex, 0, anchor);
  }
  const samples = [];
  for (let i = 1; i < path.length; i++) {
    const steps = Math.max(1, Math.ceil((arc[i] - arc[i - 1]) / length * Math.max(0, 24 - path.length)));
    for (let step = 0; step < steps; step++) {
      const t = step / steps;
      const a = path[i - 1], b = path[i];
      samples.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t,
        weight: weight(arc[i - 1] + (arc[i] - arc[i - 1]) * t) });
    }
  }
  samples.push({ ...path.at(-1), weight: weight(length) });
  return samples;
}

export const bendChain = (samples, dx, dy) =>
  samples.map(({ x, y, weight }) => ({ x: x + dx * weight, y: y + dy * weight }));

export function ChainMarks({track,bounds}){
  const id=useId(),style=track.settings.style,size=track.width*bounds.width/100;
  const links=chainLinks(track.points,bounds,size*(style==='Ball'?.9:.74));
  const metal = `url(#${id})`;
  const rope = 'M-.55 .14Q-.12-.5 .55-.13M-.55 .34Q0-.28 .55 .06';
  return <g data-chain-style={style}><defs>
    <linearGradient id={id} x2=".28" y2="1">
      <stop stopColor="#2b212b"/><stop offset=".2" stopColor={track.color}/><stop offset=".38" stopColor="#fff7e2"/>
      <stop offset=".45" stopColor="#fff"/><stop offset=".57" stopColor={track.color}/>
      <stop offset=".82" stopColor="#39313a"/><stop offset="1" stopColor={track.color}/>
    </linearGradient>
    <radialGradient id={id+'-ball'} cx=".32" cy=".25" r=".76">
      <stop stopColor="#fff"/><stop offset=".27" stopColor={track.color}/><stop offset=".67" stopColor={track.color}/>
      <stop offset="1" stopColor="#30252d"/>
    </radialGradient>
  </defs>{links.map(({x,y,angle},i)=><g key={i} data-chain-link="" transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`}>
    {style === 'Ball' ? <>
      <path d="M-.54 0H.54" stroke={metal} strokeWidth=".13"/>
      <ellipse cy=".12" rx=".42" ry=".36" fill="#221322" opacity=".52"/>
      <circle r=".41" fill={`url(#${id}-ball)`}/>
    </> : style === 'Rope' ? <>
      <path d={rope} transform="translate(0 .09)" fill="none" stroke="#221322" strokeWidth=".27" opacity=".55"/>
      <path d={rope} fill="none" stroke={metal} strokeWidth=".24" strokeLinecap="round"/>
    </> : <g transform={style === 'Curb' ? 'rotate(-24)' : undefined}>
      <ellipse cy=".10" rx=".52" ry={style === 'Curb' ? .26 : i % 2 ? .16 : .34}
        fill="none" stroke="#1f1822" strokeWidth=".24" opacity=".55"/>
      <ellipse rx=".52" ry={style === 'Curb' ? .26 : i % 2 ? .16 : .34}
        fill="none" stroke={metal} strokeWidth=".19"/>
    </g>}
  </g>)}</g>;
}

export function ChainControls({value,onChange}){
  return <fieldset><legend>Chain Pen</legend>
    <CreativeModeSelector label="Chain style" value={value.style} onChange={style => onChange({ ...value, style })}
      options={chainStyles.map(style => ({ value: style, label: style }))} />
    <CreativeModeSelector label="Chain metal" value={value.color} onChange={color => onChange({ ...value, color })}
      options={Object.entries(chainMetals).map(([label, color]) => ({ value: color, label }))} />
    <CreativeSlider label="Link size" aria-label="Link size" min={2} max={16} value={value.width}
      valueLabel={value.width + '%'} onChange={event => onChange({ ...value, width: event.target.valueAsNumber })} />
  </fieldset>;
}
