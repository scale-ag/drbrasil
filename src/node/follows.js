export function followCount(value){
 if(value===undefined||value===null||value==='')return 0;
 if(Array.isArray(value))return value.reduce((n,v)=>n+followCount(v),0);
 const count=Number(typeof value==='object'?value.value:value);
 if(!Number.isSafeInteger(count)||count<0)throw Error('Contagem de seguidores inválida');
 return count;
}
