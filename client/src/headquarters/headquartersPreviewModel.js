// Isolated, fictional development fixtures. This is not an auth, storage,
// billing, booking or proposal API. There are deliberately no network calls.
export const DEMO_DATE = '2026-12-29';
export const DEMO_WORKSPACES = {
  meka: { name: 'Nails by Meka', greeting: 'Meka' },
  haven: { name: 'Nail Haven', greeting: 'Juan' },
  empty: { name: 'New Studio', greeting: 'Boss' },
};

export function demoDay(offset = 0) {
  const d = new Date(DEMO_DATE + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

const blank = () => ({
  designs: [], clients: [], proposals: [], bookings: [], transactions: [], activity: [],
  flow: { step: 0 }, sequence: 0,
});

export function makePreviewFixtures() {
  const fixtures = { meka: blank(), haven: blank(), empty: blank() };
  const a = fixtures.meka, b = fixtures.haven;
  const design = (id, name, offset, style) => ({ id, name, created: demoDay(offset), style, revisions: 1 });
  const client = (id, name, offset) => ({ id, name, created: demoDay(offset) });
  const proposal = (id, designId, clientId, amount, offset, status) => ({ id, designId, clientId, amount, created: demoDay(offset), status });
  const booking = (id, clientId, service, offset, status) => ({ id, clientId, service, date: demoDay(offset), created: demoDay(offset - 1), status, confirmed: status === 'Requested' ? null : demoDay(offset - 1) });
  const tx = (id, type, description, amount, offset, proposalId = null) => ({ id, type, description, amount, date: demoDay(offset), proposalId });
  const event = (id, type, text, detail, offset) => ({ id, type, text, detail, date: demoDay(offset) });
  a.clients = [client('c1','Maya · Demo',-13),client('c2','Jade · Demo',-8),client('c3','Sabrina · Demo',-5),client('c4','Nia · Demo',-4),client('c5','Avery · Demo',-2)];
  a.designs = [
    design('d1','Velvet French',-8,'Almond · Cream'),design('d2','Birthday Chrome',-6,'Coffin · Chrome'),
    design('d3','Sugar Orbit',-5,'Round · Jelly'),design('d4','Golden Hour',-4,'Almond · Glitter'),
    design('d5','Emerald Architecture',-3,'Almond · Jelly'),design('d6','Berry Glaze',-2,'Square · Cream'),
    design('d7','Pearl Winter',-1,'Stiletto · Pearl'),design('d8','Cashmere Cat Eye',0,'Coffin · Cat Eye'),
  ];
  a.proposals = [proposal('p1','d2','c1',12500,-6,'Accepted'),proposal('p2','d3','c2',9600,-5,'Accepted'),proposal('p3','d4','c3',15500,-4,'Viewed'),proposal('p4','d5','c4',18500,-3,'Sent'),proposal('p5','d6','c5',14000,-2,'Accepted'),proposal('p6','d8','c3',12000,0,'Sent')];
  a.bookings = [booking('b1','c1','Full set',-5,'Completed'),booking('b2','c2','Custom manicure',-3,'Completed'),booking('b3','c5','Full set',0,'Confirmed'),booking('b4','c4','Gel manicure',2,'Requested')];
  a.transactions = [
    tx('t1','Payment','Birthday Chrome',12500,-6,'p1'),tx('t2','Expense','Chrome and base gels',2800,-6),
    tx('t3','Payment','Sugar Orbit',9600,-4,'p2'),tx('t4','Expense','Consumables',2200,-4),
    tx('t5','Expense','Studio supplies',3000,-2),tx('t6','Payment','Berry Glaze deposit',4500,0,'p5'),
    tx('t7','Payment','Standalone manicure',8500,-1),tx('t8','Expense','New brushes',1800,0),
    tx('t9','Payment','Earlier nail service',11500,-16),
  ];
  a.activity = [event('e1','Payment','Payment recorded','Berry Glaze · $45 deposit',0),event('e2','Proposal','Proposal created','Cashmere Cat Eye · $120',0),event('e3','Design','Saved design','Cashmere Cat Eye',0),event('e4','Booking','Appointment confirmed','Avery · Demo · Full set',-1),event('e5','Design','Saved design','Pearl Winter',-1),event('e6','Expense','Expense recorded','Studio supplies · $30',-2)];
  b.clients = [client('hc1','Camila · Demo',-4),client('hc2','Isabel · Demo',-1)];
  b.designs = [design('hd1','Tropical Teal',-3,'Almond · Cream'),design('hd2','Salsa Sunset',0,'Coffin · Chrome')];
  b.proposals = [proposal('hp1','hd1','hc1',11000,-2,'Accepted'),proposal('hp2','hd2','hc2',13500,0,'Sent')];
  b.bookings = [booking('hb1','hc1','Tropical manicure',0,'Confirmed')];
  b.transactions = [tx('ht1','Payment','Tropical Teal deposit',5500,0,'hp1'),tx('ht2','Expense','Nail art supplies',1600,-1)];
  b.activity = [event('he1','Payment','Payment recorded','Tropical Teal · $55 deposit',0),event('he2','Design','Saved design','Salsa Sunset',0),event('he3','Proposal','Proposal created','Salsa Sunset · $135',0)];
  return fixtures;
}
const openStatuses = ['Sent', 'Viewed', 'Changes requested'];
const inRange = (date, days) => Boolean(date && date >= demoDay(1-days) && date <= DEMO_DATE);
export const formatMoney = cents => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:cents%100===0?0:2,maximumFractionDigits:2}).format(cents/100);
export const formatDay = date => new Date(date+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});

export function previewSummary(state, days = 7) {
  const tx = state.transactions.filter(r => inRange(r.date, days));
  const sum = type => tx.filter(r => r.type===type).reduce((a,r)=>a+r.amount,0);
  const paid = sum('Payment'), refunds = sum('Refund'), expenses = sum('Expense');
  const proposals = state.proposals.filter(r=>inRange(r.created, days));
  const bookings = state.bookings.filter(r=>inRange(r.confirmed, days)&&['Confirmed','Completed'].includes(r.status));
  return {
    receipts: paid-refunds, paid, refunds, expenses, net: paid-refunds-expenses,
    designs: new Set(state.designs.filter(r=>inRange(r.created,days)).map(r=>r.id)).size,
    clients: new Set([...proposals, ...bookings].map(r=>r.clientId)).size,
    bookings: bookings.length, open: proposals.filter(r=>openStatuses.includes(r.status)).length,
  };
}
export function previewChart(state, days) {
  const ranges = days===30 ? Array.from({length:5},(_,i)=>[demoDay(-29+i*6),demoDay(-24+i*6)]) : Array.from({length:days},(_,i)=>[demoDay(1-days+i),demoDay(1-days+i)]);
  return ranges.map(([start,end])=>{
    const tx=state.transactions.filter(r=>r.date>=start&&r.date<=end);
    return { start,end,paid:tx.filter(r=>r.type==='Payment').reduce((a,r)=>a+r.amount,0),out:tx.filter(r=>r.type!=='Payment').reduce((a,r)=>a+r.amount,0) };
  });
}
export function toCents(value) {
  const str=String(value).trim();
  if(!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(str))throw new Error('Enter an amount with no more than two decimal places.');
  const amount=Math.round(Number(str)*100);
  if(!Number.isSafeInteger(amount)||amount<=0||amount>100000000)throw new Error('Enter a positive demo amount up to $1,000,000.');
  return amount;
}
const validAmount = amount => { if(!Number.isSafeInteger(amount)||amount<=0||amount>100000000)throw new Error('Enter a valid positive amount.'); };
const required = text => { const value=String(text||'').trim(); if(!value||value.length>120)throw new Error('Enter a short, fictional name or description.'); return value; };
const find = (state, key, id) => state[key].find(r=>r.id===id);
export const recordName = (state,key,id) => find(state,key,id)?.name || '—';
export const proposalReceived=(state,proposalId)=>state.transactions.filter(r=>r.proposalId===proposalId&&r.type==='Payment').reduce((sum,r)=>sum+r.amount,0);

export function applyPreviewAction(workspaces, workspaceId, action) {
  if(!Object.prototype.hasOwnProperty.call(DEMO_WORKSPACES,workspaceId))throw new Error('Unknown demo workspace.');
  // Copy only the selected fictional workspace. Errors discard the entire snapshot.
  const state=JSON.parse(JSON.stringify(workspaces[workspaceId]));
  const nextId=()=>workspaceId+'-demo-'+(++state.sequence);
  const note=(type,text,detail)=>state.activity.unshift({id:nextId(),type,text,detail,date:DEMO_DATE});
  const addDesign=(name,style)=>{
    const row={id:nextId(),name:required(name),style:required(style||'Custom set'),created:DEMO_DATE,revisions:1};
    state.designs.push(row);note('Design','Saved design',row.name);return row;
  };
  const addClient=(name)=>{
    const row={id:nextId(),name:required(name),created:DEMO_DATE};
    state.clients.push(row);note('Client','Client added',row.name);return row;
  };
  const addProposal=(designId,clientId,amount)=>{
    if(!find(state,'designs',designId)||!find(state,'clients',clientId))throw new Error('Choose records in the selected demo workspace.');
    validAmount(amount);const row={id:nextId(),designId,clientId,amount,created:DEMO_DATE,status:'Sent'};
    state.proposals.push(row);note('Proposal','Proposal created',recordName(state,'designs',designId)+' · '+formatMoney(amount));return row;
  };
  const accept=id=>{
    const row=find(state,'proposals',id);
    if(!row||!openStatuses.includes(row.status))throw new Error('The selected proposal cannot be accepted.');
    row.status='Accepted';note('Proposal','Proposal accepted',recordName(state,'designs',row.designId)+' · '+formatMoney(row.amount)+' quote');
  };
  const addBooking=(clientId,service,date,status='Requested')=>{
    if(!find(state,'clients',clientId))throw new Error('Choose a client in this demo workspace.');
    if(!['Requested','Confirmed'].includes(status)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<DEMO_DATE||!Number.isFinite(Date.parse(date+'T12:00:00Z'))||new Date(date+'T12:00:00Z').toISOString().slice(0,10)!==date)throw new Error('Choose a valid date on or after the demo date.');
    const row={id:nextId(),clientId,service:required(service),date,created:DEMO_DATE,status,confirmed:status==='Confirmed'?DEMO_DATE:null};
    state.bookings.push(row);note('Booking',status==='Confirmed'?'Appointment confirmed':'Booking requested',row.service+' · '+recordName(state,'clients',clientId));return row;
  };
  const transaction=(type,description,amount,proposalId=null)=>{
    validAmount(amount);
    if(!['Payment','Expense','Refund'].includes(type))throw new Error('Select a transaction type.');
    if(proposalId){
      const p=find(state,'proposals',proposalId);
      if(!p||p.status!=='Accepted'||type!=='Payment'||proposalReceived(state,p.id)+amount>p.amount)throw new Error('Payment must belong to an accepted proposal and not exceed its unpaid balance.');
    }
    if(type==='Refund'){
      const received=state.transactions.reduce((sum,r)=>sum+(r.type==='Payment'?r.amount:r.type==='Refund'?-r.amount:0),0);
      if(amount>received)throw new Error('Refund exceeds recorded receipts.');
    }
    state.transactions.push({id:nextId(),type,description:required(description),amount,date:DEMO_DATE,proposalId});
    note(type,type+' recorded',description+' · '+formatMoney(amount));
  };
  switch(action.type){
    case 'design':addDesign(action.name,action.style);break;
    case 'client':addClient(action.name);break;
    case 'proposal':addProposal(action.designId,action.clientId,action.amount);break;
    case 'accept':accept(action.id);break;
    case 'booking':addBooking(action.clientId,action.service,action.date,action.status);break;
    case 'confirm': {
      const row=find(state,'bookings',action.id);if(!row||row.status!=='Requested')throw new Error('This booking cannot be confirmed.');
      row.status='Confirmed';row.confirmed=DEMO_DATE;note('Booking','Appointment confirmed',row.service);break;
    }
    case 'transaction':transaction(action.kind,action.description,action.amount,action.proposalId);break;
    case 'revision': {
      const row=find(state,'designs',action.id);if(!row)throw new Error('Design is not in this demo workspace.');
      row.revisions++;note('Design','Saved design revision',row.name+' · revision '+row.revisions);break;
    }
    case 'flow': {
      const f=state.flow;
      if(f.step===5){state.flow={step:0};break;}
      if(f.step===0){f.designId=addDesign('Midnight Bloom · Demo '+(state.designs.length+1),'Almond · Chrome').id;}
      else if(f.step===1){const c=state.clients[0]||addClient('Sample Client · Demo');f.clientId=c.id;f.proposalId=addProposal(f.designId,c.id,15000).id;}
      else if(f.step===2){if(find(state,'proposals',f.proposalId)?.status!=='Accepted')accept(f.proposalId);}
      else if(f.step===3){f.bookingId=addBooking(f.clientId,'Midnight Bloom full set',demoDay(1),'Confirmed').id;}
      else if(f.step===4){const p=find(state,'proposals',f.proposalId);const remaining=p.amount-proposalReceived(state,p.id);if(remaining>0)transaction('Payment','Midnight Bloom · settlement',remaining,p.id);}
      f.step++;break;
    }
    default:throw new Error('Unsupported demo action.');
  }
  return {...workspaces,[workspaceId]:state};
}

export function previewPricing({materials,minutes,rate,overhead,markup}) {
  const values=[materials,minutes,rate,overhead,markup].map(Number);
  if(values.some(v=>!Number.isFinite(v)||v<0)||values[4]>500)return null;
  const [m,min,r,o,mark]=values;
  const cost=Math.round((m+min/60*r+o)*100), price=Math.round(cost*(1+mark/100));
  return Number.isSafeInteger(price)?{cost,price,markup:price-cost}:null;
}
