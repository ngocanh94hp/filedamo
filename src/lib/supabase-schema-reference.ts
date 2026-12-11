// Generated from user-exported Supabase information_schema.columns.
// Readonly type reference, not a verified supabase-js generated Database type.
export interface SupabaseRows {
  admin_invites: {
    id: string;
    email: string;
    name: string;
    added_at: string;
    invited_by_name: string;
    role: string;
  };
  admins: {
    id: string;
    auth_user_id: string | null;
    token_identifier: string | null;
    name: string | null;
    email: string | null;
    added_at: string;
    status: string;
    last_login_at: string | null;
    role: string;
  };
  app_settings: {
    id: string;
    group_name: string;
    logo_path: string | null;
    ref_value: number;
    buy_value: number;
    quick_points: unknown;
    member_types: unknown;
    vehicle_types: unknown;
    vehicle_colors: unknown;
    seat_options: unknown;
    statuses: unknown;
    reasons: unknown;
    active_status: string;
    hidden_member_types: unknown;
  };
  app_users: {
    id: string;
    auth_user_id: string | null;
    token_identifier: string | null;
    name: string | null;
    email: string | null;
    created_at: string;
  };
  audit_logs: {
    id: string;
    at: string;
    admin_id: string | null;
    actor_token: string;
    actor_name: string;
    action: string;
    entity: string;
    entity_id: string;
    old_data: string | null;
    new_data: string | null;
  };
  driver_registrations: {
    id: string;
    created_at: string;
    status: string;
    full_name: string;
    zalo_name: string;
    phone: string;
    phone_norm: string;
    vehicle_type: string;
    vehicle_color: string;
    seats: string;
    plate: string;
    plate_norm: string;
    birth_year: string | null;
    address: string | null;
    request_type: string;
    want_reactivate: boolean | null;
    avatar_path: string | null;
    consent: boolean;
    processed_by: string | null;
    processed_by_name: string | null;
    processed_at: string | null;
    reject_reason: string | null;
    driver_id: string | null;
  };
  drivers: {
    id: string;
    driver_code: string;
    avatar_path: string | null;
    join_date: string;
    zalo_name: string;
    full_name: string;
    birth_year: string;
    phone: string;
    vehicle_type: string;
    vehicle_color: string;
    seats: string;
    plate: string;
    address: string;
    member_type: string;
    status: string;
    note: string;
    created_at: string;
  };
  notifications: {
    id: string;
    kind: string;
    registration_id: string;
    message: string;
    created_at: string;
  };
  pass_transactions: {
    id: string;
    date: string;
    passer_id: string;
    receiver_id: string;
    points: number;
    content: string;
    status: string;
    created_by: string | null;
    updated_by: string | null;
    request_key: string | null;
  };
  point_adjustments: {
    id: string;
    date: string;
    driver_id: string;
    direction: string;
    points: number;
    reason: string;
    note: string;
    created_by: string | null;
    transfer_id: string | null;
    cancelled: boolean;
    request_key: string | null;
  };
  point_transfers: {
    id: string;
    code: string;
    request_key: string;
    date: string;
    from_id: string;
    to_id: string;
    points: number;
    content: string;
    status: string;
    created_at: string;
    created_by: string;
    created_by_name: string;
    cancel_reason: string | null;
    cancelled_at: string | null;
    cancelled_by_name: string | null;
  };
}
