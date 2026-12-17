import {readAddress,syncLink} from './shared/address.js';
import {h,clear} from './dom.js';
import {checkVersion} from './version.js';
import {reconcileFilters,detailedMetrics,chartMetric} from './shared/review-model.js';
import {renderComboChart} from './charts.js';
import {navItem,mobileFilters,btn,periodPicker,taxToggle,updatedLabel,step,secTitle,notices,heat,pageFoot} from './ui.js';
import {dateInTimeZone,presetRange,formatDateBR,weekdayBR,isIsoDate} from './shared/dates.js';
import {FUNNELS,VIEWS,classify,filterRows,metrics,daily,reportingOptions,reportingMetrics,reportingDaily,csvCell} from './shared/model.js';
const $=id=>document.getElementById(id), brl=n=>n===null?'—':new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n), num=n=>n===null?'—':new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2}).format(n);
let config,snapshot,rows;const state={view:'scale',account:'',preset:'this_month',since:'',until:'',region:'',funnel:'',campaign:'',adset:'',ad:'',chart:'auto',tax:true};
function opts(view=state.view){const f=VIEWS[view]||FUNNELS[view];return {factor:state.tax?config.tax.factor:1,result:f.result,available:snapshot.metrics_available?.[f.result]!==false};}
function hash(){syncLink(state);}
function button(label,fn,cls=''){return btn(label,fn,cls);}
function selectedRows(){return filterRows(rows,state);}
function change(){render();}
function setPeriod(){const range=presetRange(state.preset,dateInTimeZone(new Date(),config.timezone),{since:state.since,until:state.until,dataStart:snapshot.coverage.since});state.since=range.since;state.until=range.until;}
function topbar(){
 const bar=clear($('topbar'));
 bar.append(h('button',{type:'button',class:'ham','aria-label':'Abrir menu',onClick:()=>document.body.classList.toggle('nav-open')},'☰'),h('h1',{class:'ptitle'},VIEWS[state.view].label),h('span',{class:'sep'}));
 bar.append(periodPicker({preset:state.preset,since:state.since,until:state.until,min:snapshot.coverage.since,max:dateInTimeZone(new Date(),config.timezone),onPreset:id=>{state.preset=id;setPeriod();change();},onCustom:(since,until)=>{if(!isIsoDate(since)||!isIsoDate(until))return;state.preset='custom';state.since=since<=until?since:until;state.until=since<=until?until:since;change();}}));
 bar.append(btn('Remover filtros',()=>{Object.assign(state,{account:'',region:'',funnel:'',campaign:'',adset:'',ad:'',chart:'auto',preset:'this_month'});setPeriod();change();}),h('span',{class:'sep'}));
 bar.append(taxToggle(state.tax,config.tax.basis,on=>{state.tax=on;change();}));
 bar.append(btn('◐ Tema',()=>{document.documentElement.dataset.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';render();}),h('span',{class:'spacer'}));
 bar.append(updatedLabel('Última coleta:',snapshot.generated_at?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}).format(new Date(snapshot.generated_at))+' (Brasília)':'aguardando conexão'));
 bar.append(btn('↻ Atualizar dados',()=>load(true),'primary'));
}
function filters(){
 const node=clear($('filters'));
 for(const [key,label,id,name] of [['account','Conta','account_id','account_name'],['campaign','Campanha','campaign_id','campaign_name'],['adset','Conjunto','adset_id','adset_name'],['ad','Anúncio','ad_id','ad_name']]){

 const context={...state,[key]:''}; if(key==='account'||key==='funnel'){context.campaign='';context.adset='';context.ad='';}if(key==='campaign'){context.adset='';context.ad='';}if(key==='adset')context.ad='';
 const candidates=filterRows(rows,context), map=new Map(key==='account'?config.accounts.map(a=>[a.id,a.name]):candidates.map(r=>[r[id],r[name]]));
 const select=h('select',{class:'select','aria-label':label,onChange:e=>{state[key]=e.target.value;if(key==='account'||key==='funnel'||key==='campaign'){state.adset='';state.ad='';}if(key==='account'||key==='funnel')state.campaign='';if(key==='adset')state.ad='';change();}},h('option',{value:''},'Todos'));
 for(const [value,text] of [...map].sort((a,b)=>a[1].localeCompare(b[1])))select.append(h('option',{value,selected:state[key]===value},key==='funnel'?(FUNNELS[value]?.label||text):text));node.append(h('label',{class:'field'},h('span',null,label),select));
 }node.append(btn('↓ Exportar CSV',exportCsv));
}
function table(items,total,first='Data',{heatmap=false,maxHeight=''}={}){
 const pct=n=>n===null?'—':num(n)+'%';
 const showW=true,showS=true;
 const general=false;
 const headers=[first,'Gasto',...(showW?['Conversas','Custo / conversa']:[]),...(showS?['Seguidores','Custo / seguidor']:[]),'Cliques no link','CPC','Impressões','CTR','CPM',...(showW?['CR Conversas']:[]),...(showS?['CR seguidores']:[]),...(general?['Conversas · todos os funis','Seguidores · todos os funis']:[])];
 const covered=items.filter(x=>x.covered!==false&&x.metrics);
 const key=showW?'whatsapp':'seguidores';
 const maxSpend=heatmap?Math.max(0,...covered.map(x=>x.metrics.spend||0)):0, maxConv=heatmap?Math.max(0,...covered.map(x=>x.metrics.funnels?.[key]?.results||0)):0;
 const make=(label,m,isTotal=false)=>{const w=m.funnels.whatsapp,s=m.funnels.seguidores;
 const cells=[brl(m.spend),...(showW?[num(w.results),brl(w.cost)]:[]),...(showS?[num(s.results),brl(s.cost)]:[]),num(m.clicks),brl(m.cpc),num(m.impressions),pct(m.ctr),brl(m.cpm),...(showW?[pct(w.rate)]:[]),...(showS?[pct(s.rate)]:[]),...(general?[num(m.account.conversations),num(m.account.follows)]:[])];
  const styles=heatmap&&!isTotal?[heat(m.spend,maxSpend,'--heat-gasto'),heat(m.funnels[key].results,maxConv,'--heat-conv')]:[];
  return h('tr',null,h(isTotal?'td':'th',{scope:isTotal?undefined:'row',class:'dim'},label),...cells.map((v,i)=>h('td',{class:'num',style:styles[i]},v)));};
 return h('div',{class:'tbl-wrap'+(maxHeight?' '+maxHeight:'')},h('table',{class:'dt drbrasil-dt','aria-label':first==='Data'?'Tabela diária':'Desempenho por '+first},h('thead',null,h('tr',null,...headers.map((x,i)=>h('th',{scope:'col',class:i?'num':'dim'},x)))),h('tbody',null,...items.map(x=>x.covered===false?h('tr',{class:'row-uncovered'},h('th',{scope:'row',class:'dim'},x.label),h('td',{colspan:headers.length-1},'Sem coleta neste dia')):make(x.label,x.metrics))),h('tfoot',null,make('Total do recorte',total,true))));
}
function detailOptions(){return {factor:state.tax?config.tax.factor:1,followsAvailable:snapshot.metrics_available?.follows};}
function detailDays(data){return daily(data,state,snapshot,opts()).map(p=>({...p,label:formatDateBR(p.date)+' · '+weekdayBR(p.date)+(p.partial?' *':''),metrics:detailedMetrics(data.filter(r=>r.date===p.date),detailOptions())}));}
function chip(label,value,cls=''){return h('span',{class:('tree-chip '+cls).trim()},h('small',null,label),h('b',null,value));}
function hierarchy(data,level=0){
 const keys=[['campaign_id','campaign_name'],['adset_id','adset_name'],['ad_id','ad_name']], [id,name]=keys[level];const groups=new Map();
 for(const r of data){if(!groups.has(r[id]))groups.set(r[id],[]);groups.get(r[id]).push(r);}
 return [...groups].sort((a,b)=>metrics(b[1]).spend-metrics(a[1]).spend).map(([key,items])=>{
 const funnels=[...new Set(items.map(r=>r.funnel))], funnel=funnels.length===1?funnels[0]:null;
 const groupOpts=opts('whatsapp'), m=metrics(items,groupOpts);
 const resultName='Conversas';
 const chips=[chip('Gasto',brl(m.spend),'spend'),chip('Cliques',num(m.clicks)),chip('CPC',brl(m.cpc))];
 if(m.results!==null)chips.push(chip(resultName,num(m.results),'result'),chip('Custo / resultado',brl(m.cost)));
 const detail=h('details',{class:'tree-item level-'+level},h('summary',null,h('span',{class:'tree-head'},h('span',{class:'tree-level'},['Campanha','Conjunto','Anúncio'][level]),h('span',{class:'tree-name'},(level===0?items[0].account_name+' · ':'')+items[0][name])),h('span',{class:'tree-chips'},...chips)));
 detail.addEventListener('toggle',()=>{if(!detail.open||detail.dataset.built)return;detail.dataset.built='1';const body=h('div',{class:'tree-body'});detail.append(body);body.append(h('p',{class:'tree-id'},`ID ${key}`));body.append(table([{label:items[0][name],metrics:detailedMetrics(items,detailOptions())}],detailedMetrics(items,detailOptions()),['Campanha','Conjunto','Anúncio'][level]));if(level<2)body.append(...hierarchy(items,level+1));else body.append(table(detailDays(items),detailedMetrics(items,detailOptions()),'Data',{heatmap:true,maxHeight:'tbl-daily'}));});return detail;});
}
function render(){
 Object.assign(state,reconcileFilters(rows,state,config.accounts));
 if(state.chart==='whatsapp')state.chart='auto';
 hash();topbar();filters();mobileFilters(state.view);$('account').textContent=config.accounts.length+' contas · BRL';const tabs=clear($('tabs'));
 for(const [id,f] of Object.entries(VIEWS)){tabs.append(navItem(id,f.label,id===state.view,{onClick:()=>{state.view=id;state.account='';state.region='';state.funnel='';state.chart='auto';state.campaign='';state.adset='';state.ad='';document.body.classList.remove('nav-open');change();window.scrollTo(0,0);}}));}
 const notes=[];if(snapshot.kind==='pending')notes.push('Aguardando a primeira coleta pela API da Meta com o token do usuário de sistema.');
 if(snapshot.kind==='production'&&(state.since<snapshot.coverage.since||state.until>snapshot.coverage.until))notes.push(`Cobertura disponível: ${formatDateBR(snapshot.coverage.since)} a ${formatDateBR(snapshot.coverage.until)}. Dias fora da cobertura não são tratados como zero.`);
 if(snapshot.generated_at&&(Date.now()-new Date(snapshot.generated_at))/60000>30)notes.push('Dados desatualizados: exibindo a última coleta íntegra.');
 if(snapshot.kind==="production"&&state.until>=dateInTimeZone(new Date(),config.timezone))notes.push('Hoje é parcial; os resultados podem mudar.');
 const noFollowers=false;
 if(snapshot.metrics_available?.follows===false)notes.push('Seguidores atribuídos indisponíveis na Meta. Visitas ao perfil e cliques são medidos separadamente.');
 if(snapshot.kind==='production'&&state.since>=snapshot.coverage.since&&state.until<=snapshot.coverage.until&&!selectedRows().some(r=>r.impressions||r.spend_cents||r.conversations||r.follows||r.link_clicks))notes.push('Coleta concluída. A Meta não registrou atividade neste recorte.');
 notices($('banner'),notes);
 const main=clear($('main')),data=selectedRows(),o=reportingOptions(data,opts()),m=reportingMetrics(data,o),f=VIEWS[state.view];
 const pending=snapshot.kind==='pending'||state.until<snapshot.coverage.since||state.since>snapshot.coverage.until;
 const detailTotal=detailedMetrics(data,detailOptions());
 const dash=v=>pending?'—':v, pctTxt=n=>n===null||n===undefined?'—':num(n)+'%';
 main.append(secTitle(`Funil de tráfego pago (Meta Ads) & evolução diária · ${f.label.replace(' - Meta','')}`));
 const funnel=h('div',{class:'funnel'});
 funnel.append(step('Gasto total',dash(brl(m.spend)),'hl-gasto',[['Impressões',dash(num(detailTotal.impressions))],['CPM',dash(brl(detailTotal.cpm))]]));
 for(const v of ['whatsapp','seguidores']){
  const isW=v==='whatsapp';
  const total=detailTotal.account[FUNNELS[v].result];
  const title=isW?'Conversas iniciadas':'Seguidores ganhos';
  const secondary=[];
  funnel.append(step(title,dash(num(total)),'hl-conv',secondary),
   step(isW?'Custo por conversa':'Custo por seguidor',dash(brl(total?m.spend/total:null))));
 }
 funnel.append(step('Cliques no link',dash(num(m.clicks)),'',[['CTR',dash(pctTxt(detailTotal.ctr))]]),step('CPC',dash(brl(m.cpc))));
 const cards=h('div',{class:'card funnel-card'},funnel);
 cards.append(h('p',{class:'note'},'Custos calculados com o gasto total do filtro. Datas no fuso de cada conta.'));
 cards.append(h('p',{class:'note'},state.tax?`Imposto incluído · ${config.tax.label}`:'Imposto desativado · gasto bruto da Meta',h('br'),`Período selecionado em Brasília · dias locais da Meta`));
 const chosen=state.chart==='auto'?'whatsapp':state.chart,chartRows=data,chartOpts=chosen==='traffic'?opts('geral'):opts(chosen);
 const chartLabel=chosen==='traffic'?'Cliques no link':FUNNELS[chosen].resultLabel;
 const chartChoice=h('select',{class:'select','aria-label':'Métrica do gráfico',onChange:e=>{state.chart=e.target.value;change();}},...['auto','seguidores','leads','traffic'].map(key=>h('option',{value:key,selected:state.chart===key},key==='auto'?'Conversas':key==='traffic'?'Cliques no link':FUNNELS[key].label)));
 const chart=h('div',{class:'chart-host'});
 const panel=h('div',{class:'panel'},h('div',{class:'panel-chart'},h('div',{class:'panel-head'},h('div',null,h('h3',null,'Evolução diária'),h('p',{class:'hint'},chosen==='traffic'?'Cliques (barra) · Gasto total (linha vermelha) · CPC (linha)':chartLabel+' (barra) · Gasto total (linha vermelha) · Custo por resultado (linha)')),h('label',{class:'chart-control'},h('span',null,'Gráfico'),chartChoice)),chart));
 const points=daily(chartRows,state,snapshot,chartOpts);
 if(noFollowers)panel.append(h('div',{class:'loading-state'},'Nenhuma campanha dedicada a seguidores cadastrada.'));else if(pending)panel.append(h('div',{class:'loading-state'},'Os gráficos aparecerão após conectar a conta.'));else panel.append(table([...detailDays(data)].reverse(),detailTotal,'Data',{heatmap:true,maxHeight:'tbl-daily'}));
 panel.append(h('p',{class:'note'},'Último dia no topo · * dia parcial · CR = resultados / cliques no link · — = indisponível ou sem denominador. Valores em R$.'));
 main.append(h('div',{class:'grid funnel-grid'},cards,panel));
 if(!pending&&!noFollowers)renderComboChart(chart,{points,bars:[{key:chosen==='traffic'?'clicks':'results',label:chartLabel,color:'--chart-conv'}],lines:[{key:'spend',label:chosen==='traffic'?'Gasto total':'Gasto total',color:'--chart-gasto'},{key:chosen==='traffic'?'cpc':'cost',label:chosen==='traffic'?'CPC':'Custo por resultado',color:'--chart-cost'}],countFormat:num,moneyFormat:brl,countAxis:num,moneyAxis:num,title:'Evolução diária',countTitle:chosen==='traffic'?'Cliques':'Resultados'});
 if(!pending&&data.length){
  const map=new Map();for(const row of data){if(!map.has(row.ad_id))map.set(row.ad_id,[]);map.get(row.ad_id).push(row);}
  const ads=[...map.values()].map(items=>({items,metrics:detailedMetrics(items,detailOptions())})).sort((a,b)=>b.metrics.spend-a.metrics.spend);
  main.append(secTitle('Anúncios · compilado do recorte'),h('section',{class:'table-chart-pair overview-ads'},h('div',{class:'thead-title'},'Compilado dos anúncios'),h('p',{class:'pair-hint'},'Todos os anúncios do recorte, incluindo pausados. Ordenados por gasto. Resultados e custos do anúncio.'),table(ads.map(a=>({label:a.items[0].ad_name+' · '+a.items[0].ad_id,metrics:a.metrics})),detailTotal,'Anúncio',{maxHeight:'tbl-double'})));
 }
 main.append(secTitle('Hierarquia · Campanha → Conjunto → Anúncio'),h('section',{class:'drbrasil-hierarchy'},data.length?hierarchy(data):h('div',{class:'card empty-panel'},h('p',null,pending?'Aguardando dados.':noFollowers?'Nenhuma campanha de seguidores cadastrada.':'Sem veiculação nas datas cobertas para este filtro.'))));
 main.append(h('details',{class:'card method'},h('summary',null,'ⓘ Fontes e metodologia'),h('p',{class:'note'},'Campanhas Scale inclui nomes iniciados por DBS em qualquer conta da BM. Outras campanhas reúne os demais nomes. Fonte: Meta Ads. Conversas iniciadas atribuídas aos anúncios não representam consultas ou pacientes. Leads são eventos atribuídos pela Meta, sem conciliação com CRM. Custos = soma dos gastos / soma dos resultados do filtro. Sem denominador, exibe-se traço. Nomes e IDs seguem a Meta. O botão Atualizar dados relê a última coleta disponível. Atribuição conforme cada conjunto, reportada pela data da impressão.')));
 main.append(pageFoot('Agenda de produção a cada 10 min pelo GitHub Actions. Somente leitura da Meta Ads. Agência Scale.'));
}
function exportCsv(){const header=['Data','Conta','ID conta','Campanha','ID campanha','Conjunto','ID conjunto','Anúncio','ID anúncio','Visão','Gasto bruto','Gasto exibido','Conversas','Leads','Seguidores','Cliques no link','Impressões','Visitas à página'];const body=selectedRows().map(r=>[r.date,r.account_name,r.account_id,r.campaign_name,r.campaign_id,r.adset_name,r.adset_id,r.ad_name,r.ad_id,VIEWS[r.group].label,r.spend_cents/100,r.spend_cents/100*(state.tax?config.tax.factor:1),r.conversations,r.leads,r.follows,r.link_clicks,r.impressions,r.landing_page_views]);const blob=new Blob(['\uFEFF'+[header,...body].map(r=>r.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=h('a',{href:url,download:`drbrasil-${state.since}-${state.until}.csv`});a.click();URL.revokeObjectURL(url);}
function readHash(){Object.assign(state,{view:'scale',account:'',preset:'this_month',since:'',until:'',region:'',funnel:'',campaign:'',adset:'',ad:'',chart:'auto'});const q=readAddress(location.hash);for(const key of ['view','account','preset','since','until','campaign','adset','ad','chart'])if(q.has(key))state[key]=q.get(key);if(!Object.hasOwn(VIEWS,state.view))state.view='scale';state.region='';if(!['today','yesterday','rolling_7','this_month','previous_month','all','custom'].includes(state.preset))state.preset='this_month';if(state.preset==='custom'&&(!isIsoDate(state.since)||!isIsoDate(state.until)||state.since>state.until))state.preset='this_month';state.tax=q.has('tax')?q.get('tax')==='true':config.tax.enabled_by_default;setPeriod();}
async function load(reload=false){try{if(reload&&await checkVersion())return;const json=async path=>{const r=await fetch(new URL(path,import.meta.url),{cache:'no-store'});if(!r.ok)throw Error('Não foi possível carregar os dados');return r.json();};const [c,s]=await Promise.all([json('./data/config.json'),json('./data/snapshot.json')]);if((s.kind!=='pending'&&s.source!=='meta-marketing-api')||s.business_id!==c.business_id||!Array.isArray(s.rows))throw Error('Dados de outra conta ou formato inválido');config=c;snapshot=s;rows=s.rows.map(r=>classify(r,c));if(!reload)readHash();if(!['auto','whatsapp','seguidores','leads','traffic'].includes(state.chart))state.chart='auto';if(reload&&state.preset!=='custom')setPeriod();render();}catch(e){if(snapshot){$('banner').textContent='Falha ao atualizar. A última coleta íntegra foi preservada.';}else clear($('main')).append(h('h1',null,'Dados indisponíveis'),h('p',null,e.message),button('Tentar novamente',()=>load()));}}
// Link compartilhado, voltar/avançar do navegador: relê período e filtros do endereço.
window.addEventListener('hashchange',()=>{if(!config)return;readHash();if(!['auto','whatsapp','seguidores','leads','traffic'].includes(state.chart))state.chart='auto';change();});
load();setInterval(()=>load(true),600000);
