import {makePreviewFixtures,previewSummary,previewChart,applyPreviewAction,toCents,previewPricing,DEMO_DATE,demoDay} from './headquartersPreviewModel';

test('summary and chart are derived from fictional records, not fixed card values',()=>{
  const w=makePreviewFixtures();
  expect(previewSummary(w.meka)).toEqual({receipts:35100,paid:35100,refunds:0,expenses:9800,net:25300,designs:7,clients:5,bookings:3,open:3});
  expect(previewSummary(w.meka,30).receipts).toBe(46600);
  expect(previewSummary(w.meka,1).receipts).toBe(4500);
  expect(previewChart(w.meka,7).reduce((sum,b)=>sum+b.paid,0)).toBe(35100);
  expect(previewSummary(w.empty)).toEqual({receipts:0,paid:0,refunds:0,expenses:0,net:0,designs:0,clients:0,bookings:0,open:0});
});

test('five-step design -> quote -> acceptance -> booking -> payment; quote is not receipts',()=>{
  let w=makePreviewFixtures();
  const original=JSON.stringify(w);
  const step=()=>{w=applyPreviewAction(w,'meka',{type:'flow'});return previewSummary(w.meka);};
  expect(step().designs).toBe(8);
  expect(step()).toMatchObject({open:4,receipts:35100});
  expect(step()).toMatchObject({open:3,receipts:35100});
  expect(step()).toMatchObject({bookings:4,receipts:35100});
  expect(step()).toMatchObject({receipts:50100,net:40300});
  expect(w.meka.flow.step).toBe(5);
  expect(JSON.stringify(makePreviewFixtures())).toBe(original);
  expect(previewSummary(w.haven)).toMatchObject({receipts:5500,designs:2,open:1});
  w=applyPreviewAction(w,'meka',{type:'flow'});
  expect(w.meka.flow.step).toBe(0);
  expect(previewSummary(w.meka).receipts).toBe(50100);
});

test('rejects foreign IDs, invalid workspace, stale quote payment above balance, invalid amount and date without mutating records',()=>{
  const w=makePreviewFixtures(),before=JSON.stringify(w);
  expect(()=>applyPreviewAction(w,'haven',{type:'proposal',clientId:'c1',designId:'d1',amount:5000})).toThrow('selected demo workspace');
  expect(()=>applyPreviewAction(w,'unknown',{type:'flow'})).toThrow('Unknown demo workspace');
  expect(()=>applyPreviewAction(w,'meka',{type:'transaction',kind:'Payment',description:'Extra',amount:10000,proposalId:'p1'})).toThrow('unpaid balance');
  expect(()=>applyPreviewAction(w,'meka',{type:'transaction',kind:'Payment',description:'Extra',amount:10000,proposalId:'p3'})).toThrow('accepted proposal');
  expect(()=>applyPreviewAction(w,'meka',{type:'transaction',kind:'Payment',description:'Invalid',amount:1.1})).toThrow('positive amount');
  expect(()=>applyPreviewAction(w,'meka',{type:'booking',clientId:'c1',service:'Test',date:'2027-02-30'})).toThrow('valid date');
  expect(JSON.stringify(w)).toBe(before);
});
test('revisions are not additional designs; expenses and refunds update net, clients alone do not count as active',()=>{
  let w=makePreviewFixtures();
  w=applyPreviewAction(w,'meka',{type:'revision',id:'d8'});
  expect(previewSummary(w.meka).designs).toBe(7);
  expect(w.meka.designs.find(r=>r.id==='d8').revisions).toBe(2);
  w=applyPreviewAction(w,'meka',{type:'transaction',kind:'Expense',description:'Demo supplies',amount:2000});
  expect(previewSummary(w.meka)).toMatchObject({receipts:35100,expenses:11800,net:23300});
  w=applyPreviewAction(w,'meka',{type:'transaction',kind:'Refund',description:'Demo refund',amount:500});
  expect(previewSummary(w.meka)).toMatchObject({receipts:34600,refunds:500,net:22800});
  w=applyPreviewAction(w,'meka',{type:'client',name:'Fictional Client'});
  expect(previewSummary(w.meka).clients).toBe(5);
});
test('new workspace can finish a full sample with a generated fictional client',()=>{
  let w=makePreviewFixtures();
  for(let i=0;i<5;i++)w=applyPreviewAction(w,'empty',{type:'flow'});
  expect(previewSummary(w.empty)).toMatchObject({receipts:15000,net:15000,designs:1,clients:1,bookings:1,open:0});
  expect(previewSummary(w.meka).receipts).toBe(35100);
});
test('money uses integer cents, price calculator uses explicit markup and date range is fixed',()=>{
  expect(toCents('150.25')).toBe(15025);expect(()=>toCents('2.555')).toThrow();
  expect(previewPricing({materials:12,minutes:90,rate:45,overhead:9,markup:25})).toEqual({cost:8850,price:11063,markup:2213});
  expect(previewPricing({materials:12,minutes:120,rate:45,overhead:9,markup:25}).price).toBe(13875);
  expect(previewPricing({materials:-1,minutes:90,rate:45,overhead:9,markup:25})).toBeNull();
  expect(DEMO_DATE).toBe('2026-12-29');expect(demoDay(1)).toBe('2026-12-30');
});
