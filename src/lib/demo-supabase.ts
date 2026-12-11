// @ts-nocheck
/**
 * CHẾ ĐỘ DEMO
 * ----------------------------------------------------------------------------
 * Khi app KHÔNG có biến VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY, file
 * supabase.ts dùng "client giả" này thay cho Supabase thật. Mọi thao tác
 * (đăng nhập, tài xế, Pass, san điểm, duyệt đăng ký...) chạy ngay trong trình
 * duyệt với dữ liệu mẫu, lưu vào localStorage của trình duyệt đó.
 *
 * KHÔNG dùng cho dữ liệu thật: không có máy chủ, không có phân quyền thật,
 * ai mở link cũng vào được trang quản trị (dữ liệu chỉ là dữ liệu mẫu).
 */
import { DEFAULT_CONFIG, MOCK_DRIVERS, MOCK_PASSES, MOCK_ADJUSTMENTS } from './mock-data.ts';

const DB_KEY = 'plvip-demo-db-v1';
const FILE_KEY = 'plvip-demo-files-v1';
const DEMO_USER = { id: 'demo-user', email: 'admin@demo.vn' };

const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
const uid = () =>
  globalThis.crypto && globalThis.crypto.randomUUID
    ? globalThis.crypto.randomUUID()
    : 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
const nowIso = () => new Date().toISOString();
const vnDay = (v) => {
  const s = String(v ?? '');
  if (/^\d{4}-\d\d-\d\d$/.test(s)) return s;
  const d = new Date(s);
  return Number.isNaN(d.valueOf())
    ? ''
    : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
};
const dayToIso = (day) => new Date(`${day}T00:00:00+07:00`).toISOString();
const todayVn = () => vnDay(nowIso());
const normPhone = (x) => {
  let s = String(x ?? '').replace(/[^0-9]/g, '');
  if (s.length === 11 && s.startsWith('84')) s = '0' + s.slice(2);
  return s;
};
const normPlate = (x) => String(x ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
const two = (n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-9;

/* ------------------------------ dữ liệu mẫu ------------------------------ */
function seed() {
  const minutesAgo = (m) => new Date(Date.now() - m * 60000).toISOString();
  const d3 = MOCK_DRIVERS[2];
  const registrations = [
    {
      id: 'r1', full_name: 'Nguyễn Hoàng Phúc', zalo_name: 'Phúc Xe Ghép', phone: '0987654321', phone_norm: '0987654321',
      plate: '51H-456.78', plate_norm: '51H45678', birth_year: '1992', address: 'Q. Tân Bình',
      vehicle_type: 'Sedan', vehicle_color: 'Trắng', seats: '4', avatar_path: null, consent: true,
      request_type: 'new', status: 'pending', created_at: minutesAgo(90), driver_id: null,
    },
    {
      id: 'r2', full_name: d3.fullName, zalo_name: d3.zaloName, phone: d3.phone, phone_norm: normPhone(d3.phone),
      plate: d3.plate, plate_norm: normPlate(d3.plate), birth_year: d3.birthYear, address: d3.address,
      vehicle_type: d3.vehicleType, vehicle_color: 'Đỏ', seats: d3.seats, avatar_path: null, consent: true,
      request_type: 'update', status: 'pending', created_at: minutesAgo(30), driver_id: null,
    },
  ];
  return {
    app_settings: [{
      id: 's1', group_name: DEFAULT_CONFIG.groupName, logo_path: null,
      ref_value: DEFAULT_CONFIG.refValue, buy_value: DEFAULT_CONFIG.buyValue, quick_points: DEFAULT_CONFIG.quickPoints,
      member_types: DEFAULT_CONFIG.memberTypes, vehicle_types: DEFAULT_CONFIG.vehicleTypes,
      vehicle_colors: DEFAULT_CONFIG.vehicleColors, seat_options: DEFAULT_CONFIG.seatOptions,
      statuses: DEFAULT_CONFIG.statuses, reasons: DEFAULT_CONFIG.reasons,
      active_status: DEFAULT_CONFIG.activeStatus, hidden_member_types: [],
    }],
    drivers: MOCK_DRIVERS.map((d) => ({
      id: d.id, driver_code: d.code, avatar_path: null, join_date: d.joinDate, zalo_name: d.zaloName,
      full_name: d.fullName, birth_year: d.birthYear, phone: d.phone, vehicle_type: d.vehicleType,
      vehicle_color: d.vehicleColor, seats: d.seats, plate: d.plate, address: d.address,
      member_type: d.memberType, status: d.status, note: d.note,
    })),
    pass_transactions: MOCK_PASSES.map((p) => ({
      id: p.id, date: dayToIso(p.date), passer_id: p.passerId, receiver_id: p.receiverId, points: p.points,
      content: p.content, status: p.cancelled ? 'cancelled' : 'active', request_key: 'seed-' + p.id, created_at: dayToIso(p.date),
    })),
    point_adjustments: MOCK_ADJUSTMENTS.map((a) => ({
      id: a.id, date: dayToIso(a.date), driver_id: a.driverId, direction: a.direction, points: a.points,
      reason: a.reason, note: a.note, transfer_id: null, cancelled: false, request_key: 'seed-' + a.id,
    })),
    point_transfers: [],
    driver_registrations: registrations,
    notifications: registrations.map((r) => ({
      id: 'n-' + r.id, kind: 'registration', registration_id: r.id,
      message: r.request_type === 'new' ? 'Có yêu cầu đăng ký tài xế mới' : 'Có yêu cầu cập nhật thông tin tài xế', created_at: r.created_at,
    })),
    admins: [
      { id: 'adm1', auth_user_id: DEMO_USER.id, name: 'Quản trị demo', email: DEMO_USER.email, role: 'super', status: 'active', added_at: minutesAgo(60 * 24 * 30), last_login_at: nowIso() },
      { id: 'adm2', auth_user_id: 'demo-other', name: 'Admin phụ', email: 'admin2@demo.vn', role: 'admin', status: 'active', added_at: minutesAgo(60 * 24 * 10), last_login_at: null },
    ],
    admin_invites: [
      { id: 'inv1', name: 'Người được mời', email: 'moi@demo.vn', role: 'admin', added_at: minutesAgo(60 * 24 * 2) },
    ],
    audit_logs: [
      { id: 'l1', at: minutesAgo(60 * 5), admin_id: 'adm1', actor_name: 'Quản trị demo', action: 'Thêm tài xế', entity: 'drivers', entity_id: 'd1', old_data: null, new_data: '{"driver_code":"TX001"}' },
      { id: 'l2', at: minutesAgo(60 * 3), admin_id: 'adm1', actor_name: 'Quản trị demo', action: 'Cập nhật cấu hình', entity: 'app_settings', entity_id: 'global', old_data: null, new_data: '{"groupName":"Nhóm Xe Ghép Sài Gòn - Miền Tây"}' },
    ],
  };
}

/* ------------------------------ lưu trữ ------------------------------ */
let db = null;
let files = {};
function readStore(key) {
  try {
    const raw = globalThis.localStorage && globalThis.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function writeStore(key, value) {
  try { globalThis.localStorage && globalThis.localStorage.setItem(key, JSON.stringify(value)); } catch { /* đầy bộ nhớ: bỏ qua */ }
}
/** Nạp lại từ localStorage để nhiều tab thấy cùng dữ liệu. */
function reload() {
  db = readStore(DB_KEY) || db || seed();
  files = readStore(FILE_KEY) || files || {};
}
function save() {
  writeStore(DB_KEY, db);
  writeStore(FILE_KEY, files);
}

/* ------------------------------ xác thực ------------------------------ */
let session = { user: DEMO_USER };
const authListeners = new Set();
const emit = (event) => { for (const cb of [...authListeners]) { try { cb(event, session); } catch { /* ignore */ } } };
const auth = {
  async getUser() { return { data: { user: session ? session.user : null }, error: null }; },
  async getSession() { return { data: { session }, error: null }; },
  async signInWithPassword({ email }) {
    session = { user: { id: DEMO_USER.id, email: String(email || DEMO_USER.email) } };
    setTimeout(() => emit('SIGNED_IN'), 0);
    return { data: { user: session.user, session }, error: null };
  },
  async signOut() { session = null; setTimeout(() => emit('SIGNED_OUT'), 0); return { error: null }; },
  async exchangeCodeForSession() { return { data: {}, error: null }; },
  onAuthStateChange(cb) {
    authListeners.add(cb);
    return { data: { subscription: { unsubscribe: () => authListeners.delete(cb) } } };
  },
};

/* ------------------------------ truy vấn bảng ------------------------------ */
function runQuery(q) {
  reload();
  let rows = (db[q.table] || []).filter((r) => q.filters.every((f) => f(r)));
  const total = rows.length;
  if (q.order) {
    const { col, asc } = q.order;
    rows = [...rows].sort((a, b) => {
      const x = a[col], y = b[col];
      if (x === y) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      return (x < y ? -1 : 1) * (asc ? 1 : -1);
    });
  }
  if (q.range) rows = rows.slice(q.range[0], q.range[1] + 1);
  else if (q.limit != null) rows = rows.slice(0, q.limit);
  if (q.head) return { data: null, error: null, count: total };
  rows = clone(rows);
  if (q.single === 'maybe') return { data: rows[0] ?? null, error: null, count: total };
  if (q.single === 'one') return rows.length ? { data: rows[0], error: null } : { data: null, error: new Error('Không tìm thấy dữ liệu') };
  return { data: rows, error: null, count: total };
}
function from(table) {
  const q = { table, filters: [], order: null, range: null, limit: null, head: false, single: null };
  const b = {
    select(_cols, opts) { if (opts && opts.head) q.head = true; return b; },
    order(col, o) { q.order = { col, asc: !(o && o.ascending === false) }; return b; },
    range(a, z) { q.range = [a, z]; return b; },
    limit(n) { q.limit = n; return b; },
    eq(c, v) { q.filters.push((r) => r[c] === v); return b; },
    gte(c, v) { q.filters.push((r) => r[c] >= v); return b; },
    lte(c, v) { q.filters.push((r) => r[c] <= v); return b; },
    maybeSingle() { q.single = 'maybe'; return b; },
    single() { q.single = 'one'; return b; },
    then(res, rej) { return Promise.resolve().then(() => runQuery(q)).then(res, rej); },
  };
  return b;
}

/* ------------------------------ ảnh (storage) ------------------------------ */
async function toSmallDataUrl(file) {
  try {
    if (typeof createImageBitmap === 'function' && typeof document !== 'undefined') {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 400 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(bmp.width * scale));
      c.height = Math.max(1, Math.round(bmp.height * scale));
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      return file.type === 'image/png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.85);
    }
  } catch { /* dùng cách dự phòng bên dưới */ }
  const bytes = new Uint8Array(await file.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${file.type || 'image/jpeg'};base64,${btoa(bin)}`;
}
const storage = {
  from(bucket) {
    const key = (p) => `${bucket}/${p}`;
    return {
      async upload(path, file) {
        try {
          reload();
          files[key(path)] = await toSmallDataUrl(file);
          save();
          return { data: { path }, error: null };
        } catch (e) { return { data: null, error: new Error('Không đọc được ảnh') }; }
      },
      getPublicUrl(path) { reload(); return { data: { publicUrl: files[key(path)] || '' } }; },
      async createSignedUrl(path) {
        reload();
        const url = files[key(path)];
        return url ? { data: { signedUrl: url }, error: null } : { data: null, error: new Error('Không có ảnh') };
      },
      async download(path) {
        reload();
        const url = files[key(path)];
        if (!url) return { data: null, error: new Error('Không có ảnh') };
        try { return { data: await (await fetch(url)).blob(), error: null }; } catch (e) { return { data: null, error: new Error('Không tải được ảnh') }; }
      },
    };
  },
};

/* ------------------------------ hàm hỗ trợ cho RPC ------------------------------ */
const requireAdmin = () => { if (!session) throw new Error('Admin access required'); };
const me = () => db.admins.find((a) => a.auth_user_id === DEMO_USER.id);
const settings = () => db.app_settings[0];
function audit(action, entity, entityId, oldData, newData) {
  const asText = (v) => (v == null ? null : typeof v === 'string' ? v : JSON.stringify(v));
  const admin = me();
  db.audit_logs.push({
    id: uid(), at: nowIso(), admin_id: admin ? admin.id : null, actor_name: (admin && (admin.name || admin.email)) || 'Admin',
    action, entity, entity_id: String(entityId), old_data: asText(oldData), new_data: asText(newData),
  });
}
function syncCatalogs(f) {
  const s = settings();
  const add = (list, v) => { if (v && !s[list].includes(v)) s[list] = [...s[list], v]; };
  add('vehicle_types', f.vehicle_type); add('vehicle_colors', f.vehicle_color); add('seat_options', f.seats);
  add('member_types', f.member_type); add('statuses', f.status);
}
const findDriver = (id) => db.drivers.find((d) => d.id === id);
const hasTransactions = (id) =>
  db.pass_transactions.some((p) => p.passer_id === id || p.receiver_id === id) ||
  db.point_adjustments.some((a) => a.driver_id === id) ||
  db.point_transfers.some((t) => t.from_id === id || t.to_id === id);
const driverFields = (r, fallbackStatus) => ({
  driver_code: String(r.code ?? r.driver_code ?? '').trim(), join_date: r.joinDate || todayVn(),
  zalo_name: String(r.zaloName ?? '').trim(), full_name: r.fullName ?? '', birth_year: r.birthYear ?? '', phone: r.phone ?? '',
  vehicle_type: r.vehicleType ?? '', vehicle_color: r.vehicleColor ?? '', seats: r.seats ?? '', plate: r.plate ?? '',
  address: r.address ?? '', member_type: r.memberType ?? '', status: r.status ?? fallbackStatus ?? '', note: r.note ?? '',
});

/** Điểm từng tài xế theo tháng (giống hàm public_scoreboard của Supabase). */
function scoreRows(ym, onlyVisible) {
  const s = settings();
  const start = `${ym}-01`, end = `${ym}-32`;
  const hidden = s.hidden_member_types || [];
  const map = new Map();
  for (const d of db.drivers) {
    if (onlyVisible && hidden.includes(d.member_type)) continue;
    map.set(d.id, { d, passCount: 0, receiveCount: 0, opening: 0, passPoints: 0, receivePoints: 0, adjustUp: 0, adjustDown: 0 });
  }
  for (const p of db.pass_transactions) {
    if (p.status !== 'active') continue;
    const day = vnDay(p.date);
    if (day >= end) continue;
    const a = map.get(p.passer_id), b = map.get(p.receiver_id);
    if (day < start) { if (a) a.opening += p.points; if (b) b.opening -= p.points; continue; }
    if (a) { a.passCount++; a.passPoints += p.points; }
    if (b) { b.receiveCount++; b.receivePoints += p.points; }
  }
  for (const j of db.point_adjustments) {
    if (j.cancelled) continue;
    const day = vnDay(j.date);
    if (day >= end) continue;
    const r = map.get(j.driver_id);
    if (!r) continue;
    const signed = j.direction === 'add' ? j.points : -j.points;
    if (day < start) r.opening += signed;
    else if (j.direction === 'add') r.adjustUp += j.points; else r.adjustDown += j.points;
  }
  return [...map.values()];
}

/* ------------------------------ RPC (thay cho các hàm SQL) ------------------------------ */
const handlers = {
  is_active_admin() { return !!session && !!me() && me().status === 'active'; },

  admin_check_driver_code(a) {
    requireAdmin();
    const code = String(a.p_code || '').trim().toLowerCase();
    return db.drivers.some((d) => d.driver_code.trim().toLowerCase() === code && d.id !== a.p_exclude_id);
  },

  admin_save_driver(a) {
    requireAdmin();
    const f = driverFields({
      code: a.p_driver_code, joinDate: a.p_join_date, zaloName: a.p_zalo_name, fullName: a.p_full_name, birthYear: a.p_birth_year,
      phone: a.p_phone, vehicleType: a.p_vehicle_type, vehicleColor: a.p_vehicle_color, seats: a.p_seats, plate: a.p_plate,
      address: a.p_address, memberType: a.p_member_type, status: a.p_status, note: a.p_note,
    });
    f.avatar_path = a.p_avatar_path || null;
    if (!f.driver_code || !f.zalo_name) throw new Error('Mã tài xế và tên Zalo là bắt buộc');
    if (db.drivers.some((d) => d.driver_code.trim().toLowerCase() === f.driver_code.toLowerCase() && d.id !== a.p_id)) throw new Error('Mã tài xế đã tồn tại');
    let id = a.p_id;
    if (id) {
      const row = findDriver(id);
      if (!row) throw new Error('Không tìm thấy tài xế');
      const old = { ...row };
      Object.assign(row, f);
      audit('Sửa tài xế', 'drivers', id, old, row);
    } else {
      id = uid();
      db.drivers.push({ id, ...f });
      audit('Thêm tài xế', 'drivers', id, null, f);
    }
    syncCatalogs(f);
    return id;
  },

  admin_import_drivers(a) {
    requireAdmin();
    const rows = Array.isArray(a.p_rows) ? a.p_rows : null;
    if (!rows || rows.length > 300) throw new Error('Import chỉ nhận tối đa 300 tài xế mỗi lần');
    const seen = new Set(db.drivers.map((d) => d.driver_code.trim().toLowerCase()));
    const created = [];
    for (const r of rows) {
      const f = driverFields(r);
      if (!f.driver_code || !f.zalo_name) throw new Error('Mã tài xế và tên Zalo là bắt buộc');
      if (seen.has(f.driver_code.toLowerCase())) throw new Error(`Mã tài xế ${f.driver_code} đã tồn tại`);
      seen.add(f.driver_code.toLowerCase());
      created.push({ id: uid(), ...f, avatar_path: null });
    }
    db.drivers.push(...created);
    created.forEach(syncCatalogs);
    audit('Import tài xế', 'drivers', 'bulk', null, { count: created.length });
    return created.length;
  },

  admin_bulk_driver_status(a) {
    requireAdmin();
    const ids = a.p_ids || [];
    if (ids.length > 200) throw new Error('Quá nhiều tài xế');
    let n = 0;
    for (const d of db.drivers) if (ids.includes(d.id)) { d.status = a.p_status; n++; }
    audit('Đổi trạng thái tài xế', 'drivers', 'bulk', null, { ids, status: a.p_status });
    return n;
  },

  admin_delete_drivers(a) {
    requireAdmin();
    const ids = a.p_ids || [];
    if (ids.length > 200) throw new Error('Quá nhiều tài xế');
    if (ids.some(hasTransactions)) throw new Error('Không được xóa tài xế đã có giao dịch');
    const before = db.drivers.length;
    db.drivers = db.drivers.filter((d) => !ids.includes(d.id));
    audit('Xóa tài xế', 'drivers', 'bulk', null, { ids });
    return before - db.drivers.length;
  },

  create_pass_v2(a) {
    requireAdmin();
    const dup = db.pass_transactions.find((p) => p.request_key === a.p_request_key);
    if (dup) return dup.id;
    const points = Number(a.p_points);
    if (a.p_passer_id === a.p_receiver_id) throw new Error('Người Pass và người Nhận phải khác nhau');
    if (!(points > 0) || !two(points)) throw new Error('Số điểm không hợp lệ');
    if (!findDriver(a.p_passer_id) || !findDriver(a.p_receiver_id)) throw new Error('Không tìm thấy tài xế');
    const row = {
      id: uid(), date: dayToIso(a.p_date || todayVn()), passer_id: a.p_passer_id, receiver_id: a.p_receiver_id, points,
      content: String(a.p_content || '').slice(0, 2000), status: 'active', request_key: a.p_request_key, created_at: nowIso(),
    };
    db.pass_transactions.push(row);
    audit('Tạo Pass', 'pass_transactions', row.id, null, row);
    return row.id;
  },

  admin_update_pass(a) {
    requireAdmin();
    const tx = db.pass_transactions.find((p) => p.id === a.p_id);
    if (!tx || tx.status !== 'active') throw new Error('Không sửa được Pass này');
    const p = a.p_patch || {};
    const passer = p.passerId ?? tx.passer_id, receiver = p.receiverId ?? tx.receiver_id;
    const points = p.points != null ? Number(p.points) : tx.points;
    const content = p.content ?? tx.content;
    if (passer === receiver || !(points > 0) || !two(points) || !String(content).trim()) throw new Error('Giá trị Pass không hợp lệ');
    if (!findDriver(passer) || !findDriver(receiver)) throw new Error('Không tìm thấy tài xế');
    const old = { ...tx };
    Object.assign(tx, { passer_id: passer, receiver_id: receiver, points, content: String(content).slice(0, 2000), date: p.date ? dayToIso(p.date) : tx.date });
    audit('Sửa Pass', 'pass_transactions', tx.id, old, p);
  },

  cancel_pass(a) {
    requireAdmin();
    const tx = db.pass_transactions.find((p) => p.id === a.p_pass_id);
    if (!tx || tx.status !== 'active') throw new Error('Không hủy được Pass này');
    tx.status = 'cancelled';
    tx.cancel_reason = a.p_reason || '';
    audit('Hủy Pass', 'pass_transactions', tx.id, null, { reason: a.p_reason });
  },

  create_point_adjustment_v2(a) {
    requireAdmin();
    const dup = db.point_adjustments.find((x) => x.request_key === a.p_request_key);
    if (dup) return dup.id;
    const points = Number(a.p_points);
    if (!findDriver(a.p_driver_id)) throw new Error('Không tìm thấy tài xế');
    if (!(points > 0) || !two(points)) throw new Error('Số điểm không hợp lệ');
    if (a.p_direction !== 'add' && a.p_direction !== 'sub') throw new Error('Hướng điều chỉnh không hợp lệ');
    const row = {
      id: uid(), date: dayToIso(a.p_date || todayVn()), driver_id: a.p_driver_id, direction: a.p_direction, points,
      reason: a.p_reason || '', note: a.p_note || '', transfer_id: null, cancelled: false, request_key: a.p_request_key,
    };
    db.point_adjustments.push(row);
    audit('Điều chỉnh điểm', 'point_adjustments', row.id, null, row);
    return row.id;
  },

  create_point_transfer(a) {
    requireAdmin();
    const dup = db.point_transfers.find((t) => t.request_key === a.p_request_key);
    if (dup) return dup.id;
    const points = Number(a.p_points);
    if (a.p_from_id === a.p_to_id) throw new Error('Người san và người nhận phải khác nhau');
    if (!(points > 0) || !two(points)) throw new Error('Số điểm không hợp lệ');
    if (!findDriver(a.p_from_id) || !findDriver(a.p_to_id)) throw new Error('Không tìm thấy tài xế');
    const admin = me();
    const t = {
      id: uid(), code: 'SD' + String(db.point_transfers.length + 1).padStart(4, '0'), date: dayToIso(a.p_date || todayVn()),
      from_id: a.p_from_id, to_id: a.p_to_id, points, content: a.p_content || '', status: 'active',
      created_at: nowIso(), created_by_name: (admin && (admin.name || admin.email)) || 'Admin', request_key: a.p_request_key,
    };
    db.point_transfers.push(t);
    const adj = (driver, direction) => ({
      id: uid(), date: t.date, driver_id: driver, direction, points, reason: 'San điểm', note: t.content,
      transfer_id: t.id, cancelled: false, request_key: `${t.request_key}:${direction}`,
    });
    db.point_adjustments.push(adj(t.from_id, 'sub'), adj(t.to_id, 'add'));
    audit('San điểm', 'point_transfers', t.id, null, t);
    return t.id;
  },

  cancel_point_transfer(a) {
    requireAdmin();
    const t = db.point_transfers.find((x) => x.id === a.p_transfer_id);
    if (!t || t.status !== 'active') throw new Error('Không hủy được giao dịch san điểm này');
    const admin = me();
    Object.assign(t, { status: 'cancelled', cancel_reason: a.p_reason || '', cancelled_at: nowIso(), cancelled_by_name: (admin && (admin.name || admin.email)) || 'Admin' });
    for (const j of db.point_adjustments) if (j.transfer_id === t.id) j.cancelled = true;
    audit('Hủy san điểm', 'point_transfers', t.id, null, { reason: a.p_reason });
  },

  admin_monthly_scores(a) {
    requireAdmin();
    return scoreRows(String(a.p_month).slice(0, 7), false).map((r) => ({
      driverId: r.d.id, code: r.d.driver_code, opening: r.opening, passPoints: r.passPoints, receivePoints: r.receivePoints,
      adjustUp: r.adjustUp, adjustDown: r.adjustDown, balance: r.opening + r.passPoints - r.receivePoints + r.adjustUp - r.adjustDown,
    }));
  },

  admin_save_config(a) {
    requireAdmin();
    const p = a.p_payload || {};
    const s = settings();
    const map = {
      groupName: 'group_name', refValue: 'ref_value', buyValue: 'buy_value', logoPath: 'logo_path', quickPoints: 'quick_points',
      memberTypes: 'member_types', vehicleTypes: 'vehicle_types', vehicleColors: 'vehicle_colors', seatOptions: 'seat_options',
      statuses: 'statuses', reasons: 'reasons', activeStatus: 'active_status', hiddenMemberTypes: 'hidden_member_types',
    };
    for (const k of Object.keys(map)) if (p[k] !== undefined && p[k] !== null) s[map[k]] = p[k];
    audit('Cập nhật cấu hình', 'app_settings', 'global', null, p);
  },

  public_group_info() { const s = settings(); return { groupName: s.group_name, logoPath: s.logo_path }; },
  public_registration_options() {
    const s = settings();
    return { groupName: s.group_name, vehicleTypes: s.vehicle_types, vehicleColors: s.vehicle_colors, seatOptions: s.seat_options };
  },
  public_scoreboard(a) {
    return scoreRows(String(a.p_month).slice(0, 7), true)
      .map((r) => {
        const avatar = r.d.avatar_path && r.d.avatar_path.startsWith('avatars/') ? (files['driver-avatars/' + r.d.avatar_path] || null) : null;
        return {
          driverId: r.d.id, code: r.d.driver_code, zaloName: r.d.zalo_name, fullName: '', avatarUrl: avatar,
          opening: r.opening, passPoints: r.passPoints, receivePoints: r.receivePoints, adjustUp: r.adjustUp, adjustDown: r.adjustDown,
          balance: r.opening + r.passPoints - r.receivePoints + r.adjustUp - r.adjustDown, passCount: r.passCount, receiveCount: r.receiveCount,
        };
      })
      .sort((x, y) => x.code.localeCompare(y.code, 'vi', { numeric: true }));
  },
  public_driver_history(a) {
    const ym = String(a.p_month).slice(0, 7), start = `${ym}-01`, end = `${ym}-32`;
    const d = findDriver(a.p_driver_id);
    if (!d || (settings().hidden_member_types || []).includes(d.member_type)) return [];
    const out = [];
    for (const p of db.pass_transactions) {
      if (p.status !== 'active' || (p.passer_id !== d.id && p.receiver_id !== d.id)) continue;
      const day = vnDay(p.date);
      if (day < start || day >= end) continue;
      out.push({ key: 'pass-' + p.id, date: day, text: p.passer_id === d.id ? 'Pass khách' : 'Nhận Pass', sub: '', delta: p.passer_id === d.id ? p.points : -p.points });
    }
    for (const j of db.point_adjustments) {
      if (j.cancelled || j.driver_id !== d.id) continue;
      const day = vnDay(j.date);
      if (day < start || day >= end) continue;
      out.push({ key: 'adj-' + j.id, date: day, text: 'Điều chỉnh điểm', sub: '', delta: j.direction === 'add' ? j.points : -j.points });
    }
    return out.sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0));
  },

  submit_driver_registration(a) {
    const d = a.p_data || {};
    if (d.website) return { result: 'created' };
    const phone = normPhone(d.phone), plate = normPlate(d.plate);
    if (!/^0[35789][0-9]{8}$/.test(phone) || plate.length < 6 || String(d.fullName || '').trim().length < 2 ||
        String(d.zaloName || '').trim().length < 2 || !(d.consent === true || d.consent === 'true')) {
      throw new Error('Thông tin đăng ký không hợp lệ');
    }
    const recent = db.driver_registrations.some((r) => r.phone_norm === phone && r.status === 'pending' && Date.now() - new Date(r.created_at).getTime() < 30 * 60000);
    if (recent) return { result: 'created' };
    const row = {
      id: uid(), full_name: String(d.fullName).slice(0, 150), zalo_name: String(d.zaloName).slice(0, 150), phone: String(d.phone).slice(0, 32),
      phone_norm: phone, plate: String(d.plate).slice(0, 40), plate_norm: plate, birth_year: String(d.birthYear || '').slice(0, 4),
      address: String(d.address || '').slice(0, 300), vehicle_type: String(d.vehicleType || ''), vehicle_color: String(d.vehicleColor || ''),
      seats: String(d.seats || ''), avatar_path: d.avatarPath || null, consent: true, request_type: 'new', status: 'pending', created_at: nowIso(), driver_id: null,
    };
    db.driver_registrations.push(row);
    db.notifications.push({ id: uid(), kind: 'registration', registration_id: row.id, message: 'Có yêu cầu đăng ký tài xế mới', created_at: row.created_at });
    return { result: 'created' };
  },

  admin_review_registration(a) {
    requireAdmin();
    const admin = me();
    const r = db.driver_registrations.find((x) => x.id === a.p_id);
    if (!r || r.status !== 'pending') throw new Error('Yêu cầu này không còn ở trạng thái chờ duyệt');
    const data = a.p_data || {};
    const name = (admin && (admin.name || admin.email)) || 'Admin';
    let driverId = null;
    if (a.p_action === 'reject') {
      Object.assign(r, { status: 'rejected', reject_reason: String(data.reason || '').slice(0, 500) });
    } else if (a.p_action === 'approve-new') {
      const code = String(data.driverCode || '').trim();
      if (!code) throw new Error('Cần nhập mã tài xế');
      if (db.drivers.some((d) => d.driver_code.trim().toLowerCase() === code.toLowerCase())) throw new Error('Mã tài xế đã tồn tại');
      const f = {
        driver_code: code, join_date: todayVn(), zalo_name: data.zaloName ?? r.zalo_name, full_name: data.fullName ?? r.full_name,
        birth_year: data.birthYear ?? r.birth_year ?? '', phone: data.phone ?? r.phone, vehicle_type: data.vehicleType ?? r.vehicle_type,
        vehicle_color: data.vehicleColor ?? r.vehicle_color, seats: data.seats ?? r.seats, plate: data.plate ?? r.plate,
        address: data.address ?? r.address ?? '', member_type: data.memberType ?? '', status: settings().active_status, note: '',
        avatar_path: data.avatarPath || null,
      };
      driverId = uid();
      db.drivers.push({ id: driverId, ...f });
      syncCatalogs(f);
    } else if (a.p_action === 'approve-keep' || a.p_action === 'approve-update') {
      const d = findDriver(data.driverId);
      if (!d) throw new Error('Không tìm thấy tài xế');
      driverId = d.id;
      if (a.p_action === 'approve-update') {
        const m = { fullName: 'full_name', zaloName: 'zalo_name', birthYear: 'birth_year', phone: 'phone', address: 'address', plate: 'plate', vehicleType: 'vehicle_type', vehicleColor: 'vehicle_color', seats: 'seats' };
        for (const k of Object.keys(m)) if (data[k] !== undefined && data[k] !== null) d[m[k]] = data[k];
        syncCatalogs(d);
      }
      if (data.reactivate === true || data.reactivate === 'true') d.status = settings().active_status;
    } else {
      throw new Error('Thao tác duyệt không hợp lệ');
    }
    if (a.p_action !== 'reject') r.status = 'approved';
    r.driver_id = driverId;
    r.processed_by_name = name;
    r.processed_at = nowIso();
    audit('Duyệt đăng ký', 'driver_registrations', r.id, null, { action: a.p_action, driverId });
  },

  admin_manage_account(a) {
    requireAdmin();
    const admin = me();
    const data = a.p_data || {};
    const act = a.p_action;
    if (!admin || (admin.role !== 'super' && !(act === 'rename' && data.adminId === admin.id))) throw new Error('Cần quyền Super Admin');
    const activeSupers = () => db.admins.filter((x) => x.status === 'active' && x.role === 'super').length;
    if (act === 'invite') {
      const email = String(data.email || '').trim().toLowerCase();
      if (!/.+@.+\..+/.test(email)) throw new Error('Email không hợp lệ');
      if (db.admins.some((x) => x.email === email)) throw new Error('Admin này đã tồn tại');
      db.admins.push({ id: uid(), auth_user_id: uid(), name: String(data.name || '').slice(0, 150), email, role: data.isSuper ? 'super' : 'admin', status: 'active', added_at: nowIso(), last_login_at: null });
    } else if (act === 'revoke') {
      db.admin_invites = db.admin_invites.filter((x) => x.id !== data.inviteId);
    } else if (act === 'update-invite') {
      const inv = db.admin_invites.find((x) => x.id === data.inviteId);
      if (inv) Object.assign(inv, { name: String(data.name || ''), email: String(data.email || '').trim().toLowerCase(), role: data.isSuper ? 'super' : 'admin' });
    } else {
      const t = db.admins.find((x) => x.id === data.adminId);
      if (!t) throw new Error('Không tìm thấy Admin');
      if (act === 'rename') t.name = String(data.name || '').slice(0, 150);
      else if (act === 'lock') {
        if (t.id === admin.id) throw new Error('Không thể tự khóa chính mình');
        if (t.role === 'super' && activeSupers() <= 1) throw new Error('Không thể khóa Super Admin cuối cùng');
        t.status = data.locked ? 'locked' : 'active';
      } else if (act === 'role') {
        if (t.id === admin.id) throw new Error('Không thể tự đổi quyền của mình');
        if (t.role === 'super' && activeSupers() <= 1) throw new Error('Không thể hạ quyền Super Admin cuối cùng');
        t.role = data.isSuper ? 'super' : 'admin';
      } else if (act === 'delete') {
        if (t.id === admin.id || t.status === 'active') throw new Error('Hãy khóa Admin khác trước khi xóa');
        db.admins = db.admins.filter((x) => x.id !== t.id);
      } else throw new Error('Thao tác không hợp lệ');
    }
    audit('Quản lý Admin', 'admins', data.adminId || 'new', null, { action: act, email: data.email });
  },
};

async function rpc(name, args) {
  try {
    reload();
    const fn = handlers[name];
    if (!fn) throw new Error(`Chế độ demo chưa hỗ trợ chức năng: ${name}`);
    const data = fn(args || {});
    save();
    return { data: data === undefined ? null : clone(data), error: null };
  } catch (e) {
    return { data: null, error: e instanceof Error ? e : new Error(String(e)) };
  }
}

export function createDemoClient() {
  reload();
  save();
  return { auth, from, rpc, storage };
}

/** Xóa toàn bộ dữ liệu mẫu (tài xế, Pass, đăng ký...) để bắt đầu nhập dữ liệu của riêng bạn. */
export function startEmpty() {
  const s = seed();
  s.drivers = []; s.pass_transactions = []; s.point_adjustments = []; s.point_transfers = [];
  s.driver_registrations = []; s.notifications = []; s.admin_invites = []; s.audit_logs = [];
  writeStore(DB_KEY, s);
  writeStore(FILE_KEY, {});
  db = s;
  files = {};
  if (globalThis.location) globalThis.location.reload();
}

export function resetDemo() {
  try {
    globalThis.localStorage.removeItem(DB_KEY);
    globalThis.localStorage.removeItem(FILE_KEY);
  } catch { /* ignore */ }
  db = null;
  files = {};
  if (globalThis.location) globalThis.location.reload();
}
