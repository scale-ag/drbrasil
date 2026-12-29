import {readFile,appendFile,writeFile} from 'node:fs/promises';
import {setTimeout as sleep} from 'node:timers/promises';
import {sources,timestamp,needsRefresh,loadPublic,canPublish} from '../src/node/refresh.js';
const output=async (key,value)=>{
 console.log(key,value);
 if(process.env.GITHUB_OUTPUT)await appendFile(process.env.GITHUB_OUTPUT,key+'='+value+'\n');
};
const times=dir=>Promise.all(sources.map(async key=>timestamp(key,dir?
 JSON.parse(await readFile(dir+'/'+key+'.json','utf8')):await loadPublic(key))));
const mode=process.argv[2];
if(mode==='prepare'){
 const current=await times('.work/live');
 await writeFile('.work/live/before.json',JSON.stringify(current));
 await output('refresh',process.env.GITHUB_EVENT_NAME!=='schedule'||needsRefresh(current));
}else if(mode==='record'){
 const next=await times('dist/data');
 if(!canPublish(next,JSON.parse(await readFile('.work/live/before.json','utf8'))))throw Error('Nenhuma coleta nova válida. Mantida a versão anterior.');
 await output('times',next.join(','));
}else if(mode==='guard'){
 const next=process.env.EXPECTED.split(',').map(Number);
 if(!canPublish(next,await times()))throw Error('Publicação vencida ou substituída por dados mais recentes.');
}else if(mode==='verify'){
 const next=process.env.EXPECTED.split(',').map(Number);
 for(let i=0;i<6;i++){
   if(i)await sleep(10000);
   const actual=await times();
   if(actual.every((t,j)=>t>=next[j])){
     console.log('Coletas públicas verificadas',actual.map(t=>new Date(t).toISOString()));
     if(needsRefresh(actual))throw Error('Fonte desatualizada. Conferir a coleta parcial.');
     process.exit(0);
   }
 }
 throw Error('A página pública ainda não reflete o envio.');
}else throw Error('Modo inesperado');
