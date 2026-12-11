/** Supabase-only data adapter for original React UI (no Convex/Hercules runtime). */
import { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';
import { driverAvatarPublicUrl } from './supabase-avatars';

export const api = {
  registrations: {
    list:'registrations.list', detail:'registrations.detail', pendingCount:'registrations.pendingCount',
    notifications:'registrations.notifications', approve:'registrations.approve', reject:'registrations.reject',
    approveChange:'registrations.approveChange',
  },
  publicRegistration: {options:'publicRegistration.options',submit:'publicRegistration.submit'},
  publicScores: {scoreboard:'publicScores.scoreboard',info:'publicScores.info',driverHistory:'publicScores.driverHistory'},
  auditLogs: {list:'auditLogs.list'},
  drivers: {checkCode:'drivers.checkCode',deletionCheck:'drivers.deletionCheck',bulkSetStatus:'drivers.bulkSetStatus',bulkDelete:'drivers.bulkDelete'},
  admin: {listAdmins:'admin.listAdmins',inviteAdmin:'admin.inviteAdmin',revokeInvite:'admin.revokeInvite',setLocked:'admin.setLocked',renameAdmin:'admin.renameAdmin',updateInvite:'admin.updateInvite',deleteAdmin:'admin.deleteAdmin',setRole:'admin.setRole'},
} as const;

export type Registration = {
  _id:string; createdAt:string; status:'pending'|'approved'|'rejected';
  requestType:'new'|'update'|'reactivate'; fullName:string; zaloName:string; phone:string;
  plate:string; birthYear:string; address:string; vehicleType:string; vehicleColor:string; seats:string;
  avatarUrl:string|null; processedByName?:string; processedAt?:string; rejectReason?:string;
  warnings:string[]; newFields:{vehicleType:boolean;vehicleColor:boolean;seats:boolean};
  current: ({ driverId:string; matchedBy:string[]; driverCode:string; status:string; isActive:boolean;
    fullName:string;zaloName:string;phone:string;plate:string;birthYear:string;address:string;
    vehicleType:string;vehicleColor:string;seats:string; })|null;
};
export type AuditRow = {_id:string;at:string;actorName:string;action:string;entity:string;entityId:string;oldData?:string;newData?:string};
export type PublicRow = {driverId:string;code:string;zaloName:string;fullName:string;avatarUrl:string|null;
 passCount:number;receiveCount:number;passPoints:number;receivePoints:number;opening:number;adjustUp:number;adjustDown:number;balance:number};
export type PublicHistory = {key:string;date:string;text:string;sub:string;delta:number};
export type AdminInfo = {_id:string;name:string;email:string;isSuper:boolean;locked:boolean;addedAt:string;lastLoginAt:string|null};
export type InviteInfo = {_id:string;name:string;email:string;isSuper:boolean;addedAt:string};
export type AdminResult = {meId:string;iAmSuper:boolean;admins:AdminInfo[];invites:InviteInfo[]};
export type PendingNotification = {_id:string;registrationId:string;message:string;createdAt:string};

type Responses = {
 'registrations.list':Registration[];
 'registrations.detail':Registration|null;
 'registrations.pendingCount':number;
 'registrations.notifications':PendingNotification[];
 'publicRegistration.options':{groupName:string;vehicleTypes:string[];vehicleColors:string[];seatOptions:string[]};
 'publicScores.scoreboard':PublicRow[];
 'publicScores.info':{groupName:string;logoPath?:string|null};
 'publicScores.driverHistory':PublicHistory[];
 'auditLogs.list':AuditRow[];
 'drivers.checkCode':{available:boolean;existingId?:string};
 'drivers.deletionCheck':{deletable:string[];blocked:string[]};
 'admin.listAdmins':AdminResult;
};
type QueryName = keyof Responses;
let tick = 0;
const listeners = new Set<() => void>();
export function notifyDataChanged() {tick++;for (const fn of listeners) fn();}
function norm(x:unknown){let s=String(x??'').trim().replace(/[^a-zA-Z0-9]/g,'').toLowerCase();if(/^84[35789]\d{8}$/.test(s))s='0'+s.slice(2);return s;}
function raise(error:unknown){if(error) throw error;}
function unwrap<T>(r:{data:T;error:unknown}):T {raise(r.error);return r.data;}
function records<T>(v:unknown):T[] {return Array.isArray(v)?v as T[]:[];}
function avatarUrl(path:string|null):string|null {return driverAvatarPublicUrl(path)??null;}
async function signedRequestAvatar(path:string|null) {
 if(!path)return null;
 const {data,error}=await supabase.storage.from('registration-avatars').createSignedUrl(path,600);
 return error?null:data.signedUrl;
}
async function loadRegistrations():Promise<Registration[]> {
 const [rr,ds,settings]=await Promise.all([
  supabase.from('driver_registrations').select('*').order('created_at',{ascending:false}).limit(1000),
  supabase.from('drivers').select('*'),supabase.from('app_settings').select('*').limit(1).maybeSingle(),
 ]);
 raise(rr.error);raise(ds.error);raise(settings.error);
 const drivers=records<Record<string,any>>(ds.data);
 const conf=settings.data as Record<string,any>|null;
 return Promise.all(records<Record<string,any>>(rr.data).map(async r=>{
  const same=drivers.find(d=>norm(d.phone)===norm(r.phone)) ?? drivers.find(d=>norm(d.plate)===norm(r.plate));
  const matchPhone=same&&norm(same.phone)===norm(r.phone);
  const matchPlate=same&&norm(same.plate)===norm(r.plate);
  const current=same?{
   driverId:String(same.id),matchedBy:[...(matchPhone?['phone']:[]),...(matchPlate?['plate']:[])],
   driverCode:String(same.driver_code),status:String(same.status),isActive:same.status===conf?.active_status,
   fullName:String(same.full_name),zaloName:String(same.zalo_name),phone:String(same.phone),plate:String(same.plate),
   birthYear:String(same.birth_year),address:String(same.address),vehicleType:String(same.vehicle_type),
   vehicleColor:String(same.vehicle_color),seats:String(same.seats),
  }:null;
  const requestType:Registration['requestType']=r.request_type==='reactivate'?'reactivate':r.request_type==='update'?'update':current?'update':'new';
  const newFields={vehicleType:!records<string>(conf?.vehicle_types).includes(r.vehicle_type),
   vehicleColor:!records<string>(conf?.vehicle_colors).includes(r.vehicle_color),
   seats:!records<string>(conf?.seat_options).includes(r.seats)};
  return {_id:String(r.id),createdAt:String(r.created_at),status:r.status as Registration['status'],requestType,
   fullName:String(r.full_name),zaloName:String(r.zalo_name),phone:String(r.phone),plate:String(r.plate),
   birthYear:String(r.birth_year??''),address:String(r.address??''),vehicleType:String(r.vehicle_type),
   vehicleColor:String(r.vehicle_color),seats:String(r.seats),avatarUrl:await signedRequestAvatar(r.avatar_path),
   processedByName:String(r.processed_by_name??''),processedAt:r.processed_at??undefined,rejectReason:r.reject_reason??undefined,
   warnings:current?['Có hồ sơ có SĐT hoặc biển số trùng. Admin cần đối chiếu trước khi duyệt.']:[],newFields,current};
 }));
}
async function queryData<K extends QueryName>(name:K,args:Record<string,any>):Promise<Responses[K]> {
 let result:unknown;
 switch(name){
  case 'registrations.list': {const list=await loadRegistrations();result=args.status?list.filter(r=>r.status===args.status):list;break;}
  case 'registrations.detail':result=(await loadRegistrations()).find(r=>r._id===args.registrationId)??null;break;
  case 'registrations.pendingCount': {
   const r=await supabase.from('driver_registrations').select('id',{count:'exact',head:true}).eq('status','pending');raise(r.error);
   result=r.count??0;break;
  }
  case 'registrations.notifications': {
   const r=await supabase.from('notifications').select('*').order('created_at',{ascending:false}).limit(30);raise(r.error);
   result=records<Record<string,any>>(r.data).map(n=>({_id:n.id,registrationId:n.registration_id,message:n.message,createdAt:n.created_at}));break;
  }
  case 'publicRegistration.options':result=unwrap(await supabase.rpc('public_registration_options'));break;
  case 'publicScores.scoreboard': {
   const a=records<PublicRow>(unwrap(await supabase.rpc('public_scoreboard',{p_month:args.ym+'-01'})));
   const root=String(import.meta.env.VITE_SUPABASE_URL||'').replace(/\/$/,'');
   result=a.map(r=>({...r,avatarUrl:r.avatarUrl?.startsWith('/storage/')?root+r.avatarUrl:r.avatarUrl}));break;
  }
  case 'publicScores.info':result=unwrap(await supabase.rpc('public_group_info'));break;
  case 'publicScores.driverHistory':result=records<PublicHistory>(unwrap(await supabase.rpc('public_driver_history',{p_driver_id:args.driverId,p_month:args.ym+'-01'})));break;
  case 'auditLogs.list': {
   let q=supabase.from('audit_logs').select('*').order('at',{ascending:false}).limit(1000);
   if(args.from)q=q.gte('at',args.from);if(args.to)q=q.lte('at',args.to);
   const r=await q;raise(r.error);
   result=records<Record<string,any>>(r.data).map(x=>({_id:x.id,at:x.at,actorName:x.actor_name,action:x.action,entity:x.entity,entityId:x.entity_id,oldData:x.old_data,newData:x.new_data}));break;
  }
  case 'drivers.checkCode': {
   const r=await supabase.rpc('admin_check_driver_code',{p_code:args.code,p_exclude_id:args.excludeId??null});raise(r.error);
   result={available:r.data!==true};break;
  }
  case 'drivers.deletionCheck': {
   const ids=records<string>(args.driverIds);
   const checks=await Promise.all([
    supabase.from('pass_transactions').select('passer_id,receiver_id'),
    supabase.from('point_adjustments').select('driver_id'),
    supabase.from('point_transfers').select('from_id,to_id'),
   ]);for(const c of checks)raise(c.error);
   const blocked=ids.filter(id=>records<Record<string,any>>(checks[0].data).some(r=>r.passer_id===id||r.receiver_id===id)
     ||records<Record<string,any>>(checks[1].data).some(r=>r.driver_id===id)
     ||records<Record<string,any>>(checks[2].data).some(r=>r.from_id===id||r.to_id===id));
   result={deletable:ids.filter(id=>!blocked.includes(id)),blocked};break;
  }
  case 'admin.listAdmins': {
   const [a,i,user]=await Promise.all([supabase.from('admins').select('*').order('added_at'),supabase.from('admin_invites').select('*'),supabase.auth.getUser()]);
   raise(a.error);raise(i.error);raise(user.error);
   const rows=records<Record<string,any>>(a.data);
   const me=rows.find(x=>x.auth_user_id===user.data.user?.id);
   result={meId:String(me?.id??''),iAmSuper:me?.role==='super',
    admins:rows.map(x=>({_id:x.id,name:x.name??'',email:x.email??'',isSuper:x.role==='super',locked:x.status!=='active',addedAt:x.added_at,lastLoginAt:x.last_login_at??null})),
    invites:records<Record<string,any>>(i.data).map(x=>({_id:x.id,name:x.name,email:x.email,isSuper:x.role==='super',addedAt:x.added_at}))};break;
  }
  default:throw new Error(`Unknown query ${name}`);
 }
 return result as Responses[K];
}
export function useDataQuery<K extends QueryName>(name:K,args:Record<string,any>|'skip'):Responses[K]|undefined {
 const serialized=JSON.stringify(args);
 const [value,setValue]=useState<Responses[K]|undefined>(undefined);
 const [revision,setRevision]=useState(tick);
 useEffect(()=>{const f=()=>setRevision(tick);listeners.add(f);return()=>{listeners.delete(f);};},[]);
 useEffect(()=>{
  let live=true;
  if(serialized==='"skip"'){setValue(undefined);return;}
  void queryData(name,JSON.parse(serialized) as Record<string,any>).then(data=>{if(live)setValue(data)}).catch(e=>{
   if(live){setValue(undefined);console.error('Supabase read error',name,e);}
  });
  return()=>{live=false};
 },[name,serialized,revision]);
 return value;
}
async function promoteRegistrationAvatar(registrationId:string):Promise<string|null>{
 const r=await supabase.from('driver_registrations').select('avatar_path').eq('id',registrationId).single();
 if(r.error)throw r.error;
 const path=r.data?.avatar_path;
 if(!path)return null;
 const downloaded=await supabase.storage.from('registration-avatars').download(path);
 if(downloaded.error)throw downloaded.error;
 const ext=path.split('.').at(-1)?.toLowerCase();
 if(!['png','jpg','jpeg','webp'].includes(ext??''))throw new Error('Invalid registration avatar');
 const newPath=`avatars/${crypto.randomUUID()}.${ext}`;
 const uploaded=await supabase.storage.from('driver-avatars').upload(newPath,downloaded.data,{upsert:false, contentType:downloaded.data.type});
 if(uploaded.error)throw uploaded.error;
 return newPath;
}
export async function callDataMutation(name:string,args:Record<string,any>):Promise<any> {
 let result:unknown;
 const rpc=async(name:string,payload:Record<string,unknown>)=>unwrap(await supabase.rpc(name,payload));
 switch(name){
  case 'registrations.approve': {const avatarPath=await promoteRegistrationAvatar(args.registrationId);result=await rpc('admin_review_registration',{p_id:args.registrationId,p_action:'approve-new',p_data:{...args,avatarPath}});break;}
  case 'registrations.approveChange': {
   const data:any={driverId:args.driverId,reactivate:args.reactivate};
   for(const key of records<string>(args.applyFields)) data[key]=args[key];
   result=await rpc('admin_review_registration',{p_id:args.registrationId,p_action:args.mode==='update'?'approve-update':'approve-keep',p_data:data});break;
  }
  case 'registrations.reject':result=await rpc('admin_review_registration',{p_id:args.registrationId,p_action:'reject',p_data:{reason:args.reason}});break;
  case 'publicRegistration.submit':result=await rpc('submit_driver_registration',{p_data:args});break;
  case 'drivers.bulkSetStatus':result=await rpc('admin_bulk_driver_status',{p_ids:args.driverIds,p_status:args.status});break;
  case 'drivers.bulkDelete':result=await rpc('admin_delete_drivers',{p_ids:args.driverIds});break;
  case 'admin.inviteAdmin':result=await rpc('admin_manage_account',{p_action:'invite',p_data:args});break;
  case 'admin.revokeInvite':result=await rpc('admin_manage_account',{p_action:'revoke',p_data:args});break;
  case 'admin.setLocked':result=await rpc('admin_manage_account',{p_action:'lock',p_data:args});break;
  case 'admin.renameAdmin':result=await rpc('admin_manage_account',{p_action:'rename',p_data:args});break;
  case 'admin.updateInvite':result=await rpc('admin_manage_account',{p_action:'update-invite',p_data:args});break;
  case 'admin.deleteAdmin':result=await rpc('admin_manage_account',{p_action:'delete',p_data:args});break;
  case 'admin.setRole':result=await rpc('admin_manage_account',{p_action:'role',p_data:args});break;
  default:throw new Error(`Unknown mutation ${name}`);
 }
 notifyDataChanged();return result;
}
export function useDataMutation(name:string) {return useMemo(()=>(args:Record<string,any>)=>callDataMutation(name,args),[name]);}
