import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canPublish,needsRefresh,loadPublic} from '../src/node/refresh.js';
const now=Date.now(),old=now-20*60000;
test('a reserva só coleta se alguma fonte atrasar',()=>{
 assert.equal(needsRefresh([now],now),false);
 assert.equal(needsRefresh([old],now),true);
 assert.equal(needsRefresh([],now),true);
});
test('publicação parcial preserva a outra fonte, sem retrocesso ou reenvio vencido',()=>{
 assert.ok(canPublish([now],[old],now));
 assert.ok(!canPublish([old],[now],now));
 assert.ok(!canPublish([old],[old-1000],now));
 assert.ok(!canPublish([now],[now],now));
});
test('recupera erro temporário e rejeita uma base de outra conta',async()=>{
 let attempts=0;
 const data={kind:'production',source:'meta-marketing-api',business_id:'128886768605019',rows:[],generated_at:new Date().toISOString()};
 const get=async()=>({ok:++attempts>1,json:async()=>data});
 assert.equal(await loadPublic('snapshot',get,async()=>{}),data);
 assert.equal(attempts,2);
 await assert.rejects(loadPublic('google',get,async()=>{}));
});

import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('a coleta sobrescreve .work, mas a comparação usa o horário inicial',()=>{
 const cwd=mkdtempSync(join(tmpdir(),'drbrasil-check-'));
 const script=fileURLToPath(new URL('../scripts/check-refresh.mjs',import.meta.url));
 const run=mode=>execFileSync(process.execPath,[script,mode],{cwd,env:{...process.env,GITHUB_OUTPUT:''},encoding:'utf8'});
 const write=(dir,time)=>{
   mkdirSync(join(cwd,dir),{recursive:true});
   const base={kind:'production',source:'meta-marketing-api',generated_at:new Date(time).toISOString()};
   writeFileSync(join(cwd,dir,'snapshot.json'),JSON.stringify({...base,business_id:'128886768605019',rows:[]}));
 };
 try{
   write('.work/live',old);
   run('prepare');
   write('.work/live',now);
   write('dist/data',now);
   assert.match(run('record'),/times [0-9]+/);
 }finally{rmSync(cwd,{recursive:true,force:true});}
});
