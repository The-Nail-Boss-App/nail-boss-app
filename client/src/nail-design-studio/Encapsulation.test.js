import { inclusions, shellApplication } from './Encapsulation';
import { brushArtwork, createStroke } from './brushHistory';

it('restores both planes from the saved shell seed and preserves the named target',()=>{
 const settings={seed:123,tint:'Teal'};
 const layer=createStroke('left-index',{points:[{x:.5,y:.5}],color:'#168E85',width:100,target:'french-tip',settings},'opal',shellApplication);
 const saved=JSON.parse(JSON.stringify(layer));
 const record=brushArtwork([saved])['left-index'][0];
 expect(record.stroke.target).toBe('french-tip');
 expect(inclusions(record.stroke.settings.seed)).toEqual(inclusions(123));
 expect(inclusions(123).filter(p=>p.depth==='deep')).toHaveLength(16);
 expect(inclusions(123).filter(p=>p.depth==='shallow')).toHaveLength(32);
});
