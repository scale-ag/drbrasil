const current=new URL(import.meta.url).searchParams.get('v');
export async function checkVersion(){
 if(!current)return false;
 try{const r=await fetch(new URL('./data/version.json',import.meta.url),{cache:'no-store'});if(!r.ok)return false;const v=await r.json();
  if(v.version&&v.version!==current){const url=new URL(location.href);url.searchParams.set('v',v.version);location.replace(url);return true;}
 }catch{}
 return false;
}
