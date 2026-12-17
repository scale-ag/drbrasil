import test from 'node:test';
import assert from 'node:assert/strict';
import {classify,filterRows,metrics,VIEWS} from '../src/web/shared/model.js';
import {shortHash,readAddress} from '../src/web/shared/address.js';
import {presetRange} from '../src/web/shared/dates.js';
import {reconcileFilters} from '../src/web/shared/review-model.js';
const rows=['DBS 01','[S7] DBS','dbs|02','  DBS','[DBS]','OUTRA'].map((campaign_name,i)=>classify({campaign_name,date:'2026-12-10',account_id:String(i%2),campaign_id:String(i),adset_id:'s'+i,ad_id:'a'+i,spend_cents:100,conversations:2}));
const state={view:'scale',since:'2026-12-01',until:'2026-12-17'};
test('prefixo em todas as contas e partição exclusiva',()=>{
 assert.deepEqual(Object.keys(VIEWS),['scale','outras']);
 assert.deepEqual(filterRows(rows,state).map(x=>x.campaign_id),['0','2','3']);
 assert.deepEqual(filterRows(rows,{...state,view:'outras'}).map(x=>x.campaign_id),['1','4','5']);
});
test('conta, campanha, conjunto, anúncio e reinicialização',()=>{
 const s={...state,account:'0',campaign:'2',adset:'s2',ad:'a2'};
 assert.equal(filterRows(rows,s).length,1);
 assert.equal(reconcileFilters(rows,{...s,account:'1'}).ad,'');
 assert.equal(reconcileFilters(rows,{...s,account:'9'},[{id:'9'}]).account,'9');
});
test('custo ponderado e imposto',()=>{assert.equal(metrics(rows,{factor:1.1385,result:'conversations'}).cost,0.56925)});
test('datas fechadas',()=>{assert.equal(presetRange('rolling_7','2026-12-17').since,'2026-12-10');assert.equal(presetRange('rolling_7','2026-12-17').until,'2026-12-16')});
test('link compartilhável',()=>{let q=readAddress(shortHash({...state,view:'outras',preset:'custom',account:'1',tax:false}));assert.equal(q.get('view'),'outras');assert.equal(q.get('account'),'1');assert.equal(q.get('tax'),'false')});
