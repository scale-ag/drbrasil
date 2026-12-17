import {readFile,readdir} from 'node:fs/promises';
import path from 'node:path';

const config=JSON.parse(await readFile('config/dashboard.json','utf8'));
const s=JSON.parse(await readFile('dist/data/snapshot.json','utf8'));
if(s.source!=='meta-marketing-api'||s.kind!=='production'||s.business_id!==config.business_id||s.coverage.since!==config.data_start||!Array.isArray(s.rows))throw Error('Snapshot não apto para produção');
if(!Number.isFinite(Date.parse(s.generated_at)))throw Error('Horário de coleta Meta inválido');
const keys=new Set();for(const r of s.rows){const key=r.date+':'+r.ad_id;if(keys.has(key))throw Error('Duplicação de anúncio/dia');keys.add(key);if(r.date<s.coverage.since||r.date>s.coverage.until)throw Error('Data fora da cobertura');for(const k of ['spend_cents','impressions','link_clicks','conversations','follows','leads',...(s.schema_version>=2?['landing_page_views']:[])])if(!Number.isFinite(r[k])||r[k]<0)throw Error('Métrica inválida');}
const token=process.env.META_ACCESS_TOKEN;
if(!config.accounts.every(a=>s.parts.some(p=>p.account_id===a.id))||s.rows.some(r=>!s.accounts.some(a=>a.id===r.account_id)))throw Error('Contas divergentes');
if(Date.now()-Date.parse(s.generated_at)>1800000)throw Error('Coleta antiga');
async function scan(dir){for(const ent of await readdir(dir,{withFileTypes:true})){const p=path.join(dir,ent.name);if(ent.isDirectory())await scan(p);else{const t=await readFile(p,'utf8');if((token&&t.includes(token))||/EAA[A-Za-z0-9]{40,}|github_pat_[A-Za-z0-9_]+|ghp_[A-Za-z0-9]{30,}|ya29\.[A-Za-z0-9._-]+|GOCSPX-[A-Za-z0-9_-]+|1\/\/[A-Za-z0-9_-]{20,}|"(?:client_secret|refresh_token|access_token)"\s*:/.test(t))throw Error('Credencial detectada no artefato');}}}
await scan('dist');console.log('Produção validada: conta, cobertura, tipos, duplicação e credenciais.');
