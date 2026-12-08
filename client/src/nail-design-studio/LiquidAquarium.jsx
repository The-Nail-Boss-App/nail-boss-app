import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { FeaturedInsertArtwork, featuredInserts, FeaturedPearlPaint, GelChamber, inclusionMaterials, InclusionPiece, inclusions, validShellTint } from './Encapsulation';

export const AquariumPreview = createContext(null);
const particleCount = 32;
const aquariumStarGlitter = 'Star glitter';
const insertNames = featuredInserts.map(insert => insert.name);
export const extraAquariumMaterials = [aquariumStarGlitter, ...insertNames];
const defaultAquariumMaterials = [aquariumStarGlitter, 'Gold foil'];
const aquariumMaterials = new Set([...extraAquariumMaterials, ...inclusionMaterials]);
export const readAquariumMaterials = value => value === undefined ? defaultAquariumMaterials : value ? value.split('|') : [];
function validMaterials(value) {
  if (value === undefined) return true;
  if (typeof value !== 'string') return false;
  const types = readAquariumMaterials(value);
  return new Set(types).size === types.length && types.every(type => aquariumMaterials.has(type));
}
const validArrangement = value => typeof value === 'string' && /^[a-f0-9]{128}$/.test(value);
export const aquariumApplication = {
  kind:'anitaset.liquid-aquarium', version:1, name:'Liquid Aquarium', maxWidth:100, maxTrackWidth:100,
  settingsStringLimits: { materials: [...aquariumMaterials].join('|').length },
  validSettings:s=>Number.isInteger(s.seed) && s.seed>=0 && s.seed<=0xffffffff &&
    validShellTint(s.tint) && Number.isFinite(s.tilt) && Math.abs(s.tilt)<=55 && validArrangement(s.arrangement) && validMaterials(s.materials),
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

function StarGlitter({ index }) {
  return <path d="M0-1 .25-.32 .95-.3 .4.14 .6.86 0 .45 -.6.86 -.4.14 -.95-.3 -.25-.32Z"
    fill={index % 2 ? '#b8fbef' : '#eed1ff'} stroke="#fff6cd" strokeWidth=".12" />;
}

export function AquariumArtwork({track,bounds,layerId}){
  const preview=useContext(AquariumPreview);
  const pearlPaint = useId();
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
  const arrangement = active ? frame : settings.arrangement;
  const positions = decodeArrangement(arrangement);
  const pieces = inclusions(settings.seed);
  const materials = readAquariumMaterials(settings.materials);
  // Always keep the original star and foil mix when reopening earlier designs.
  const originalMix = settings.materials === undefined;
  const count = materials.length ? Math.max(positions.length, materials.length) : 0;
  return <GelChamber tint={settings.tint} bounds={bounds}>
    {materials.includes('Pearl bead') && <FeaturedPearlPaint id={pearlPaint} />}
    <g data-aquarium-arrangement={arrangement}>
      {Array.from({ length: count }, (_, index) => {
        // A crowded fill can share a particle trail so every selected piece is visible.
        const particleIndex = index % positions.length;
        const position = positions[particleIndex];
        const offset = index >= positions.length ? bounds.width * .025 : 0;
        const type = originalMix ? (index % 5 === 0 ? aquariumStarGlitter : 'Gold foil') : materials[index % materials.length];
        const isStar = type === aquariumStarGlitter;
        const size = originalMix ? (isStar ? .048 : .018) : isStar ? .039 : .021 + pieces[index].hue * .014;
        const rotation = pieces[index].turn + (position.x - .5) * (isStar ? 245 : 105);
        return <g key={index} data-aquarium-inclusion={type}
          transform={`translate(${position.x * bounds.width + offset} ${position.y * bounds.height - offset}) rotate(${rotation}) scale(${bounds.width * size})`}>
          {isStar ? <StarGlitter index={index} /> : originalMix ?
            <path d="M-.8-.5 .3-.75 .95.05 .2.76 -.78.4Z" fill={index % 2 ? '#ffe398' : '#ce9b45'} /> :
            insertNames.includes(type) ? <g transform="scale(20)">
              <FeaturedInsertArtwork name={type} pearlPaint={pearlPaint} />
            </g> : <InclusionPiece type={type} hue={pieces[index].hue} />}
        </g>;
      })}
    </g>
  </GelChamber>;
}
