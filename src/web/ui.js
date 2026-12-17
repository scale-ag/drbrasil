// Componentes visuais no padrão Scale (mesma linguagem do dashboard da Clínica PRC).
// Só apresentação: nenhum cálculo de métrica acontece aqui.
import {h,clear} from './dom.js';
import {formatDateBR} from './shared/dates.js';

export const PRESETS=[['today','Hoje'],['yesterday','Ontem'],['rolling_7','Últimos 7 dias completos'],['this_month','Este mês'],['previous_month','Mês anterior'],['all','Todo período'],['custom','Personalizado']];
export const NAV_ICONS={scale:'◉',outras:'◱'};

export function navItem(key,label,active,attrs={}){
 const tag=attrs.href?'a':'button';
 return h(tag,{class:'nav-item'+(active?' active':''),'aria-current':active?'page':false,type:tag==='button'?'button':undefined,...attrs},h('span',{class:'ic','aria-hidden':'true'},NAV_ICONS[key]||'•'),h('span',null,label));
}

export function btn(label,fn,cls=''){return h('button',{type:'button',class:('btn '+cls).trim(),onClick:fn},label);}

// Fecha o seletor de período ao clicar fora (registrado uma única vez).
// composedPath: um clique num dia redesenha o calendário; o alvo sai do DOM, mas o caminho original continua válido.
let outsideBound=false;
function bindOutside(){if(outsideBound)return;outsideBound=true;document.addEventListener('click',e=>{const path=e.composedPath();for(const p of document.querySelectorAll('.period-picker')){if(!path.includes(p)){const pop=p.querySelector('.period-pop');if(pop&&!pop.hidden){pop.hidden=true;p.querySelector('.period-btn')?.setAttribute('aria-expanded','false');}}}});document.addEventListener('keydown',e=>{if(e.key==='Escape')for(const pop of document.querySelectorAll('.period-pop')){pop.hidden=true;pop.parentElement.querySelector('.period-btn').setAttribute('aria-expanded','false');}});}

// Datas ISO (AAAA-MM-DD) tratadas como texto/UTC: sem efeito do fuso do navegador.
const MONTHS=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const pad=n=>String(n).padStart(2,'0');
const iso=(y,m,d)=>`${y}-${pad(m+1)}-${pad(d)}`;
const ym=s=>[Number(s.slice(0,4)),Number(s.slice(5,7))-1];
const shiftMonth=([y,m],k)=>{const t=y*12+m+k;return [Math.floor(t/12),((t%12)+12)%12];};
const clamp=(d,min,max)=>min&&d<min?min:max&&d>max?max:d;

/** Seletor de período estilo PRC: botão 🗓 com o intervalo + atalhos + dois calendários (Início / Fim).
 *  Dias fora da cobertura [min, max] ficam desabilitados; o intervalo só muda ao clicar em Aplicar ou num atalho. */
export function periodPicker({preset,since,until,min,max,onPreset,onCustom}){
 bindOutside();
 const presetLabel=(PRESETS.find(p=>p[0]===preset)||PRESETS[3])[1];
 const pop=h('div',{class:'period-pop',hidden:true,role:'dialog','aria-label':'Selecionar período'});
 const draft={since:clamp(since,min,max),until:clamp(until,min,max)};
 if(draft.since>draft.until)draft.since=draft.until;
 const view={from:ym(draft.since),to:ym(draft.until)};
 const range=h('div',{class:'pp-range','aria-live':'polite'});
 const calFrom=h('div',{class:'pp-cal'}),calTo=h('div',{class:'pp-cal'});
 function calendar(node,which){
  clear(node);const [y,m]=view[which];
  const days=new Date(Date.UTC(y,m+1,0)).getUTCDate(),lead=new Date(Date.UTC(y,m,1)).getUTCDay();
  const nav=(k,label)=>{const target=shiftMonth([y,m],k),first=iso(target[0],target[1],1),last=iso(...shiftMonth(target,1),1);const off=(min&&last<=min)||(max&&first>max);return h('button',{type:'button',class:'pp-nav','aria-label':label,disabled:off,onClick:()=>{view[which]=target;draw();}},k<0?'‹':'›');};
  const grid=h('div',{class:'pp-grid'});
  for(let i=0;i<lead;i++)grid.append(h('span',{class:'pp-day empty'}));
  for(let d=1;d<=days;d++){const date=iso(y,m,d),off=(min&&date<min)||(max&&date>max);
   const cls=['pp-day'];if(date===draft.since||date===draft.until)cls.push('sel');else if(date>draft.since&&date<draft.until)cls.push('in');
   grid.append(h('button',{type:'button',class:cls.join(' '),disabled:off,'aria-label':formatDateBR(date),'aria-pressed':String(date===draft[which==='from'?'since':'until']),onClick:()=>{if(which==='from'){draft.since=date;if(draft.until<date)draft.until=date;}else{draft.until=date;if(draft.since>date)draft.since=date;}draw();}},String(d)));}
  node.append(h('div',{class:'pp-cal-title'},which==='from'?'Início':'Fim'),h('div',{class:'pp-cal-nav'},nav(-1,'Mês anterior'),h('span',{class:'pp-cal-month'},`${MONTHS[m]} ${y}`),nav(1,'Próximo mês')),h('div',{class:'pp-dow','aria-hidden':'true'},...['D','S','T','Q','Q','S','S'].map(t=>h('span',null,t))),grid);
 }
 function draw(){calendar(calFrom,'from');calendar(calTo,'to');range.textContent=`${formatDateBR(draft.since)} – ${formatDateBR(draft.until)}`;}
 const close=()=>{pop.hidden=true;trigger.setAttribute('aria-expanded','false');};
 const trigger=h('button',{type:'button',class:'btn period-btn','aria-haspopup':'dialog','aria-expanded':'false',onClick:()=>{
   if(!pop.hidden){close();return;}
   draft.since=clamp(since,min,max);draft.until=clamp(until,min,max);
   view.from=ym(draft.since);view.to=ym(draft.until);draw();
   pop.hidden=false;trigger.setAttribute('aria-expanded','true');
   pop.style.left='0px';
   const rect=pop.getBoundingClientRect();
   pop.style.left=Math.min(0,window.innerWidth-rect.right-10)+'px';
   pop.style.maxHeight=Math.max(140,window.innerHeight-rect.top-12)+'px';
  }},
  h('span',{class:'period-ic','aria-hidden':'true'},'🗓'),h('span',{class:'period-label'},`${formatDateBR(since)} – ${formatDateBR(until)} · ${presetLabel}`),h('span',{class:'period-caret','aria-hidden':'true'},'▾'));
 const presets=h('div',{class:'pp-presets'},...PRESETS.filter(p=>p[0]!=='custom').map(([id,label])=>h('button',{type:'button',class:'pp-preset'+(id===preset?' active':''),onClick:()=>{close();onPreset(id);}},label)));
 draw();
 const cover=min&&max?h('p',{class:'pp-hint'},`Dados disponíveis de ${formatDateBR(min)} a ${formatDateBR(max)}. Clique no dia inicial e no final e depois em Aplicar.`):null;
 pop.append(h('div',{class:'pp-body'},presets,h('div',{class:'pp-main'},h('div',{class:'pp-cals'},calFrom,calTo),cover)),h('div',{class:'pp-foot'},range,h('div',{class:'pp-actions'},btn('Cancelar',close),btn('Aplicar',()=>{close();onCustom(draft.since,draft.until);},'primary'))));
 return h('div',{class:'period-picker'},trigger,pop);
}

/** Chave ON/OFF do imposto Meta (mesmo visual da PRC). */
export function taxToggle(on,title,onChange){
 return h('button',{type:'button',class:'tax-toggle',role:'switch','aria-checked':String(on),title,onClick:()=>onChange(!on)},h('span',{class:'toggle-track','aria-hidden':'true'},h('span',{class:'toggle-thumb'})),h('span',{class:'toggle-label'},'Imposto Meta'));
}

export function updatedLabel(prefix,text){return h('div',{class:'updated'},prefix,h('br'),h('strong',null,text));}

/** Etapa do funil de indicadores: rótulo, valor principal e secundários à direita. */
export function step(label,value,cls='',secs=[]){
 return h('div',{class:('step '+cls).trim()},h('div',{class:'step-main'},h('div',{class:'m-label'},label),h('div',{class:'m-val'},value)),secs.length?h('div',{class:'secs'},...secs.map(([l,v])=>h('div',null,h('span',{class:'s-label'},l),h('span',{class:'s-val'},v)))):null);
}

export function secTitle(text){return h('h2',{class:'sec-title'},text);}

/** Avisos no topo, em blocos com ícone. */
export function notices(node,messages,kind='warn'){
 clear(node);for(const text of messages)node.append(h('div',{class:'notice notice-'+kind},h('span',{class:'notice-icon','aria-hidden':'true'},'!'),h('span',null,text)));
}

/** Cor de heatmap por coluna (intensidade proporcional ao máximo da coluna). */
export function heat(value,max,color){
 if(!(value>0)||!(max>0))return undefined;
 const pct=Math.round(12+58*Math.min(1,value/max));
 return `background:color-mix(in srgb,var(${color}) ${pct}%,transparent)`;
}

export function pageFoot(text){return h('p',{class:'page-foot'},text);}

// Fecha o menu lateral (celular) ao tocar fora dele.
document.addEventListener('click',e=>{if(e.target instanceof Element&&e.target.classList.contains('scrim'))document.body.classList.remove('nav-open');});

// Mantém os filtros abertos nas seleções encadeadas da mesma aba.
let expandedView=null;
export function mobileFilters(view){
 const bar=document.getElementById('topbar');
 const panel=document.getElementById('filters');
 const count=[...panel.querySelectorAll('select')].filter(select=>select.value).length;
 if(expandedView!==view)expandedView=null;
 const toggle=btn('',()=>{
  expandedView=expandedView?null:view;
  sync();
  if(expandedView)window.scrollTo(0,0);
 },'filter-toggle');
 toggle.setAttribute('aria-controls',panel.id);
 toggle.classList.toggle('has-selection',count>0);
 function sync(){
  const open=expandedView===view;
  bar.classList.toggle('filters-open',open);
  toggle.setAttribute('aria-expanded',String(open));
  toggle.textContent=(open?'Fechar':'Filtros')+(count?' ('+count+')':'')+(open?' ▴':' ▾');
 }
 bar.querySelector('.ptitle').after(toggle);
 sync();
}

document.addEventListener('keydown',e=>{
 if(e.key!=='Escape')return;
 if(document.body.classList.contains('nav-open')){
  document.body.classList.remove('nav-open');
  document.querySelector('.ham')?.focus();
 }else if(!document.querySelector('.period-pop:not([hidden])')){
  const toggle=document.querySelector('.filters-open .filter-toggle');
  if(toggle?.offsetWidth){toggle.click();toggle.focus();}
 }
});
