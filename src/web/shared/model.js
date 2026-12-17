import { eachDay } from './dates.js';
export const FUNNELS = {
  geral:{label:'Visão geral',result:null},
  whatsapp:{label:'Conversas',result:'conversations',resultLabel:'Conversas iniciadas',costLabel:'Custo por conversa iniciada'},
  leads:{label:'Captação de leads',result:'leads',resultLabel:'Leads captados',costLabel:'Custo por lead (CPL)'},
  seguidores:{label:'Seguidores',result:'follows',resultLabel:'Seguidores ganhos',costLabel:'Custo por seguidor'},
  perfil:{label:'Visitas ao perfil',result:null},
  trafego:{label:'Tráfego para o site',result:null},
  pendente:{label:'Sem classificação',result:null}
};
export const VIEWS = {
 scale:{label:'Campanhas Scale',result:null},
 outras:{label:'Outras campanhas',result:null}
};
export function classify(row) {
 const group=/^DBS/i.test(row.campaign_name.trimStart())?'scale':'outras';
 return {...row,group,funnel:'whatsapp',region:''};
}
export function filterRows(rows,state){
 return rows.filter(r=>r.group===state.view&&(!state.account||r.account_id===state.account)&&r.date>=state.since&&r.date<=state.until&&(!state.funnel||r.funnel===state.funnel)&&(!state.region||r.region===state.region)&&(!state.campaign||r.campaign_id===state.campaign)&&(!state.adset||r.adset_id===state.adset)&&(!state.ad||r.ad_id===state.ad));
}
export function metrics(rows, {factor=1,result=null,available=true}={}) {
  const sum=k=>rows.reduce((s,r)=>s+(Number(r[k])||0),0);
  const spendGross=sum('spend_cents')/100, spend=spendGross*factor;
  const impressions=sum('impressions'), clicks=sum('link_clicks');
  const results=result&&available&&!rows.some(r=>r[result]===null)?sum(result):null;
  return {spendGross,spend,impressions,clicks,results,cost:results>0?spend/results:null,cpc:clicks>0?spend/clicks:null,cpm:impressions>0?1000*spend/impressions:null,ctr:impressions>0?100*clicks/impressions:null};
}
export function daily(rows,state,snapshot,opts) {
  const byDate=new Map(); for(const r of rows){if(!byDate.has(r.date))byDate.set(r.date,[]);byDate.get(r.date).push(r);}
  return eachDay(state.since,state.until).map(date=>{const covered=date>=snapshot.coverage.since&&date<=snapshot.coverage.until;const m=metrics(byDate.get(date)||[],opts);return {date,covered,partial:date===snapshot.today,values:{...m},metrics:m};});
}
export function reportingOptions(rows, base={}) {
  if(base.result) return base;
  const funnels=[...new Set(rows.map(r=>r.funnel))];
  const funnel=funnels.length===1?FUNNELS[funnels[0]]:null;
  return funnel?.result ? {...base,result:funnel.result,resultLabel:funnel.resultLabel} : base;
}
export function reportingMetrics(rows, options={}) {
  const result=metrics(rows,options);
  if(options.result) return result;
  result.breakdown=['whatsapp','seguidores','leads'].filter(key=>rows.some(r=>r.funnel===key)).map(key=>({
    label:key==='whatsapp'?'conversas':key==='seguidores'?'seguidores':'leads',
    ...metrics(rows.filter(r=>r.funnel===key),{...options,result:FUNNELS[key].result})
  }));
  return result;
}
export function reportingDaily(rows,state,snapshot,options={}) {
  return daily(rows,state,snapshot,options).map(point=>({...point,metrics:reportingMetrics(rows.filter(r=>r.date===point.date),options)}));
}
export function mergeRows(previous,fresh,since,until) {
  const map=new Map();
  for(const r of [...previous.filter(r=>r.date<since||r.date>until),...fresh]) {
    if(!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!/^\d+$/.test(r.ad_id)||!Number.isSafeInteger(r.spend_cents)||r.spend_cents<0)throw Error('Registro inválido');
    map.set(`${r.date}:${r.ad_id}`,r);
  }
  return [...map.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.ad_id.localeCompare(b.ad_id));
}
export function csvCell(v){const t=String(v??'');return '"'+(/^[=+@\-\t\r]/.test(t)?"'":'')+t.replaceAll('"','""')+'"';}
