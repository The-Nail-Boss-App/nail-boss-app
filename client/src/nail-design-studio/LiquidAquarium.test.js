import { aquariumApplication, decodeArrangement, encodeArrangement, fillChamber, settleTargets } from './LiquidAquarium';
import { createStroke, brushArtwork } from './brushHistory';
it('settles along the lower edge and restores the exact paused particles',()=>{
 const contains=(x,y)=> x>=0 && x<=1 && y>=0 && y<=1;
 const original=fillChamber(487,contains);
 const points=decodeArrangement(original);
 const targets=settleTargets(points,0,2,contains);
 expect(targets.every((p,i)=>p.y>=points[i].y && p.y<=1)).toBe(true);
 const arrangement=encodeArrangement(targets);
 expect(arrangement).not.toBe(original);
 const layer=createStroke('left-thumb',{color:'#168E85',width:100,points:[{x:.5,y:.5}],settings:{seed:487,tilt:0,tint:'Clear',arrangement}},'chamber',aquariumApplication);
 const current=brushArtwork(JSON.parse(JSON.stringify([layer])))['left-thumb'][0].stroke;
 expect(current.settings.arrangement).toBe(arrangement);
 expect(encodeArrangement(decodeArrangement(arrangement))).toBe(arrangement);
});
