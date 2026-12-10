import {paymentCandidates,allocateExpense,autoPaymentWindow,defaultPaymentSource,createAutoPayment} from './payment-allocation.js?v=20260924-1';
import {walletTheme,walletColors,merchantIcon} from './wallet.js?v=20261024-1';
import {activityLists,chronological,stampTransactions} from './activity.js?v=20260917-1';
import {needsWelcome,openWelcome} from './onboarding.js?v=20261119-1';
import {orderedAccounts,accountGroupSections} from './account-groups.js?v=20261024-1';
import {swipeRow,iconButton,passwordToggles} from './transaction-actions.js?v=20261025-1';
import {crossCurrency,refreshPending,exchangeFields,bindExchange,quote} from './exchange.js?v=20260915-3';
import {accountHistory,payoff,duplicateDraft} from './insights.js?v=20261030-1';
import {enhanceMoneyInputs} from './money-input.js?v=20260922-1';
import {ACCOUNT_CSV_HEADER,downloadAccountCSV,accountCsvImportUI} from './account-csv.js?v=20261118-1';
import {openPayroll} from './payroll.js?v=20260922-1';
import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from './config.js?v=20260908-2';
import {sharedOwnedInfo,sharedJoinedAccounts,sharedAccountIdFor,sharedContribution,sharedTxAsTransactions,sharedCreatorIds,refreshShared,resetSharedCache,shareAccount,revokeShare,joinSharedAccount,addSharedTransaction,editSharedTransaction,deleteSharedTransaction,syncSharedBase} from './shared-accounts.js?v=20261029-1';
import {COUNTRY_CODES,profileName,profileInitials,fetchProfile,saveProfile,uploadAvatar,cachedProfile,refreshOtherProfiles,resetOtherProfiles} from './profile.js?v=20261029-1';
import {DEFAULT_ACCENT,getThemeMode,getAccent,setThemeMode,setAccent,resetAccent} from './theme.js?v=20261029-1';

import {today,monthDate,installments,balance,debt,validate,recurringDate,CATEGORIES,monthlyLists,longDate,balanceAfter,saveTransactionEdit,removeTransaction,removeRule,saveRule,canonicalCategory,migrateCategories,addDays,cardDate,billingWindow,removeAccount,accountRefs,topUpIndefiniteRules} from './finance.js?v=20261118-1';

const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),uid=()=>crypto.randomUUID(),money=(n,c='MXN',tone)=>`<span class="${tone||(n<0?'negative':n>0?'positive':'neutral')}">${new Intl.NumberFormat('es-MX',{style:'currency',currency:c}).format((n||0)/100)}</span>`;
const fmt=(n,c='MXN')=>new Intl.NumberFormat('es-MX',{style:'currency',currency:c}).format((n||0)/100);
const fmt0=(n,c='MXN')=>new Intl.NumberFormat('es-MX',{style:'currency',currency:c,maximumFractionDigits:0}).format((n||0)/100);
const signed=(n,c)=>(n>0?'+':n<0?'−':'')+fmt(Math.abs(n),c);
const signed0=(n,c)=>(n>0?'+':n<0?'−':'')+fmt0(Math.abs(n),c);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
const monthName=m=>cap(new Date(m+'-01T12:00:00').toLocaleDateString('es-MX',{month:'long'}));
const monthYear=m=>cap(new Date(m+'-01T12:00:00').toLocaleDateString('es-MX',{month:'long',year:'numeric'}));
const shortDate=d=>{const x=new Date(d+'T12:00:00');return x.getDate()+' '+cap(x.toLocaleDateString('es-MX',{month:'short'}).replace('.',''))+' '+x.getFullYear();};
const dayLabel=d=>{const t=today();if(d===t)return 'Hoy';if(d===addDays(t,-1))return 'Ayer';if(d===addDays(t,1))return 'Mañana';const x=new Date(d+'T12:00:00');return cap(x.toLocaleDateString('es-MX',{weekday:'long'}))+' '+x.getDate()+(d.slice(0,7)!==t.slice(0,7)?' de '+cap(x.toLocaleDateString('es-MX',{month:'short'}).replace('.',''))+' '+x.getFullYear():'');};
const pct=v=>v===null||!isFinite(v)?'—':Math.round(v*100)+'%';
const monthsTxt=v=>v===null||!isFinite(v)?'—':(v>=10?Math.round(v):v.toFixed(1))+(v>=0.95&&v<1.05?' mes':' meses');

let client,user,revision=0,busy=false,channel,sharedChannel,connectionText='',loginText='Iniciar sesión',myProfile=null;

const empty=()=>({accounts:[],transactions:[],rules:[],goals:[]});

const sample=()=>({accounts:[{id:'bank',name:'Cuenta principal · ejemplo',type:'debit',currency:'MXN',opening:2400000,asOf:today(),available:true},{id:'cash',name:'Efectivo · ejemplo',type:'cash',currency:'MXN',opening:120000,asOf:today(),available:true},{id:'credit',name:'Tarjeta · ejemplo',type:'credit',currency:'MXN',opening:-450000,asOf:today(),limit:3000000,cut:2,pay:22}],transactions:[{id:'example',kind:'expense',concept:'Supermercado · ejemplo',date:today(),from:'bank',amount:84500,status:'done'},{id:'payment',kind:'payment',concept:'Pago de tarjeta · ejemplo',date:monthDate(today(),1,22),from:'bank',to:'credit',amount:150000,status:'pending'}],rules:[]});

let state=SUPABASE_URL?empty():sample();const types={debit:'Débito',cash:'Efectivo',saving:'Ahorro',vouchers:'Vales',credit:'Tarjeta de crédito',loan:'Deuda por pagar',receivable:'Préstamo por cobrar'};const kinds={expense:'Gasto',income:'Ingreso',transfer:'Transferencia',payment:'Pago de deuda / tarjeta',msi:'Compra a meses sin intereses'};

const account=id=>state.accounts.find(a=>a.id===id)||sharedJoinedAccounts().find(a=>a.id===id);const name=id=>account(id)?.name||'—';
const active=()=>[...state.accounts,...sharedJoinedAccounts()].filter(a=>!a.archived);
const txCur=t=>account(t.from||t.to)?.currency||ui.currency;

const ui={tab:'insights',currency:'MXN',month:today().slice(0,7),calMonth:today().slice(0,7),selDay:today(),seg:'all',acct:'all',fKind:'all',fCat:'all',q:'',push:null,scroll:{},compact:false,strategySeg:'recomendaciones',priority:'snowball'};
const currencies=()=>{const s=[...new Set(active().map(a=>a.currency))];return s.length?s:['MXN'];};
function ensureCurrency(){if(!currencies().includes(ui.currency))ui.currency=currencies()[0];}

function welcomeSeen(owner){try{return !!localStorage.getItem('welcome:'+owner);}catch{return false;}}
function welcome(){const owner=user?.id;openWelcome({visit:(section,target)=>{setTab(section);requestAnimationFrame(()=>document.querySelector(target)?.scrollIntoView({block:'start',behavior:'smooth'}));},finish:async()=>{if(!owner&&SUPABASE_URL)return;if(user?.id!==owner)throw Error('La sesión cambió. Vuelve a iniciar sesión.');const next=structuredClone(state);next.onboarding={version:2,dismissedAt:new Date().toISOString()};try{localStorage.setItem('welcome:'+owner,next.onboarding.dismissedAt);}catch{}try{await persist(next);}catch(e){notify('Tutorial completado en este dispositivo. No se sincronizó el avance: '+e.message);}},start:()=>{setTab('ajustes');accountForm();}});}
async function saveBook(payload,version){const owner=user?.id;const sessionResult=await client.auth.getSession();if(sessionResult.error||!sessionResult.data.session||sessionResult.data.session.user.id!==owner)throw Error('Tu sesión no está activa. Inicia sesión de nuevo; tus cambios no se han guardado.');let result=await client.rpc('save_finance_book',{p_payload:payload,p_revision:version});if(result.error&&/permission denied|JWT expired/i.test(result.error.message)){const refreshed=await client.auth.refreshSession();if(refreshed.error||refreshed.data.session?.user.id!==owner)throw Error('Vuelve a iniciar sesión para guardar tus cambios.');result=await client.rpc('save_finance_book',{p_payload:payload,p_revision:version});}if(user?.id!==owner)throw Error('La sesión cambió durante el guardado.');return result;}

function notify(s){const t=$('#notice');if(!s){t.classList.remove('show');return;}t.textContent=s;t.classList.add('show');clearTimeout(notify.timer);notify.timer=setTimeout(()=>t.classList.remove('show'),3200);}

async function load(){if(!user)return;const owner=user.id;for(let attempt=0;attempt<2;attempt++){const {data,error}=await client.from('finance_books').select('payload,revision').eq('user_id',owner).maybeSingle();if(error)throw error;if(user?.id!==owner)return;const original=data?.payload||empty(),next=topUpIndefiniteRules(migrateCategories(original),uid);let nextRevision=data?.revision||0;if(JSON.stringify(original)!==JSON.stringify(next)){const result=await saveBook(next,nextRevision);if(result.error){if(result.error.message.includes('CONFLICT')&&attempt===0)continue;throw result.error;}nextRevision=result.data;}if(user?.id!==owner)return;state=next;revision=nextRevision;ensureCurrency();renderAll();if(needsWelcome(state)&&!welcomeSeen(owner))welcome();return;}}

async function persist(next){next=stampTransactions(state,migrateCategories(next));if(SUPABASE_URL&&!user)throw Error('Inicia sesión para guardar tus movimientos.');validate(next);if(!user){state=next;notify('Modo de ejemplo: estos cambios se perderán al recargar.');ensureCurrency();renderAll();return;}const {data,error}=await saveBook(next,revision);if(error){if(error.message.includes('CONFLICT')){await load();throw Error('Hubo un cambio desde otro dispositivo. Recargamos los datos; vuelve a realizar esta operación.');}throw error;}state=next;revision=data;ensureCurrency();renderAll();
 // Si alguna de tus cuentas está compartida, mantiene al día (en segundo plano, sin
 // bloquear el guardado) el saldo base y los metadatos que ve la persona invitada —
 // ver syncSharedBase en shared-accounts.js. Un error aquí no debe tumbar el guardado
 // que ya tuvo éxito, así que se absorbe en silencio.
 syncSharedBase(client,state.accounts,acc=>balance(state,acc.id,today(),false)).catch(()=>{});
}

async function mutate(fn){if(busy)return;busy=true;try{const next=structuredClone(state);fn(next);await persist(next);}catch(e){notify(e.message);}finally{busy=false;}}

let exchangeRefreshAt=0,exchangeRefreshing=false;
async function refreshExchange(){if(exchangeRefreshing||Date.now()-exchangeRefreshAt<3600000||!state.transactions.some(t=>t.status==='pending'&&crossCurrency(t,state.accounts)))return;exchangeRefreshing=true;const original=state;try{const result=await refreshPending(original);if(state===original){state=result.state;exchangeRefreshAt=Date.now()-(result.failures?3300000:0);renderAll();if(result.failures)notify('No se actualizaron algunas conversiones. Se conservan las últimas estimaciones; revisa la conexión.');}}finally{exchangeRefreshing=false;}}
setInterval(refreshExchange,60000);window.addEventListener('focus',()=>refreshExchange());

// Para ordenar las tarjetas de cuenta por monto (de mayor a menor) entre cuentas de distinta
// moneda de forma justa: comparar los números tal cual (p. ej. $500 CAD contra $23,000 MXN)
// hace que una cuenta en una moneda "fuerte" como CAD se vea artificialmente pequeña y quede
// muy abajo, aunque convertida valga más que cuentas en MXN con un número mayor. Se convierte
// a MXN (la moneda de referencia de la app: locale es-MX, categorías en español, cuentas de
// ejemplo en MXN) solo para decidir el ORDEN — el monto que se muestra en cada tarjeta sigue
// en su propia moneda, sin cambios. La tasa se consulta de forma perezosa (igual que
// refreshExchange, arriba) y se cachea 1h; mientras no haya tasa disponible para una moneda,
// se usa el monto sin convertir para esa cuenta en vez de bloquear el orden.
const SORT_REF_CURRENCY='MXN',sortFxCache=new Map(),sortFxFetching=new Set();
function sortRate(cur){
 if(cur===SORT_REF_CURRENCY)return 1;
 const hit=sortFxCache.get(cur);
 if(!hit||Date.now()-hit.time>=3600000){
  if(!sortFxFetching.has(cur)){sortFxFetching.add(cur);quote(cur,SORT_REF_CURRENCY).then(q=>{sortFxCache.set(cur,{rate:q.rate,time:Date.now()});renderAll();}).catch(()=>{}).finally(()=>sortFxFetching.delete(cur));}
 }
 return hit?hit.rate:null;
}
const sortAmount=(a,amt)=>{const r=sortRate(a.currency);return r==null?amt:amt*r;};

/* ========================================================================
   Cálculos de presentación (derivados de state; ninguna lógica de datos nueva)
   ======================================================================== */
function liquidAccounts(cur){return active().filter(a=>a.currency===cur&&!debt(a)&&a.available);}
function sumBal(list,date,proj){return list.reduce((s,a)=>s+balance(state,a.id,date,proj),0);}
function monthTotalsCur(month,cur){const tx=state.transactions.filter(t=>t.date.startsWith(month)&&t.status==='done');const inc=tx.filter(t=>t.kind==='income'&&account(t.to)?.currency===cur).reduce((s,t)=>s+(t.received??t.amount),0);const exp=tx.filter(t=>['expense','msi'].includes(t.kind)&&account(t.from)?.currency===cur).reduce((s,t)=>s+t.amount,0);return {inc,exp};}
function monthSeries(month,cur){const T=today(),last=Number(monthDate(month+'-01',0,31).slice(8)),L=liquidAccounts(cur);return Array.from({length:last},(_,i)=>{const d=month+'-'+String(i+1).padStart(2,'0');return {d,v:sumBal(L,d,d>T)};});}
function categoriesFor(month,cur){const m=new Map();for(const t of state.transactions){if(!t.date.startsWith(month)||t.status!=='done'||!['expense','msi'].includes(t.kind)||account(t.from)?.currency!==cur)continue;const c=canonicalCategory(t.category);m.set(c,(m.get(c)||0)+t.amount);}return [...m].sort((a,b)=>b[1]-a[1]);}
const monthlyFactor=r=>({months:1/(r.every||1),years:1/(12*(r.every||1)),weeks:4.345/(r.every||1),days:30.44/(r.every||1)}[r.unit||'months']||1);
function ruleActive(r,ref){if(!r.first)return false;if(r.first>ref)return true;const n=Number(r.count)||1,unit=r.unit||'months',every=r.every||1;let lastDate;if(unit==='months'||unit==='years')lastDate=monthDate(r.first,(n-1)*every*(unit==='years'?12:1),Number(r.first.slice(8)));else lastDate=addDays(r.first,(n-1)*every*(unit==='weeks'?7:1));return lastDate>=ref;}
function health(cur,ref=today()){
  const firstAsOf=active().filter(a=>a.currency===cur).map(a=>a.asOf).sort()[0]||ref;
  const spanDays=clamp(Math.round((new Date(ref+'T12:00:00Z')-new Date(firstAsOf+'T12:00:00Z'))/86400000),1,90),months=spanDays/30.44,start=addDays(ref,-spanDays);
  const win=state.transactions.filter(t=>t.status==='done'&&t.date>start&&t.date<=ref);
  const inc=win.filter(t=>t.kind==='income'&&account(t.to)?.currency===cur).reduce((s,t)=>s+(t.received??t.amount),0)/months;
  const exp=win.filter(t=>['expense','msi'].includes(t.kind)&&account(t.from)?.currency===cur).reduce((s,t)=>s+t.amount,0)/months;
  let pay=win.filter(t=>t.kind==='payment'&&account(t.from)?.currency===cur&&account(t.to)&&debt(account(t.to))).reduce((s,t)=>s+t.amount,0)/months;
  if(!pay)pay=state.transactions.filter(t=>t.kind==='payment'&&t.status==='pending'&&t.date>ref&&t.date<=addDays(ref,30)&&account(t.from)?.currency===cur).reduce((s,t)=>s+t.amount,0);
  const cash=active().filter(a=>a.currency===cur&&!debt(a)&&a.type!=='receivable').reduce((s,a)=>s+Math.max(0,balance(state,a.id,ref)),0);
  const cards=active().filter(a=>a.currency===cur&&a.type==='credit'&&a.limit>0);
  const owed=cards.reduce((s,a)=>s+Math.max(0,-balance(state,a.id,ref)),0),lim=cards.reduce((s,a)=>s+a.limit,0);
  const fixed=state.rules.filter(r=>r.kind!=='income'&&ruleActive(r,ref)&&account(r.from)?.currency===cur).reduce((s,r)=>s+r.amount*monthlyFactor(r),0);
  const net=active().filter(a=>a.currency===cur).reduce((s,a)=>s+balance(state,a.id,ref),0);
  const I={savings:inc>0?(inc-exp)/inc:null,emergency:exp>0?cash/exp:null,util:lim>0?owed/lim:null,dti:inc>0?pay/inc:null,fixed:inc>0&&fixed>0?fixed/inc:null};
  const pts={savings:v=>v>=.2?100:v>=.1?50+(v-.1)*500:v>=0?v*500:0,emergency:v=>v>=6?100:v>=3?75+(v-3)*25/3:v>=1?35+(v-1)*20:v*35,util:v=>v<=.1?100:v<=.3?100-(v-.1)*125:v<=.5?75-(v-.3)*175:Math.max(0,40-(v-.5)*80),dti:v=>v<=.15?100:v<=.36?100-(v-.15)*142.9:v<=.5?70-(v-.36)*285.7:Math.max(0,30-(v-.5)*60),fixed:v=>v<=.4?100:v<=.5?100-(v-.4)*300:v<=.7?70-(v-.5)*200:Math.max(0,30-(v-.7)*100)};
  const W={savings:.25,emergency:.25,util:.2,dti:.15,fixed:.15};
  let sw=0,ss=0;for(const k in W)if(I[k]!==null&&isFinite(I[k])){sw+=W[k];ss+=W[k]*clamp(pts[k](I[k]),0,100);}
  const score=sw?Math.round(ss/sw):null;
  return {I,score,inc,exp,pay,cash,owed,lim,fixed,net,pts};
}
const scoreLabel=s=>s===null?'Sin datos':s>=85?'Excelente':s>=70?'Buena':s>=50?'Regular':'Débil';
const scoreColor=s=>s===null?'var(--muted)':s>=70?'var(--pos)':s>=50?'var(--warn)':'var(--neg)';
function indicatorDefs(h,cur){
  const I=h.I,st=(ok,warn)=>ok?['Bien','st-ok']:warn?['Atención','st-warn']:['Riesgo','st-bad'];
  const z=(a,b,c)=>[a,b,c];const bad='#6B2E22',mid='#6B5420',good='#1F5A47';
  return [
    {k:'savings',name:'Tasa de ahorro',value:pct(I.savings),goal:'Meta: 20% o más',s:I.savings===null?null:st(I.savings>=.2,I.savings>=.1),zones:z([20,bad],[20,mid],[60,good]),m:I.savings===null?0:clamp(I.savings/.5,0,1)*100,desc:I.savings===null?'Registra ingresos para calcularla.':`En promedio entran ${fmt0(h.inc,cur)} al mes y salen ${fmt0(h.exp,cur)} en gastos.`},
    {k:'emergency',name:'Fondo de emergencia',value:monthsTxt(I.emergency),goal:'Meta: 3 a 6 meses',s:I.emergency===null?null:st(I.emergency>=3,I.emergency>=1),zones:z([17,bad],[33,mid],[50,good]),m:I.emergency===null?0:clamp(I.emergency/6,0,1)*100,desc:`Tus cuentas de débito, efectivo y ahorro suman ${fmt0(h.cash,cur)}; cubrirían ese tiempo de gastos sin ingresos.`},
    {k:'util',name:'Uso de crédito',value:pct(I.util),goal:'Meta: menos de 30%',s:I.util===null?null:st(I.util<.3,I.util<.5),zones:z([30,good],[20,mid],[50,bad]),m:I.util===null?0:clamp(I.util,0,1)*100,desc:I.util===null?'Agrega el límite de tus tarjetas para calcularlo.':`Debes ${fmt0(h.owed,cur)} de un límite total de ${fmt0(h.lim,cur)}.`},
    {k:'dti',name:'Deuda / ingreso',value:pct(I.dti),goal:'Meta: menos de 36%',s:I.dti===null?null:st(I.dti<.36,I.dti<.5),zones:z([60,good],[12,mid],[28,bad]),m:I.dti===null?0:clamp(I.dti/.6,0,1)*100,desc:`Pagos a tarjetas y deudas: ${fmt0(h.pay,cur)} al mes frente a lo que ganas.`},
    {k:'fixed',name:'Gastos fijos / ingreso',value:pct(I.fixed),goal:'Meta: 50% o menos',s:I.fixed===null?null:st(I.fixed<=.5,I.fixed<=.6),zones:z([50,good],[13,mid],[37,bad]),m:I.fixed===null?0:clamp(I.fixed/.8,0,1)*100,desc:I.fixed===null?'Registra tus costos recurrentes para calcularlo.':`Tus costos recurrentes suman ${fmt0(h.fixed,cur)} al mes.`}
  ];
}
function ring(score,size,stroke){const r=(size-stroke)/2,c=2*Math.PI*r,dash=score===null?0:c*score/100;return `<span style="position:relative;width:${size}px;height:${size}px;flex-shrink:0;display:block"><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="#2A2B34" stroke-width="${stroke}"/><circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${scoreColor(score)}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${dash.toFixed(1)} 999" transform="rotate(-90 ${size/2} ${size/2})"/></svg><span style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center"><span style="font-size:${size>120?40:32}px;font-weight:700;letter-spacing:-1px">${score??'—'}</span><span class="small">de 100</span></span></span>`;}
function lineChart(series,todayStr,w=326,h=96){
  if(!series.length)return '';const vals=series.map(p=>p.v),min=Math.min(...vals),max=Math.max(...vals),pad=Math.max((max-min)*.15,100),lo=min-pad,hi=max+pad;
  const x=i=>series.length>1?i/(series.length-1)*w:0,y=v=>h-6-(v-lo)/(hi-lo)*(h-12);
  let ti=series.findIndex(p=>p.d>todayStr);if(ti===-1)ti=series.length;const pastEnd=Math.max(0,ti-1);
  const past=series.slice(0,ti).map((p,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(p.v).toFixed(1)).join(' ');
  const fut=series.slice(pastEnd).map((p,i)=>(i?'L':'M')+x(i+pastEnd).toFixed(1)+' '+y(p.v).toFixed(1)).join(' ');
  const tx=x(pastEnd),tyv=y(series[pastEnd].v);
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Saldo diario del mes; la línea punteada es la proyección">${past?`<path d="${past}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`:''}${ti<series.length?`<path d="${fut}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-dasharray="5 7" stroke-linecap="round" opacity=".7" vector-effect="non-scaling-stroke"/>`:''}${ti>0&&ti<=series.length?`<line x1="${tx}" y1="2" x2="${tx}" y2="${h-2}" stroke="#FFFFFF24" vector-effect="non-scaling-stroke"/><circle cx="${tx}" cy="${tyv}" r="5" fill="var(--bg)" stroke="var(--accent)" stroke-width="3" vector-effect="non-scaling-stroke"/>`:''}</svg>`;
}
const svgI={insights:'M3 17l5-5 4 3 8-10M15 5h5v5',movimientos:'M8 3l-4 4 4 4M4 7h16M16 13l4 4-4 4M20 17H4',calendario:'M7 3v4M17 3v4M3 11h18M7 5h10a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4z',budget:'M4 19V10M10 19V5M16 19v-6M3 19h18',ajustes:'M4 7h16M4 17h16M9 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM15 14.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',estrategia:'M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M12 12m-4.5 0a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0M12 3v3M12 18v3M3 12h3M18 12h3'};

function txIcon(t){if(t.kind==='income'||t.kind==='transfer'||t.kind==='payment')return merchantIcon(t);return merchantIcon(t);}
function txAmount(t){const c=txCur(t);if(t.kind==='income')return `<span class="amt num pos">+${fmt(t.received??t.amount,c)}</span>`;if(t.kind==='transfer'||t.kind==='payment')return `<span class="amt num neutral">${fmt(t.amount,c)}</span>`;return `<span class="amt num neg">−${fmt(t.amount,c)}</span>`;}
function txSub(t){const parts=[];if(t.kind==='transfer'||t.kind==='payment')parts.push(esc(name(t.from))+' → '+esc(name(t.to)));else parts.push(esc(name(t.from||t.to)));if(t.category&&t.kind!=='transfer')parts.push(esc(canonicalCategory(t.category)));return parts.join(' · ');}
const confirmBtn=(t,style='margin-left:8px')=>`<button type="button" class="btn sm icon-confirm" style="${style}" data-action="confirm" data-id="${esc(t.id)}" title="Confirmar" aria-label="Confirmar ${esc(t.concept)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12l5 5L20 6"/></svg></button>`;
function txRow(t){const inst=/·\s*\d+\/\d+$/.test(t.concept||'');const content=`<div class="tx" style="padding-right:0"><button class="tx" style="padding:0;border:0;flex:1;min-width:0" data-action="edit" data-id="${esc(t.id)}">${txIcon(t)}<span class="mid-col"><span class="t1">${esc(t.concept)}</span><span class="t2">${txSub(t)}</span>${t.kind==='msi'||inst?`<span><span class="badge">${t.kind==='msi'?'Compra a MSI':'Mensualidad MSI'}</span></span>`:''}${t.status==='pending'?'<span><span class="badge">Programado</span></span>':''}</span>${txAmount(t)}</button>${t.status==='pending'?confirmBtn(t):''}</div>`;return swipeRow(content,t,esc);}
// Monto que se muestra en la tarjeta de una cuenta (ya resuelto a "lo que debes" para
// Deudas, el saldo normal para las demás). Se comparte entre walletCard() y el orden por
// color+monto de accountGroupSections() para que ambos usen exactamente el mismo número.
// El saldo real de una cuenta incluye lo que haya en la tabla de movimientos
// compartidos (ver shared-accounts.js): para una cuenta propia que compartiste, se suma
// a tu propio saldo; para una cuenta de alguien más a la que te uniste con un código
// (a.__shared), tu "saldo propio" es 0 (no tienes acceso a su documento) y a.opening ya
// trae el saldo base que el dueño sincronizó la última vez que guardó.
const accountBalance=(a,date,proj)=>{const base=a.__shared?a.opening:balance(state,a.id,date,proj);return base+sharedContribution(a,date);};
const cardAmount=(a,date,proj)=>{const v=accountBalance(a,date||today(),proj);return debt(a)?Math.abs(Math.min(0,v)):v;};
// Igual que visibleAccounts(state,accounts) de finance.js (oculta una deuda/préstamo ya
// saldado), pero usando accountBalance en vez de balance() directo, para que también
// funcione con una cuenta virtual compartida (balance(state,...) no la encuentra en
// state.accounts y siempre daría 0, lo que la haría ver "ya saldada" por error).
const visibleActive=(date=today())=>active().filter(a=>!((debt(a)||a.type==='receivable')&&accountBalance(a,date,false)===0));
function walletCard(a,date,proj,action='account'){const amt=cardAmount(a,date,proj),isDebt=debt(a);return `<button class="wallet w-${walletTheme(a)}" data-action="${action}" data-id="${esc(a.id)}"><span class="wn">${esc(a.name)}</span><span style="display:flex;flex-direction:column"><span class="wv num">${fmt(amt,a.currency)}</span><span class="ws">${isDebt?(a.limit?'debes · límite '+fmt0(a.limit,a.currency):'debes'):types[a.type]+' · '+a.currency}</span></span></button>`;}
function freqText(r){const e=r.every||1,u=r.unit||'months';const n={days:['día','días'],weeks:['semana','semanas'],months:['mes','meses'],years:['año','años']}[u];return (e===1?'Cada '+n[0]:`Cada ${e} ${n[1]}`)+(r.indefinite?' · Indefinido':'');}

/* ========================================================================
   Pantallas
   ======================================================================== */
function vInsights(){
  ensureCurrency();const cur=ui.currency,T=today(),m=T.slice(0,7),L=liquidAccounts(cur),end=monthDate(m+'-01',0,31);
  const now=sumBal(L,T,false),close=sumBal(L,end,true),{inc,exp}=monthTotalsCur(m,cur),h=health(cur),defs=indicatorDefs(h,cur);
  const owed=active().filter(a=>a.currency===cur&&debt(a)).reduce((s,a)=>s+Math.max(0,-balance(state,a.id,T)),0);
  const cats=categoriesFor(m,cur),totalCat=cats.reduce((s,c)=>s+c[1],0),top=cats.slice(0,3),rest=totalCat-top.reduce((s,c)=>s+c[1],0);
  const colors=['var(--accent)','#C9603A','#8E4430','#3A3B45'];const catRows=[...top,...(rest>0?[['Otras',rest]]:[])];
  const weakest=defs.filter(d=>d.s).sort((a,b)=>h.pts[a.k](h.I[a.k])-h.pts[b.k](h.I[b.k]))[0];
  const prevRef=monthDate(T,-1,31),prev=health(cur,prevRef),since='desde el '+shortDate(prevRef);const diff=h.score!==null&&prev.score!==null?h.score-prev.score:null;
  const todayTx=state.transactions.filter(t=>t.date===T&&t.status==='done').slice(0,4);
  const next=state.transactions.filter(t=>t.status==='pending'&&t.date>=T&&t.date<=addDays(T,30)).sort((a,b)=>a.date.localeCompare(b.date));
  const overdue=state.transactions.filter(t=>t.status==='pending'&&t.date<T).length;
  const tiles=[defs[0],defs[1],defs[2]];
  const proximosHtml=`<div style="display:flex;flex-direction:column;gap:8px"><div class="row-between" style="padding:0 4px"><h2>Próximos 30 días</h2><span class="small">${next.length} programados</span></div>
    ${next.length?`<div class="list" id="proximos-list">${next.slice(0,5).map(t=>swipeRow(`<div class="tx" style="gap:12px"><span style="width:44px;display:flex;flex-direction:column;align-items:center;flex-shrink:0"><span style="font-size:12px;font-weight:700;color:#FFB18A">${new Date(t.date+'T12:00:00').toLocaleDateString('es-MX',{month:'short'}).replace('.','').toUpperCase()}</span><span style="font-size:20px;font-weight:700;line-height:1.1">${Number(t.date.slice(8))}</span></span><button data-action="edit" data-id="${esc(t.id)}" class="mid-col" style="display:flex;flex-direction:column;flex:1;min-width:0;text-align:left;min-height:44px;justify-content:center"><span class="t1">${esc(t.concept)}</span><span class="t2">${txSub(t)}</span></button>${txAmount(t)}${confirmBtn(t,'')}</div>`,t,esc)).join('')}</div><button class="link" data-action="next30-modal" style="align-self:center">Ver todo</button>`:'<div class="list"><p class="empty">Nada programado en los próximos 30 días.</p></div>'}
  </div>`;
  const hoyHtml=todayTx.length?`<div style="display:flex;flex-direction:column;gap:8px"><h2 style="padding:0 4px">Hoy</h2><div class="list">${todayTx.map(txRow).join('')}</div></div>`:'';
  return `
  <div class="head"><div><div class="kicker">Tu dinero, día a día</div><h1>Insights</h1></div>
  <div style="display:flex;gap:8px">${currencies().length>1?`<button class="pill" data-action="currency" aria-label="Cambiar moneda, actual ${cur}">${cur}<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>`:`<span class="pill" aria-label="Moneda ${cur}">${cur}</span>`}</div></div>
  ${!SUPABASE_URL||!user?`<button class="banner" data-action="tab" data-tab="ajustes" style="text-align:left"><span style="flex:1"><span style="display:block;font-size:15px;font-weight:600">${!SUPABASE_URL?'Vista de ejemplo':'Inicia sesión para ver tus datos'}</span><span class="small">${!SUPABASE_URL?'Los cambios no se guardan en este modo.':'Tus cuentas y movimientos están guardados en la nube.'}</span></span><span style="color:var(--accent);font-size:15px;font-weight:600">Ajustes</span></button>`:''}
  <div class="card" style="gap:12px">
    <div style="display:flex;flex-direction:column;gap:2px"><span class="label" style="font-size:15px">Disponible hoy</span><span class="big num">${fmt(now,cur)}</span><span style="font-size:15px;color:var(--soft)">Al cierre de ${monthName(m).toLowerCase()}: <strong class="num" style="color:var(--text)">${fmt(close,cur)}</strong></span></div>
    ${lineChart(monthSeries(m,cur),T)}
    <div class="axis"><span>1 ${monthName(m).slice(0,3).toLowerCase()}</span><span style="font-weight:600;color:var(--text)">Hoy</span><span>${end.slice(8)} ${monthName(m).slice(0,3).toLowerCase()}</span></div>
  </div>
  <div class="grid2">
    <div class="card tight"><span class="label">Ingresos del mes</span><span class="mid num pos">${signed0(inc,cur)}</span></div>
    <div class="card tight"><span class="label">Gastos del mes</span><span class="mid num neg">${exp?'−'+fmt0(exp,cur):fmt0(0,cur)}</span></div>
  </div>
  <div class="row2">
  <button class="card" data-action="salud" style="text-align:left;width:100%" aria-label="Abrir salud financiera">
    <span class="row-between" style="width:100%"><span style="font-size:20px;font-weight:700">Salud financiera</span><span style="font-size:16px;color:var(--accent);font-weight:500">Ver detalle ›</span></span>
    <span style="display:flex;align-items:center;gap:18px">${ring(h.score,112,12)}<span style="display:flex;flex-direction:column;gap:6px"><span style="font-size:20px;font-weight:700;color:${scoreColor(h.score)}">${scoreLabel(h.score)}</span><span style="font-size:15px;line-height:1.4;color:var(--soft)">${diff===null?'':diff>0?`Subiste ${diff} puntos ${since}. `:diff<0?`Bajaste ${-diff} puntos ${since}. `:`Sin cambios ${since}. `}${weakest?`Lo que más te resta: ${weakest.name.toLowerCase()}.`:''}</span></span></span>
    <span class="grid2" style="width:100%;gap:10px">${tiles.map(d=>`<span style="background:var(--surface2);border-radius:18px;padding:14px;display:flex;flex-direction:column;gap:4px"><span class="small">${d.name}</span><span style="font-size:22px;font-weight:700" class="num">${d.value}</span><span class="small" style="font-weight:600;color:${d.s?(d.s[1]==='st-ok'?'var(--pos)':d.s[1]==='st-warn'?'var(--warn)':'var(--neg)'):'var(--muted)'}">${d.s?d.s[0]:'Sin datos'}</span></span>`).join('')}<span style="background:var(--surface2);border-radius:18px;padding:14px;display:flex;flex-direction:column;gap:4px"><span class="small">Patrimonio neto</span><span style="font-size:22px;font-weight:700" class="num">${fmt0(h.net,cur)}</span><span class="small" style="font-weight:600;color:${h.net-prev.net>=0?'var(--pos)':'var(--neg)'}">${signed0(h.net-prev.net,cur)} ${since}</span></span></span>
  </button>
  <div class="card"><div class="row-between"><h2>Gastos por categoría</h2><button class="link" data-action="categories-modal">Ver todo</button></div>
    ${totalCat?`<div class="segbar">${catRows.map((c,i)=>`<div class="gw" style="--w:${(c[1]/totalCat*100).toFixed(1)}%;background:${colors[i]}"></div>`).join('')}</div>
    <div style="display:flex;flex-direction:column;gap:12px">${catRows.map((c,i)=>`<div style="display:flex;align-items:center;gap:12px"><span class="dot" style="background:${colors[i]}"></span><span style="font-size:16px;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c[0])}</span><span class="small">${Math.round(c[1]/totalCat*100)}%</span><span class="num" style="font-size:16px;font-weight:600;min-width:80px;text-align:right">${fmt0(c[1],cur)}</span></div>`).join('')}</div>`:'<p class="empty">Aún no hay gastos este mes.</p>'}
  </div>
  </div>
  ${overdue?`<button type="button" class="banner" data-action="overdue" style="border-color:#FFCF6A55;background:#241C10;width:100%;text-align:left;cursor:pointer"><span style="flex:1;font-size:15px;color:#F3E3C0">Tienes <strong>${overdue}</strong> ${overdue===1?'movimiento programado vencido':'movimientos programados vencidos'} sin confirmar.</span><span class="btn sm" aria-hidden="true">Revisar</span></button>`:''}
  ${hoyHtml?`<div class="row2 even">${proximosHtml}${hoyHtml}</div>`:proximosHtml}
  <div style="display:flex;flex-direction:column;gap:10px"><div class="row-between" style="padding:0 4px"><h2>Explorar mis cuentas</h2></div>${accountGroupSections(visibleActive(),a=>walletCard(a),a=>sortAmount(a,cardAmount(a,today(),false)))}</div>`;
}
// "Ver todo" de "Gastos por categoría" (Insights): antes mandaba a Movimientos; ahora abre
// un pop-up con TODAS las categorías del mes (no solo las 3 principales + "Otras" que se
// ven en la tarjeta compacta), ordenadas de mayor a menor gasto.
function categoriesModal(){
 ensureCurrency();const cur=ui.currency,m=today().slice(0,7);
 const cats=categoriesFor(m,cur),total=cats.reduce((s,c)=>s+c[1],0);
 modal('Ver gastos por categoría · '+monthYear(m),total?`<div style="display:flex;flex-direction:column;gap:12px">${cats.map(([label,n])=>`<div style="display:flex;align-items:center;gap:12px"><span style="font-size:16px;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(label)}</span><span class="small">${Math.round(n/total*100)}%</span><span class="num" style="font-size:16px;font-weight:600;min-width:80px;text-align:right">${fmt0(n,cur)}</span></div>`).join('')}</div>`:'<p class="empty">Aún no hay gastos este mes.</p>',async()=>{});
}
// "Ver todo" de "Próximos 30 días" (Insights): antes "Ver los N programados" mandaba a
// Movimientos (y solo aparecía si había más de 5); ahora siempre abre un pop-up con TODOS
// los programados de los próximos 30 días, cada uno con su monto.
function next30Modal(){
 const T=today(),next=state.transactions.filter(t=>t.status==='pending'&&t.date>=T&&t.date<=addDays(T,30)).sort((a,b)=>a.date.localeCompare(b.date));
 modal('Ver próximos 30 días',next.length?`<div class="list">${next.map(t=>`<div class="row"><div class="grow"><strong>${esc(t.concept)}</strong><small>${dayLabel(t.date)} · ${txSub(t)}</small></div>${txAmount(t)}</div>`).join('')}</div>`:'<p class="empty">Nada programado en los próximos 30 días.</p>',async()=>{});
}

// Etiquetas cortas de "Tipo" para los chips de filtro (las de `kinds`, reusadas en el
// formulario de movimiento, son más largas de lo que conviene para un chip).
const kindFilterLabels={expense:'Gasto',income:'Ingreso',transfer:'Transferencia',payment:'Pago',msi:'MSI'};
// Todos los movimientos del mes en curso (ui.month) que cumplen los 5 filtros combinables
// (Tipo, Cuenta, Categoría, Programado) más la búsqueda de texto — sin agrupar por fecha
// todavía. Lo usan tanto movList() (para pintar la lista) como las tarjetas de Ingresos /
// Egresos filtrados (ver vMovimientos): un solo lugar define qué cuenta como "filtrado".
function movRows(){
  const m=ui.month,q=String(ui.q||'').trim().toLowerCase();
  let rows=state.transactions.map((t,index)=>({...t,index})).filter(t=>t.date.startsWith(m));
  if(ui.seg!=='all')rows=rows.filter(t=>t.status===ui.seg);
  if(ui.acct!=='all')rows=rows.filter(t=>t.from===ui.acct||t.to===ui.acct);
  if(ui.fKind!=='all')rows=rows.filter(t=>t.kind===ui.fKind);
  if(ui.fCat!=='all')rows=rows.filter(t=>canonicalCategory(t.category)===ui.fCat);
  if(q)rows=rows.filter(t=>[t.concept,t.category,t.business,t.notes,name(t.from),name(t.to)].filter(Boolean).join(' ').toLowerCase().includes(q));
  return rows;
}
// Ingresos y egresos de los movimientos ya filtrados (incluye programados si el filtro
// "Programado" está en "Todos" o en "Programado"; no se limita a lo realizado como
// monthTotalsCur, porque aquí reflejan exactamente los filtros activos). Si hay una cuenta
// específica elegida, se usa SU moneda (igual que ya hacía el total por día de la lista);
// si no, la moneda general de la pantalla.
function movFilteredTotals(){
  const cur=ui.acct!=='all'?(account(ui.acct)?.currency||ui.currency):ui.currency,rows=movRows();
  const inc=rows.filter(t=>t.kind==='income'&&account(t.to)?.currency===cur).reduce((s,t)=>s+(t.received??t.amount),0);
  const exp=rows.filter(t=>['expense','msi'].includes(t.kind)&&account(t.from)?.currency===cur).reduce((s,t)=>s+t.amount,0);
  return {cur,inc,exp};
}
function vMovimientos(){
  ensureCurrency();const m=ui.month,cur=ui.currency;const segIdx=ui.seg==='all'?0:ui.seg==='done'?1:2;
  const monthRows=state.transactions.filter(t=>t.date.startsWith(m));const nd=monthRows.filter(t=>t.status==='done').length,np=monthRows.filter(t=>t.status==='pending').length;
  // Disponible hoy y Patrimonio neto son SIEMPRE generales (de todas tus cuentas, sin
  // importar los filtros de esta pantalla); Ingresos y Egresos sí responden a los filtros.
  const available=sumBal(liquidAccounts(cur),today(),false),net=health(cur).net,{cur:fcur,inc,exp}=movFilteredTotals();
  return `
  <div class="head"><div><div class="kicker">${monthYear(m)}</div><h1>Movimientos</h1></div>
  <div style="display:flex;gap:8px">${currencies().length>1?`<button class="pill" data-action="currency" aria-label="Cambiar moneda, actual ${cur}">${cur}<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>`:''}</div></div>
  <div style="display:flex;flex-direction:column;gap:10px">
    <div class="row-between" style="padding:0 4px"><h3 style="color:var(--muted);font-size:14px">Mes y año</h3><div style="display:flex;gap:8px;align-items:center"><button class="icon-btn" data-action="month" data-d="-1" aria-label="Mes anterior">‹</button><input id="mov-month" type="month" value="${esc(m)}" aria-label="Elegir mes y año" style="background:var(--surface2);border:0;border-radius:10px;color:var(--text);padding:8px 10px;font-size:14px"><button class="icon-btn" data-action="month" data-d="1" aria-label="Mes siguiente">›</button></div></div>
    <div><h3 style="padding:0 4px;color:var(--muted);font-size:14px;margin-bottom:6px">Tipo</h3><div class="chips">${Object.entries({all:'Todos',...kindFilterLabels}).map(([k,l])=>`<button class="chip" data-action="ftipo" data-id="${esc(k)}" aria-pressed="${ui.fKind===k}">${esc(l)}</button>`).join('')}</div></div>
    <div><h3 style="padding:0 4px;color:var(--muted);font-size:14px;margin-bottom:6px">Cuenta</h3><div class="chips">${[['all','Todas']].concat(visibleActive().map(a=>[a.id,a.name])).map(([id,n])=>`<button class="chip" data-action="acct" data-id="${esc(id)}" aria-pressed="${ui.acct===id}">${esc(n)}</button>`).join('')}</div></div>
    <div><h3 style="padding:0 4px;color:var(--muted);font-size:14px;margin-bottom:6px">Categoría</h3><div class="chips">${[['all','Todas']].concat(CATEGORIES.map(c=>[c,c])).map(([k,l])=>`<button class="chip" data-action="fcat" data-id="${esc(k)}" aria-pressed="${ui.fCat===k}">${esc(l)}</button>`).join('')}</div></div>
    <div><h3 style="padding:0 4px;color:var(--muted);font-size:14px;margin-bottom:6px">Programado</h3><div class="seg" style="grid-template-columns:repeat(3,minmax(0,1fr))"><span class="thumb" style="width:calc(33.333% - 2px);transform:translateX(${segIdx*100}%)"></span><button data-action="seg" data-v="all" aria-pressed="${ui.seg==='all'}" style="font-size:13px">Todos · ${nd+np}</button><button data-action="seg" data-v="done" aria-pressed="${ui.seg==='done'}" style="font-size:13px">Realizados · ${nd}</button><button data-action="seg" data-v="pending" aria-pressed="${ui.seg==='pending'}" style="font-size:13px">Programados · ${np}</button></div></div>
    <label class="search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9A9BA6" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Buscar movimientos</span><input id="q" type="search" placeholder="Buscar concepto, categoría o negocio" value="${esc(ui.q)}"></label>
  </div>
  <div class="grid2">
    <div class="card tight"><span class="label">Disponible hoy</span><span class="mid num">${fmt0(available,cur)}</span></div>
    <div class="card tight"><span class="label">Patrimonio neto</span><span class="mid num">${fmt0(net,cur)}</span></div>
  </div>
  <div class="grid2">
    <div class="card tight"><span class="label">Ingresos (filtro)</span><span class="mid num pos">${signed0(inc,fcur)}</span></div>
    <div class="card tight"><span class="label">Egresos (filtro)</span><span class="mid num neg">${exp?'−'+fmt0(exp,fcur):fmt0(0,fcur)}</span></div>
  </div>
  <div id="mov-list" style="display:flex;flex-direction:column;gap:14px">${movList()}</div>`;
}
function movList(){
  const q=String(ui.q||'').trim().toLowerCase();
  const rows=movRows();
  rows.sort(ui.seg==='done'?(a,b)=>chronological(b,a):chronological);
  if(!rows.length){
    const filtered=ui.seg!=='all'||ui.acct!=='all'||ui.fKind!=='all'||ui.fCat!=='all'||q;
    return `<div class="list"><p class="empty">${filtered?'Ningún movimiento coincide con los filtros seleccionados.':'Sin movimientos este mes.'}</p></div>`;
  }
  const groups=new Map();for(const t of rows){if(!groups.has(t.date))groups.set(t.date,[]);groups.get(t.date).push(t);}
  const cur=ui.acct!=='all'?account(ui.acct)?.currency:null;
  return [...groups].map(([d,list])=>{const c=cur||ui.currency;const n=list.reduce((s,t)=>{if(txCur(t)!==c)return s;if(ui.acct!=='all')return s+(t.to===ui.acct?(t.received??t.amount):0)-(t.from===ui.acct?t.amount:0);return s+(t.kind==='income'?(t.received??t.amount):['expense','msi'].includes(t.kind)?-t.amount:0);},0);const tot=n?signed(n,c):'';
    return `<div style="display:flex;flex-direction:column;gap:8px"><div class="group-h"><span>${dayLabel(d)}</span><span class="num">${tot}</span></div><div class="list">${list.map(txRow).join('')}</div></div>`;}).join('');
}

function vCalendario(){
  ensureCurrency();const m=ui.calMonth,T=today(),first=m+'-01',offset=(new Date(first+'T12:00:00').getDay()+6)%7,days=Number(monthDate(first,0,31).slice(8));
  const has=new Set(state.transactions.filter(t=>t.date.startsWith(m)).map(t=>t.date));
  const cur=ui.currency,L=liquidAccounts(cur),h=health(cur);
  const from=m===T.slice(0,7)?T:first,endM=monthDate(first,0,31);let low=null,lowD=null;
  if(from<=endM){for(let d=from;d<=endM;d=addDays(d,1)){const v=sumBal(L,d,d>T);if(low===null||v<low){low=v;lowD=d;}}}
  const daily=h.exp/30.44,now=sumBal(L,T,false),lasts=daily>0?Math.floor(now/daily):null;
  const sel=ui.selDay.startsWith(m)?ui.selDay:(m===T.slice(0,7)?T:first);ui.selDay=sel;
  const dayTx=state.transactions.map((t,index)=>({...t,index})).filter(t=>t.date===sel).sort((a,b)=>a.status===b.status?chronological(a,b):a.status==='done'?-1:1);
  const proj=sel>T;
  return `
  <div class="head"><div><div class="kicker">Calendario y saldos</div><h1>${monthYear(m)}</h1></div>
  <div style="display:flex;gap:8px"><button class="icon-btn" data-action="cal-month" data-d="-1" aria-label="Mes anterior">‹</button><button class="icon-btn" data-action="cal-month" data-d="1" aria-label="Mes siguiente">›</button></div></div>
  <div class="card" style="padding:12px 10px 10px;gap:4px"><div class="cal">${['L','M','M','J','V','S','D'].map(d=>`<span class="wd">${d}</span>`).join('')}${'<span></span>'.repeat(offset)}${Array.from({length:days},(_,i)=>{const d=m+'-'+String(i+1).padStart(2,'0');return `<button data-action="day" data-d="${d}" class="${has.has(d)?'has':''} ${d<T?'past':''} ${d===T?'today':''} ${d===sel?'sel':''}" aria-label="${i+1} de ${monthName(m).toLowerCase()}${has.has(d)?', con movimientos':''}" aria-pressed="${d===sel}"><span>${i+1}</span><span class="d"></span></button>`;}).join('')}</div></div>
  <div class="grid2">
    <div class="card tight" style="${low!==null&&low<now*.5?'background:#241C10;border-color:#FFCF6A40':''}"><span class="label">Saldo más bajo</span><span class="mid num ${low!==null&&low<now*.5?'warn':''}">${low===null?'—':fmt0(low,cur)}</span><span class="small">${lowD?'el '+shortDate(lowD):'mes pasado'}</span></div>
    <div class="card tight"><span class="label">Gasto diario prom.</span><span class="mid num">${daily?fmt0(daily,cur):'—'}</span><span class="small">${lasts===null?'sin gastos aún':'te alcanza '+lasts+' días'}</span></div>
  </div>
  <div class="row-between" style="padding:0 4px;align-items:baseline"><h2>Saldos · ${dayLabel(sel).toLowerCase()==='hoy'?'hoy':dayLabel(sel).toLowerCase()}</h2><span class="small">${proj?'proyectado':'real'}</span></div>
  ${accountGroupSections(visibleActive(T),a=>walletCard(a,sel,proj),a=>sortAmount(a,cardAmount(a,sel,proj)))}
  <h2 style="padding:0 4px">Movimientos del día</h2>
  <div class="list">${dayTx.length?dayTx.map(txRow).join(''):'<p class="empty">Un día sin movimientos.</p>'}</div>`;
}

// Tab "Budget": presupuestos de gasto por categoría + un ingreso esperado, cada uno
// comparado contra lo realmente registrado (status 'done') en el mes en curso. Pedido
// 2026-12: se definen una sola vez y se repiten cada mes (no mes por mes); editar un
// presupuesto aplica desde ese momento en adelante, nunca retroactivo (no hay "historial"
// de presupuestos pasados, solo el valor actual). Igual que el resto de la app, todo vive
// en la moneda elegida con ui.currency (state.budgets.expenses/income están separados por
// moneda, para no mezclar cuentas de distinta divisa en una sola comparación).
function budgetBarCard(title,budget,actual,cur,invert,action,cat){
  const hasBudget=budget>0;const ratio=hasBudget?actual/budget:0;
  let label,cls;
  if(!hasBudget){label=invert?'Sin meta':'Sin presupuesto';cls='st-na';}
  else if(invert){label=ratio>=1?'Cumplido':ratio>=.8?'Cerca de la meta':'Por debajo';cls=ratio>=1?'st-ok':ratio>=.8?'st-warn':'st-bad';}
  else {label=ratio<=.8?'Bien':ratio<=1?'Cerca del límite':'Excedido';cls=ratio<=.8?'st-ok':ratio<=1?'st-warn':'st-bad';}
  const barColor=cls==='st-ok'?'var(--pos)':cls==='st-warn'?'var(--warn)':cls==='st-bad'?'var(--neg)':'var(--muted)';
  const diff=invert?actual-budget:budget-actual;
  const diffTxt=!hasBudget?'':invert?(diff>=0?'Superado por '+fmt0(diff,cur):'Faltan '+fmt0(-diff,cur)):(diff>=0?'Quedan '+fmt0(diff,cur):'Excedido por '+fmt0(-diff,cur));
  const clickable=!!action,tag=clickable?'button':'div',attrs=clickable?` data-action="${action}"${cat?` data-cat="${esc(cat)}"`:''}`:'';
  return `<${tag}${clickable?' type="button"':''} class="card tight budget-row" style="text-align:left;gap:8px;width:100%"${attrs}>
    <div class="row-between"><span style="font-size:16px;font-weight:600">${esc(title)}</span><span class="status ${cls}">${label}</span></div>
    <div class="budget-track"><div class="budget-fill" style="width:${(Math.min(Math.max(ratio,0),1)*100).toFixed(1)}%;background:${barColor}"></div></div>
    <div class="row-between"><span class="small">${fmt0(actual,cur)}${hasBudget?' de '+fmt0(budget,cur):' este mes'}</span>${hasBudget?`<span class="small num" style="font-weight:600;color:${barColor}">${diffTxt}</span>`:''}</div>
  </${tag}>`;
}
function vBudget(){
  ensureCurrency();const cur=ui.currency,m=today().slice(0,7);
  const expBudgets=(state.budgets?.expenses||{})[cur]||{};
  const incomeBudget=(state.budgets?.income||{})[cur]||0;
  const {inc:actualIncome,exp:actualExpense}=monthTotalsCur(m,cur);
  const actualByCat=new Map(categoriesFor(m,cur));
  const budgetedCats=Object.keys(expBudgets).sort((a,b)=>a.localeCompare(b,'es'));
  const totalBudgeted=Object.values(expBudgets).reduce((s,v)=>s+v,0);
  const unbudgeted=categoriesFor(m,cur).filter(([c])=>!(c in expBudgets));
  return `
  <div class="head"><div><div class="kicker">${monthYear(m)}</div><h1>Budget</h1></div>
  <div style="display:flex;gap:8px">${currencies().length>1?`<button class="pill" data-action="currency" aria-label="Cambiar moneda, actual ${cur}">${cur}<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>`:`<span class="pill" aria-label="Moneda ${cur}">${cur}</span>`}</div></div>
  ${budgetBarCard('Ingreso esperado',incomeBudget,actualIncome,cur,true,'budget-income')}
  ${budgetBarCard('Gastado este mes (todas las categorías)',totalBudgeted,actualExpense,cur,false,null)}
  <div class="row-between" style="padding:4px 4px 0"><h2>Presupuestos por categoría</h2><button class="link" data-action="add-budget">＋ Agregar</button></div>
  ${budgetedCats.length?`<div style="display:flex;flex-direction:column;gap:10px">${budgetedCats.map(c=>budgetBarCard(c,expBudgets[c],actualByCat.get(c)||0,cur,false,'budget-cat',c)).join('')}</div>`:'<p class="empty">Todavía no defines presupuestos de gastos. Agrega uno por categoría para compararlo cada mes contra lo que realmente gastas.</p>'}
  ${unbudgeted.length?`<div style="display:flex;flex-direction:column;gap:8px"><div class="row-between" style="padding:0 4px"><h2 style="font-size:17px">Gastos sin presupuesto</h2><span class="small">este mes</span></div><div class="list">${unbudgeted.map(([c,n])=>`<div class="settings-row"><span style="display:flex;flex-direction:column;min-width:0"><span style="font-size:15px">${esc(c)}</span><span class="small">${fmt0(n,cur)} este mes</span></span><button type="button" class="link" data-action="budget-cat" data-cat="${esc(c)}">Agregar</button></div>`).join('')}</div></div>`:''}`;
}
function budgetCategoryForm(cat,cur){
  const current=((state.budgets?.expenses||{})[cur]||{})[cat]||0;
  modal('Presupuesto: '+cat,input('amount','Presupuesto mensual por '+cat,current?current/100:'','number','min="0" step="0.01"')+'<p class="subtle">Se repite cada mes hasta que lo cambies; el cambio aplica desde ahora, no de forma retroactiva. Déjalo en blanco o en $0 para quitar el presupuesto de esta categoría.</p>',async f=>{
    const next=structuredClone(state);next.budgets=next.budgets||{};next.budgets.expenses=next.budgets.expenses||{};next.budgets.expenses[cur]=next.budgets.expenses[cur]||{};
    const amt=f.amount?cents(f.amount):0;
    if(amt>0)next.budgets.expenses[cur][cat]=amt;else delete next.budgets.expenses[cur][cat];
    await persist(next);
  });
}
function addBudgetForm(cur){
  const budgeted=new Set(Object.keys((state.budgets?.expenses||{})[cur]||{}));
  const available=CATEGORIES.filter(c=>c!=='Sin Categoria'&&!budgeted.has(c));
  if(!available.length){notify('Ya agregaste un presupuesto para todas las categorías.');return;}
  modal('Agregar presupuesto',select('category','Categoría',Object.fromEntries(available.map(c=>[c,c])),available[0])+input('amount','Presupuesto mensual','','number','required min="0.01" step="0.01"'),async f=>{
    const next=structuredClone(state);next.budgets=next.budgets||{};next.budgets.expenses=next.budgets.expenses||{};next.budgets.expenses[cur]=next.budgets.expenses[cur]||{};
    next.budgets.expenses[cur][f.category]=cents(f.amount);
    await persist(next);
  });
}
function incomeBudgetForm(cur){
  const current=(state.budgets?.income||{})[cur]||0;
  modal('Ingreso esperado',input('amount','Ingreso mensual esperado',current?current/100:'','number','min="0" step="0.01"')+'<p class="subtle">Se repite cada mes hasta que lo cambies; el cambio aplica desde ahora, no de forma retroactiva. Déjalo en blanco o en $0 para quitar la meta.</p>',async f=>{
    const next=structuredClone(state);next.budgets=next.budgets||{};next.budgets.income=next.budgets.income||{};
    const amt=f.amount?cents(f.amount):0;
    if(amt>0)next.budgets.income[cur]=amt;else delete next.budgets.income[cur];
    await persist(next);
  });
}

function vAjustes(){
  const rulesE=state.rules.filter(r=>(r.kind||'expense')!=='income'),rulesI=state.rules.filter(r=>r.kind==='income');
  return `
  <div class="head"><div><div class="kicker">Configuración</div><h1>Ajustes</h1></div></div>
  <div class="card" id="account-card"><div style="display:flex;flex-direction:column;gap:4px"><h2>Mi cuenta</h2><span class="small" style="line-height:1.5">${esc(connectionText||(SUPABASE_URL?'Inicia sesión para ver tus datos.':'Vista de ejemplo: los cambios no se guardan.'))}</span></div>${user?profileSummaryRow():''}<button class="btn" data-action="login">${esc(loginText)}</button><button class="btn ghost" data-action="tutorial">Ver tutorial</button></div>
  ${(()=>{const mode=getThemeMode(),modes=[['system','Sistema'],['light','Claro'],['dark','Oscuro']],idx=modes.findIndex(([k])=>k===mode);return `<div class="card" id="appearance-card"><h2>Apariencia</h2>
    <div class="seg" style="grid-template-columns:repeat(3,minmax(0,1fr))"><span class="thumb" style="width:calc(33.333% - 2px);transform:translateX(${idx*100}%)"></span>${modes.map(([k,l])=>`<button data-action="set-theme" data-v="${k}" aria-pressed="${k===mode}" style="font-size:13px">${l}</button>`).join('')}</div>
    <div class="settings-row"><span>Color de acentuación</span><span style="display:flex;align-items:center;gap:10px"><input type="color" id="accent-picker" class="accent-picker" value="${esc(getAccent())}" aria-label="Color de acentuación">${getAccent().toLowerCase()!==DEFAULT_ACCENT.toLowerCase()?'<button type="button" class="link" data-action="reset-accent">Restablecer</button>':''}</span></div>
  </div>`;})()}
  ${currencies().length>1?`<div style="display:flex;flex-direction:column;gap:8px"><h3 style="padding:0 4px;color:var(--muted);font-size:14px">Moneda de los indicadores</h3><div class="seg" style="grid-template-columns:repeat(${currencies().length},minmax(0,1fr))"><span class="thumb" style="width:calc(${100/currencies().length}% - ${6/currencies().length}px);transform:translateX(${currencies().indexOf(ui.currency)*100}%)"></span>${currencies().map(c=>`<button data-action="set-cur" data-v="${c}" aria-pressed="${c===ui.currency}">${c}</button>`).join('')}</div></div>`:''}
  <div style="display:flex;flex-direction:column;gap:10px"><div class="row-between" style="padding:0 4px"><h2>Mis cuentas</h2><span style="display:flex;gap:14px">${client&&user?'<button type="button" class="link" id="join-shared-account" data-action="join-shared">Unirme con código</button>':''}<button class="link" id="add-account" data-action="add-account">＋ Agregar</button></span></div>${accountGroupSections(orderedAccounts([...state.accounts,...sharedJoinedAccounts()]),a=>walletCard(a,today(),false,a.__shared?'account':'account-edit'),a=>sortAmount(a,cardAmount(a,today(),false)),' style="flex-wrap:wrap;overflow:visible"')}${!state.accounts.length&&!sharedJoinedAccounts().length?'<p class="empty">Comienza agregando una cuenta y su saldo actual.</p>':''}</div>
  <div class="row2 even">${[['Costos recurrentes',rulesE,'rule'],['Ingresos recurrentes',rulesI,'income-rule']].map(([title,list,kindKey])=>`<div style="display:flex;flex-direction:column;gap:8px"><div class="row-between" style="padding:0 4px"><h3 style="color:var(--muted);font-size:14px">${title}</h3><button class="link" id="${kindKey==='income-rule'?'add-income-rule':'add-rule'}" data-action="${kindKey==='income-rule'?'add-income-rule':'add-rule'}">＋ Agregar</button></div><div class="list">${list.length?list.map(r=>`<div class="settings-row"><span style="display:flex;flex-direction:column;min-width:0"><span style="font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.concept)}</span><span class="small">${freqText(r)} · ${esc(name(r.from||r.to))}</span></span><span style="display:flex;align-items:center;gap:8px"><span class="v num" style="color:${r.kind==='income'?'var(--pos)':'var(--text)'};font-weight:600">${fmt(r.amount,account(r.from||r.to)?.currency||'MXN')}</span>${iconButton('edit','rule-edit',r.id,'Editar '+r.concept,esc)}${iconButton('delete','rule-delete',r.id,'Eliminar '+r.concept,esc)}</span></div>`).join(''):'<p class="empty">Ninguno registrado.</p>'}</div></div>`).join('')}</div>
  <div style="display:flex;flex-direction:column;gap:10px"><div class="row-between" style="padding:0 4px"><h2>Nóminas</h2><button class="link" data-action="payroll">＋ Registrar</button></div><div class="list">${(state.payrolls||[]).length?(state.payrolls||[]).map(p=>{const bankTx=state.transactions.find(t=>t.payrollId===p.id&&(t.payrollPart==='bank'||(!t.payrollPart&&!t.concept.startsWith('Vales de despensa'))));return `<div class="settings-row"><span style="display:flex;flex-direction:column;min-width:0"><span style="font-size:16px">${esc(p.company)} · ${esc(p.period)}</span><span class="small">Neto bancario ${fmt(bankTx?.amount??p.bankNet??p.totals.net)}</span></span><span style="display:flex;align-items:center;gap:8px"><span class="v num">${fmt(p.totals.net)}</span>${iconButton('edit','payroll-edit',p.id,'Editar nómina de '+p.company,esc)}</span></div>`;}).join(''):'<p class="empty">Todavía no hay nóminas registradas.</p>'}</div><button class="link" data-action="import-payroll">Importar sugerencias de nómina</button></div>
  <div style="display:flex;flex-direction:column;gap:10px"><h2 style="padding:0 4px">Editar movimientos por CSV</h2><p class="subtle" style="padding:0 4px">Descarga todos los movimientos de una cuenta, corrígelos en Excel y vuelve a cargar el archivo para aplicar los cambios: filas nuevas se agregan, filas editadas se actualizan y los movimientos editables que quites del archivo se eliminan. Revisa la vista previa antes de guardar.</p>${state.accounts.filter(a=>!isSharedAccount(a)).length?`<label>Cuenta<select name="accountCsv" id="account-csv-select">${orderedAccounts(state.accounts.filter(a=>!isSharedAccount(a))).map(a=>`<option value="${esc(a.id)}">${esc(a.name)} · ${esc(a.currency)}</option>`).join('')}</select></label><div class="grid2"><button class="btn ghost" data-action="account-csv-export">Descargar CSV</button><button class="btn ghost" data-action="account-csv-import">Cargar CSV corregido</button></div><details class="card"><summary style="font-size:15px;font-weight:600">Ver formato y categorías</summary><p class="subtle">Columnas: ${ACCOUNT_CSV_HEADER}. Tipos: gasto, ingreso, transferencia o pago. Estado: realizado o programado. Fechas AAAA-MM-DD o DD/MM/AAAA. Deja la columna id vacía para agregar un movimiento nuevo; si quitas del archivo una fila editable, ese movimiento se elimina.</p><p class="subtle">Las compras a meses sin intereses (y cada una de sus mensualidades), los movimientos de una regla recurrente y los de una nómina se incluyen solo como referencia (columna "editable" en "no"): cualquier cambio o borrado suyo en el archivo se ignora; edítalos desde Movimientos, Recurrentes o Nóminas.</p><p class="subtle">${CATEGORIES.map(esc).join(' · ')}</p></details>`:'<p class="empty">Agrega una cuenta para poder exportar sus movimientos.</p>'}</div>
  <button class="btn ghost" data-action="export">Exportar respaldo JSON</button>`;
}

/* ========================================================================
   Estrategia: panorama con 3 formas de decidir hacia dónde mandar el dinero
   (recomendaciones, metas y un simulador de pagos extra), elegibles por el
   usuario desde un segmentador.
   ======================================================================== */
function debtAccounts(cur){return active().filter(a=>a.currency===cur&&debt(a)).map(a=>({a,p:payoff(state,a.id)})).filter(x=>x.p&&x.p.outstanding>0);}
function strategyOrder(list,mode){
  const sorted=[...list];
  if(mode==='avalanche')sorted.sort((x,y)=>(y.a.limit?y.p.outstanding/y.a.limit:0)-(x.a.limit?x.p.outstanding/x.a.limit:0));
  else sorted.sort((x,y)=>x.p.outstanding-y.p.outstanding);
  return sorted;
}
function vRecomendaciones(){
  const cur=ui.currency,h=health(cur),defs=indicatorDefs(h,cur);
  const weakest=defs.filter(d=>d.s).sort((a,b)=>h.pts[a.k](h.I[a.k])-h.pts[b.k](h.I[b.k]))[0];
  const list=strategyOrder(debtAccounts(cur),ui.priority);
  return `
  <div class="card"><h2>Lo más urgente</h2>${weakest?`<p class="subtle">Tu indicador más débil es <strong>${esc(weakest.name)}</strong> (${weakest.value}, ${esc(weakest.goal).toLowerCase()}). ${esc(weakest.desc)}</p>`:'<p class="subtle">Registra más movimientos realizados para calcular tu salud financiera y recibir recomendaciones.</p>'}</div>
  <div class="card"><h2>Orden para pagar tus deudas</h2>
  <div class="seg" style="grid-template-columns:repeat(2,minmax(0,1fr))"><span class="thumb" style="width:calc(50% - 3px);transform:translateX(${ui.priority==='avalanche'?100:0}%)"></span><button data-action="priority" data-v="snowball" aria-pressed="${ui.priority==='snowball'}">Bola de nieve</button><button data-action="priority" data-v="avalanche" aria-pressed="${ui.priority==='avalanche'}">Avalancha</button></div>
  <p class="subtle">${ui.priority==='snowball'?'Primero la deuda con el saldo más pequeño: liquidarla rápido te da impulso.':'Primero la tarjeta con mayor porcentaje usado de su límite.'}</p>
  ${list.length?`<div class="list">${list.map((x,i)=>`<div class="settings-row"><span style="display:flex;flex-direction:column;min-width:0"><span style="font-size:16px;font-weight:600">${i+1}. ${esc(x.a.name)}</span><span class="small">${x.a.limit?'Uso: '+pct(x.p.outstanding/x.a.limit)+' · ':''}${x.p.date?'Se liquida: '+shortDate(x.p.date):'Sin fecha programada'}</span></span><span class="v num" style="font-weight:600">${fmt0(x.p.outstanding,x.a.currency)}</span></div>`).join('')}</div>`:'<p class="empty">No tienes deudas pendientes en esta moneda.</p>'}
  </div>
  ${list.length?`<p class="subtle">Sugerencia: destina cualquier dinero extra de este mes primero a <strong>${esc(list[0].a.name)}</strong>. Cuando la liquides, suma lo que le pagabas al siguiente de la lista.</p>`:''}`;
}
function goalsList(){return state.goals||[];}
function goalProgress(g){
  const a=account(g.accountId);
  if(g.kind==='save'){const bal=a?Math.max(0,balance(state,a.id,today())):0;return {current:bal,ratio:g.target?clamp(bal/g.target,0,1):0};}
  const p=a?payoff(state,a.id):null,outstanding=p?p.outstanding:0,base=g.baseline||outstanding;
  const paid=Math.max(0,base-outstanding);return {current:outstanding,ratio:base?clamp(paid/base,0,1):(outstanding===0?1:0)};
}
function vMetas(){
  const list=goalsList();
  return `<div class="row-between" style="padding:0 4px"><h2>Tus metas</h2><button class="link" data-action="add-goal">＋ Agregar</button></div>
  ${list.length?list.map(g=>{const pr=goalProgress(g),a=account(g.accountId),cur=a?.currency||'MXN';return `<div class="card tight" style="gap:10px"><div class="row-between"><span style="font-size:16px;font-weight:600">${esc(g.name)}</span><span style="display:flex;gap:4px">${iconButton('edit','goal-edit',g.id,'Editar '+g.name,esc)}${iconButton('delete','goal-delete',g.id,'Eliminar '+g.name,esc)}</span></div><div style="height:8px;border-radius:4px;background:var(--surface2);overflow:hidden"><div style="height:100%;width:${Math.round(pr.ratio*100)}%;background:${pr.ratio>=1?'var(--pos)':'var(--accent)'}"></div></div><span class="small">${g.kind==='save'?`${fmt0(pr.current,cur)} de ${fmt0(g.target,cur)} · ${Math.round(pr.ratio*100)}%`:`Debes ${fmt0(pr.current,cur)} · ${Math.round(pr.ratio*100)}% pagado`}${g.targetDate?' · meta: '+shortDate(g.targetDate):''}</span></div>`;}).join(''):'<p class="empty">Crea una meta de ahorro o de pago de deuda para seguir tu avance.</p>'}`;
}
function vSimulador(){
  const cur=ui.currency,debts=debtAccounts(cur);
  if(!debts.length)return '<div class="card"><h2>¿Qué pasa si pago más?</h2><p class="subtle">No tienes deudas pendientes en esta moneda para simular un abono extra.</p></div>';
  return `<div class="card"><h2>¿Qué pasa si pago más?</h2><p class="subtle">Agrega un monto extra a una tarjeta o deuda y mira el efecto inmediato en el saldo. Esta app no registra tasas de interés, así que el cálculo es solo el efecto directo del abono, sin estimar intereses.</p>
  <div class="fields" style="margin-top:4px">${select('sim-account','Cuenta',Object.fromEntries(debts.map(x=>[x.a.id,x.a.name])),debts[0].a.id)}${input('sim-extra','Abono extra',0,'number','min="0" step="0.01"')}</div>
  <div id="sim-result" class="card tight" style="margin-top:10px"></div></div>`;
}
function wireEstrategia(){
  const sel=$('#s-estrategia [name=sim-account]'),inp=$('#s-estrategia [name=sim-extra]'),out=$('#sim-result');
  if(!sel||!inp||!out)return;
  const update=()=>{
    const a=account(sel.value),p=a?payoff(state,a.id):null;if(!a||!p){out.innerHTML='';return;}
    const extra=Math.round((Number(inp.value)||0)*100),newOutstanding=Math.max(0,p.outstanding-extra);
    out.innerHTML=`<span class="label">Saldo actual</span><span class="mid num">${fmt0(p.outstanding,a.currency)}</span><span class="label" style="margin-top:8px">Saldo si abonas ${fmt0(extra,a.currency)} extra</span><span class="mid num" style="color:${extra?'var(--pos)':'inherit'}">${fmt0(newOutstanding,a.currency)}</span>${a.limit?`<span class="small">Crédito disponible: de ${fmt0(a.limit-p.outstanding,a.currency)} a ${fmt0(a.limit-newOutstanding,a.currency)}</span>`:''}`;
  };
  sel.onchange=update;inp.oninput=update;update();
}
function vEstrategia(){
  const segs=[['recomendaciones','Recomendaciones'],['metas','Metas'],['simulador','Simulador']];
  const idx=Math.max(0,segs.findIndex(([k])=>k===ui.strategySeg));
  const body=ui.strategySeg==='metas'?vMetas():ui.strategySeg==='simulador'?vSimulador():vRecomendaciones();
  return `<div class="head"><div><div class="kicker">Hacia dónde mandar tu dinero</div><h1>Estrategia</h1></div></div>
  <div class="seg" style="grid-template-columns:repeat(3,minmax(0,1fr))"><span class="thumb" style="width:calc(33.333% - 2px);transform:translateX(${idx*100}%)"></span>${segs.map(([k,l])=>`<button data-action="strategy-seg" data-v="${k}" aria-pressed="${ui.strategySeg===k}" style="font-size:13px">${l}</button>`).join('')}</div>
  <div id="estrategia-body" style="display:flex;flex-direction:column;gap:14px">${body}</div>`;
}
function goalForm(existing){
  if(!state.accounts.length){accountForm();return;}
  const g=existing||{},kind=g.kind||'save';
  modal(g.id?'Editar meta':'Nueva meta',input('name','Nombre de la meta',g.name||'','text','required maxlength="80"')+select('kind','Tipo',{save:'Ahorrar un monto',payoff:'Liquidar una deuda'},kind)+select('accountId',kind==='save'?'Cuenta donde ahorras':'Deuda a liquidar',opts(a=>kind==='save'?!debt(a):debt(a),g.accountId),g.accountId)+(kind==='save'?input('target','Monto meta',g.target?g.target/100:'','number','required min="0.01" step="0.01"'):'<p class="subtle">El avance se calcula desde el saldo que debes hoy hasta $0.</p>')+input('targetDate','Fecha meta (opcional)',g.targetDate||'','date',''),async f=>{
    const next=structuredClone(state);next.goals??=[];
    const a=account(f.accountId);if(!a)throw Error('Selecciona una cuenta válida.');
    const item={id:g.id||uid(),name:f.name,kind:f.kind,accountId:f.accountId,targetDate:f.targetDate||null};
    if(f.kind==='save'){item.target=cents(f.target);}else{const p=payoff(state,f.accountId);item.baseline=(g.kind==='payoff'&&g.accountId===f.accountId&&g.baseline)||(p?p.outstanding:0);}
    if(g.id)next.goals=next.goals.map(x=>x.id===g.id?item:x);else next.goals.push(item);
    await persist(next);
  });
  const kSel=$('[name=kind]');kSel.onchange=()=>{const draft=Object.fromEntries(new FormData($('#form')));goalForm({...g,kind:draft.kind,name:draft.name});};
}
function deleteGoalForm(g){if(!g)return;modal('Eliminar meta',`<p>Vas a eliminar la meta <strong>${esc(g.name)}</strong>.</p>`,async()=>{const next=structuredClone(state);next.goals=(next.goals||[]).filter(x=>x.id!==g.id);await persist(next);});}

function vSalud(){
  const cur=ui.currency,T=today(),h=health(cur),defs=indicatorDefs(h,cur);
  const refs=[];for(let i=5;i>=1;i--)refs.push(monthDate(T,-i,31));refs.push(T);
  const hist=refs.map(r=>({r,h:health(cur,r)}));const maxNet=Math.max(1,...hist.map(x=>Math.abs(x.h.net)));
  const weakest=defs.filter(d=>d.s).sort((a,b)=>h.pts[a.k](h.I[a.k])-h.pts[b.k](h.I[b.k]))[0];
  const strong=defs.filter(d=>d.s&&d.s[1]==='st-ok').map(d=>d.name.toLowerCase());
  const okN=defs.filter(d=>d.s&&d.s[1]==='st-ok').length,warnN=defs.filter(d=>d.s&&d.s[1]!=='st-ok').length;
  const mlabel=r=>cap(new Date(r+'T12:00:00').toLocaleDateString('es-MX',{month:'short'}).replace('.',''));
  return `
  <div style="display:flex;flex-direction:column;gap:2px;padding:0 4px"><div class="kicker">${monthYear(T.slice(0,7))} · ${cur}</div><h1>Salud financiera</h1></div>
  <div class="card" style="gap:18px">
    <div style="display:flex;align-items:center;gap:20px">${ring(h.score,136,14)}<div style="display:flex;flex-direction:column;gap:6px"><span style="font-size:24px;font-weight:700;color:${scoreColor(h.score)}">${scoreLabel(h.score)}</span><span style="font-size:15px;line-height:1.4;color:var(--soft)">${strong.length?cap(strong.slice(0,2).join(' y '))+' van bien. ':''}${weakest&&weakest.s[1]!=='st-ok'?'Mejorar tu '+weakest.name.toLowerCase()+' es lo que más te haría avanzar.':''}</span></div></div>
    <div style="display:flex;flex-direction:column;gap:10px"><span class="label">Evolución del puntaje</span>
      <div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px;align-items:end;height:76px">${hist.map((x,i)=>`<div style="display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:76px;gap:4px"><span class="small" style="font-size:12px">${x.h.score??''}</span><div style="width:100%;border-radius:8px;height:${Math.max(6,(x.h.score||0)*.56)}px;background:${i===5?scoreColor(x.h.score):'#2E3A36'}"></div></div>`).join('')}</div>
      <div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px;text-align:center;font-size:13px;color:var(--muted)">${hist.map((x,i)=>`<span style="${i===5?'font-weight:700;color:var(--text)':''}">${i===5?'Hoy':mlabel(x.r)}</span>`).join('')}</div>
    </div>
  </div>
  <div class="row-between" style="padding:4px 4px 0;align-items:baseline"><h2 style="font-size:22px">Indicadores</h2><span class="small">${okN} bien · ${warnN} por mejorar</span></div>
  ${defs.map(d=>`<div class="card" style="gap:12px;border-radius:24px;padding:18px"><div class="row-between"><h3>${d.name}</h3><span class="status ${d.s?d.s[1]:'st-na'}">${d.s?d.s[0]:'Sin datos'}</span></div><div class="row-between" style="align-items:baseline"><span class="num" style="font-size:30px;font-weight:700;letter-spacing:-.8px">${d.value}</span><span class="small" style="font-size:14px;text-align:right">${d.goal}</span></div><div class="gauge"><div class="zones">${d.zones.map(z=>`<div style="width:${z[0]}%;background:${z[1]}"></div>`).join('')}</div>${d.s?`<span class="marker" style="--m:${d.m.toFixed(1)}%"></span>`:''}</div><p style="margin:0;font-size:15px;line-height:1.45;color:var(--soft)">${d.desc}</p></div>`).join('')}
  <div class="card" style="gap:12px;border-radius:24px;padding:18px"><div class="row-between"><h3>Patrimonio neto</h3><span class="status ${hist[5].h.net>=hist[4].h.net?'st-ok':'st-warn'}">${hist[5].h.net>=hist[4].h.net?'Creciendo':'Bajando'}</span></div><div class="row-between" style="align-items:baseline"><span class="num" style="font-size:30px;font-weight:700;letter-spacing:-.8px">${fmt0(h.net,cur)}</span><span class="num" style="font-size:15px;font-weight:600;color:${h.net-hist[4].h.net>=0?'var(--pos)':'var(--neg)'}">${signed0(h.net-hist[4].h.net,cur)} vs ${mlabel(refs[4]).toLowerCase()}</span></div>
    <div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px;align-items:end;height:64px">${hist.map((x,i)=>`<div style="border-radius:8px;height:${Math.max(6,Math.abs(x.h.net)/maxNet*62).toFixed(0)}px;background:${x.h.net<0?'#6B2E22':i===5?'var(--accent)':'#3A3B45'}"></div>`).join('')}</div>
    <p style="margin:0;font-size:15px;line-height:1.45;color:var(--soft)">Lo que tienes en todas tus cuentas en ${cur} menos lo que debes en tarjetas y deudas.</p></div>
  <details class="card" style="gap:10px"><summary style="font-size:16px;font-weight:600">Cómo se calcula</summary><p style="margin:0;font-size:15px;line-height:1.5;color:var(--soft)">Se usan tus movimientos realizados de los últimos 90 días, promediados por mes. El fondo de emergencia toma débito, efectivo, vales y ahorro. El uso de crédito compara lo que debes contra el límite de tus tarjetas. Los gastos fijos salen de tus costos recurrentes activos. El puntaje pondera ahorro (25%), fondo de emergencia (25%), crédito (20%), deuda (15%) y gastos fijos (15%); los indicadores sin datos no cuentan.</p></details>`;
}

function vAccount(id){
  const a=account(id);if(!a)return '<p class="empty">Esta cuenta ya no existe.</p>';
  const T=today(),v=accountBalance(a,T,false),vp=accountBalance(a,addDays(T,30),true),isDebt=debt(a);
  const days=Array.from({length:31},(_,i)=>{const d=addDays(T,i);return {d,v:d<a.asOf?null:accountBalance(a,d,true)};}).filter(x=>x.v!==null);
  const po=isDebt?payoff(state,id):null;
  const events=[];for(let off=0;off<=1;off++){if(a.type==='credit'&&a.cut)events.push({d:cardDate(T,off,a.cut),l:'Fecha de corte'});if(isDebt&&a.pay)events.push({d:cardDate(T,off,a.pay),l:'Fecha de pago'});}
  for(const t of state.transactions)if(t.status==='pending'&&(t.from===id||t.to===id)&&t.date>=T&&t.date<=addDays(T,30))events.push({d:t.date,l:t.concept,amt:(t.to===id?(t.received??t.amount):0)-(t.from===id?t.amount:0),id:t.id});
  events.sort((x,y)=>x.d.localeCompare(y.d));const evs=events.filter(e=>e.d>=T&&e.d<=addDays(T,30)).slice(0,6);
  let chart='';if(days.length>1)chart=lineChart(days.map(x=>({d:x.d,v:x.v})),addDays(T,-1),326,110)+`<div class="axis"><span>Hoy</span><span>+30 d</span></div>`;
  const fullHist=accountHistory(state,id).filter(t=>t.actual!==null);
  const histDone=fullHist.filter(t=>t.status==='done').reverse();
  const histPending=fullHist.filter(t=>t.status==='pending');
  const histRow=t=>`<div class="tx hist-row" style="padding-right:0"><button class="tx hist-row" style="padding:0;border:0;flex:1;min-width:0" data-action="edit" data-id="${esc(t.id)}"><span class="hist-row-top">${txIcon(t)}<span class="mid-col"><span class="t1">${esc(t.concept)}</span><span class="t2">${dayLabel(t.date)}</span></span></span><span class="hist-row-amt"><span class="amt num ${t.change>=0?'pos':'neg'}">${signed(t.change,a.currency)}</span><span class="small num">${fmt(t.status==='done'?t.actual:t.projected,a.currency)}</span></span></button></div>`;
  return `
  <div class="wallet w-${walletTheme(a)}" style="width:100%;min-height:170px;padding:20px;border-radius:28px;cursor:default"><span style="display:flex;justify-content:space-between;gap:10px"><span style="font-size:15px;font-weight:600;opacity:.9">${esc(a.name)}</span><span style="font-size:13px;opacity:.85">${types[a.type]} · ${a.currency}</span></span><span style="display:flex;flex-direction:column;gap:2px"><span style="font-size:13px;opacity:.85">${isDebt?'Debes hoy':'Saldo hoy'}</span><span class="num" style="font-size:36px;font-weight:700;letter-spacing:-1px">${fmt(isDebt?Math.abs(Math.min(0,v)):v,a.currency)}</span></span></div>
  <div class="grid2">
    ${isDebt?`<div class="card tight"><span class="label">Crédito disponible</span><span class="mid num">${a.limit?fmt0(a.limit+v,a.currency):'—'}</span><span class="small">${a.limit?'de '+fmt0(a.limit,a.currency):'sin límite registrado'}</span></div><div class="card tight"><span class="label">Se liquida</span><span class="mid">${po&&po.date?shortDate(po.date):po&&po.outstanding===0?'Al corriente':'Sin fecha'}</span><span class="small">${po&&po.date?'con los pagos programados':'faltan pagos por programar'}</span></div>`:`<div class="card tight"><span class="label">En 30 días</span><span class="mid num">${fmt0(vp,a.currency)}</span><span class="small">proyectado</span></div><div class="card tight"><span class="label">Cambio</span><span class="mid num ${vp-v>=0?'pos':'neg'}">${signed0(vp-v,a.currency)}</span><span class="small">por programados</span></div>`}
  </div>
  ${isDebt&&(a.cut||a.pay)?`<div class="card tight" style="flex-direction:row;justify-content:space-around;text-align:center"><span><span class="label" style="display:block">Corte</span><span class="mid">día ${a.cut||'—'}</span></span><span><span class="label" style="display:block">Pago</span><span class="mid">día ${a.pay||'—'}</span></span></div>`:''}
  <div class="card"><h2>Próximos 30 días</h2>${chart||'<p class="empty">Sin saldo inicial en este periodo.</p>'}${evs.length?`<div style="display:flex;flex-direction:column">${evs.map(e=>{const row=`<div class="settings-row" style="min-height:48px">${e.id?`<button type="button" class="mid-col" style="display:flex;flex-direction:column;min-width:0;text-align:left" data-action="edit" data-id="${esc(e.id)}">`:'<span style="display:flex;flex-direction:column;min-width:0">'}<span style="font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(e.l)}</span><span class="small">${dayLabel(e.d)}</span>${e.id?'</button>':'</span>'}${e.amt!==undefined?`<span class="num" style="font-size:15px;font-weight:600;color:${e.amt>=0?'var(--pos)':'var(--text)'}">${signed(e.amt,a.currency)}</span>`:''}</div>`;return e.id?swipeRow(row,{id:e.id,concept:e.l},esc):row;}).join('')}</div>`:''}</div>
  <div style="display:flex;flex-direction:column;gap:8px"><div class="row-between" style="padding:0 4px"><h2>Historial</h2><span class="small">saldo tras cada movimiento</span></div>
  <div class="hist-split">
    <div class="hist-col"><div class="hist-col-head"><span class="hist-col-title">Realizados</span><span class="small">${histDone.length}</span></div><div class="list">${histDone.length?histDone.map(t=>swipeRow(histRow(t),t,esc)).join(''):'<p class="empty">Sin movimientos.</p>'}</div></div>
    <div class="hist-col"><div class="hist-col-head"><span class="hist-col-title">Programados</span><span class="small">${histPending.length}</span></div><div class="list">${histPending.length?histPending.map(t=>swipeRow(histRow(t),t,esc)).join(''):'<p class="empty">Sin programados.</p>'}</div></div>
  </div></div>
  ${sharedAccountSection(a)}
  ${a.__shared?'':`<button class="btn ghost" data-action="account-edit" data-id="${esc(a.id)}">Editar cuenta</button>`}`;
}

// Sección "Movimientos compartidos" en el detalle de una cuenta: aparece tanto si tú
// compartiste esta cuenta (es tuya, tiene código) como si te uniste a la de otra persona
// con un código. Cada movimiento muestra quién lo agregó indirectamente: el que creaste
// tú se puede deslizar para eliminar/editar, los de los demás se ven pero no se pueden
// tocar (ver sharedTxAsTransactions en shared-accounts.js — eso es lo que garantiza que
// cada persona solo modifique lo suyo, reforzado además por los permisos en Supabase).
// En vez del ícono de flecha (que no distingue quién hizo cada movimiento), muestra la foto
// de perfil de quien lo agregó — o sus iniciales si no tiene foto — con el mismo tamaño que
// .merchant-icon para no desalinear la fila, pero circular (para que se lea como "una
// persona" y no como "un comercio"). Para tus propios movimientos usa myProfile (ya
// disponible); para los de otra persona usa el caché que precarga refreshSharedData().
function sharedTxAvatarMarkup(t){
  const mine=t.creatorUserId===user?.id;
  const p=mine?myProfile:cachedProfile(t.creatorUserId);
  const hasPhoto=!!p?.avatar_url;
  return `<span class="merchant-icon" aria-hidden="true" style="border-radius:50%${hasPhoto?'':`;background:${mine?'var(--accent)':'#3A3B45'};color:${mine?'var(--accent-ink)':'#fff'};font-weight:700;font-size:16px`}">${hasPhoto?`<img src="${esc(p.avatar_url)}" alt="" style="border-radius:50%;padding:0;background:none;object-fit:cover">`:esc(profileInitials(p,mine?user?.email:''))}</span>`;
}
function sharedAccountSection(a){
  const said=sharedAccountIdFor(a);if(!said)return '';
  const list=sharedTxAsTransactions(a,user?.id);
  return `<div class="card"><div class="row-between" style="padding:0 4px"><h2>Movimientos compartidos</h2><button type="button" class="link" data-action="add-shared-tx" data-id="${esc(a.id)}">＋ Agregar</button></div><div class="list">${list.length?list.map(t=>{
    const row=`<div class="tx" style="padding-right:0">${t.__readonly?`<div class="tx" style="padding:0;border:0;flex:1;min-width:0">${sharedTxAvatarMarkup(t)}<span class="mid-col"><span class="t1">${esc(t.concept)}</span><span class="t2">${dayLabel(t.date)}</span></span>${txAmount(t)}</div>`:`<button type="button" class="tx" style="padding:0;border:0;flex:1;min-width:0" data-action="edit" data-id="${esc(t.id)}">${sharedTxAvatarMarkup(t)}<span class="mid-col"><span class="t1">${esc(t.concept)}</span><span class="t2">${dayLabel(t.date)}</span></span>${txAmount(t)}</button>`}</div>`;
    return t.__readonly?row:swipeRow(row,t,esc,{noDuplicate:true});
  }).join(''):'<p class="empty">Nadie ha agregado movimientos compartidos todavía.</p>'}</div></div>`;
}

/* ========================================================================
   Hoja (modal genérico): campos de formulario — misma lógica de datos que antes
   ======================================================================== */
const input=(key,label,value='',type='text',extra='')=>`<label>${label}<input name="${key}" type="${type}" value="${esc(value)}" ${extra}></label>`;

const select=(key,label,options,value)=>`<label>${label}<select name="${key}">${Object.entries(options).map(([k,v])=>`<option value="${esc(k)}" ${k===value?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`;

const categoryOptions=()=>CATEGORIES;
const categoryField=(value='')=>select('category','Categoría',Object.fromEntries(categoryOptions().map(c=>[c,c])),canonicalCategory(value));
function checkCategory(value){if(!categoryOptions().includes(value))throw Error('Selecciona una categoría de la lista.');}
function businessField(value=''){const businesses=[...new Set([...state.transactions,...state.rules].map(t=>t.business?.trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));return input('business','Negocio (selecciona o escribe uno nuevo)',value||'','text','maxlength="100" list="business-options"')+`<datalist id="business-options">${businesses.map(v=>`<option value="${esc(v)}"></option>`).join('')}</datalist>`;}
// Selector visual de color de tarjeta, estilo "más colores" de Excel: un botón para
// "Automático" (el color se deduce del nombre del banco, como antes) y una cuadrícula de
// muestras degradadas (una por cada color de walletColors, salvo "auto"). El valor real
// vive en un <input type=hidden name=color>; bindColorField() (llamado tras modal()) conecta
// los clics. Devuelve el mismo campo "color" que antes usaba un <select>, así que el resto
// del formulario (accountForm) no cambia.
function colorField(value='auto'){
 const swatches=Object.entries(walletColors).filter(([k])=>k!=='auto').map(([k,label])=>
  `<button type="button" class="color-swatch w-${k}" data-color="${k}" aria-pressed="${k===value}" aria-label="${esc(label)}" title="${esc(label)}"><svg class="color-check" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg></button>`
 ).join('');
 return `<div class="color-field"><span class="color-field-label">Color de la tarjeta</span>
  <input type="hidden" name="color" value="${esc(value)}">
  <button type="button" class="color-auto-btn" data-color="auto" aria-pressed="${value==='auto'}">Automático <span class="small">(según el nombre del banco)</span></button>
  <div class="color-grid" role="group" aria-label="Colores disponibles">${swatches}</div>
 </div>`;
}
function bindColorField(root){
 const hidden=root.querySelector('input[name=color]'),buttons=[...root.querySelectorAll('.color-swatch,.color-auto-btn')];
 if(!hidden||!buttons.length)return;
 buttons.forEach(b=>b.onclick=()=>{hidden.value=b.dataset.color;buttons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));});
}
// Una cuenta PROPIA que ya compartiste con alguien: a partir de ahí, sus movimientos
// nuevos deben agregarse como "Movimiento compartido" (visible para ambos) y no como un
// movimiento individual normal (que la otra persona nunca vería, pero que de todos modos
// cambiaría el saldo que sí ve — ver syncSharedBase en shared-accounts.js). opts() las
// excluye por default de los selectores de cuenta; se le puede pasar el id ya asignado de
// un movimiento/regla/meta existente (editId) para no romper su edición si se compartió
// la cuenta después de crearlo.
const isSharedAccount=a=>!!(a&&sharedOwnedInfo(a.id));
const opts=(predicate=()=>true,...allowed)=>{const allow=new Set(allowed.filter(Boolean));return Object.fromEntries(state.accounts.filter(a=>!a.archived&&predicate(a)&&(!isSharedAccount(a)||allow.has(a.id))).map(a=>[a.id,a.name+' · '+a.currency+(isSharedAccount(a)?' · compartida':'')]));};

function modal(title,html,save){$('#modal-title').textContent=title;$('#save').textContent=title.startsWith('Eliminar')?'Eliminar':title.startsWith('Ver ')?'Cerrar':'Guardar';$('#fields').innerHTML=html;enhanceMoneyInputs($('#fields'));$('#error').textContent='';$('#form').onsubmit=async e=>{e.preventDefault();$('#fields').querySelectorAll('.money-entry').forEach(el=>el.dispatchEvent(new Event('blur')));if(!e.target.reportValidity())return;$('#save').disabled=true;try{const after=await save(Object.fromEntries(new FormData(e.target)));closeModalSheet();if(typeof after==='function')after();}catch(e){$('#error').textContent=e.message;}finally{$('#save').disabled=false;}};openModalSheet();}

const cents=s=>{const n=Number(s);if(!Number.isFinite(n)||n<0)throw Error('Revisa el importe');return Math.round(n*100);};

function transactionForm(t={},confirming=false){if(!state.accounts.length){accountForm();return;}let finalizeExchange;const kind=t.kind||'expense',dual=['transfer','payment'].includes(kind);const currentSource=t.id&&kind==='msi'?(state.transactions.find(x=>x.parent===t.id&&x.status==='pending')||state.transactions.find(x=>x.parent===t.id))?.from||'':'';modal(confirming?'Confirmar movimiento':t.id?'Editar movimiento':'Nuevo movimiento',(t.paymentAllocation?'<p class="subtle">Este gasto ya se sumó a un pago programado. Si cambias su importe o cuenta, ajusta también ese pago.</p>':'')+select('kind','Tipo',kinds,kind)+input('concept','Concepto',t.concept||'','text','required maxlength="150"')+categoryField(t.category)+businessField(t.business)+input('notes','Notas de este movimiento',t.notes||'','text','maxlength="500"')+(t.id&&t.parent&&t.status==='pending'&&!confirming?select('scope','Aplicar cambios a',{one:'Solo este movimiento',future:'Este y los siguientes pagos pendientes'},'one'):'')+input('date','Fecha',confirming?today():(t.date||today()),'date','required')+select('from',kind==='income'?'Cuenta de ingreso':'Cuenta de origen',opts(a=>kind!=='msi'||debt(a),t.from||t.to),t.from||t.to)+ (dual?select('to','Cuenta destino',opts(a=>kind!=='payment'||debt(a)||a.type==='receivable',t.to),t.to):'')+input('amount','Importe',t.amount?t.amount/100:'','number','required min="0.01" step="0.01"')+(dual?input('received','Importe recibido (si cambia la moneda)',t.received?t.received/100:'','number','min="0.01" step="0.01"'):'')+(dual?exchangeFields({...t,status:confirming?'pending':t.status}):'')+select('status','Estado',{done:'Realizado',pending:'Programado'},t.status||'done')+(kind==='msi'&&!t.id?input('count','Mensualidades',6,'number','required min="2" max="60"')+input('first','Primer pago',monthDate(today(),1,22),'date','required')+select('source','Cuenta desde la que pagarás',opts(a=>!debt(a))):'')+(kind==='msi'&&t.id?'<p class="subtle">Si cambias el importe total, la tarjeta o la cuenta de pago, las mensualidades pendientes de esta compra se reestructuran automáticamente (se reparte lo que falte entre ellas). Las ya confirmadas no se tocan.</p>'+select('source','Cuenta desde la que pagas las mensualidades',opts(a=>!debt(a),currentSource),currentSource):'')+(state.accounts.some(isSharedAccount)?'<p class="subtle">Las cuentas que compartes no aparecen aquí: agrega sus movimientos desde "Movimientos compartidos", en la pantalla de esa cuenta.</p>':''),async f=>{checkCategory(f.category);const next=structuredClone(state),a=account(f.from),amount=cents(f.amount);if(!amount)throw Error('El importe debe ser mayor a cero');if(dual&&f.from===f.to)throw Error('Las cuentas deben ser diferentes');if(dual&&a.currency!==account(f.to)?.currency&&!f.received)throw Error('Indica el importe recibido en la moneda destino');if(isSharedAccount(a)&&f.from!==t.from&&f.from!==t.to)throw Error('Esa cuenta es compartida: agrega este movimiento desde "Movimientos compartidos", en su propia pantalla.');if(dual&&isSharedAccount(account(f.to))&&f.to!==t.to)throw Error('Esa cuenta es compartida: agrega este movimiento desde "Movimientos compartidos", en su propia pantalla.');if(f.source&&isSharedAccount(account(f.source))&&f.source!==currentSource)throw Error('Esa cuenta es compartida: agrega este movimiento desde "Movimientos compartidos", en su propia pantalla.');const item={...t,id:t.id||uid(),concept:f.concept,category:f.category||'',business:f.business||'',notes:f.notes||'',date:f.date,kind:kind,amount,status:f.status,from:kind==='income'?null:f.from,to:kind==='income'?f.from:dual?f.to:null,received:dual?(f.received?cents(f.received):amount):undefined};if(finalizeExchange)await finalizeExchange(item);saveTransactionEdit(next,item,confirming?'one':f.scope||'one');if(kind==='msi'&&!t.id){if(f.first<f.date)throw Error('El primer pago no puede preceder a la compra');if(!f.source||account(f.source).currency!==a.currency)throw Error('Selecciona una cuenta de pago en la misma moneda');installments(amount,Number(f.count),f.first).forEach((p,i)=>next.transactions.push({id:uid(),parent:item.id,category:f.category||'',business:f.business||'',kind:'payment',concept:f.concept+' · '+(i+1)+'/'+f.count,from:f.source,to:f.from,date:p.date,amount:p.amount,status:'pending'}));}if(kind==='msi'&&t.id){const pend=next.transactions.filter(x=>x.parent===item.id&&x.status==='pending');if(item.from!==t.from)pend.forEach(x=>x.to=item.from);if(f.source){if(!account(f.source)||account(f.source).currency!==a.currency)throw Error('Selecciona una cuenta de pago en la misma moneda.');pend.forEach(x=>x.from=f.source);}if(amount!==t.amount){const doneAmt=next.transactions.filter(x=>x.parent===item.id&&x.status==='done').reduce((s,x)=>s+x.amount,0),remaining=amount-doneAmt;if(!pend.length)throw Error('Todas las mensualidades de esta compra ya están confirmadas; el importe total no se puede cambiar.');if(remaining<=0)throw Error('El nuevo importe no puede ser menor o igual a lo que ya se pagó ('+money(doneAmt,a.currency)+').');const pendSorted=[...pend].sort((x,y)=>x.date.localeCompare(y.date)),base=Math.floor(remaining/pendSorted.length);pendSorted.forEach((x,i)=>{x.amount=base+(i===pendSorted.length-1?remaining-base*pendSorted.length:0);});}}await persist(next);if(kind==='expense'&&debt(a)&&!item.paymentAllocation)return ()=>allocationForm(item.id);});if(dual)finalizeExchange=bindExchange($('#fields'),t,state.accounts);const k=$('[name=kind]');k.disabled=!!t.id;k.onchange=()=>{const draft=Object.fromEntries(new FormData($('#form')));transactionForm({kind:draft.kind,concept:draft.concept,category:draft.category,business:draft.business,notes:draft.notes,date:draft.date,amount:draft.amount?cents(draft.amount):undefined});};if(kind==='msi'&&!t.id){const suggest=()=>{const a=account($('[name=from]').value),d=$('[name=date]').value;if(!a||!d)return;const shift=Number(d.slice(8))>(a.cut||31)?1:0;let first=cardDate(d,shift,Number(a.pay)||22);if(first<=d)first=cardDate(first,1,Number(a.pay)||22);$('[name=first]').value=first;};$('[name=from]').onchange=suggest;$('[name=date]').onchange=suggest;suggest();}}

function allocationForm(expenseId){
 const expense=state.transactions.find(t=>t.id===expenseId);if(!expense)return;
 const a=account(expense.from),candidates=paymentCandidates(state,expense),auto=autoPaymentWindow(state,expense);
 const format=n=>new Intl.NumberFormat('es-MX',{style:'currency',currency:a.currency}).format(n/100);
 const autoCreates=!!(auto&&!auto.candidate);
 const showMode=candidates.length>1||(autoCreates&&candidates.length>0);
 // Si la cuenta que se usó la última vez para pagar esta tarjeta ya es una cuenta
 // compartida, no se puede reusar en automático (crearía un pago individual que la otra
 // persona no vería): se obliga a elegir otra cuenta, igual que si nunca hubiera una
 // sugerencia.
 const suggestedSource=defaultPaymentSource(state,a.id);
 const needsSource=autoCreates&&(!suggestedSource||isSharedAccount(account(suggestedSource)));
 const autoLabel=!auto?'Sumar automáticamente al pago más próximo':auto.candidate?`Sumar automáticamente al pago del ${auto.candidate.date} (periodo de corte hasta el ${auto.cutEnd})`:`Crear un pago nuevo el ${auto.payDate} (periodo de corte hasta el ${auto.cutEnd})`;
 const canAllocate=candidates.length>0||autoCreates;
 modal('Asignar gasto a un pago',`<p>El gasto <strong>${esc(expense.concept)}</strong> por ${money(-expense.amount,a.currency)} ya está guardado.</p>`+(canAllocate?(showMode?select('mode','Cómo asignarlo',{auto:autoLabel,choose:'Elegir el pago'},'auto'):'')+(needsSource?`<div id="alloc-source"><p>No hay un pago registrado antes para esta tarjeta: elige desde qué cuenta se pagará.</p>`+select('source','Cuenta de origen',opts(x=>!debt(x)&&x.currency===a.currency))+`</div>`:'')+(candidates.length?`<div id="alloc-choice"${showMode?' hidden':''}><p>Elige el pago de ${esc(a.name)} al que quieres sumarlo. Solo cambiará este pago.</p>`+select('payment','Pago programado',Object.fromEntries(candidates.map(t=>[t.id,`${t.date} · ${t.concept} · ${format(t.received??t.amount)} → ${format((t.received??t.amount)+expense.amount)}`])),candidates[0].id)+`</div>`:'')+`<p class="subtle">En otra moneda se conserva el importe destino y se estima el origen con la tasa del pago. Si después editas o eliminas el gasto, revisa también el pago asignado.</p>`:'<p>No hay pagos pendientes ni una fecha de corte/pago configurada para crear uno automáticamente. Crea un pago desde + → Pago de deuda / tarjeta, o configura el día de corte y de pago de la tarjeta. El gasto se conservará aunque cierres este aviso.</p>'),async f=>{
  if(!canAllocate)return;
  const mode=showMode?f.mode:'auto';
  if(mode==='choose'){if(!candidates.length)return;await persist(allocateExpense(state,expenseId,f.payment));notify('Gasto sumado al pago seleccionado.');return;}
  if(auto&&auto.candidate){await persist(allocateExpense(state,expenseId,auto.candidate.id));notify('Gasto sumado al pago seleccionado.');return;}
  if(autoCreates){
   const sourceId=f.source||suggestedSource;
   const source=account(sourceId);
   if(!source)throw Error('Selecciona la cuenta desde la que pagarás.');
   if(source.currency!==a.currency)throw Error('La cuenta de origen debe tener la misma moneda que la tarjeta.');
   if(isSharedAccount(source))throw Error('Esa cuenta es compartida: agrega este pago desde "Movimientos compartidos", en su propia pantalla.');
   const payment={id:uid(),kind:'payment',concept:'Pago de '+a.name,category:'Pago de tarjeta',from:sourceId,to:a.id,date:auto.payDate,amount:expense.amount,received:expense.amount,status:'pending'};
   await persist(createAutoPayment(state,expenseId,payment));
   notify('Se creó un pago nuevo el '+auto.payDate+' y se le sumó el gasto.');
   return;
  }
  if(!candidates.length)return;
  await persist(allocateExpense(state,expenseId,candidates[0].id));
  notify('Gasto sumado al pago seleccionado.');
 });
 $('#save').textContent=canAllocate?'Sumar al pago':'Entendido';
 if(showMode){const modeSel=$('[name=mode]'),box=$('#alloc-choice'),src=$('#alloc-source');modeSel.onchange=()=>{if(box)box.hidden=modeSel.value!=='choose';if(src)src.hidden=modeSel.value!=='auto';};}
}

// Igual que refreshShared(), pero también precarga (en segundo plano, sin bloquear al que
// llama) los perfiles de quienes agregaron cada movimiento compartido, para poder mostrar
// su foto/iniciales en vez del ícono de flecha en "Movimientos compartidos" — ver
// sharedTxAvatarMarkup(). Se re-renderiza sola cuando esos perfiles llegan, igual que
// myProfile al iniciar sesión.
async function refreshSharedData(){
  await refreshShared(client,user.id);
  refreshOtherProfiles(client,sharedCreatorIds()).then(renderAll).catch(()=>{});
}

// ---------- Cuentas compartidas: unirse con código, agregar/editar/eliminar un
// movimiento compartido (ver shared-accounts.js para el resto: compartir/dejar de
// compartir vive dentro de accountForm, más abajo). ----------
function joinSharedAccountForm(){
  if(!client||!user){notify('Inicia sesión para unirte a una cuenta compartida.');return;}
  modal('Unirme con código',input('code','Código que te compartieron','','text','required maxlength="20"'),async f=>{
    await joinSharedAccount(client,f.code);
    await refreshSharedData();
    ensureCurrency();renderAll();
    notify('Te uniste a la cuenta compartida.');
  });
}
function addSharedTxForm(a){
  if(!a){notify('Esta cuenta ya no existe.');return;}
  const said=sharedAccountIdFor(a);
  if(!said){notify('Esta cuenta ya no está compartida.');return;}
  modal('Nuevo movimiento compartido',select('kind','Tipo',{expense:'Gasto',income:'Ingreso'},'expense')+input('concept','Concepto','','text','required maxlength="150"')+categoryField('')+input('date','Fecha',today(),'date','required')+input('amount','Importe','','number','required min="0.01" step="0.01"'),async f=>{
    checkCategory(f.category);
    await addSharedTransaction(client,said,user.id,{kind:f.kind,amount:cents(f.amount),concept:f.concept,category:f.category||'',date:f.date});
    await refreshSharedData();
    renderAll();
  });
}
function editSharedTxForm(sharedTxId){
  const rawId=sharedTxId.replace(/^stx:/,'');
  const accts=[...state.accounts.filter(x=>sharedOwnedInfo(x.id)),...sharedJoinedAccounts()];
  let t=null;
  for(const acc of accts){const found=sharedTxAsTransactions(acc,user?.id).find(x=>x.id===sharedTxId);if(found){t=found;break;}}
  if(!t||t.__readonly){notify('Solo quien creó este movimiento puede editarlo.');return;}
  modal('Editar movimiento compartido',select('kind','Tipo',{expense:'Gasto',income:'Ingreso'},t.kind)+input('concept','Concepto',t.concept||'','text','required maxlength="150"')+categoryField(t.category)+input('date','Fecha',t.date,'date','required')+input('amount','Importe',t.amount/100,'number','required min="0.01" step="0.01"'),async f=>{
    checkCategory(f.category);
    await editSharedTransaction(client,rawId,{kind:f.kind,amount:cents(f.amount),concept:f.concept,category:f.category||'',date:f.date});
    await refreshSharedData();
    renderAll();
  });
}
function deleteSharedTxForm(sharedTxId){
  modal('Eliminar movimiento',`<p>¿Eliminar este movimiento compartido? Esta acción no se puede deshacer.</p>`,async()=>{
    await deleteSharedTransaction(client,sharedTxId.replace(/^stx:/,''));
    await refreshSharedData();
    renderAll();
  });
}
function accountForm(a={}){modal('Configurar cuenta',input('name','Nombre',a.name||'','text','required maxlength="80"')+select('type','Tipo',types,a.type||'debit')+input('model','Modelo de tarjeta (opcional)',a.model||'','text','maxlength=80')+colorField(a.color||'auto')+select('currency','Moneda',{MXN:'MXN',CAD:'CAD',USD:'USD',EUR:'EUR'},a.currency||'MXN')+input('opening','Saldo inicial (negativo si debes)',(a.opening||0)/100,'number','required step="0.01"')+input('asOf','Saldo al inicio del día',a.asOf||today(),'date','required')+input('limit','Límite de crédito',(a.limit||0)/100,'number','min="0" step="0.01"')+input('cut','Día de corte',a.cut||'','number','min="1" max="31"')+input('pay','Día de pago',a.pay||'','number','min="1" max="31"')+select('available','Incluir en dinero disponible',{yes:'Sí',no:'No'},a.available?'yes':'no')+select('archived','Estado',{no:'Activa',yes:'Archivada'},a.archived?'yes':'no')+shareSectionFields(a)+(a.id?`<p><button type="button" id="delete-account" class="link" style="color:#C0392B">Eliminar esta cuenta</button></p>`:''),async f=>{const next=structuredClone(state);if(a.id&&next.transactions.some(t=>t.from===a.id||t.to===a.id)&&(a.currency!==f.currency||a.type!==f.type))throw Error('Una cuenta con movimientos debe conservar su moneda y tipo. Crea otra cuenta.');const item={id:a.id||uid(),name:f.name,model:f.model,color:f.color,type:f.type,currency:f.currency,opening:Math.round(Number(f.opening)*100),asOf:f.asOf,limit:cents(f.limit),cut:Number(f.cut)||null,pay:Number(f.pay)||null,available:f.available==='yes'&&!['credit','loan','vouchers','receivable'].includes(f.type),archived:f.archived==='yes'};if(a.id)next.accounts=next.accounts.map(x=>x.id===a.id?item:x);else next.accounts.push(item);await persist(next);});bindColorField($('#fields'));if(a.id)$('#delete-account').onclick=()=>deleteAccountForm(a);bindShareSection(a);}

// "Compartir esta cuenta" dentro del formulario de edición: solo para una cuenta propia
// (no una virtual de alguien más) ya existente, y solo con sesión activa (compartir
// necesita el backend real). Comparte/deja de compartir de inmediato (no espera a que se
// guarde el formulario completo) y vuelve a abrir el mismo formulario para reflejar el
// resultado.
// Antes de compartir, si la cuenta ya tiene saldo o movimientos, se avisa que ese saldo
// se vuelve el punto de partida que verá la otra persona (el detalle de los movimientos
// que lo formaron sigue siendo privado — "se migra" el número, no la lista) y que, de
// ahí en adelante, los movimientos nuevos de esta cuenta deben agregarse como
// "Movimiento compartido" en vez de desde "Nuevo movimiento" (ver opts() e isSharedAccount
// más abajo, que es lo que realmente bloquea los movimientos individuales nuevos).
function shareAccountForm(a){
  const bal=accountBalance(a,today(),false),hasHistory=state.transactions.some(t=>t.from===a.id||t.to===a.id);
  const warn=bal!==0||hasHistory;
  const body=(warn?`<p>Esta cuenta ya tiene ${hasHistory?'movimientos y un saldo':'saldo'} de ${money(bal,a.currency)}.</p><ul style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px"><li>Ese saldo se vuelve el punto de partida que verá la otra persona; el detalle de los movimientos que lo formaron sigue siendo privado.</li><li>De aquí en adelante, los movimientos nuevos de esta cuenta se agregan desde "Movimientos compartidos" (no desde "Nuevo movimiento"), para que los vean los dos.</li></ul>`:`<p>Vas a compartir esta cuenta. De aquí en adelante, sus movimientos se agregan desde "Movimientos compartidos" (no desde "Nuevo movimiento"), para que los vean los dos.</p>`);
  modal('Compartir esta cuenta',body,async()=>{
    await shareAccount(client,user.id,a);
    await refreshSharedData();
    return ()=>accountForm(a);
  });
  $('#save').textContent='Compartir';
}
function shareSectionFields(a){
  if(!(a.id&&!a.__shared&&client&&user))return '';
  const info=sharedOwnedInfo(a.id);
  return `<div class="settings-row" style="flex-direction:column;align-items:flex-start;gap:8px">${info?`<span class="small">Compartida · código <strong style="font-size:16px;letter-spacing:1px">${esc(info.share_code)}</strong> · quien lo tenga puede agregarle movimientos desde "Movimientos compartidos" (los movimientos individuales de esta pantalla ya no están disponibles para esta cuenta)</span><button type="button" id="unshare-account" class="link" style="color:#C0392B">Dejar de compartir</button>`:`<span class="small">Comparte esta cuenta con un código para que otra persona pueda agregarle gasto/ingreso desde su propia sesión.</span><button type="button" id="share-account" class="link">Compartir esta cuenta</button>`}</div>`;
}
function bindShareSection(a){
  if(!(a.id&&!a.__shared&&client&&user))return;
  const shareBtn=$('#share-account'),unshareBtn=$('#unshare-account');
  if(shareBtn)shareBtn.onclick=()=>shareAccountForm(a);
  if(unshareBtn)unshareBtn.onclick=async()=>{try{unshareBtn.disabled=true;const info=sharedOwnedInfo(a.id);if(info)await revokeShare(client,info.id);await refreshSharedData();accountForm(a);}catch(e){notify(e.message);unshareBtn.disabled=false;}};
}
// Eliminar cuenta (desde Ajustes → Mis cuentas → tocar la cuenta → "Eliminar esta
// cuenta"). Si tiene movimientos/reglas/metas asociadas no se borra (se perdería
// historial y quedarían referencias rotas); en ese caso se ofrece archivarla en su
// lugar, que ya existía y sigue conservando todo.
function deleteAccountForm(a){
 if(!a)return;
 const refs=accountRefs(state,a.id),total=refs.transactions+refs.rules+refs.goals;
 if(total){
  const parts=[];
  if(refs.transactions)parts.push(refs.transactions+' '+(refs.transactions===1?'movimiento':'movimientos'));
  if(refs.rules)parts.push(refs.rules+' '+(refs.rules===1?'regla recurrente':'reglas recurrentes'));
  if(refs.goals)parts.push(refs.goals+' '+(refs.goals===1?'meta':'metas'));
  modal('No se puede eliminar',`<p>La cuenta <strong>${esc(a.name)}</strong> tiene ${parts.join(', ')} ${total===1?'asociado':'asociados'}, así que no se puede eliminar sin perder ese historial.</p><p>Si ya no la usas, puedes archivarla en su lugar: desaparece de las pantallas principales pero conserva todo su historial, y la puedes reactivar cuando quieras.</p>`,async()=>{const next=structuredClone(state);next.accounts=next.accounts.map(x=>x.id===a.id?{...x,archived:true}:x);await persist(next);});
  $('#save').textContent='Archivar en su lugar';
  return;
 }
 modal('Eliminar cuenta',`<p>Vas a eliminar <strong>${esc(a.name)}</strong>. Esta acción no se puede deshacer.</p>`,async()=>{await persist(removeAccount(state,a.id));});
 $('#save').textContent='Eliminar';
}

function ruleForm(existing){const r=existing||{},income=r.kind==='income';if(!state.accounts.length)return accountForm();modal((r.id?'Editar ':'Programar ')+(income?'ingreso recurrente':'costo recurrente'),(r.id?'<p>Se reemplazarán los pagos pendientes de esta regla. Los realizados y los ajustados individualmente se conservan. Las fechas eliminadas no se vuelven a generar.</p>':'')+input('concept','Concepto',r.concept||'','text','required')+categoryField(r.category)+businessField(r.business)+select(income?'to':'from',income?'Cuenta de ingreso':'Cuenta',opts(undefined,income?r.to:r.from),income?r.to:r.from)+input('amount','Importe por pago',r.amount?r.amount/100:'','number','required min="0.01" step="0.01"')+input('first','Primera fecha del calendario',r.first||today(),'date','required')+input('every','Repetir cada',r.every||1,'number','required min="1" max="365"')+select('unit','Unidad',{days:'Días',weeks:'Semanas',months:'Meses',years:'Años'},r.unit||'months')+select('duration','Duración',{count:'Número fijo de fechas',indefinite:'Indefinido (se extiende solo)'},r.indefinite?'indefinite':'count')+input('count','Número de fechas del calendario',r.count||12,'number','required min="1" max="60"')+'<p class="subtle" id="indefinite-note" hidden>No hay que volver a guardar la regla: mientras uses la app, se van generando solas las fechas que falten para cubrir siempre los próximos 24 meses.</p>',async f=>{checkCategory(f.category);const chosen=f[income?'to':'from'];if(isSharedAccount(account(chosen))&&chosen!==(income?r.to:r.from))throw Error('Esa cuenta es compartida: agrega sus movimientos desde "Movimientos compartidos", en su propia pantalla, no con una regla recurrente.');const indefinite=f.duration==='indefinite';await persist(saveRule(state,{...f,kind:income?'income':'expense',id:r.id||uid(),amount:cents(f.amount),count:indefinite?undefined:Number(f.count),every:Number(f.every),indefinite},uid));});const durationSel=$('[name=duration]'),countLabel=$('[name=count]').closest('label'),note=$('#indefinite-note');const syncDuration=()=>{const isIndefinite=durationSel.value==='indefinite';countLabel.hidden=isIndefinite;$('[name=count]').required=!isIndefinite;note.hidden=!isIndefinite;};durationSel.onchange=syncDuration;syncDuration();}
function deleteTransactionForm(t){if(!t)return;const bankPayroll=t.payrollId&&(t.payrollPart==='bank'||(!t.payrollPart&&!t.concept.startsWith('Vales de despensa')));modal('Eliminar movimiento',`<p>Vas a eliminar <strong>${esc(t.concept)}</strong>, del ${t.date}, por ${money(t.amount,account(t.from||t.to)?.currency)}. Los saldos se recalcularán.</p>${t.paymentAllocation?'<p>Este gasto se sumó a un pago programado. Revisa ese pago después de eliminarlo.</p>':''}${bankPayroll?'<p>También se eliminará el desglose asociado a esta nómina. Otros depósitos vinculados, como vales históricos, se conservarán.</p>':''}${t.parent?'<p>Se elimina solo este movimiento; los demás pagos de la recurrencia se conservan.</p>':''}`+(t.kind==='msi'?select('cancel','Cuotas programadas de esta compra',{yes:'Eliminar también las pendientes; conservar las realizadas',no:'Conservar todas las cuotas'},'yes'):''),async f=>{await persist(removeTransaction(state,t.id,f.cancel==='yes'));});}
function deleteRuleForm(r){if(!r)return;modal('Eliminar regla recurrente',`<p>Vas a eliminar la regla <strong>${esc(r.concept)}</strong>. Sus movimientos ya realizados se conservarán.</p>`+select('pending','Movimientos pendientes',{remove:'Eliminar los pendientes de esta regla',keep:'Conservarlos como movimientos independientes'},'remove'),async f=>{await persist(removeRule(state,r.id,f.pending==='remove'));});}

function payrollForm(existing){try{openPayroll({state,modal,persist,uid,today,esc,money,existing:existing?.id?existing:undefined});}catch(e){notify(e.message);}}

new MutationObserver(()=>enhanceMoneyInputs($('#fields'))).observe($('#fields'),{childList:true,subtree:true});

function accessForm(register=false){
 modal(register?'Crear cuenta':'Iniciar sesión',`<p class="subtle">${register?'Crea tu acceso personal. Tus cuentas y movimientos estarán separados de los de otros usuarios.':'Accede a tus cuentas y movimientos.'}</p>`+input('email','Correo','','email','required autocomplete="email"')+input('password','Contraseña','','password',`required minlength="8" autocomplete="${register?'new-password':'current-password'}"`)+(register?input('confirmPassword','Confirmar contraseña','','password','required minlength="8" autocomplete="new-password"'):'<p><button type="button" id="forgot-password" class="link">¿Olvidaste tu contraseña?</button></p>')+`<p>${register?'¿Ya tienes cuenta?':'¿No tienes cuenta?'} <button type="button" id="switch-access">${register?'Iniciar sesión':'Crear cuenta'}</button></p>`,async f=>{
  if(!register){const {error}=await client.auth.signInWithPassword({email:f.email.trim(),password:f.password});if(error)throw error;return;}
  if(f.password!==f.confirmPassword)throw Error('Las contraseñas no coinciden.');
  const {data,error}=await client.auth.signUp({email:f.email.trim(),password:f.password,options:{emailRedirectTo:new URL('./',window.location.href).href}});
  if(error){const messages={signup_disabled:'El registro aún no está habilitado. Contacta al administrador.',email_address_not_authorized:'El envío de confirmaciones aún no está habilitado para este correo. Contacta al administrador.',over_email_send_rate_limit:'Se alcanzó el límite de correos. Inténtalo más tarde.',weak_password:'Elige una contraseña más segura.'};throw Error(messages[error.code]||error.message);}
  notify(data.session?'Cuenta creada. Ya puedes configurar tus cuentas.':'Revisa tu correo para confirmar el registro. Si ya tenías cuenta, inicia sesión con tu contraseña.');
 });passwordToggles($('#fields'));$('#save').textContent=register?'Crear cuenta':'Iniciar sesión';$('#switch-access').onclick=()=>accessForm(!register);
 if(!register)$('#forgot-password').onclick=()=>forgotPasswordForm();
}
// Recuperar contraseña (Supabase): se envía un correo con un enlace que trae un token de
// recuperación; al volver a la app con ese enlace, Supabase dispara el evento
// PASSWORD_RECOVERY (ver onAuthStateChange más abajo) y ahí se abre newPasswordForm().
function forgotPasswordForm(){
 modal('Recuperar contraseña',`<p class="subtle">Te enviaremos un correo con un enlace para crear una nueva contraseña.</p>`+input('email','Correo','','email','required autocomplete="email"'),async f=>{
  const {error}=await client.auth.resetPasswordForEmail(f.email.trim(),{redirectTo:new URL('./',window.location.href).href});
  if(error)throw error;
  notify('Si ese correo tiene una cuenta, te enviamos un enlace para restablecer tu contraseña.');
 });$('#save').textContent='Enviar enlace';
}
function newPasswordForm(){
 modal('Nueva contraseña',`<p class="subtle">Elige una nueva contraseña para tu cuenta.</p>`+input('password','Nueva contraseña','','password','required minlength="8" autocomplete="new-password"')+input('confirmPassword','Confirmar contraseña','','password','required minlength="8" autocomplete="new-password"'),async f=>{
  if(f.password!==f.confirmPassword)throw Error('Las contraseñas no coinciden.');
  const {error}=await client.auth.updateUser({password:f.password});
  if(error)throw error;
  notify('Contraseña actualizada.');
  location.assign(new URL('./',window.location.href).href);
 });passwordToggles($('#fields'));$('#save').textContent='Guardar';
}
function login(){if(!client){notify(SUPABASE_URL?'La conexión aún no está lista. Espera unos segundos o recarga la página.':'La conexión a Supabase está pendiente. Esta vista solo contiene ejemplos.');return;}if(user){client.auth.signOut();return;}accessForm();}

/* ========================================================================
   Perfil: nombre, apellido, teléfono (con código de país), foto (o iniciales de
   respaldo) y cambiar contraseña con sesión ya iniciada (distinto de
   newPasswordForm, que viene del enlace de "recuperar contraseña" y por eso
   recarga la página al terminar — aquí la sesión ya es válida, no hace falta).
   ======================================================================== */
function avatarMarkup(size){
 const p=myProfile;
 return p?.avatar_url?`<img src="${esc(p.avatar_url)}" alt="" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover;flex-shrink:0">`:`<span style="width:${size}px;height:${size}px;border-radius:50%;background:var(--accent);color:var(--accent-ink);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:${Math.round(size*0.4)}px;flex-shrink:0">${esc(profileInitials(p,user?.email))}</span>`;
}
function profileSummaryRow(){
 return `<button type="button" class="settings-row" data-action="profile" style="min-height:56px;gap:12px">${avatarMarkup(40)}<span class="mid-col" style="text-align:left;min-width:0"><span class="t1">${esc(profileName(myProfile)||'Completa tu perfil')}</span><span class="t2" style="overflow:hidden;text-overflow:ellipsis">${esc(user?.email||'')}</span></span></button>`;
}
function profileForm(){
 if(!client||!user){notify('Inicia sesión para ver tu perfil.');return;}
 const p=myProfile||{};
 modal('Mi perfil',
  `<div style="display:flex;flex-direction:column;align-items:center;gap:10px;padding:4px 0 8px">${avatarMarkup(84)}<button type="button" id="change-avatar" class="link">${p.avatar_url?'Cambiar foto':'Agregar foto'}</button></div>`+
  input('first_name','Nombre',p.first_name||'','text','maxlength="60"')+
  input('last_name','Apellido',p.last_name||'','text','maxlength="60"')+
  `<label>Correo electrónico<input type="email" value="${esc(user.email||'')}" disabled style="opacity:.7"></label>`+
  `<div class="row" style="display:flex;gap:10px">${select('phone_country_code','Código',COUNTRY_CODES,p.phone_country_code||'+52')}${input('phone_number','Teléfono',p.phone_number||'','tel','maxlength="20"')}</div>`+
  `<p><button type="button" id="change-password" class="link">Cambiar contraseña</button></p>`,
  async f=>{
   await saveProfile(client,user.id,f);
   myProfile={...p,...f};
   renderAll();
  }
 );
 $('#change-password').onclick=()=>changePasswordForm();
 $('#change-avatar').onclick=()=>$('#avatar-file').click();
}
function changePasswordForm(){
 modal('Cambiar contraseña',`<p class="subtle">Elige una nueva contraseña para tu cuenta.</p>`+input('password','Nueva contraseña','','password','required minlength="8" autocomplete="new-password"')+input('confirmPassword','Confirmar contraseña','','password','required minlength="8" autocomplete="new-password"'),async f=>{
  if(f.password!==f.confirmPassword)throw Error('Las contraseñas no coinciden.');
  const {error}=await client.auth.updateUser({password:f.password});
  if(error)throw error;
  notify('Contraseña actualizada.');
  return ()=>profileForm();
 });passwordToggles($('#fields'));$('#save').textContent='Guardar';
}

/* ========================================================================
   Hoja (modal genérico): abrir/cerrar
   ======================================================================== */
function openModalSheet(){document.body.classList.add('sheet-open');$('#sheet-body').scrollTop=0;}
function closeModalSheet(){document.body.classList.remove('sheet-open');}

/* ========================================================================
   Render y navegación (pantallas persistentes, panel push, pestañas)
   ======================================================================== */
const views={insights:vInsights,movimientos:vMovimientos,calendario:vCalendario,budget:vBudget,ajustes:vAjustes,estrategia:vEstrategia};
function reveal(el){if(!el)return;el.classList.remove('in');void el.offsetWidth;requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.add('in')));}
function render(which,animate){const el=$('#s-'+which);if(!el)return;el.innerHTML=views[which]();if(which==='estrategia')wireEstrategia();if(animate)reveal(el);else el.classList.add('in');}
function renderAll(){ensureCurrency();Object.keys(views).forEach(k=>render(k,false));if(ui.push)renderPush(false);}
function setTab(id){
  if(id===ui.tab){if(ui.push){pop();return;}const sc=document.querySelector(`[data-screen="${id}"] .scroller`);sc&&sc.scrollTo({top:0,behavior:'smooth'});return;}
  if(ui.push)pop();ui.tab=id;document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active',s.dataset.screen===id));
  document.querySelectorAll('[data-tab]').forEach(b=>{if(b.dataset.tab===id)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  const i=['insights','movimientos','calendario','budget','ajustes','estrategia'].indexOf(id);const pill=$('#tpill');if(pill)pill.style.transform=`translateX(${i*55}px)`;
  const mini=$('#mini-icon');if(mini)mini.innerHTML=`<path d="${svgI[id]}"/>`;setCompact(false);render(id,true);
}
function setCompact(v){ui.compact=v;document.body.classList.toggle('compact',v);}
function vOverdue(){
  const T=today(),list=state.transactions.filter(t=>t.status==='pending'&&t.date<T).sort((a,b)=>a.date.localeCompare(b.date));
  return `<div class="head"><div><div class="kicker">Sin confirmar</div><h1>Programados vencidos</h1></div></div>
  <p class="subtle">${list.length} ${list.length===1?'movimiento programado':'movimientos programados'} con fecha anterior a hoy, sin confirmar todavía.</p>
  <div class="list">${list.length?list.map(txRow).join(''):'<p class="empty">No tienes movimientos vencidos sin confirmar.</p>'}</div>`;
}
function renderPush(animate){const el=$('#push-content');el.innerHTML=ui.push.type==='salud'?vSalud():ui.push.type==='overdue'?vOverdue():vAccount(ui.push.id);$('#ptitle').textContent=ui.push.type==='salud'?'Salud financiera':ui.push.type==='overdue'?'Vencidos':(account(ui.push.id)?.name||'Cuenta');if(animate){el.classList.remove('in');setTimeout(()=>reveal(el),260);}else el.classList.add('in');}
function pushView(p){const backs={insights:'Insights',movimientos:'Movimientos',calendario:'Calendario',budget:'Budget',ajustes:'Ajustes',estrategia:'Estrategia'};$('#back-label').textContent=backs[ui.tab];ui.push=p;const sc=document.querySelector('[data-key="push"]');if(sc){sc.scrollTop=0;onScroll(sc);}renderPush(true);setCompact(false);requestAnimationFrame(()=>document.body.classList.add('pushed'));}
function pop(){document.body.classList.remove('pushed');ui.push=null;}
function onScroll(sc){const key=sc.dataset.key,y=sc.scrollTop,last=ui.scroll[key]||0;ui.scroll[key]=y;
  if(key==='push'){const bar=$('#pushbar');bar.classList.toggle('solid',y>20);$('#ptitle').style.opacity=clamp((y-30)/26,0,1);}
  else{const nb=sc.parentElement.querySelector('.navbar');if(nb)nb.style.opacity=clamp((y-24)/28,0,1);}
  if(y>140&&y>last+3)setCompact(true);else if(y<last-3||y<80)setCompact(false);}
document.addEventListener('DOMContentLoaded',bindScrollers);function bindScrollers(){document.querySelectorAll('.scroller').forEach(sc=>{if(sc.dataset.bound)return;sc.dataset.bound='1';let raf;sc.addEventListener('scroll',()=>{if(raf)return;raf=requestAnimationFrame(()=>{raf=null;onScroll(sc);});},{passive:true});});}
bindScrollers();

/* Gesto de regresar desde el borde izquierdo (solo en vista móvil) */
(function(){const p=$('#push');let x0=null,dx=0;p.addEventListener('touchstart',e=>{if(!ui.push||window.innerWidth>=1100)return;const t=e.touches[0];if(t.clientX-p.getBoundingClientRect().left<28){x0=t.clientX;dx=0;p.style.transition='none';}},{passive:true});
p.addEventListener('touchmove',e=>{if(x0===null)return;dx=Math.max(0,e.touches[0].clientX-x0);p.style.transform=`translateX(${dx}px)`;},{passive:true});
p.addEventListener('touchend',()=>{if(x0===null)return;p.style.transition='';const go=dx>p.offsetWidth*.33;x0=null;p.style.transform='';if(go)pop();});})();

/* Deslizar un movimiento (estilo iOS): a la derecha revela "Duplicar", a la
   izquierda revela "Eliminar". Con Pointer Events, así funciona igual con
   touch que con mouse — pero en escritorio (mouse/trackpad real) arrastrar
   una fila para revelar botones no es un gesto que nadie espere, así que ahí
   se desactiva el gesto y en su lugar los botones aparecen al pasar el mouse
   (hover) o al enfocarlos con teclado — ver el mismo breakpoint
   "min-width:860px and hover:hover and pointer:fine" en interface.css. Se
   usa delegación de eventos en document para no tener que volver a enlazar
   nada cada vez que una lista se vuelve a renderizar. */
const SWIPE_W=64;
// El contenido deslizable es siempre el último hijo de .swipe-row (los otros
// dos hijos son las acciones, position:absolute) — ver swipeRow() en
// transaction-actions.js. El estado abierto/cerrado vive en .swipe-row
// (open-left/open-right), que sí es el hermano real dentro de .list para
// efectos del divisor entre filas (ver interface.css).
function closeSwipes(except){document.querySelectorAll('.swipe-row.open-left,.swipe-row.open-right').forEach(row=>{if(row===except)return;row.classList.remove('open-left','open-right');row.lastElementChild.style.transform='';});}
const isDesktopPointer=()=>window.matchMedia('(min-width:860px) and (hover:hover) and (pointer:fine)').matches;
let swipe=null,swipeSuppressClick=false;
document.addEventListener('pointerdown',e=>{
  if(isDesktopPointer())return;
  if(e.target.closest('.swipe-btn'))return;
  const row=e.target.closest('.swipe-row');
  if(!row){closeSwipes();return;}
  closeSwipes(row);
  const content=row.lastElementChild;
  const base=row.classList.contains('open-left')?SWIPE_W:row.classList.contains('open-right')?-SWIPE_W:0;
  swipe={row,content,pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,base,dx:base,axis:null,moved:false};
  content.style.transition='none';
},{passive:true});
document.addEventListener('pointermove',e=>{
  if(!swipe||swipe.pointerId!==e.pointerId)return;
  const mx=e.clientX-swipe.startX,my=e.clientY-swipe.startY;
  if(swipe.axis===null){
    if(Math.abs(mx)<6&&Math.abs(my)<6)return;
    swipe.axis=Math.abs(mx)>Math.abs(my)?'x':'y';
    if(swipe.axis==='y'){swipe=null;return;}
  }
  if(swipe.axis!=='x')return;
  swipe.moved=true;swipe.dx=Math.max(-SWIPE_W,Math.min(SWIPE_W,swipe.base+mx));
  swipe.content.style.transform=`translateX(${swipe.dx}px)`;
  e.preventDefault();
},{passive:false});
function endSwipe(){
  if(!swipe)return;const {row,content,dx,moved}=swipe;content.style.transition='';
  if(moved){
    // El click que el navegador dispara justo después de este pointerup (el
    // mismo gesto, ya sea que haya abierto, cerrado o quedado igual) no debe
    // tratarse como un tap: lo absorbemos para que no vuelva a cerrar la fila
    // que acabamos de abrir ni dispare "editar" sobre el contenido.
    swipeSuppressClick=true;
    if(dx>SWIPE_W/2){row.classList.add('open-left');row.classList.remove('open-right');content.style.transform=`translateX(${SWIPE_W}px)`;}
    else if(dx<-SWIPE_W/2){row.classList.add('open-right');row.classList.remove('open-left');content.style.transform=`translateX(${-SWIPE_W}px)`;}
    else{row.classList.remove('open-left','open-right');content.style.transform='';}
  }
  swipe=null;
}
document.addEventListener('pointerup',endSwipe);
document.addEventListener('pointercancel',endSwipe);
document.addEventListener('click',e=>{
  if(swipeSuppressClick){swipeSuppressClick=false;e.stopPropagation();e.preventDefault();return;}
  if(e.target.closest('.swipe-btn'))return;
  const row=e.target.closest('.swipe-row');
  if(row&&(row.classList.contains('open-left')||row.classList.contains('open-right'))){row.classList.remove('open-left','open-right');row.lastElementChild.style.transform='';e.stopPropagation();e.preventDefault();}
},true);

/* ========================================================================
   Eventos
   ======================================================================== */
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-tab],[data-action]');if(!b)return;
  if(b.dataset.tab&&!b.dataset.action){setTab(b.dataset.tab);return;}
  const a=b.dataset.action,id=b.dataset.id,cat=b.dataset.cat;
  try{switch(a){
    case 'tab':setTab(b.dataset.tab);break;
    case 'expand':setCompact(false);break;
    case 'salud':pushView({type:'salud'});break;
    case 'overdue':pushView({type:'overdue'});break;
    case 'account':pushView({type:'account',id});break;
    case 'account-edit':accountForm(account(id)||{});break;
    case 'pop':pop();break;
    case 'new':transactionForm();break;
    case 'currency':{const c=currencies();ui.currency=c[(c.indexOf(ui.currency)+1)%c.length];renderAll();notify('Moneda: '+ui.currency);break;}
    case 'set-cur':ui.currency=b.dataset.v;renderAll();break;
    case 'categories-modal':categoriesModal();break;
    case 'budget-cat':budgetCategoryForm(cat,ui.currency);break;
    case 'add-budget':addBudgetForm(ui.currency);break;
    case 'budget-income':incomeBudgetForm(ui.currency);break;
    case 'next30-modal':next30Modal();break;
    case 'month':ui.month=monthDate(ui.month+'-01',Number(b.dataset.d),1).slice(0,7);render('movimientos');break;
    case 'cal-month':ui.calMonth=monthDate(ui.calMonth+'-01',Number(b.dataset.d),1).slice(0,7);render('calendario');break;
    case 'seg':ui.seg=b.dataset.v;render('movimientos');break;
    case 'acct':ui.acct=id;render('movimientos');break;
    case 'ftipo':ui.fKind=id;render('movimientos');break;
    case 'fcat':ui.fCat=id;render('movimientos');break;
    case 'day':ui.selDay=b.dataset.d;{const sc=document.querySelector('[data-key="calendario"]'),y=sc?sc.scrollTop:0;render('calendario');if(sc)sc.scrollTop=y;}break;
    case 'edit':id&&id.startsWith('stx:')?editSharedTxForm(id):transactionForm(state.transactions.find(t=>t.id===id));break;
    case 'confirm':transactionForm({...state.transactions.find(t=>t.id===id),status:'done'},true);break;
    case 'duplicate':transactionForm(duplicateDraft(state.transactions.find(t=>t.id===id)));break;
    case 'delete':id&&id.startsWith('stx:')?deleteSharedTxForm(id):deleteTransactionForm(state.transactions.find(t=>t.id===id));break;
    case 'add-shared-tx':addSharedTxForm(account(id));break;
    case 'join-shared':joinSharedAccountForm();break;
    case 'profile':profileForm();break;
    case 'rule-edit':ruleForm(state.rules.find(r=>r.id===id));break;
    case 'rule-delete':deleteRuleForm(state.rules.find(r=>r.id===id));break;
    case 'payroll-edit':payrollForm(state.payrolls.find(p=>p.id===id));break;
    case 'payroll':payrollForm();break;
    case 'add-account':accountForm();break;
    case 'add-rule':ruleForm();break;
    case 'add-income-rule':ruleForm({kind:'income'});break;
    case 'strategy-seg':ui.strategySeg=b.dataset.v;render('estrategia');break;
    case 'priority':ui.priority=b.dataset.v;render('estrategia');break;
    case 'add-goal':goalForm();break;
    case 'goal-edit':goalForm(goalsList().find(g=>g.id===id));break;
    case 'goal-delete':deleteGoalForm(goalsList().find(g=>g.id===id));break;
    case 'import-payroll':$('#payroll-file').click();break;
    case 'account-csv-export':{const aid=$('#account-csv-select')?.value;if(!aid||!state.accounts.find(x=>x.id===aid)){notify('Selecciona una cuenta.');break;}downloadAccountCSV(state,aid,new Set(state.accounts.filter(isSharedAccount).map(x=>x.id)),account(aid)?.name);}break;
    case 'account-csv-import':{const aid=$('#account-csv-select')?.value;if(!aid||!state.accounts.find(x=>x.id===aid)){notify('Selecciona una cuenta.');break;}accountCsvImportUI({state,getState:()=>state,accountId:aid,modal,persist,uid,esc,money,notify,sharedAccountIds:()=>new Set(state.accounts.filter(isSharedAccount).map(x=>x.id))});}break;
    case 'export':{const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));const l=document.createElement('a');l.href=url;l.download='finanzas-'+today()+'.json';l.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}break;
    case 'login':login();break;
    case 'tutorial':welcome();break;
    case 'set-theme':setThemeMode(b.dataset.v);render('ajustes');break;
    case 'reset-accent':resetAccent();render('ajustes');break;
    case 'close-sheet':case 'close':closeModalSheet();break;
  }}catch(err){const el=$('#error');if(el&&document.body.classList.contains('sheet-open')){el.textContent=err.message;}else notify(err.message);}
});
document.addEventListener('input',e=>{if(e.target.id==='q'){ui.q=e.target.value;const l=$('#mov-list');if(l)l.innerHTML=movList();}else if(e.target.id==='accent-picker'){setAccent(e.target.value);}else if(e.target.id==='mov-month'&&/^\d{4}-\d{2}$/.test(e.target.value)){ui.month=e.target.value;render('movimientos');}});
$('#payroll-file').addEventListener('change',async e=>{try{const list=JSON.parse(await e.target.files[0].text());if(!Array.isArray(list)||list.some(t=>!['earnings','deductions','information'].includes(t.section)||typeof t.company!=='string'||typeof t.code!=='string'||typeof t.concept!=='string'||!Number.isSafeInteger(t.amount)||t.amount<0))throw Error('Catálogo inválido');const next=structuredClone(state);next.payrollTemplates??=[];for(const t of list){const i=next.payrollTemplates.findIndex(x=>x.company===t.company&&x.code===t.code&&x.section===t.section);if(i<0)next.payrollTemplates.push(t);else next.payrollTemplates[i]=t;}await persist(next);notify('Sugerencias de nómina guardadas en tu espacio privado.');}catch(e){notify(e.message);}finally{e.target.value='';}});
$('#avatar-file').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{const url=await uploadAvatar(client,user.id,file);myProfile={...myProfile,avatar_url:url};render('ajustes');if(document.body.classList.contains('sheet-open'))profileForm();notify('Foto de perfil actualizada.');}catch(err){notify(err.message);}finally{e.target.value='';}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(document.body.classList.contains('sheet-open'))closeModalSheet();else if(ui.push)pop();}});

// Modo de ejemplo (sin Supabase): no hay load() que la llame, así que se extienden aquí las
// reglas indefinidas antes del primer render.
if(!SUPABASE_URL)state=topUpIndefiniteRules(state,uid);
renderAll();

if(SUPABASE_URL&&SUPABASE_PUBLISHABLE_KEY){try{if(!window.supabase)throw Error('No se pudo cargar la librería de conexión (vendor/supabase.umd.js). Revisa tu conexión e inténtalo de nuevo.');const {createClient}=window.supabase;client=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);client.auth.onAuthStateChange((_event,session)=>{if(_event==='TOKEN_REFRESHED'&&session?.user.id===user?.id){user=session.user;return;}if(_event==='PASSWORD_RECOVERY'){newPasswordForm();return;}setTimeout(async()=>{try{user=session?.user;if(channel)await client.removeChannel(channel);if(sharedChannel)await client.removeChannel(sharedChannel);loginText=user?'Cerrar sesión':'Iniciar sesión';connectionText=user?'Conectado · sincronizando':'Inicia sesión para ver tus datos';renderAll();if(user){await load();await refreshSharedData();renderAll();fetchProfile(client,user.id).then(p=>{myProfile=p;render('ajustes');}).catch(()=>{});channel=client.channel('book-'+user.id).on('postgres_changes',{event:'*',schema:'public',table:'finance_books',filter:'user_id=eq.'+user.id},()=>{if(!busy)load().catch(e=>notify(e.message));}).subscribe(status=>{connectionText=status==='SUBSCRIBED'?'Sincronizado en la nube':'Conectado · sincronización pendiente';render('ajustes');});
    // Segundo canal para cuentas compartidas (ver shared-accounts.js): cualquier cambio en
    // estas 3 tablas — alguien agregó/editó/eliminó un movimiento compartido, se compartió
    // o dejó de compartir una cuenta, o te uniste/te sacaron de una — refresca el caché y
    // vuelve a dibujar, igual que el canal de arriba hace con tu propio documento.
    sharedChannel=client.channel('shared-'+user.id).on('postgres_changes',{event:'*',schema:'public',table:'shared_account_transactions'},()=>{if(!busy)refreshSharedData().then(renderAll).catch(e=>notify(e.message));}).on('postgres_changes',{event:'*',schema:'public',table:'shared_accounts'},()=>{if(!busy)refreshSharedData().then(renderAll).catch(e=>notify(e.message));}).on('postgres_changes',{event:'*',schema:'public',table:'shared_account_members'},()=>{if(!busy)refreshSharedData().then(renderAll).catch(e=>notify(e.message));}).subscribe();}else{document.querySelector('#welcome')?.remove();state=empty();resetSharedCache();resetOtherProfiles();myProfile=null;ensureCurrency();renderAll();}}catch(e){notify(e.message);}},0);});window.addEventListener('focus',()=>{if(user&&!document.body.classList.contains('sheet-open'))load().catch(e=>notify(e.message));});}catch(e){notify('No se pudo conectar: '+e.message);}}
