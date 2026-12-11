-- STEP 34: Run only after review, as Supabase SQL Editor project owner.
-- Keeps INSERT/UPDATE restricted to SECURITY DEFINER RPC with admin check.
CREATE OR REPLACE FUNCTION public.admin_save_driver(
 p_id uuid, p_driver_code text, p_join_date date, p_zalo_name text,
 p_full_name text, p_birth_year text, p_phone text, p_vehicle_type text,
 p_vehicle_color text, p_seats text, p_plate text, p_address text,
 p_member_type text, p_status text, p_note text, p_avatar_path text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_id uuid;
BEGIN
 IF NOT public.is_active_admin() THEN
   RAISE EXCEPTION 'Admin access required' USING ERRCODE='42501';
 END IF;
 IF nullif(btrim(p_driver_code),'') IS NULL OR nullif(btrim(p_zalo_name),'') IS NULL THEN
   RAISE EXCEPTION 'Driver code and Zalo name are required' USING ERRCODE='22023';
 END IF;
 IF EXISTS (
   SELECT 1 FROM public.drivers d
   WHERE lower(btrim(d.driver_code)) = lower(btrim(p_driver_code))
     AND (p_id IS NULL OR d.id <> p_id)
 ) THEN
   RAISE EXCEPTION 'Driver code already exists' USING ERRCODE='23505';
 END IF;
 IF p_id IS NULL THEN
   INSERT INTO public.drivers (
     driver_code, join_date, zalo_name, full_name, birth_year, phone,
     vehicle_type, vehicle_color, seats, plate, address, member_type,
     status, note, avatar_path
   ) VALUES (
     btrim(p_driver_code), p_join_date, btrim(p_zalo_name), coalesce(p_full_name,''),
     coalesce(p_birth_year,''), coalesce(p_phone,''), coalesce(p_vehicle_type,''),
     coalesce(p_vehicle_color,''), coalesce(p_seats,''), coalesce(p_plate,''),
     coalesce(p_address,''), coalesce(p_member_type,''), coalesce(p_status,''),
     coalesce(p_note,''), p_avatar_path
   ) RETURNING id INTO v_id;
 ELSE
   UPDATE public.drivers SET
     driver_code=btrim(p_driver_code), join_date=p_join_date, zalo_name=btrim(p_zalo_name),
     full_name=coalesce(p_full_name,''), birth_year=coalesce(p_birth_year,''),
     phone=coalesce(p_phone,''), vehicle_type=coalesce(p_vehicle_type,''),
     vehicle_color=coalesce(p_vehicle_color,''), seats=coalesce(p_seats,''),
     plate=coalesce(p_plate,''), address=coalesce(p_address,''),
     member_type=coalesce(p_member_type,''), status=coalesce(p_status,''),
     note=coalesce(p_note,''), avatar_path=p_avatar_path
   WHERE id=p_id RETURNING id INTO v_id;
   IF v_id IS NULL THEN RAISE EXCEPTION 'Driver not found' USING ERRCODE='P0002'; END IF;
 END IF;
 -- Add newly entered option values without case-insensitive duplicates.
 UPDATE public.app_settings a SET
   vehicle_types=CASE WHEN nullif(btrim(p_vehicle_type),'') IS NOT NULL AND NOT EXISTS(
     SELECT 1 FROM pg_catalog.jsonb_array_elements_text(a.vehicle_types) v WHERE lower(btrim(v))=lower(btrim(p_vehicle_type)))
     THEN a.vehicle_types || pg_catalog.to_jsonb(btrim(p_vehicle_type)) ELSE a.vehicle_types END,
   vehicle_colors=CASE WHEN nullif(btrim(p_vehicle_color),'') IS NOT NULL AND NOT EXISTS(
     SELECT 1 FROM pg_catalog.jsonb_array_elements_text(a.vehicle_colors) v WHERE lower(btrim(v))=lower(btrim(p_vehicle_color)))
     THEN a.vehicle_colors || pg_catalog.to_jsonb(btrim(p_vehicle_color)) ELSE a.vehicle_colors END,
   seat_options=CASE WHEN nullif(btrim(p_seats),'') IS NOT NULL AND NOT EXISTS(
     SELECT 1 FROM pg_catalog.jsonb_array_elements_text(a.seat_options) v WHERE lower(btrim(v))=lower(btrim(p_seats)))
     THEN a.seat_options || pg_catalog.to_jsonb(btrim(p_seats)) ELSE a.seat_options END;
 INSERT INTO public.audit_logs(actor_name,action,entity,entity_id,new_data)
 VALUES(coalesce((SELECT name FROM public.admins WHERE auth_user_id=(SELECT auth.uid())), 'Admin'),
  CASE WHEN p_id IS NULL THEN 'Thêm tài xế' ELSE 'Sửa tài xế' END,'drivers',v_id::text,
  pg_catalog.jsonb_build_object('code',p_driver_code,'zaloName',p_zalo_name)::text);
 RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_save_driver(uuid,text,date,text,text,text,text,text,text,text,text,text,text,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_save_driver(uuid,text,date,text,text,text,text,text,text,text,text,text,text,text,text,text) TO authenticated;
