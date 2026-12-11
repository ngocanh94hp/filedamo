import { supabase } from './supabase';
import type { Driver } from './types';
import { driverAvatarPublicUrl } from './supabase-avatars';

type DriverRow = {
  id: string; driver_code: string; avatar_path: string | null;
  join_date: string; zalo_name: string; full_name: string;
  birth_year: string; phone: string; vehicle_type: string;
  vehicle_color: string; seats: string; plate: string;
  address: string; member_type: string; status: string; note: string;
};

export function fromDriverRow(row: DriverRow): Driver {
  return {
    id: row.id, code: row.driver_code, avatar: driverAvatarPublicUrl(row.avatar_path),
    avatarStorageId: row.avatar_path ?? undefined,
    joinDate: row.join_date, zaloName: row.zalo_name,
    fullName: row.full_name, birthYear: row.birth_year,
    phone: row.phone, vehicleType: row.vehicle_type,
    vehicleColor: row.vehicle_color, seats: row.seats,
    plate: row.plate, address: row.address,
    memberType: row.member_type, status: row.status, note: row.note,
  };
}

export async function requireAdmin(): Promise<void> {
  const { data, error } = await supabase.rpc('is_active_admin');
  if (error) throw error;
  if (data !== true) throw new Error('Admin access required');
}

export async function listAdminDrivers(): Promise<Driver[]> {
  await requireAdmin();
  const rows: DriverRow[]=[];
  for(let start=0;start<100000;start+=1000){
    const {data,error}=await supabase.from('drivers').select('*').order('id').range(start,start+999);
    if(error)throw error;
    rows.push(...((data??[]) as DriverRow[]));
    if((data??[]).length<1000)return rows.map(fromDriverRow).sort((a,b)=>a.code.localeCompare(b.code));
  }
  throw new Error('Too many drivers; server pagination is required');
}

/** RPC performs authoritative permission validation; this check is UX only. */
export async function saveAdminDriver(driver: Omit<Driver, 'id'> & { id?: string }): Promise<string> {
  await requireAdmin();
  const { data, error } = await supabase.rpc('admin_save_driver', {
    p_id: driver.id || null,
    p_driver_code: driver.code.trim(),
    p_join_date: driver.joinDate,
    p_zalo_name: driver.zaloName.trim(),
    p_full_name: driver.fullName,
    p_birth_year: driver.birthYear,
    p_phone: driver.phone,
    p_vehicle_type: driver.vehicleType,
    p_vehicle_color: driver.vehicleColor,
    p_seats: driver.seats,
    p_plate: driver.plate,
    p_address: driver.address,
    p_member_type: driver.memberType,
    p_status: driver.status,
    p_note: driver.note,
    p_avatar_path: driver.avatarStorageId ?? null,
  });
  if (error) throw error;
  return data as string;
}
