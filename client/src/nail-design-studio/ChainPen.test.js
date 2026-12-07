import { chainLinks } from './ChainPen';
const bounds={x:0,y:0,width:100,height:100};
it('maintains pitch across sparse or dense samples and changes tangent on the turn',()=>{
 const sparse=[{x:0,y:0},{x:.4,y:0},{x:.4,y:.4}];
 const dense=[sparse[0],{x:.1,y:0},{x:.15,y:0},sparse[1],{x:.4,y:.05},sparse[2]];
 const a=chainLinks(sparse,bounds,8),b=chainLinks(dense,bounds,8);
 expect(b).toEqual(a);
 expect(a).toHaveLength(11);
 expect(a[3].angle).toBe(0);
 expect(a[7].angle).toBe(90);
});
