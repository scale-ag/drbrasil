// Mantém links anteriores legíveis. Só grava as escolhas diferentes do padrão.
const views=['outras','scale'];
const fields={account:'conta',preset:'p',since:'de',until:'ate',tax:'t',funnel:'f',campaign:'c',adset:'s',ad:'a',chart:'g',adgroup:'grupo',keyword:'q',keywordMode:'modo'};
const periods={today:'hoje',yesterday:'ontem',rolling_7:'7d',previous_month:'anterior',all:'tudo',custom:'datas'};
export function shortHash(state){
 const params=new URLSearchParams();
 for(const [key,name] of Object.entries(fields)){
  let value=state[key];
  if(key==='tax'){if(value===false)params.set(name,'0');continue;}
  if(!value)continue;
  if(key==='preset'){
   if(!Object.hasOwn(periods,value))continue;
   value=periods[value];
  }
  if((key==='since'||key==='until')&&state.preset!=='custom')continue;
  if(key==='chart'&&value==='auto'||key==='keywordMode'&&value==='period')continue;
  params.set(name,value);
 }
 const view=state.view==='outras'?state.view:'';
 const query=params.toString();
 return view||query?'#'+view+(view&&query?'?':'')+query:'';
}
export function readAddress(hash){
 const raw=hash.replace(/^#/,'');
 const view=raw.split('?')[0];
 const short=views.includes(view);
 const params=new URLSearchParams(short?raw.slice(view.length+1):raw);
 if(short)params.set('view',view);
 for(const [key,name] of Object.entries(fields)){
  if(!params.has(name))continue;
  let value=params.get(name);
  if(key==='preset')value=Object.keys(periods).find(id=>periods[id]===value)||'this_month';
  if(key==='tax')value=value==='0'?'false':'true';
  params.set(key,value);
 }
 return params;
}
export function syncLink(state){
 const url=new URL(location.href);
 url.searchParams.delete('v');
 url.hash=shortHash(state);
 if(url.href!==location.href)history.replaceState(history.state,'',url);
}
