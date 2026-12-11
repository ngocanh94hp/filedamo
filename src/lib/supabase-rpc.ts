// RPC calls for financial operations. Never insert directly into transaction tables.
// Must be invoked after a valid Supabase Auth login with active admin role.
import { supabase } from './supabase';

export type NewPass = { requestKey: string; date: string; passerId: string; receiverId: string; points: number; content: string };
export type NewAdjustment = { requestKey: string; date: string; driverId: string; direction: string; points: number; reason: string; note: string };
export type NewTransfer = { requestKey: string; date: string; fromId: string; toId: string; points: number; content: string };

export async function createPass(data: NewPass): Promise<string> {
  const { data: id, error } = await supabase.rpc('create_pass_v2', { p_request_key: data.requestKey, p_date: data.date, p_passer_id: data.passerId, p_receiver_id: data.receiverId, p_points: data.points, p_content: data.content });
  if (error) throw error;
  return id as string;
}
export async function createAdjustment(data: NewAdjustment): Promise<string> {
  const { data: id, error } = await supabase.rpc('create_point_adjustment_v2', { p_request_key: data.requestKey, p_date: data.date, p_driver_id: data.driverId, p_direction: data.direction, p_points: data.points, p_reason: data.reason, p_note: data.note });
  if (error) throw error;
  return id as string;
}
export async function createTransfer(data: NewTransfer): Promise<string> {
  const { data: id, error } = await supabase.rpc('create_point_transfer', { p_request_key: data.requestKey, p_date: data.date, p_from_id: data.fromId, p_to_id: data.toId, p_points: data.points, p_content: data.content });
  if (error) throw error;
  return id as string;
}
export async function cancelPass(passId: string, reason: string): Promise<void> {
  const { error } = await supabase.rpc('cancel_pass', { p_pass_id: passId, p_reason: reason });
  if (error) throw error;
}
export async function cancelTransfer(transferId: string, reason: string): Promise<void> {
  const { error } = await supabase.rpc('cancel_point_transfer', { p_transfer_id: transferId, p_reason: reason });
  if (error) throw error;
}
export async function getMonthlyScores(month: string) {
  const { data, error } = await supabase.rpc('admin_monthly_scores', { p_month: `${month}-01` });
  if (error) throw error;
  return data;
}
