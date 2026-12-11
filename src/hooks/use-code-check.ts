import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
export type CodeState='idle'|'checking'|'ok'|'taken'|'unverified';
export function useCodeCheck(code:string,excludeId?:string,skip=false){
 const [value,setValue]=useState<{key:string;state:CodeState}|null>(null);
 const [nonce,setNonce]=useState(0);
 const trimmed=code.trim();const key=`${trimmed.toLowerCase()}|${excludeId??''}|${nonce}`;
 useEffect(()=>{
  if(skip||!trimmed)return;
  let alive=true;
  const timer=setTimeout(async()=>{
   const r=await supabase.rpc('admin_check_driver_code',{p_code:trimmed,p_exclude_id:excludeId??null});
   if(!alive)return;
   if(r.error){setValue({key,state:'unverified'});return;}
   setValue({key,state:r.data===true?'taken':'ok'});
  },400);
  return()=>{alive=false;clearTimeout(timer)};
 },[key,trimmed,excludeId,skip]);
 return {state:(skip||!trimmed?'idle':value?.key===key?value.state:'checking') as CodeState,recheck:useCallback(()=>setNonce(x=>x+1),[])};
}
