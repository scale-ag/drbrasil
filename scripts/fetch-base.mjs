import {mkdir,writeFile} from 'node:fs/promises';
const url='https://scale-ag.github.io/drbrasil/data/snapshot.json';
const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(30000)});
if(r.status===404){console.log('Primeira publicação: carga histórica completa.');}else{
 if(!r.ok)throw Error('Falha ao recuperar última coleta; publicação interrompida');
 const s=await r.json();if(s.source!=='meta-marketing-api'||s.kind!=='production'||s.business_id!=='128886768605019')throw Error('Base incremental incompatível');
 await mkdir('.work/live',{recursive:true});await writeFile('.work/live/snapshot.json',JSON.stringify(s));
}
