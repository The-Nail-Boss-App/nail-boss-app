import { eraseTargets } from './brushErase';
import { brushArtwork, brushReducer, createErase, createStroke, initialBrushHistory, presentLayers, readErase } from './brushHistory';

const nail = 'left-thumb';
const bounds = { x: 5, y: 10, width: 100, height: 200 };
const footprint = (width,...points) => ({width, points:points.map(([x,y])=>({x,y}))});
const line = footprint(4,[.1,.5],[.9,.5]);
const cross = footprint(6,[.5,.1],[.5,.9]);
const make = (id,shape=line,owner=nail) => createStroke(owner,{...shape,color:'#C31B86'},id);
const erase = (id,shape=cross,targets=['a']) => createErase(nail,{...shape,targets},id);
const find = (layers,shape,inside=()=>true) => eraseTargets(brushArtwork(layers)[nail] || [],shape,bounds,inside);

test('continuous swipe, disk, joins, true contact, clipping and prior mask subtraction',()=>{
  const ink=make('a');
  expect(find([ink],cross)).toEqual(['a']);
  expect(find([ink],footprint(4,[.5,.5]))).toEqual(['a']);
  expect(find([ink],footprint(4,[.5,.52]))).toEqual([]);
  expect(find([ink],footprint(4,[.5,.53]))).toEqual([]);
  expect(find([ink],cross,(x,y)=>x<20)).toEqual([]);
  expect(find([ink,erase('e')],cross)).toEqual([]);
  expect(find([ink,erase('e')],footprint(6,[.6,.5]))).toEqual(['a']);
  expect(find([ink,erase('e'),make('b')],cross)).toEqual(['b']);
  expect(find([make('a',footprint(5,[.1,.3],[.5,.6],[.8,.4]))],footprint(3,[.5,.605]))).toEqual(['a']);
});

test('references resolve only to unique, preceding, visible unlocked ink on the same nail',()=>{
  const layers=[{...make('hidden'),visible:false},{...make('locked'),locked:true},make('foreign',line,'right-index'),
    make('a'),erase('e',cross,['a','later','missing','locked','foreign','hidden']),make('later')];
  const old=JSON.stringify(layers);
  expect(find(layers,cross)).toEqual(['later']);
  expect(brushArtwork(layers)['right-index'][0].masks).toEqual([]);
  expect(find([make('a'),make('a')],cross)).toEqual([]);
  expect(find([make('a'),{...erase('e'),payload:{...erase('e').payload,version:2}}],cross)).toEqual(['a']);
  expect(JSON.stringify(layers)).toBe(old);
});

test('record limits are atomic and mixed operations retain per-nail order across undo and redo',()=>{
  expect(erase('e',cross,['a','a'])).toBeNull();
  expect(erase('e',cross,Array.from({length:257},(_,i)=>String(i)))).toBeNull();
  expect(erase('e',footprint(4,[NaN,.5]))).toBeNull();
  expect(erase('e',{...cross,points:Array(4097).fill(cross.points[0])})).toBeNull();
  const a=make('a'), e=erase('e'), b=make('b',line,'right-index');
  let state=initialBrushHistory();
  for(const layer of [a,e,b]) state=brushReducer(state,{type:'commit',nailId:layer.payload.nailId,layer});
  state=brushReducer(state,{type:'undo',nailId:nail});
  expect(presentLayers(state)).toEqual([a,b]);
  state=brushReducer(state,{type:'redo',nailId:nail});
  expect(presentLayers(state)).toEqual([a,e,b]);
  const full=initialBrushHistory(Array.from({length:256},(_,i)=>erase(String(i))));
  expect(brushReducer(full,{type:'commit',nailId:nail,layer:e})).toMatchObject({layers:full.layers,notice:expect.stringMatching(/limit/)});
  expect(readErase({...e,payload:{...e.payload,points:[null]}})).toBeNull();
});

test('Detail grazing contact survives a disjoint prior erase without selecting tangent, gap or covered ink', () => {
  const dot = make('dot', footprint(5, [.5, .5]));
  const opposite = erase('opposite', footprint(1, [.478, .5]), ['dot']);
  const covered = erase('covered', footprint(8, [.5, .5]), ['dot']);
  const angle = Math.PI / 12;
  const radial = distance => footprint(5, [
    .5 + distance * Math.cos(angle) / bounds.width,
    .5 + distance * Math.sin(angle) / bounds.height,
  ]);
  expect(find([dot], radial(4.99))).toEqual(['dot']);
  expect(find([dot, opposite], radial(4.99))).toEqual(['dot']);
  expect(find([dot, opposite], radial(5))).toEqual([]);
  expect(find([dot, opposite], radial(5.01))).toEqual([]);
  expect(find([dot, covered], radial(4.99))).toEqual([]);

  const ink = make('ink');
  const disjoint = erase('away', footprint(4, [.1, .2]), ['ink']);
  const grazing = footprint(4, [.5, .51999]);
  expect(find([ink, disjoint], grazing)).toEqual(['ink']);
  expect(find([ink, disjoint], footprint(4, [.5, .53]))).toEqual([]);
  expect(find([ink, erase('cover-line', line, ['ink'])], grazing)).toEqual([]);
});
