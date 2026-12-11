import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
export default function AuthCallback(){
 const nav=useNavigate();const [error,setError]=useState('');
 useEffect(()=>{
  let live=true;
  const run=async()=>{
   const params=new URLSearchParams(window.location.search);
   const code=params.get('code');
   if(code){const result=await supabase.auth.exchangeCodeForSession(code);if(result.error){if(live)setError(result.error.message);return;}}
   if(live)nav('/',{replace:true});
  };
  void run();return()=>{live=false};
 },[nav]);
 return <main className="flex min-h-screen items-center justify-center p-8">{error?`Không đăng nhập được: ${error}`:'Đang xác thực tài khoản...'}</main>;
}
