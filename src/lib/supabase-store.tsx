import {createContext,useCallback,useContext,useEffect,useMemo,useState,type ReactNode} from 'react';
import {toast} from 'sonner';
import {supabase} from './supabase';
import {DEFAULT_CONFIG} from './mock-data';
import {listAdminDrivers,saveAdminDriver} from './supabase-drivers';
import {uploadDriverAvatar} from './supabase-avatars';
import {createPass,createAdjustment,createTransfer,cancelPass,cancelTransfer} from './supabase-rpc';
import {notifyDataChanged} from './data-api';
import {vnBusinessDate} from './vn-business-date';
import type {Driver,PassTx,Adjustment,Transfer,Config} from './types';

type Store={drivers:Driver[];passes:PassTx[];adjustments:Adjustment[];transfers:Transfer[];config:Config;
 loading:boolean;refresh:()=>Promise<void>;nextCode:()=>string;
 saveDriver:(d:Omit<Driver,'id'>&{id?:string})=>Promise<boolean>;
 importDrivers:(list:Omit<Driver,'id'>[])=>Promise<boolean>;
 addPass:(p:Omit<PassTx,'id'|'cancelled'>)=>Promise<boolean>;
 updatePass:(id:string,patch:Partial<PassTx>)=>Promise<boolean>;
 addAdjustment:(a:Omit<Adjustment,'id'>)=>Promise<boolean>;
 createTransfer:(t:{requestKey:string;date:string;fromId:string;toId:string;points:number;content:string})=>Promise<boolean>;
 cancelTransfer:(id:string,reason:string)=>Promise<boolean>;
 setConfig:(c:Config)=>Promise<boolean>;uploadAvatar:(file:File)=>Promise<string|null>};
const Context=createContext<Store|null>(null);
const str=(v:unknown)=>String(v??'');const num=(v:unknown)=>Number(v??0);
const arr=(v:unknown,f:string[]):string[]=>Array.isArray(v)?v.map(String):f;
// Timestamps inserted at midnight Vietnam time are previous UTC day; do not slice UTC ISO date.
async function allRows(table:'pass_transactions'|'point_adjustments'|'point_transfers'){
 const out:Record<string,any>[]=[];
 for(let start=0;start<200000;start+=1000){
  const r=await supabase.from(table).select('*').order('id').range(start,start+999);
  if(r.error)throw r.error;out.push(...(r.data??[]));if((r.data??[]).length<1000)return out;
 }
 throw new Error('Quá nhiều bản ghi. Cần sử dụng phân trang server trước khi tiếp tục.');
}
export function SupabaseStoreProvider({children}:{children:ReactNode}){
 const [drivers,setDrivers]=useState<Driver[]>([]),[passes,setPasses]=useState<PassTx[]>([]),
 [adjustments,setAdjustments]=useState<Adjustment[]>([]),[transfers,setTransfers]=useState<Transfer[]>([]);
 const [config,setConfigState]=useState<Config>(DEFAULT_CONFIG);
 const [loading,setLoading]=useState(true);
 const refresh=useCallback(async()=>{
  const [ds,p,a,t,s]=await Promise.all([listAdminDrivers(),allRows('pass_transactions'),allRows('point_adjustments'),
   allRows('point_transfers'),supabase.from('app_settings').select('*').limit(1).maybeSingle()]);
  if(s.error)throw s.error;
  setDrivers(ds);
  setPasses(p.map(x=>({id:str(x.id),date:vnBusinessDate(x.date),passerId:str(x.passer_id),receiverId:str(x.receiver_id),points:num(x.points),content:str(x.content),cancelled:x.status==='cancelled'})));
  setAdjustments(a.map(x=>({id:str(x.id),date:vnBusinessDate(x.date),driverId:str(x.driver_id),direction:x.direction==='sub'?'sub' as const:'add' as const,points:num(x.points),reason:str(x.reason),note:str(x.note),transferId:x.transfer_id??undefined,cancelled:!!x.cancelled})));
  setTransfers(t.map(x=>({id:str(x.id),code:str(x.code),date:vnBusinessDate(x.date),fromId:str(x.from_id),toId:str(x.to_id),points:num(x.points),content:str(x.content),cancelled:x.status==='cancelled',createdAt:str(x.created_at),createdByName:str(x.created_by_name),cancelReason:x.cancel_reason??undefined,cancelledAt:x.cancelled_at??undefined,cancelledByName:x.cancelled_by_name??undefined})));
  if(s.data){const x=s.data;setConfigState({groupName:x.group_name,logo:x.logo_path?supabase.storage.from('group-assets').getPublicUrl(x.logo_path).data.publicUrl:undefined,refValue:num(x.ref_value),buyValue:num(x.buy_value),quickPoints:Array.isArray(x.quick_points)?x.quick_points.map(Number):DEFAULT_CONFIG.quickPoints,memberTypes:arr(x.member_types,DEFAULT_CONFIG.memberTypes),vehicleTypes:arr(x.vehicle_types,DEFAULT_CONFIG.vehicleTypes),vehicleColors:arr(x.vehicle_colors,DEFAULT_CONFIG.vehicleColors),seatOptions:arr(x.seat_options,DEFAULT_CONFIG.seatOptions),statuses:arr(x.statuses,DEFAULT_CONFIG.statuses),reasons:arr(x.reasons,DEFAULT_CONFIG.reasons),activeStatus:x.active_status,hiddenMemberTypes:arr(x.hidden_member_types,[])});}
  notifyDataChanged();
 },[]);
 useEffect(()=>{let alive=true;refresh().catch(e=>{if(alive)toast.error(e instanceof Error?e.message:'Không tải được dữ liệu Supabase')}).finally(()=>{if(alive)setLoading(false)});return()=>{alive=false};},[refresh]);
 const attempt=useCallback(async(fn:()=>Promise<unknown>):Promise<boolean>=>{try{await fn();await refresh();return true;}catch(e){toast.error(e instanceof Error?e.message:'Thao tác thất bại');return false;}},[refresh]);
 const value=useMemo<Store>(()=>({drivers,passes,adjustments,transfers,config,loading,refresh,
  nextCode:()=>`TX${String(drivers.reduce((max,d)=>Math.max(max,Number(d.code.replace(/\D/g,''))||0),0)+1).padStart(3,'0')}`,
  saveDriver:d=>attempt(()=>saveAdminDriver(d)),
  importDrivers:list=>attempt(async()=>{const r=await supabase.rpc('admin_import_drivers',{p_rows:list});if(r.error)throw r.error;}),
  addPass:p=>attempt(()=>createPass({requestKey:crypto.randomUUID(),...p})),
  updatePass:(id,patch)=>attempt(async()=>{
   if(patch.cancelled){await cancelPass(id,'Hủy từ trang quản trị');return;}
   const r=await supabase.rpc('admin_update_pass',{p_id:id,p_patch:patch});if(r.error)throw r.error;
  }),
  addAdjustment:a=>attempt(()=>createAdjustment({requestKey:crypto.randomUUID(),...a})),
  createTransfer:t=>attempt(()=>createTransfer(t)),cancelTransfer:(id,reason)=>attempt(()=>cancelTransfer(id,reason)),
  setConfig:c=>attempt(async()=>{
   const payload:Record<string,unknown>={...c};
   if(c.logo?.startsWith('data:image/')){
    const response=await fetch(c.logo);const blob=await response.blob();
    if(blob.size>5*1024*1024||!['image/png','image/jpeg','image/webp'].includes(blob.type))throw new Error('Logo phải là ảnh JPG/PNG/WebP dưới 5 MB');
    const ext=blob.type==='image/png'?'png':blob.type==='image/webp'?'webp':'jpg';
    const path=`logos/${crypto.randomUUID()}.${ext}`;
    const uploaded=await supabase.storage.from('group-assets').upload(path,blob,{contentType:blob.type,upsert:false});
    if(uploaded.error)throw uploaded.error;payload.logoPath=path;
   }
   delete payload.logo;
   const r=await supabase.rpc('admin_save_config',{p_payload:payload});if(r.error)throw r.error;
  }),
  uploadAvatar:async file=>{try{return await uploadDriverAvatar(file);}catch(e){toast.error(e instanceof Error?e.message:'Không tải được ảnh');return null;}},
 }),[drivers,passes,adjustments,transfers,config,loading,refresh,attempt]);
 return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useSupabaseStore(){const value=useContext(Context);if(!value)throw new Error('StoreProvider missing');return value;}
