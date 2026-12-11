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
-- PHU LY VIP 1-1: extra permissions, public scoreboard, registration and admin workflow.
-- Apply AFTER the 11-table schema and backend_01, _02, _03. No data imported.
BEGIN;
CREATE UNIQUE INDEX IF NOT EXISTS drivers_code_normalized_unique ON public.drivers (lower(btrim(driver_code)));
CREATE UNIQUE INDEX IF NOT EXISTS pass_request_key_unique ON public.pass_transactions(request_key) WHERE request_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS adjustment_request_key_unique ON public.point_adjustments(request_key) WHERE request_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS transfer_request_key_unique ON public.point_transfers(request_key);

-- Every driver creation/update synchronizes option lists (manual entry, import, approval).
CREATE OR REPLACE FUNCTION public.sync_driver_catalogs()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 UPDATE public.app_settings a SET
  vehicle_types=CASE WHEN nullif(btrim(NEW.vehicle_type),'') IS NOT NULL AND NOT EXISTS(
   SELECT 1 FROM pg_catalog.jsonb_array_elements_text(a.vehicle_types) v WHERE lower(btrim(v))=lower(btrim(NEW.vehicle_type)))
   THEN a.vehicle_types || pg_catalog.to_jsonb(btrim(NEW.vehicle_type)) ELSE a.vehicle_types END,
  vehicle_colors=CASE WHEN nullif(btrim(NEW.vehicle_color),'') IS NOT NULL AND NOT EXISTS(
   SELECT 1 FROM pg_catalog.jsonb_array_elements_text(a.vehicle_colors) v WHERE lower(btrim(v))=lower(btrim(NEW.vehicle_color)))
   THEN a.vehicle_colors || pg_catalog.to_jsonb(btrim(NEW.vehicle_color)) ELSE a.vehicle_colors END,
  seat_options=CASE WHEN nullif(btrim(NEW.seats),'') IS NOT NULL AND NOT EXISTS(
   SELECT 1 FROM pg_catalog.jsonb_array_elements_text(a.seat_options) v WHERE lower(btrim(v))=lower(btrim(NEW.seats)))
   THEN a.seat_options || pg_catalog.to_jsonb(btrim(NEW.seats)) ELSE a.seat_options END;
 RETURN NEW;
END;$$;
DROP TRIGGER IF EXISTS plvip_sync_driver_catalogs ON public.drivers;
CREATE TRIGGER plvip_sync_driver_catalogs AFTER INSERT OR UPDATE OF vehicle_type,vehicle_color,seats
ON public.drivers FOR EACH ROW EXECUTE FUNCTION public.sync_driver_catalogs();
REVOKE ALL ON FUNCTION public.sync_driver_catalogs() FROM PUBLIC,anon,authenticated;

-- Public-facing RPCs never return phone, address, plate or full name.
CREATE OR REPLACE FUNCTION public.public_group_info()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT coalesce((SELECT pg_catalog.jsonb_build_object('groupName',group_name,'logoPath',logo_path) FROM public.app_settings ORDER BY id LIMIT 1),'{}'::jsonb);
$$;
CREATE OR REPLACE FUNCTION public.public_registration_options()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT coalesce((SELECT pg_catalog.jsonb_build_object('groupName',group_name,'vehicleTypes',vehicle_types,'vehicleColors',vehicle_colors,'seatOptions',seat_options) FROM public.app_settings ORDER BY id LIMIT 1),'{}'::jsonb);
$$;
CREATE OR REPLACE FUNCTION public.public_scoreboard(p_month date)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
WITH dates AS (SELECT date_trunc('month',p_month::timestamp) AS first_day,
                         date_trunc('month',p_month::timestamp)+interval '1 month' AS next_month),
visible AS (
 SELECT d.* FROM public.drivers d CROSS JOIN public.app_settings s
 WHERE NOT (d.member_type = ANY(SELECT pg_catalog.jsonb_array_elements_text(s.hidden_member_types)))
), p AS (
 SELECT d.id, SUM(CASE WHEN p.passer_id=d.id AND (p.date AT TIME ZONE 'Asia/Ho_Chi_Minh')<dates.first_day THEN p.points WHEN p.receiver_id=d.id AND (p.date AT TIME ZONE 'Asia/Ho_Chi_Minh')<dates.first_day THEN -p.points ELSE 0 END) AS opening,
  SUM(CASE WHEN p.passer_id=d.id AND (p.date AT TIME ZONE 'Asia/Ho_Chi_Minh')>=dates.first_day THEN p.points ELSE 0 END) AS pass_points,
  SUM(CASE WHEN p.receiver_id=d.id AND (p.date AT TIME ZONE 'Asia/Ho_Chi_Minh')>=dates.first_day THEN p.points ELSE 0 END) AS received_points,
  COUNT(*) FILTER (WHERE p.passer_id=d.id AND (p.date AT TIME ZONE 'Asia/Ho_Chi_Minh')>=dates.first_day) AS pass_count,
  COUNT(*) FILTER (WHERE p.receiver_id=d.id AND (p.date AT TIME ZONE 'Asia/Ho_Chi_Minh')>=dates.first_day) AS receive_count
 FROM visible d CROSS JOIN dates LEFT JOIN public.pass_transactions p
  ON (p.passer_id=d.id OR p.receiver_id=d.id) AND p.status='active' AND (p.date AT TIME ZONE 'Asia/Ho_Chi_Minh')<dates.next_month
 GROUP BY d.id
), a AS (
 SELECT d.id,
  SUM(CASE WHEN (a.date AT TIME ZONE 'Asia/Ho_Chi_Minh')<dates.first_day THEN CASE WHEN a.direction='add' THEN a.points ELSE -a.points END ELSE 0 END) AS opening,
  SUM(CASE WHEN a.direction='add' AND (a.date AT TIME ZONE 'Asia/Ho_Chi_Minh')>=dates.first_day THEN a.points ELSE 0 END) AS adjustment_add,
  SUM(CASE WHEN a.direction='sub' AND (a.date AT TIME ZONE 'Asia/Ho_Chi_Minh')>=dates.first_day THEN a.points ELSE 0 END) AS adjustment_sub
 FROM visible d CROSS JOIN dates LEFT JOIN public.point_adjustments a
  ON a.driver_id=d.id AND NOT a.cancelled AND (a.date AT TIME ZONE 'Asia/Ho_Chi_Minh')<dates.next_month GROUP BY d.id
)
SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
 'driverId',d.id,'code',d.driver_code,'zaloName',d.zalo_name,'fullName','',
 'avatarUrl', CASE WHEN d.avatar_path LIKE 'avatars/%' AND d.avatar_path NOT LIKE '%..%' THEN '/storage/v1/object/public/driver-avatars/' || d.avatar_path ELSE NULL END,
 'opening',coalesce(p.opening,0)+coalesce(a.opening,0),
 'passPoints',coalesce(p.pass_points,0),'receivePoints',coalesce(p.received_points,0),
 'adjustUp',coalesce(a.adjustment_add,0),'adjustDown',coalesce(a.adjustment_sub,0),
 'balance',coalesce(p.opening,0)+coalesce(a.opening,0)+coalesce(p.pass_points,0)-coalesce(p.received_points,0)+coalesce(a.adjustment_add,0)-coalesce(a.adjustment_sub,0),
 'passCount',coalesce(p.pass_count,0),'receiveCount',coalesce(p.receive_count,0)
 ) ORDER BY d.driver_code),'[]'::jsonb)
FROM visible d LEFT JOIN p ON p.id=d.id LEFT JOIN a ON a.id=d.id;
$$;
-- Provide public detail using only public names; never expose private personal fields.
CREATE OR REPLACE FUNCTION public.public_driver_history(p_driver_id uuid,p_month date)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
WITH allowed AS (
 SELECT d.id FROM public.drivers d CROSS JOIN public.app_settings s
 WHERE d.id=p_driver_id AND NOT (d.member_type=ANY(SELECT pg_catalog.jsonb_array_elements_text(s.hidden_member_types)))
), movements AS (
 SELECT 'pass-'||p.id::text AS key,(p.date AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS day,
  CASE WHEN p.passer_id=p_driver_id THEN 'Pass khách' ELSE 'Nhận Pass' END AS label,
  ''::text AS sub, CASE WHEN p.passer_id=p_driver_id THEN p.points ELSE -p.points END AS delta
 FROM public.pass_transactions p JOIN allowed d ON d.id=p.passer_id OR d.id=p.receiver_id
 WHERE p.status='active' AND (p.date AT TIME ZONE 'Asia/Ho_Chi_Minh')::date>=date_trunc('month',p_month::timestamp)::date
 AND (p.date AT TIME ZONE 'Asia/Ho_Chi_Minh')::date<(date_trunc('month',p_month::timestamp)+interval '1 month')::date
 UNION ALL
 SELECT 'adj-'||a.id::text,(a.date AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,'Điều chỉnh điểm',''::text,
 CASE WHEN a.direction='add' THEN a.points ELSE -a.points END
 FROM public.point_adjustments a JOIN allowed d ON d.id=a.driver_id
 WHERE NOT a.cancelled AND (a.date AT TIME ZONE 'Asia/Ho_Chi_Minh')::date>=date_trunc('month',p_month::timestamp)::date
 AND (a.date AT TIME ZONE 'Asia/Ho_Chi_Minh')::date<(date_trunc('month',p_month::timestamp)+interval '1 month')::date
)
SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('key',key,'date',day,'text',label,'sub',sub,'delta',delta) ORDER BY day DESC),'[]'::jsonb) FROM movements;
$$;

CREATE OR REPLACE FUNCTION public.admin_save_config(p_payload jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_admin public.admins%ROWTYPE;
BEGIN
 SELECT * INTO v_admin FROM public.admins WHERE auth_user_id=(SELECT auth.uid()) AND status='active';
 IF NOT FOUND THEN RAISE EXCEPTION 'Admin access required' USING ERRCODE='42501'; END IF;
 UPDATE public.app_settings SET
 group_name=left(coalesce(p_payload->>'groupName',group_name),150),
 ref_value=coalesce((p_payload->>'refValue')::numeric,ref_value),buy_value=coalesce((p_payload->>'buyValue')::numeric,buy_value),
 logo_path=coalesce(p_payload->>'logoPath',logo_path),
 quick_points=coalesce(p_payload->'quickPoints',quick_points),
 member_types=coalesce(p_payload->'memberTypes',member_types),
 vehicle_types=coalesce(p_payload->'vehicleTypes',vehicle_types),
 vehicle_colors=coalesce(p_payload->'vehicleColors',vehicle_colors),
 seat_options=coalesce(p_payload->'seatOptions',seat_options),
 statuses=coalesce(p_payload->'statuses',statuses),reasons=coalesce(p_payload->'reasons',reasons),
 active_status=coalesce(p_payload->>'activeStatus',active_status),
 hidden_member_types=coalesce(p_payload->'hiddenMemberTypes',hidden_member_types);
 INSERT INTO public.audit_logs(admin_id,actor_name,action,entity,entity_id,new_data)
 VALUES(v_admin.id,coalesce(v_admin.name,v_admin.email,'Admin'),'Cập nhật cấu hình','app_settings','global',p_payload::text);
END;$$;

CREATE OR REPLACE FUNCTION public.admin_bulk_driver_status(p_ids uuid[],p_status text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_admin public.admins%ROWTYPE; v_count int;
BEGIN
 SELECT * INTO v_admin FROM public.admins WHERE auth_user_id=(SELECT auth.uid()) AND status='active';
 IF NOT FOUND THEN RAISE EXCEPTION 'Admin access required' USING ERRCODE='42501'; END IF;
 IF coalesce(array_length(p_ids,1),0)>200 THEN RAISE EXCEPTION 'Too many drivers'; END IF;
 UPDATE public.drivers SET status=p_status WHERE id=ANY(p_ids);
 GET DIAGNOSTICS v_count=ROW_COUNT;
 INSERT INTO public.audit_logs(admin_id,actor_name,action,entity,entity_id,new_data)
 VALUES(v_admin.id,coalesce(v_admin.name,v_admin.email,'Admin'),'Đổi trạng thái tài xế','drivers','bulk',pg_catalog.jsonb_build_object('ids',p_ids,'status',p_status)::text);
 RETURN v_count;
END;$$;

CREATE OR REPLACE FUNCTION public.admin_delete_drivers(p_ids uuid[])
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_admin public.admins%ROWTYPE; v_count int;
BEGIN
 SELECT * INTO v_admin FROM public.admins WHERE auth_user_id=(SELECT auth.uid()) AND status='active';
 IF NOT FOUND THEN RAISE EXCEPTION 'Admin access required' USING ERRCODE='42501'; END IF;
 IF coalesce(array_length(p_ids,1),0)>200 THEN RAISE EXCEPTION 'Too many drivers'; END IF;
 IF EXISTS(SELECT 1 FROM public.drivers d WHERE d.id=ANY(p_ids) AND
  (EXISTS(SELECT 1 FROM public.pass_transactions p WHERE p.passer_id=d.id OR p.receiver_id=d.id)
   OR EXISTS(SELECT 1 FROM public.point_adjustments a WHERE a.driver_id=d.id)
   OR EXISTS(SELECT 1 FROM public.point_transfers t WHERE t.from_id=d.id OR t.to_id=d.id)))
 THEN RAISE EXCEPTION 'Không được xóa tài xế đã có giao dịch'; END IF;
 DELETE FROM public.drivers WHERE id=ANY(p_ids); GET DIAGNOSTICS v_count=ROW_COUNT;
 INSERT INTO public.audit_logs(admin_id,actor_name,action,entity,entity_id,new_data)
 VALUES(v_admin.id,coalesce(v_admin.name,v_admin.email,'Admin'),'Xóa tài xế','drivers','bulk',pg_catalog.jsonb_build_object('ids',p_ids)::text);
 RETURN v_count;
END;$$;

-- Public registration: neutral response; never reveal existing phone/driver matches.
CREATE OR REPLACE FUNCTION public.submit_driver_registration(p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_phone text; v_plate text; v_id uuid;
BEGIN
 IF coalesce(p_data->>'website','')<>'' THEN RETURN '{"result":"created"}'::jsonb; END IF;
 v_phone:=pg_catalog.regexp_replace(coalesce(p_data->>'phone',''),'[^0-9]','','g');
 IF length(v_phone)=11 AND left(v_phone,2)='84' THEN v_phone:='0'||substring(v_phone from 3); END IF;
 v_plate:=upper(pg_catalog.regexp_replace(coalesce(p_data->>'plate',''),'[^A-Za-z0-9]','','g'));
 IF v_phone !~ '^0[35789][0-9]{8}$' OR length(v_plate)<6
 OR length(btrim(coalesce(p_data->>'fullName','')))<2 OR length(btrim(coalesce(p_data->>'zaloName','')))<2
 OR p_data->>'consent'<>'true' THEN RAISE EXCEPTION 'Thông tin đăng ký không hợp lệ'; END IF;
 IF coalesce(p_data->>'avatarPath','')<>'' AND ((p_data->>'avatarPath') NOT LIKE 'requests/%' OR length(p_data->>'avatarPath')>150 OR (p_data->>'avatarPath') LIKE '%..%') THEN
  RAISE EXCEPTION 'Invalid avatar path'; END IF;
 IF EXISTS(SELECT 1 FROM public.driver_registrations r WHERE r.phone_norm=v_phone AND r.status='pending' AND r.created_at>now()-interval '30 minutes')
 THEN RETURN '{"result":"created"}'::jsonb; END IF;
 INSERT INTO public.driver_registrations(full_name,zalo_name,phone,phone_norm,plate,plate_norm,birth_year,address,
 vehicle_type,vehicle_color,seats,avatar_path,consent,request_type,status)
 VALUES(left(p_data->>'fullName',150),left(p_data->>'zaloName',150),left(p_data->>'phone',32),v_phone,
 left(p_data->>'plate',40),v_plate,left(coalesce(p_data->>'birthYear',''),4),left(coalesce(p_data->>'address',''),300),
 left(coalesce(p_data->>'vehicleType',''),120),left(coalesce(p_data->>'vehicleColor',''),100),left(coalesce(p_data->>'seats',''),20),
 nullif(p_data->>'avatarPath',''),true,'new','pending') RETURNING id INTO v_id;
 INSERT INTO public.notifications(kind,registration_id,message) VALUES('registration',v_id,'Có yêu cầu đăng ký tài xế mới');
 RETURN '{"result":"created"}'::jsonb;
END;$$;

-- Admin review: approval uses row lock, preserves existing driver ID/code, and matches only on verified selected record.
CREATE OR REPLACE FUNCTION public.admin_review_registration(p_id uuid,p_action text,p_data jsonb DEFAULT '{}'::jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_admin public.admins%ROWTYPE; r public.driver_registrations%ROWTYPE; v_driver uuid; v_old public.drivers%ROWTYPE;
BEGIN
 SELECT * INTO v_admin FROM public.admins WHERE auth_user_id=(SELECT auth.uid()) AND status='active';
 IF NOT FOUND THEN RAISE EXCEPTION 'Admin access required' USING ERRCODE='42501'; END IF;
 SELECT * INTO r FROM public.driver_registrations WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR r.status<>'pending' THEN RAISE EXCEPTION 'Registration is not pending'; END IF;
 IF p_action='reject' THEN
  UPDATE public.driver_registrations SET status='rejected',reject_reason=left(coalesce(p_data->>'reason',''),500),processed_by=v_admin.id,
  processed_by_name=coalesce(v_admin.name,v_admin.email,'Admin'),processed_at=now() WHERE id=p_id;
 ELSIF p_action='approve-new' THEN
  IF nullif(btrim(p_data->>'driverCode'),'') IS NULL THEN RAISE EXCEPTION 'Driver code required'; END IF;
  INSERT INTO public.drivers(driver_code,join_date,zalo_name,full_name,birth_year,phone,vehicle_type,vehicle_color,seats,plate,address,member_type,status,note,avatar_path)
  SELECT btrim(p_data->>'driverCode'),(now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
   coalesce(p_data->>'zaloName',r.zalo_name),coalesce(p_data->>'fullName',r.full_name),coalesce(p_data->>'birthYear',r.birth_year,''),
   coalesce(p_data->>'phone',r.phone),coalesce(p_data->>'vehicleType',r.vehicle_type),coalesce(p_data->>'vehicleColor',r.vehicle_color),
   coalesce(p_data->>'seats',r.seats),coalesce(p_data->>'plate',r.plate),coalesce(p_data->>'address',r.address,''),
   coalesce(p_data->>'memberType',''),s.active_status,'',coalesce(nullif(p_data->>'avatarPath',''),r.avatar_path)
   FROM public.app_settings s ORDER BY s.id LIMIT 1 RETURNING id INTO v_driver;
  IF v_driver IS NULL THEN RAISE EXCEPTION 'Missing app settings'; END IF;
  UPDATE public.driver_registrations SET status='approved',driver_id=v_driver,processed_by=v_admin.id,
   processed_by_name=coalesce(v_admin.name,v_admin.email,'Admin'),processed_at=now() WHERE id=p_id;
 ELSIF p_action IN ('approve-keep','approve-update') THEN
  v_driver:=(p_data->>'driverId')::uuid;
  SELECT * INTO v_old FROM public.drivers WHERE id=v_driver FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Driver not found'; END IF;
  IF p_action='approve-update' THEN
   UPDATE public.drivers SET full_name=coalesce(p_data->>'fullName',full_name),zalo_name=coalesce(p_data->>'zaloName',zalo_name),
   birth_year=coalesce(p_data->>'birthYear',birth_year),phone=coalesce(p_data->>'phone',phone),
   address=coalesce(p_data->>'address',address),plate=coalesce(p_data->>'plate',plate),
   vehicle_type=coalesce(p_data->>'vehicleType',vehicle_type),vehicle_color=coalesce(p_data->>'vehicleColor',vehicle_color),
   seats=coalesce(p_data->>'seats',seats) WHERE id=v_driver;
  END IF;
  IF p_data->>'reactivate'='true' THEN UPDATE public.drivers SET status=(SELECT active_status FROM public.app_settings ORDER BY id LIMIT 1) WHERE id=v_driver; END IF;
  UPDATE public.driver_registrations SET status='approved',driver_id=v_driver,processed_by=v_admin.id,
   processed_by_name=coalesce(v_admin.name,v_admin.email,'Admin'),processed_at=now() WHERE id=p_id;
 ELSE RAISE EXCEPTION 'Unknown review action'; END IF;
 INSERT INTO public.audit_logs(admin_id,actor_name,action,entity,entity_id,new_data)
 VALUES(v_admin.id,coalesce(v_admin.name,v_admin.email,'Admin'),'Duyệt đăng ký','driver_registrations',p_id::text,
 pg_catalog.jsonb_build_object('action',p_action,'driverId',v_driver)::text);
END;$$;

-- RLS: admin read; public may only call narrowly scoped SECURITY DEFINER functions.
ALTER TABLE public.drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.driver_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pass_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.point_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.point_transfers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "plvip_admin_select_drivers" ON public.drivers;
CREATE POLICY "plvip_admin_select_drivers" ON public.drivers FOR SELECT TO authenticated USING(public.is_active_admin());
DROP POLICY IF EXISTS "plvip_admin_select_registrations" ON public.driver_registrations;
CREATE POLICY "plvip_admin_select_registrations" ON public.driver_registrations FOR SELECT TO authenticated USING(public.is_active_admin());
DROP POLICY IF EXISTS "plvip_admin_select_settings" ON public.app_settings;
CREATE POLICY "plvip_admin_select_settings" ON public.app_settings FOR SELECT TO authenticated USING(public.is_active_admin());
DROP POLICY IF EXISTS "plvip_admin_select_audit" ON public.audit_logs;
CREATE POLICY "plvip_admin_select_audit" ON public.audit_logs FOR SELECT TO authenticated USING(public.is_active_admin());
DROP POLICY IF EXISTS "plvip_admin_select_admins" ON public.admins;
CREATE POLICY "plvip_admin_select_admins" ON public.admins FOR SELECT TO authenticated USING(public.is_active_admin());
DROP POLICY IF EXISTS "plvip_admin_select_invites" ON public.admin_invites;
CREATE POLICY "plvip_admin_select_invites" ON public.admin_invites FOR SELECT TO authenticated USING(public.is_active_admin());
DROP POLICY IF EXISTS "plvip_admin_select_notifications" ON public.notifications;
CREATE POLICY "plvip_admin_select_notifications" ON public.notifications FOR SELECT TO authenticated USING(public.is_active_admin());
DROP POLICY IF EXISTS "plvip_admin_select_pass" ON public.pass_transactions;
CREATE POLICY "plvip_admin_select_pass" ON public.pass_transactions FOR SELECT TO authenticated USING(public.is_active_admin());
DROP POLICY IF EXISTS "plvip_admin_select_adj" ON public.point_adjustments;
CREATE POLICY "plvip_admin_select_adj" ON public.point_adjustments FOR SELECT TO authenticated USING(public.is_active_admin());
DROP POLICY IF EXISTS "plvip_admin_select_transfer" ON public.point_transfers;
CREATE POLICY "plvip_admin_select_transfer" ON public.point_transfers FOR SELECT TO authenticated USING(public.is_active_admin());

REVOKE ALL ON FUNCTION public.public_group_info(),public.public_registration_options(),public.public_scoreboard(date),public.public_driver_history(uuid,date),public.submit_driver_registration(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_group_info(),public.public_registration_options(),public.public_scoreboard(date),public.public_driver_history(uuid,date),public.submit_driver_registration(jsonb) TO anon,authenticated;
REVOKE ALL ON FUNCTION public.admin_save_config(jsonb),public.admin_bulk_driver_status(uuid[],text),public.admin_delete_drivers(uuid[]),public.admin_review_registration(uuid,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_save_config(jsonb),public.admin_bulk_driver_status(uuid[],text),public.admin_delete_drivers(uuid[]),public.admin_review_registration(uuid,text,jsonb) TO authenticated;
COMMIT;

-- This block is idempotent if run after the migration. The browser NEVER receives a service-role key.
BEGIN;
CREATE OR REPLACE FUNCTION public.admin_manage_account(p_action text,p_data jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_me public.admins%ROWTYPE; v_target public.admins%ROWTYPE; v_user uuid; v_email text; v_role text;
BEGIN
 SELECT * INTO v_me FROM public.admins WHERE auth_user_id=(SELECT auth.uid()) AND status='active' FOR UPDATE;
 IF NOT FOUND OR (v_me.role<>'super' AND NOT (p_action='rename' AND p_data->>'adminId'=v_me.id::text)) THEN
  RAISE EXCEPTION 'Super Admin access required' USING ERRCODE='42501'; END IF;
 IF p_action='invite' THEN
  v_email:=lower(btrim(p_data->>'email'));
  IF v_email NOT LIKE '%@%.%' THEN RAISE EXCEPTION 'Invalid email'; END IF;
  -- Only pre-created Supabase Auth identities may be promoted; this is NOT automatic email signup.
  SELECT id INTO v_user FROM auth.users WHERE lower(email)=v_email LIMIT 1;
  IF v_user IS NULL THEN RAISE EXCEPTION 'Tạo người dùng trong Supabase Auth trước khi thêm Admin'; END IF;
  IF EXISTS(SELECT 1 FROM public.admins WHERE auth_user_id=v_user) THEN RAISE EXCEPTION 'Admin already exists'; END IF;
  INSERT INTO public.admins(auth_user_id,name,email,role,status)
  VALUES(v_user,left(p_data->>'name',150),v_email,CASE WHEN p_data->>'isSuper'='true' THEN 'super' ELSE 'admin' END,'active');
 ELSIF p_action='revoke' THEN
  DELETE FROM public.admin_invites WHERE id=(p_data->>'inviteId')::uuid;
 ELSIF p_action='update-invite' THEN
  UPDATE public.admin_invites SET name=left(p_data->>'name',150),email=lower(btrim(p_data->>'email')),
   role=CASE WHEN p_data->>'isSuper'='true' THEN 'super' ELSE 'admin' END WHERE id=(p_data->>'inviteId')::uuid;
 ELSE
  SELECT * INTO v_target FROM public.admins WHERE id=(p_data->>'adminId')::uuid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Admin not found'; END IF;
  IF p_action='rename' THEN UPDATE public.admins SET name=left(p_data->>'name',150) WHERE id=v_target.id;
  ELSIF p_action='lock' THEN
   IF v_target.id=v_me.id THEN RAISE EXCEPTION 'Cannot lock yourself'; END IF;
   IF v_target.role='super' AND (SELECT count(*) FROM public.admins WHERE status='active' AND role='super')<=1
      THEN RAISE EXCEPTION 'Cannot lock the last Super Admin'; END IF;
   UPDATE public.admins SET status=CASE WHEN p_data->>'locked'='true' THEN 'locked' ELSE 'active' END WHERE id=v_target.id;
  ELSIF p_action='role' THEN
   IF v_target.id=v_me.id THEN RAISE EXCEPTION 'Cannot change your own role'; END IF;
   IF v_target.role='super' AND (SELECT count(*) FROM public.admins WHERE status='active' AND role='super')<=1
      THEN RAISE EXCEPTION 'Cannot demote the last Super Admin'; END IF;
   UPDATE public.admins SET role=CASE WHEN p_data->>'isSuper'='true' THEN 'super' ELSE 'admin' END WHERE id=v_target.id;
  ELSIF p_action='delete' THEN
   IF v_target.id=v_me.id OR v_target.status='active' THEN RAISE EXCEPTION 'Lock another Admin before deleting'; END IF;
   DELETE FROM public.admins WHERE id=v_target.id;
  ELSE RAISE EXCEPTION 'Unknown Admin action'; END IF;
 END IF;
 INSERT INTO public.audit_logs(admin_id,actor_name,action,entity,entity_id,new_data)
 VALUES(v_me.id,coalesce(v_me.name,v_me.email,'Admin'),'Quản lý Admin','admins',coalesce(p_data->>'adminId','new'),
  pg_catalog.jsonb_build_object('action',p_action,'email',p_data->>'email')::text);
END;$$;
REVOKE ALL ON FUNCTION public.admin_manage_account(text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_manage_account(text,jsonb) TO authenticated;

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('driver-avatars','driver-avatars',true,5242880,ARRAY['image/jpeg','image/png','image/webp']),
       ('registration-avatars','registration-avatars',false,5242880,ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT(id) DO UPDATE SET public=EXCLUDED.public,file_size_limit=EXCLUDED.file_size_limit,allowed_mime_types=EXCLUDED.allowed_mime_types;
DROP POLICY IF EXISTS "plvip_admin_avatar_write" ON storage.objects;
CREATE POLICY "plvip_admin_avatar_write" ON storage.objects FOR INSERT TO authenticated
WITH CHECK(bucket_id='driver-avatars' AND public.is_active_admin());
DROP POLICY IF EXISTS "plvip_registration_avatar_write" ON storage.objects;
CREATE POLICY "plvip_registration_avatar_write" ON storage.objects FOR INSERT TO anon,authenticated
WITH CHECK(bucket_id='registration-avatars' AND name LIKE 'requests/%' AND length(name)<150
AND lower(storage.extension(name)) IN ('jpg','jpeg','png','webp'));
DROP POLICY IF EXISTS "plvip_registration_avatar_admin_read" ON storage.objects;
CREATE POLICY "plvip_registration_avatar_admin_read" ON storage.objects FOR SELECT TO authenticated
USING(bucket_id='registration-avatars' AND public.is_active_admin());
COMMIT;
BEGIN;
CREATE OR REPLACE FUNCTION public.admin_update_pass(p_id uuid,p_patch jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_admin public.admins%ROWTYPE; v_tx public.pass_transactions%ROWTYPE; v_pass uuid; v_recv uuid; v_points numeric; v_day date; v_content text;
BEGIN
 SELECT * INTO v_admin FROM public.admins WHERE auth_user_id=(SELECT auth.uid()) AND status='active';
 IF NOT FOUND THEN RAISE EXCEPTION 'Admin access required' USING ERRCODE='42501'; END IF;
 SELECT * INTO v_tx FROM public.pass_transactions WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR v_tx.status<>'active' THEN RAISE EXCEPTION 'Pass cannot be edited'; END IF;
 v_pass:=coalesce((p_patch->>'passerId')::uuid,v_tx.passer_id);
 v_recv:=coalesce((p_patch->>'receiverId')::uuid,v_tx.receiver_id);
 v_points:=coalesce((p_patch->>'points')::numeric,v_tx.points);
 v_day:=coalesce((p_patch->>'date')::date,(v_tx.date AT TIME ZONE 'Asia/Ho_Chi_Minh')::date);
 v_content:=coalesce(p_patch->>'content',v_tx.content);
 IF v_pass=v_recv OR v_points<=0 OR v_points>9999999999.99 OR v_points<>round(v_points,2) OR length(btrim(v_content))=0
 THEN RAISE EXCEPTION 'Invalid Pass values'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.drivers WHERE id=v_pass) OR NOT EXISTS(SELECT 1 FROM public.drivers WHERE id=v_recv)
 THEN RAISE EXCEPTION 'Driver not found'; END IF;
 UPDATE public.pass_transactions SET passer_id=v_pass,receiver_id=v_recv,points=v_points,
 date=v_day::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh',content=left(v_content,2000),updated_by=v_admin.id WHERE id=p_id;
 INSERT INTO public.audit_logs(admin_id,actor_name,action,entity,entity_id,old_data,new_data)
 VALUES(v_admin.id,coalesce(v_admin.name,v_admin.email,'Admin'),'Sửa Pass','pass_transactions',p_id::text,
 pg_catalog.to_jsonb(v_tx)::text,p_patch::text);
END;$$;
REVOKE ALL ON FUNCTION public.admin_update_pass(uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_update_pass(uuid,jsonb) TO authenticated;

-- Atomic import: either every provided driver is created or none; no existing driver overwritten.
CREATE OR REPLACE FUNCTION public.admin_import_drivers(p_rows jsonb)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_admin public.admins%ROWTYPE; r jsonb; v_count int:=0;
BEGIN
 SELECT * INTO v_admin FROM public.admins WHERE auth_user_id=(SELECT auth.uid()) AND status='active';
 IF NOT FOUND THEN RAISE EXCEPTION 'Admin access required' USING ERRCODE='42501'; END IF;
 IF pg_catalog.jsonb_typeof(p_rows)<>'array' OR pg_catalog.jsonb_array_length(p_rows)>300
 THEN RAISE EXCEPTION 'Import requires an array of up to 300 drivers'; END IF;
 FOR r IN SELECT value FROM pg_catalog.jsonb_array_elements(p_rows) LOOP
  IF nullif(btrim(r->>'code'),'') IS NULL OR nullif(btrim(r->>'zaloName'),'') IS NULL
  THEN RAISE EXCEPTION 'Driver code and Zalo name required'; END IF;
  INSERT INTO public.drivers(driver_code,join_date,zalo_name,full_name,birth_year,phone,vehicle_type,vehicle_color,
    seats,plate,address,member_type,status,note,avatar_path)
  VALUES(btrim(r->>'code'),coalesce((r->>'joinDate')::date,(now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date),
   btrim(r->>'zaloName'),coalesce(r->>'fullName',''),coalesce(r->>'birthYear',''),coalesce(r->>'phone',''),
   coalesce(r->>'vehicleType',''),coalesce(r->>'vehicleColor',''),coalesce(r->>'seats',''),coalesce(r->>'plate',''),
   coalesce(r->>'address',''),coalesce(r->>'memberType',''),coalesce(r->>'status',''),coalesce(r->>'note',''),NULL);
  v_count:=v_count+1;
 END LOOP;
 INSERT INTO public.audit_logs(admin_id,actor_name,action,entity,entity_id,new_data)
 VALUES(v_admin.id,coalesce(v_admin.name,v_admin.email,'Admin'),'Import tài xế','drivers','bulk',pg_catalog.jsonb_build_object('count',v_count)::text);
 RETURN v_count;
END;$$;
REVOKE ALL ON FUNCTION public.admin_import_drivers(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_import_drivers(jsonb) TO authenticated;
COMMIT;

BEGIN;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('group-assets','group-assets',true,5242880,ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT(id) DO UPDATE SET public=true,file_size_limit=5242880,allowed_mime_types=EXCLUDED.allowed_mime_types;
DROP POLICY IF EXISTS "plvip_admin_group_assets_write" ON storage.objects;
CREATE POLICY "plvip_admin_group_assets_write" ON storage.objects FOR INSERT TO authenticated
WITH CHECK(bucket_id='group-assets' AND public.is_active_admin());
COMMIT;

BEGIN;
CREATE OR REPLACE FUNCTION public.admin_check_driver_code(p_code text,p_exclude_id uuid DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF NOT public.is_active_admin() THEN RAISE EXCEPTION 'Admin access required' USING ERRCODE='42501'; END IF;
 RETURN EXISTS(SELECT 1 FROM public.drivers d WHERE lower(btrim(d.driver_code))=lower(btrim(p_code))
 AND (p_exclude_id IS NULL OR d.id<>p_exclude_id));
END;$$;
REVOKE ALL ON FUNCTION public.admin_check_driver_code(text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_check_driver_code(text,uuid) TO authenticated;
COMMIT;
