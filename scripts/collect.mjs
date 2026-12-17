import {followCount} from '../src/node/follows.js';
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {createMetaClient} from '../src/node/meta-client.js';
import {refreshStart,dateInTimeZone,addDays,isIsoDate} from '../src/web/shared/dates.js';
import {mergeRows} from '../src/web/shared/model.js';
const baseConfig=JSON.parse(await readFile('config/dashboard.json','utf8'));
const token=process.env.META_ACCESS_TOKEN?.trim();
const prev=await readFile('.work/live/snapshot.json','utf8').then(JSON.parse).catch(e=>{if(e.code!=='ENOENT')throw e});
async function collect(acct){
 const config={...baseConfig,account_id:acct.id,timezone:acct.timezone};
 const client=createMetaClient({token,apiVersion:config.api_version,allowedAccountIds:[config.account_id],maxDelayMs:30000});
 const account=await client.get('act_'+config.account_id,{fields:'id,name,currency,timezone_name,business'});
 if(account.id!=='act_'+config.account_id||account.currency!==config.currency||account.timezone_name!==config.timezone||account.business?.id!==config.business_id)throw Error('Identidade, moeda, fuso ou BM divergente da configuração');
 const previous=prev?.parts?.find(p=>p.account_id===acct.id);
 if(previous)previous.rows=prev.rows.filter(r=>r.account_id===acct.id);
 const today=dateInTimeZone(new Date(),config.timezone), until=process.env.DATA_UNTIL||today;
 const validPrevious=previous?.source==='meta-marketing-api'&&previous.kind==='production'&&previous.schema_version===2&&previous.account_id===config.account_id&&previous.coverage?.since===config.data_start&&previous.timezone===config.timezone&&Array.isArray(previous.reconciliation?.daily)&&previous.reconciliation.method==='daily-actions-v1';
 const since=refreshStart(config.data_start,validPrevious?previous.coverage.until:null,today,config.reprocess_days);
 if(!isIsoDate(until)||until>today||since>until)throw Error('Período de coleta inválido');
 const fresh=[],accountDaily=[];let accountCents=0;
 const base={time_increment:1,...config.attribution,limit:1000};
 const fields='account_id,date_start,date_stop,campaign_id,campaign_name,adset_id,adset_name,ad_id,ad_name,spend,impressions,inline_link_clicks,actions,instagram_profile_follow';
 const cents=v=>{if(!/^\d+(\.\d+)?$/.test(String(v)))throw Error('Gasto inválido');return Math.round(Number(v)*100);};
 for(let start=since;start<=until;start=addDays(start,config.window_days)){
  const end=[addDays(start,config.window_days-1),until].sort()[0];const time_range={since:start,until:end};
  console.log(start,end);let raw,total,expected,actual;
  for(let attempt=0;attempt<3;attempt++){
   // Inclui anúncios com entrega anterior e ações tardias. O corte continua no início do período solicitado.
   const adRange={since:addDays(start,-14),until:end};
   raw=(await client.getAll('act_'+config.account_id+'/insights',{...base,level:'ad',fields,time_range:adRange})).filter(r=>r.date_start>=start);
   total=await client.getAll('act_'+config.account_id+'/insights',{...base,level:'account',fields:'spend,date_start,impressions,inline_link_clicks,actions,instagram_profile_follow',time_range});
   expected=total.reduce((s,r)=>s+cents(r.spend),0);actual=raw.reduce((s,r)=>s+cents(r.spend),0);
   const closedAds=raw.filter(r=>r.date_start!==today),closedAccount=total.filter(r=>r.date_start!==today);
   const closedDelta=Math.abs(closedAccount.reduce((s,r)=>s+cents(r.spend),0)-closedAds.reduce((s,r)=>s+cents(r.spend),0));
   if(closedDelta<=Math.max(5,closedAds.length))break;
   if(attempt===2)throw Error(`Conciliação de gasto falhou: ${start} a ${end}, conta ${expected} centavos, anúncios ${actual} centavos (${raw.length} linhas)`);
  }accountCents+=expected;
  const actionValue=(r,key)=>Number(r.actions?.find(a=>a.action_type===key)?.value||0);
  const actionKeys=['onsite_conversion.messaging_conversation_started_7d','lead'];
  const matchesActions=()=>total.filter(r=>r.date_start!==today).every(r=>followCount(r.instagram_profile_follow)===raw.filter(a=>a.date_start===r.date_start).reduce((s,a)=>s+followCount(a.instagram_profile_follow),0)&&actionKeys.every(key=>actionValue(r,key)===raw.filter(a=>a.date_start===r.date_start).reduce((s,a)=>s+actionValue(a,key),0)));
  if(!matchesActions()){
   // A janela curta pode omitir ações de anúncios sem entrega no intervalo.
   const expanded=await client.getAll('act_'+config.account_id+'/insights',{...base,level:'ad',fields,time_range:{since:addDays(start,-31),until:end}});
   raw=expanded.filter(r=>r.date_start>=start&&r.date_start<=end);
   const closedAds=raw.filter(r=>r.date_start!==today),closedAccount=total.filter(r=>r.date_start!==today);
   const delta=Math.abs(closedAccount.reduce((s,r)=>s+cents(r.spend),0)-closedAds.reduce((s,r)=>s+cents(r.spend),0));
   if(delta>Math.max(5,closedAds.length)||!matchesActions())throw Error(`Conciliação de resultados falhou em ${start} a ${end}; coleta anterior preservada`);
   console.log(`Resultados reconciliados por consulta ampliada: ${start} a ${end}.`);
  }
  for(const r of total)accountDaily.push({follows:followCount(r.instagram_profile_follow),date:r.date_start,spend_cents:cents(r.spend),impressions:Number(r.impressions||0),link_clicks:Number(r.inline_link_clicks||0),conversations:Number(r.actions?.find(a=>a.action_type==='onsite_conversion.messaging_conversation_started_7d')?.value||0),leads:Number(r.actions?.find(a=>a.action_type==='lead')?.value||0)});
  for(const r of raw){
   if(r.account_id!==config.account_id||r.date_start<start||r.date_start>end||r.date_start!==r.date_stop)throw Error('Linha fora do escopo de coleta');
   if(!Array.isArray(r.actions))r.actions=[];
   const action=key=>Number(r.actions.find(a=>a.action_type===key)?.value||0);
   fresh.push({account_id:acct.id,account_name:acct.name,date:r.date_start,ad_id:r.ad_id,ad_name:r.ad_name,adset_id:r.adset_id,adset_name:r.adset_name,campaign_id:r.campaign_id,campaign_name:r.campaign_name,spend_cents:cents(r.spend),impressions:Number(r.impressions||0),link_clicks:Number(r.inline_link_clicks||0),conversations:action('onsite_conversion.messaging_conversation_started_7d'),leads:action('lead'),landing_page_views:action('landing_page_view'),follows:followCount(r.instagram_profile_follow)});
  }
 }
 const rows=mergeRows(validPrevious?previous.rows:[],fresh,since,until);
 const names=new Map(rows.map(r=>[r.campaign_id,r.campaign_name]));
 for(const row of rows)row.campaign_name=names.get(row.campaign_id);
 const snapshot={schema_version:2,source:'meta-marketing-api',kind:'production',account_id:config.account_id,timezone:config.timezone,currency:config.currency,generated_at:new Date().toISOString(),today,coverage:{since:config.data_start,until},metrics_available:{conversations:true,leads:true,landing_page_views:true,follows:true},reconciliation:{method:'daily-actions-v1',since,until,account_cents:accountCents,ad_cents:fresh.reduce((s,r)=>s+r.spend_cents,0),daily:[...(validPrevious?previous.reconciliation.daily.filter(r=>r.date<since||r.date>until):[]),...accountDaily]},api_versions:[...client.effectiveVersions],rows};

 console.log(acct.id,rows.length,'registros',since,until);
 return snapshot;
}
try{
 const discovery=createMetaClient({token,apiVersion:baseConfig.api_version,allowedAccountIds:baseConfig.accounts.map(a=>a.id)});
 const available=await discovery.getAll('me/adaccounts',{fields:'id,name,business,currency,timezone_name',limit:500});
 const accounts=available.filter(a=>a.business?.id===baseConfig.business_id).map(a=>({id:a.id.slice(4),name:a.name,timezone:a.timezone_name}));
 for(const a of [...baseConfig.accounts,...(prev?.accounts||[])])if(!accounts.some(b=>b.id===a.id&&b.timezone===a.timezone))throw Error('Conta indisponível ou fuso alterado: '+a.id);
 const parts=await Promise.all(accounts.map(async acct=>{
 console.log('Coletando',acct.id);
 return collect(acct);
 }));

 const today=dateInTimeZone(new Date(),baseConfig.timezone);
 const snapshot={accounts,business_id:baseConfig.business_id,source:'meta-marketing-api',kind:'production',generated_at:new Date().toISOString(),coverage:{since:baseConfig.data_start,until:today},today,metrics_available:parts[0].metrics_available,rows:parts.flatMap(p=>p.rows),parts:parts.map(({rows,...p})=>p)};
 await mkdir('.work/live',{recursive:true});await writeFile('.work/live/snapshot.next.json',JSON.stringify(snapshot));await rename('.work/live/snapshot.next.json','.work/live/snapshot.json');
}catch(e){console.error(`Coleta interrompida; último snapshot preservado. ${String(e.message).replaceAll(token||'__NO_TOKEN__','[REDACTED]')}`);process.exitCode=1;}
