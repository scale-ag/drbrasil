import {FUNNELS,filterRows,metrics} from './model.js';

export function reconcileFilters(rows,state,accounts=[]) {
 const next={...state};
 const levels=[['account','account_id'],['region','region'],['funnel','funnel'],['campaign','campaign_id'],['adset','adset_id'],['ad','ad_id']];
 for(let i=0;i<levels.length;i++){
  const [key,field]=levels[i];if(!next[key])continue;
  if(key==='account'&&accounts.some(a=>a.id===next.account))continue;
  const context={...next};for(let j=i;j<levels.length;j++)context[levels[j][0]]='';
  if(!filterRows(rows,context).some(r=>r[field]===next[key]))for(let j=i;j<levels.length;j++)next[levels[j][0]]='';
 }
 return next;
}
export function detailedMetrics(rows,options={}) {
 const total=metrics(rows,options);
 total.account={
  conversations:metrics(rows,{result:'conversations'}).results,
  follows:metrics(rows,{result:'follows',available:options.followsAvailable!==false}).results
 };
 total.funnels={};
 for(const key of ['whatsapp','leads','seguidores']){
  const selected=rows,f=FUNNELS[key];
  const m=metrics(selected,{...options,result:f.result,available:key==='seguidores'?options.followsAvailable!==false:true});
  total.funnels[key]={...m,rate:m.results!==null&&m.clicks>0?100*m.results/m.clicks:null};
 }
 const landingsKnown=rows.length>0&&rows.every(r=>Number.isFinite(r.landing_page_views));
 total.landingViews=landingsKnown?rows.reduce((n,r)=>n+r.landing_page_views,0):null;
 total.landingRate=total.landingViews!==null&&total.clicks>0?100*total.landingViews/total.clicks:null;
 const leadSites=rows.filter(r=>r.funnel==='leads'&&['WEBSITE','UNDEFINED'].includes(r.destination_type));
 const known=leadSites.length>0&&leadSites.every(r=>Number.isFinite(r.landing_page_views));
 const visits=known?leadSites.reduce((n,r)=>n+r.landing_page_views,0):0;
 total.leadPageRate=visits>0?100*leadSites.reduce((n,r)=>n+r.leads,0)/visits:null;
 return total;
}
export function chartMetric(rows,choice='auto'){
 if(choice!=='auto')return choice;
 return ['whatsapp','leads','seguidores'].find(f=>rows.some(r=>r.funnel===f))||'traffic';
}
