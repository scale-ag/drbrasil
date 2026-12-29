import test from 'node:test';
import assert from 'node:assert/strict';
import {watchPublication} from '../src/web/version.js';

test('a tela acompanha só a fonte visível e relê os dados ao clicar ou reconectar',async t=>{
 const events={};
 const stub=(key,value)=>{
  const old=globalThis[key];
  globalThis[key]=value;
  t.after(()=>{if(old===undefined)delete globalThis[key];else globalThis[key]=old;});
 };
 const target={hidden:false,addEventListener:(name,fn)=>{events[name]=fn;}};
 stub('window',target);
 stub('document',target);
 stub('setInterval',(fn,ms)=>{assert.equal(ms,60000);events.tick=fn;});
 let last='2026-12-28T10:00:00Z';
 let time=last;
 let loads=0;
 stub('fetch',async(url,options)=>{
  assert.equal(options.cache,'no-store');
  assert.ok(url.searchParams.has('check'));
  return {ok:true,json:async()=>({meta:time,google:'2026-12-28T10:15:00Z'})};
 });
 const click=watchPublication('meta',()=>last,async refresh=>{
   assert.equal(refresh,true);
   loads++;
   last=time;
 });
 await events.tick();
 assert.equal(loads,0);
 time='2026-12-28T10:10:00Z';
 target.hidden=true;
 await events.tick();
 assert.equal(loads,0);
 target.hidden=false;
 await events.visibilitychange();
 await events.tick();
 assert.equal(loads,1);
 time='2026-12-28T10:20:00Z';
 await events.online();
 assert.equal(loads,2);
 const button={};
 await Promise.all([click({currentTarget:button}),click({currentTarget:button})]);
 assert.equal(loads,3);
 assert.equal(button.disabled,false);
});
