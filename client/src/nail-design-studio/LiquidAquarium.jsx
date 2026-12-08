import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { GelChamber, inclusions, validShellTint } from './Encapsulation';

export const AquariumPreview = createContext(null);
const particleCount = 32;
const validArrangement = value => typeof value === 'string' && /^[a-f0-9]{128}$/.test(value);
export const aquariumApplication = {
  kind:'anitaset.liquid-aquarium', version:1, name:'Liquid Aquarium', maxWidth:100, maxTrackWidth:100,
  validSettings:s=>Number.isInteger(s.seed) && s.seed>=0 && s.seed<=0xffffffff &&
    validShellTint(s.tint) && Number.isFinite(s.tilt) && Math.abs(s.tilt)<=55 && validArrangement(s.arrangement),
  tracks:stroke=>[{...stroke,aquarium:true}],
};

export const encodeArrangement = points => points.map(({x,y})=>[x,y].map(v=>
  Math.round(Math.max(0,Math.min(1,v))*255).toString(16).padStart(2,'0')).join('')).join('');
export const decodeArrangement = code => Array.from({length:particleCount},(_,i)=>({
  x:parseInt(code.slice(4*i,4*i+2),16)/255, y:parseInt(code.slice(4*i+2,4*i+4),16)/255,
}));

// Work in nail coordinates, independently of desktop zoom or Preview layout.
export function chamberContains(surface,tip){
  const ctx=document.createElement('canvas').getContext('2d');
  const outline=new Path2D(surface.path),region=tip && new Path2D(tip.path);
  const b=surface.bounds;
  return (x,y)=>{
    const xx=b.x+x*b.width, yy=b.y+y*b.height;
    return ctx.isPointInPath(outline,xx,yy) && (!region || ctx.isPointInPath(region,xx,yy));
  };
}

export function fillChamber(seed,contains){
  const pieces=[];
  for(let batch=0;batch<80 && pieces.length<particleCount;batch++){
    for(const p of inclusions((seed+batch)>>>0)){
      if(contains(p.x,p.y))pieces.push(p);
      if(pieces.length===particleCount)break;
    }
  }
  return pieces.length===particleCount?encodeArrangement(pieces):null;
}

// Trace each particle along gravity to its own support point. A small fixed
// clearance leaves visible layers of glitter above the lower shell edge.
export function settleTargets(points,tilt,aspect,contains){
  const angle=tilt*Math.PI/180,dx=Math.sin(angle)*.006,dy=Math.cos(angle)*.006/aspect;
  const turns = [0, .66, -.66, 1.26, -1.26];
  const steps = turns.map(turn => ({
    x: Math.sin(angle + turn) * .006,
    y: Math.cos(angle + turn) * .006 / aspect,
  }));
  return points.map((p, i) => {
    let { x, y } = p;
    const clearance = .018 + (i % 5) * .005;
    for (let j = 0; j < 1800; j++) {
      const step = steps.find(step => {
        const nx = x + step.x;
        const ny = y + step.y;
        return contains(nx, ny) && contains(nx + dx * clearance / .006, ny + dy * clearance / .006);
      });
      if (!step) break;
      x += step.x;
      y += step.y;
    }
    return { x, y };
  });
}

// A fill keeps its own flow rate across tilts and reopens. Copied fills have
// different layer IDs, so identical glitter arrangements can still drift apart.
function fillFlowRate(layerId, seed) {
  let hash = 2166136261;
  for (const character of `${seed}/${layerId}`) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  }
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  return .62 + ((hash ^ (hash >>> 16)) >>> 0) / 0xffffffff * .76;
}

export function AquariumArtwork({track,bounds,layerId}){
  const preview=useContext(AquariumPreview);
  const contains = preview?.chambers.get(layerId);
  const active = Boolean(contains && preview.playing);
  const angle=active?preview.angle:0;
  const {settings}=track;
  const [frame,setFrame]=useState(settings.arrangement);
  const current=useRef(null);
  const snapshot=preview?.snapshot;
  useEffect(()=>{
    if(!active){current.current=null;return undefined;}
    const moving=current.current || decodeArrangement(settings.arrangement);
    current.current=moving;
    const targets=settleTargets(moving,angle,bounds.height/bounds.width,contains);
    const flowRate = fillFlowRate(layerId, settings.seed);
    let id,last=performance.now();
    const animate=now=>{
      const elapsed=Math.min(.06,(now-last)/1000);last=now;
      let settled=true;
      moving.forEach((p,i)=>{
        const target = targets[i];
        const particleRate = i % 5 === 0 ? 2.05 + (i % 3) * .26 : .68 + (i % 6) * .13;
        const rate = 1 - Math.exp(-elapsed * flowRate * particleRate);
        p.x+=(target.x-p.x)*rate;p.y+=(target.y-p.y)*rate;
        if(Math.hypot(target.x-p.x,target.y-p.y)>.001)settled=false;
      });
      const value=encodeArrangement(moving);
      snapshot.current.set(layerId, value);
      setFrame(value);
      if(!settled)id=requestAnimationFrame(animate);
    };
    id=requestAnimationFrame(animate);
    return ()=>cancelAnimationFrame(id);
  },[active, angle, contains, bounds.height, bounds.width, settings.arrangement, settings.seed, snapshot, layerId]);
  const positions=decodeArrangement(active?frame:settings.arrangement);
  const pieces=inclusions(settings.seed);
  return <GelChamber tint={settings.tint} bounds={bounds}>
    <g data-aquarium-arrangement={active?frame:settings.arrangement}>
      {positions.map((p,i)=><g key={i} transform={`translate(${p.x*bounds.width} ${p.y*bounds.height}) rotate(${pieces[i].turn + (p.x - .5) * (i % 5 === 0 ? 245 : 105)}) scale(${bounds.width*(i%5===0?.048:.018)})`}>
        {i%5===0?<path d="M0-1 .25-.32 .95-.3 .4.14 .6.86 0 .45 -.6.86 -.4.14 -.95-.3 -.25-.32Z" fill={i%2?'#b8fbef':'#eed1ff'} stroke="#fff6cd" strokeWidth=".12"/>:
          <path d="M-.8-.5 .3-.75 .95.05 .2.76 -.78.4Z" fill={i%2?'#ffe398':'#ce9b45'}/>}
      </g>)}
    </g>
  </GelChamber>;
}
