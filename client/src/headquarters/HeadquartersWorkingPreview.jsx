import React, { useMemo, useRef, useState } from 'react';
import {
  DEMO_DATE, DEMO_WORKSPACES, makePreviewFixtures, demoDay, previewSummary, previewChart,
  formatMoney, formatDay, toCents, recordName, proposalReceived, applyPreviewAction, previewPricing,
} from './headquartersPreviewModel';
import './headquartersWorkingPreview.css';

const METRICS = [
  ['receipts','Revenue received','Net payments recorded','finance','pink',true],
  ['net','Recorded net','Receipts less recorded expenses','finance','gold',true],
  ['designs','Saved designs','Unique designs saved in period','designs','violet',false],
  ['clients','Active clients','Proposal or confirmed booking activity','clients','teal',false],
  ['bookings','Confirmed bookings','Confirmed in reporting period','bookings','violet',false],
  ['open','Open proposals','Sent, viewed or changes requested','proposals','pink',false],
];
const STEPS=['Save design','Create proposal','Accept proposal','Confirm booking','Record payment'];
const STEP_BUTTON=['Save sample design','Create $150 proposal','Mark proposal accepted','Confirm booking','Record $150 payment','Start another sample'];
const TABS=[['designs','Designs'],['proposals','Proposals'],['clients','Clients'],['bookings','Bookings'],['finance','Transactions'],['activity','Activity']];
const CREATE={designs:'design',proposals:'proposal',clients:'client',bookings:'booking',finance:'transaction',activity:'sources'};
const HEADERS={designs:['Design','Style','Saved','Revisions','Action'],proposals:['Design / Client','Issued','Quote','Status','Action'],clients:['Client','Added'],bookings:['Service / Client','Scheduled','Confirmed','Status','Action'],finance:['Transaction','Date','Amount','Type'],activity:['Activity','Detail','Date']};
function Status({children}){return <span className={'hqp-tag '+(['Accepted','Confirmed','Completed','Payment'].includes(children)?'hqp-tag-good':'')}>{children}</span>;}
function Field({label,name,type='text',defaultValue='',...rest}){return <label className="hqp-field">{label}<input name={name} type={type} defaultValue={defaultValue} required {...rest}/></label>;}
function SelectField({label,name,options}){return <label className="hqp-field">{label}<select name={name} required>{options.map(([value,text])=><option key={value} value={value}>{text}</option>)}</select></label>;}
function PricingTool(){
  const [values,setValues]=useState({materials:'12',minutes:'90',rate:'45',overhead:'9',markup:'25'});
  const result=previewPricing(values);
  return <><p>Estimate a price from fictional inputs. No proposal or payment will be created.</p>{[['materials','Materials ($)'],['minutes','Labor minutes'],['rate','Hourly labor rate ($)'],['overhead','Overhead / fees ($)'],['markup','Target profit markup (%)']].map(([key,label])=><label className="hqp-field" key={key}>{label}<input type="number" min="0" step={key==='minutes'||key==='markup'?'1':'.01'} value={values[key]} onChange={e=>setValues(v=>({...v,[key]:e.target.value}))}/></label>)}<div aria-live="polite" className="hqp-callout">{result?<><div>Cost: {formatMoney(result.cost)}</div><div>Markup: {formatMoney(result.markup)}</div><strong>Suggested price: {formatMoney(result.price)}</strong><small>Estimate only. Markup is not margin; taxes and percentage-based fees are not separately included.</small></>: 'Enter valid amounts and a markup from 0 to 500%.'}</div></>;
}
function Modal({title,onClose,children}){
  const ref=useRef(null);
  React.useEffect(()=>{const modal=ref.current;modal.showModal();return()=>{if(modal.open)modal.close();};},[]);
  return <dialog ref={ref} className="hqp-modal" aria-labelledby="hqp-dialog-title" onCancel={e=>{e.preventDefault();onClose();}}><div className="hqp-panelhead"><h2 id="hqp-dialog-title">{title}</h2><button type="button" className="hqp-button" onClick={onClose} aria-label="Close preview dialog">✕</button></div>{children}</dialog>;
}
export default function HeadquartersWorkingPreview({onClose}){
  const [workspaces,setWorkspaces]=useState(makePreviewFixtures);
  const [scope,setScope]=useState('meka');
  const [days,setDays]=useState(7);
  const [tab,setTab]=useState('designs');
  const [search,setSearch]=useState('');
  const [modal,setModal]=useState(null);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const recordsRef=useRef(null);
  const state=workspaces[scope], summary=previewSummary(state,days);
  const chart=previewChart(state,days), max=Math.max(1000,Math.ceil(Math.max(0,...chart.flatMap(r=>[r.paid,r.out]))/3000)*3000);
  const name=(id,key)=>recordName(state,key,id);
  const changeTab=(value,scroll=false)=>{setTab(value);setSearch('');if(scroll)recordsRef.current?.scrollIntoView({block:'start',behavior:'smooth'});};
  const open=(kind,proposalId)=>{setError('');setModal({kind,proposalId});};
  const close=()=>{setError('');setModal(null);};
  function act(action,message,nextTab){
    // A single atomic local transition; nothing is written to a service or browser storage.
    try {
      const updated=applyPreviewAction(workspaces,scope,action);
      setWorkspaces(updated);setError('');setNotice(message);
      if(nextTab)changeTab(nextTab);return true;
    } catch(e){setError(e.message);setNotice(e.message);return false;}
  }
  const rows=useMemo(()=>{
    const list=tab==='finance'?state.transactions:state[tab];
    return [...list].sort((a,b)=>(b.date||b.created).localeCompare(a.date||a.created)).filter(r=>JSON.stringify({...r,clientName:r.clientId?recordName(state,'clients',r.clientId):'',designName:r.designId?recordName(state,'designs',r.designId):''}).toLowerCase().includes(search.toLowerCase()));
  },[state,tab,search]);
  function createForm(e){
    e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget));
    try {
      let action={type:modal.kind,...data},nextTab=modal.kind+'s';
      if(modal.kind==='proposal')action.amount=toCents(data.amount);
      if(modal.kind==='transaction'){action.amount=toCents(data.amount);action.kind=modal.proposalId?'Payment':data.kind;action.proposalId=modal.proposalId;nextTab='finance';}
      if(act(action,modal.kind==='proposal'?'Quote recorded; revenue is unchanged.':'Fictional record updated.',nextTab))close();
    }catch(e){setError(e.message);}
  }
  const renderRow=r=>{
    if(tab==='designs')return <tr key={r.id}><td><strong>{r.name}</strong></td><td>{r.style}</td><td>{formatDay(r.created)}</td><td>{r.revisions}</td><td><button className="hqp-button hqp-small" onClick={()=>act({type:'revision',id:r.id},'Revision saved; unique design count is unchanged.')}>Save revision</button></td></tr>;
    if(tab==='proposals'){const received=proposalReceived(state,r.id);return <tr key={r.id}><td><strong>{name(r.designId,'designs')}</strong><small>{name(r.clientId,'clients')}</small></td><td>{formatDay(r.created)}</td><td>{formatMoney(r.amount)}</td><td><Status>{r.status}</Status>{received>0&&<small>Received {formatMoney(received)}</small>}</td><td>{['Sent','Viewed','Changes requested'].includes(r.status)?<button className="hqp-button hqp-small" onClick={()=>act({type:'accept',id:r.id},'Proposal accepted; receipts are unchanged.')}>Accept</button>:r.status==='Accepted'&&received<r.amount?<button className="hqp-button hqp-small" onClick={()=>open('transaction',r.id)}>Record payment</button>:'—'}</td></tr>;}
    if(tab==='clients')return <tr key={r.id}><td><strong>{r.name}</strong></td><td>{formatDay(r.created)}</td></tr>;
    if(tab==='bookings')return <tr key={r.id}><td><strong>{r.service}</strong><small>{name(r.clientId,'clients')}</small></td><td>{formatDay(r.date)}</td><td>{r.confirmed?formatDay(r.confirmed):'—'}</td><td><Status>{r.status}</Status></td><td>{r.status==='Requested'?<button className="hqp-button hqp-small" onClick={()=>act({type:'confirm',id:r.id},'Booking confirmed.')}>Confirm</button>:'—'}</td></tr>;
    if(tab==='finance')return <tr key={r.id}><td><strong>{r.description}</strong></td><td>{formatDay(r.date)}</td><td>{r.type==='Payment'?'+':'−'}{formatMoney(r.amount)}</td><td><Status>{r.type}</Status></td></tr>;
    return <tr key={r.id}><td><strong>{r.text}</strong></td><td>{r.detail}</td><td>{formatDay(r.date)}</td></tr>;
  };
  const formUnavailable=(modal?.kind==='proposal'&&(!state.designs.length||!state.clients.length))||(modal?.kind==='booking'&&!state.clients.length);
  const titles={design:'Save a fictional design',client:'Add a fictional client',proposal:'Create a fictional proposal',booking:'Create a fictional booking',transaction:'Record a fictional transaction',sources:'Data sources',anita:'Anita™ — Your Virtual Business Assistant',price:'Anita™ · Price my work',reset:'Reset the fictional records?'};
  const formKinds=['design','client','proposal','booking','transaction'];
  const linked=modal?.proposalId?state.proposals.find(p=>p.id===modal.proposalId):null;
  return <main className="hqp" data-testid="headquarters-working-preview" aria-labelledby="hqp-title">
    <div className="hqp-top"><button className="hqp-button hqp-clear" onClick={onClose}>← Back to Headquarters</button><div className="hqp-top-right"><span className="hqp-demo">● Fictional workspace data</span><label>Workspace <select aria-label="Demo workspace" value={scope} onChange={e=>{setScope(e.target.value);setSearch('');close();setNotice('Switched fictional workspace.');}}>{Object.entries(DEMO_WORKSPACES).map(([id,w])=><option key={id} value={id}>{w.name} · Demo</option>)}</select></label><button className="hqp-button hqp-small" onClick={()=>open('reset')}>Reset demo</button></div></div>
    <header className="hqp-hero"><div><p className="hqp-kicker">Your business headquarters</p><h1 id="hqp-title">Welcome back, <em>{DEMO_WORKSPACES[scope].greeting}.</em></h1><p>Where nail artistry and business meets.</p><small>Dec 29, 2026 · Isolated working preview</small></div><div className="hqp-actions"><button className="hqp-button hqp-primary" onClick={()=>open('design')}>＋ New demo design</button><button className="hqp-button" onClick={()=>open('proposal')}>New demo proposal</button><button className="hqp-button" onClick={()=>open('booking')}>New demo booking</button></div></header>
    <div className="hqp-line"><div><h2>Business snapshot</h2><small>{formatDay(demoDay(1-days))} – {formatDay(DEMO_DATE)} · from demo records</small></div><div className="hqp-period" aria-label="Reporting period">{[[1,'Today'],[7,'7 days'],[30,'30 days']].map(([value,text])=><button key={value} aria-pressed={days===value} onClick={()=>setDays(value)}>{text}</button>)}</div></div>
    <section className="hqp-metrics" aria-label="Business snapshot metrics">{METRICS.map(([key,title,note,room,tone,money])=><button key={key} className={'hqp-metric hqp-'+tone} onClick={()=>changeTab(room,true)} aria-label={title+': '+(money?formatMoney(summary[key]):summary[key])+'; view records'}><span>{title}</span><strong data-testid={'hqp-metric-'+key}>{money?formatMoney(summary[key]):summary[key]}</strong><small>{note}</small><em>View records ›</em></button>)}</section>
    <div className="hqp-two">
      <section className="hqp-panel"><div className="hqp-panelhead"><div><h2>Money in &amp; money out</h2><small>Recorded transactions only</small></div><div className="hqp-legend"><span>● Receipts</span><span>● Expenses + refunds</span></div></div>
        <div className="hqp-money-summary">{[['Gross receipts',summary.paid],['Recorded expenses',summary.expenses],['Refunds',summary.refunds]].map(([label,value])=><div key={label}><small>{label}</small><strong>{formatMoney(value)}</strong></div>)}</div>
        <div className="hqp-chart" role="img" aria-label={chart.map(r=>formatDay(r.start)+': receipts '+formatMoney(r.paid)+', outflow '+formatMoney(r.out)).join('; ')}><div className="hqp-axis">{[max,Math.round(max*2/3),Math.round(max/3),0].map((v,i)=><span key={i}>{formatMoney(v)}</span>)}</div><div className="hqp-bars">{chart.map(r=><div className="hqp-group" key={r.start}><div className="hqp-pair"><div className="hqp-bar" style={{height:(r.paid/max*100)+'%'}} title={formatMoney(r.paid)+' receipts'}/><div className="hqp-bar hqp-out" style={{height:(r.out/max*100)+'%'}} title={formatMoney(r.out)+' expenses and refunds'}/></div><small>{formatDay(r.start)}</small></div>)}</div></div>
        <p className="hqp-note">Quotes are not revenue. Recorded net is not accounting profit.</p>
      </section>
      <div><section className="hqp-panel"><div className="hqp-panelhead"><div><h2>Recent activity</h2><small>From this workspace's records</small></div><button className="hqp-button hqp-small" onClick={()=>changeTab('activity',true)}>All activity ›</button></div>{state.activity.length?state.activity.slice(0,4).map(r=><div className="hqp-event" key={r.id}><span className="hqp-event-icon" aria-hidden="true">{({Design:'✧',Proposal:'▤',Booking:'▦',Payment:'$',Expense:'↘',Client:'♙',Refund:'↩'})[r.type]||'·'}</span><div><strong>{r.text}</strong><small>{r.detail}</small></div><small>{formatDay(r.date)}</small></div>):<p>No recorded activity yet.</p>}</section>
        <section className="hqp-anita"><div className="hqp-anita-icon" aria-hidden="true">A</div><div><h2>Anita™</h2><p>{summary.open?('You have '+summary.open+' open proposal'+(summary.open===1?'':'s')+' in this period. Review the status before recording payments.'):summary.designs?('You have '+summary.designs+' saved designs. Turn your next design into a priced proposal.'):'Start with a design or client record.'}</p><div className="hqp-actions"><button className="hqp-button hqp-small" onClick={()=>open('anita')}>Ask Anita</button><button className="hqp-button hqp-small" onClick={()=>open('price')}>Price my work</button></div></div></section>
      </div>
    </div>
    <section className="hqp-flow"><div><h2>Try the connected workflow</h2><p>{state.flow.step===5?'Complete. The payment is recorded; metrics are recalculated. Start a new sample any time.':'Follow a fictional nail set from design to paid appointment. Each step changes a demo record.'}</p><div className="hqp-steps">{STEPS.map((step,i)=><span key={step} className={i<state.flow.step?'done':i===state.flow.step?'current':''}>{i<state.flow.step?'✓ ':''}{step}</span>)}</div></div><button className="hqp-button hqp-primary" onClick={()=>act({type:'flow'},'Fictional workflow progressed; business metrics updated.')}>{STEP_BUTTON[state.flow.step]} ›</button></section>
    <p className="hqp-notice" role="status">{notice}</p>
    <section className="hqp-panel hqp-records" ref={recordsRef} aria-labelledby="hqp-records-title"><div className="hqp-panelhead"><div><h2 id="hqp-records-title">Business records</h2><small>All records in this workspace. Snapshot uses the selected period.</small></div><div className="hqp-actions"><input aria-label="Search fictional records" placeholder="Search records" value={search} onChange={e=>setSearch(e.target.value)}/><button className="hqp-button hqp-small" onClick={()=>open(CREATE[tab])}>{titles[CREATE[tab]]}</button><button className="hqp-button hqp-small" onClick={()=>open('sources')}>Data sources</button></div></div><div className="hqp-tabs" aria-label="Record types">{TABS.map(([key,label])=><button key={key} aria-pressed={tab===key} onClick={()=>changeTab(key)}>{label}</button>)}</div><div className="hqp-table-wrap"><table><thead><tr>{HEADERS[tab].map(label=><th scope="col" key={label}>{label}</th>)}</tr></thead><tbody>{rows.length?rows.map(renderRow):<tr><td colSpan={HEADERS[tab].length}>No records found.</td></tr>}</tbody></table></div></section>
    <section className="hqp-rooms"><h2>Explore Headquarters</h2><div>{[['Design Studio','designs'],['Pricing Hub','proposals'],['Clients & CRM','clients'],['Nail Shop & Booking','bookings'],['Growth Center','finance']].map(([label,room])=><button key={room} className="hqp-room" onClick={()=>changeTab(room,true)}><strong>{label}</strong><small>Explore demo records ›</small></button>)}{['Artist District','Marketplace','Vendor Hub','Education & Academy','Community & Events'].map(label=><div key={label} className="hqp-room hqp-planned"><strong>{label}</strong><small>In queue · not connected</small></div>)}</div></section>
    <footer>Fictional records only. Preview data is discarded on leaving or signing out. No production data, external messages, real bookings, payments or authentication.</footer>
    {modal&&<Modal title={titles[modal.kind]} onClose={close}>
      {modal.kind==='reset'?<><p>Reset all fictional demo records. Your actual AnitaSet records are unaffected.</p><button className="hqp-button hqp-primary" onClick={()=>{setWorkspaces(makePreviewFixtures());setScope('meka');setDays(7);changeTab('designs');setNotice('Demo reset.');close();}}>Reset fictional records</button></>:modal.kind==='price'?<PricingTool/>:modal.kind==='sources'?<><p>Every snapshot metric is calculated from the selected workspace's fictional record collection.</p>{METRICS.map(([key,title,description,source])=><div className="hqp-callout" key={key}><strong>{title}</strong><small>{description} · {TABS.find(([t])=>t===source)[1]}</small></div>)}<p>Production connections require secure account and library services. The workspace selector is not authentication.</p></>:modal.kind==='anita'?<><p>Optional guidance from this workspace's fictional records.</p><div className="hqp-callout"><strong>Design</strong><small>{summary.designs} unique designs in the reporting period.</small></div><div className="hqp-callout"><strong>Price</strong><small>{summary.open} open proposals. An accepted quote is not payment.</small></div><div className="hqp-callout"><strong>Sell</strong><small>{summary.bookings} confirmed appointments in the period.</small></div><div className="hqp-callout"><strong>Grow</strong><small>{formatMoney(summary.receipts)} recorded net receipts; {formatMoney(summary.expenses)} expenses. Check missing costs before interpreting profit.</small></div><button className="hqp-button" onClick={()=>open('price')}>Open pricing calculator</button></>:formKinds.includes(modal.kind)?formUnavailable?<><p>First create the required fictional design and client records in this workspace.</p><div className="hqp-actions"><button className="hqp-button" onClick={()=>open('design')}>New demo design</button><button className="hqp-button" onClick={()=>open('client')}>Add demo client</button></div></>:<form key={modal.kind+modal.proposalId} onSubmit={createForm}><p>Use fictional details only. No work is sent or written to production.</p>
        {modal.kind==='design'&&<><Field label="Design name" name="name" maxLength={120}/><Field label="Style or finish" name="style" defaultValue="Almond · Chrome" maxLength={120}/></>}
        {modal.kind==='client'&&<Field label="Fictional client name" name="name" maxLength={120}/>}
        {modal.kind==='proposal'&&<><SelectField label="Saved design" name="designId" options={state.designs.map(r=>[r.id,r.name])}/><SelectField label="Client" name="clientId" options={state.clients.map(r=>[r.id,r.name])}/><Field label="Quoted price ($)" name="amount" type="number" min=".01" step=".01" defaultValue="150"/></>}
        {modal.kind==='booking'&&<><SelectField label="Client" name="clientId" options={state.clients.map(r=>[r.id,r.name])}/><Field label="Service" name="service" defaultValue="Custom full set" maxLength={120}/><Field label="Appointment date" name="date" type="date" defaultValue={demoDay(1)} min={DEMO_DATE}/><SelectField label="Status" name="status" options={['Requested','Confirmed'].map(x=>[x,x])}/></>}
        {modal.kind==='transaction'&&<>{linked?<p>Unpaid fictional quote balance: {formatMoney(linked.amount-proposalReceived(state,linked.id))}</p>:<SelectField label="Transaction type" name="kind" options={['Payment','Expense','Refund'].map(x=>[x,x])}/>}<Field label="Description" name="description" defaultValue={linked?name(linked.designId,'designs'):''} maxLength={120}/><Field label="Amount ($)" name="amount" type="number" min=".01" step=".01" defaultValue={linked?String((linked.amount-proposalReceived(state,linked.id))/100):''}/></>}
        {error&&<p role="alert">{error}</p>}<div className="hqp-actions"><button type="button" className="hqp-button" onClick={close}>Cancel</button><button type="submit" className="hqp-button hqp-primary">Save fictional record</button></div></form>:null}
    </Modal>}
  </main>;
}
