import { useId, useRef } from 'react';

export const gelAsset = { id: 'molded-gel-v1', name: 'Molding Gel', tool: '3d-objects', size: .52 };
const count = 48;
export const bead = () => Array(count).fill(21);
export const validGel = gel => /^#[0-9a-f]{6}$/i.test(gel?.color) && Array.isArray(gel.radii) &&
  gel.radii.length === count && gel.radii.every(r => Number.isFinite(r) && r >= 3 && r <= 65);

export function sculpt(radii, start, end, mode) {
  return radii.map((radius, i) => {
    const angle = 2 * Math.PI * i / count;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const distance = Math.hypot(start.x - radius * dx, start.y - radius * dy);
    const influence = Math.exp(-distance * distance / 280);
    const displacement = (end.x - start.x) * dx + (end.y - start.y) * dy;
    const amount = Math.min(1, Math.hypot(end.x-start.x, end.y-start.y) / 4);
    const average = (radii[(i+count-2)%count] + radii[(i+2)%count]) / 2;
    const change = mode === 'Smooth' ? (average-radius)*amount :
      mode === 'Pinch edge' ? -3.5*amount : displacement;
    return Math.max(3, Math.min(65, radius + influence * change));
  });
}

export function GelSurface({ gel }) {
  const id = useId();
  if (!validGel(gel)) return null;
  const points = gel.radii.map((r,i) => [r*Math.cos(i*2*Math.PI/count), r*Math.sin(i*2*Math.PI/count)]);
  return <g data-molded-gel=""><defs><radialGradient id={id} cx=".33" cy=".23" r=".76">
    <stop stopColor="#fff" stopOpacity=".72"/><stop offset=".3" stopColor="#fff" stopOpacity=".18"/>
    <stop offset=".62" stopColor="#000" stopOpacity=".02"/><stop offset="1" stopColor="#251021" stopOpacity=".54"/>
  </radialGradient></defs><polygon points={points.join(' ')} fill={gel.color}/>
    <polygon points={points.join(' ')} fill={'url(#'+id+')'}/></g>;
}

export function SculptSurface({ bounds, path, clip, draft, setDraft, mode, color }) {
  const owner = useRef(null);
  const scale = bounds.width * gelAsset.size / 84;
  const position = e => new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM().inverse());
  const center = draft && { x: bounds.x + bounds.width*draft.x, y: bounds.y + bounds.height*draft.y };
  const local = point => ({ x:(point.x-center.x)/scale, y:(point.y-center.y)/scale });
  return <g clipPath={'url(#'+clip+')'}>
    {draft && <g transform={`translate(${center.x} ${center.y}) scale(${scale})`}><GelSurface gel={draft}/></g>}
    <path data-sculpt-surface="" d={path} fill="transparent" style={{touchAction:'none'}} onClick={e=>e.stopPropagation()}
      onPointerDown={e=>{
        if(e.button!==0 || owner.current || e.shiftKey) return;
        e.stopPropagation();const pt=position(e);
        if(!draft){ setDraft({color,radii:bead(),x:(pt.x-bounds.x)/bounds.width,y:(pt.y-bounds.y)/bounds.height}); return; }
        owner.current={id:e.pointerId,last:local(pt),original:draft}; e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e=>{
        const drag=owner.current;if(!drag || drag.id!==e.pointerId)return;
        const next=local(position(e)),prev=drag.last;drag.last=next;
        setDraft(value=>({...value,radii:sculpt(value.radii,prev,next,mode)}));
      }}
      onPointerUp={e=>{if(owner.current?.id===e.pointerId)owner.current=null;}}
      onLostPointerCapture={e=>{if(owner.current?.id===e.pointerId){setDraft(owner.current.original);owner.current=null;}}}/>
  </g>;
}
