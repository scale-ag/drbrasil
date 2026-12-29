const current=new URL(import.meta.url).searchParams.get('v');
export async function dataFile(path){
 const url=new URL(path,import.meta.url);
 url.searchParams.set('check',String(Date.now()));
 const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error('Não foi possível carregar os dados.');
 return response.json();
}
export function watchPublication(source,getTime,load){
 let busy=false;
 async function check(button){
  if(busy||document.hidden)return;
  busy=true;
  if(button){button.disabled=true;button.textContent='Verificando…';}
  try{
   const info=await dataFile('./data/version.json');
   if(current&&info.version!==current&&/^[a-f0-9]{12}$/.test(info.version)){
    const url=new URL(location.href);
    if(url.searchParams.get('v')!==info.version){
     url.searchParams.set('v',info.version);
     location.replace(url);
     return;
    }
   }
   if(button||!getTime()||!info[source]||Date.parse(info[source])>Date.parse(getTime()))await load(true);
  }catch{
   if(button||!getTime())await load(true);
  }finally{
   busy=false;
   if(button){button.disabled=false;button.textContent='↻ Atualizar agora';}
  }
 }
 const auto=()=>check();
 setInterval(auto,60000);
 document.addEventListener('visibilitychange',auto);
 window.addEventListener('online',auto);
 return event=>check(event.currentTarget);
}
