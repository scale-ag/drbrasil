import {mkdir,writeFile} from 'node:fs/promises';
import {loadPublic,sources} from '../src/node/refresh.js';
await mkdir('.work/live',{recursive:true});
await Promise.all(sources.map(async key=>{
 const data=await loadPublic(key);
 await writeFile('.work/live/'+key+'.json',JSON.stringify(data));
}));
