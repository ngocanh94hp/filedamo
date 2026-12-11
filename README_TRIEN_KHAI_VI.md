# PHỦ LÝ VIP 1-1 — Chuyển từ Hercules/Convex sang Supabase

## Trạng thái kiểm chứng

**Đây là bộ nguồn chuyển đổi để kiểm tra tích hợp, CHƯA xác nhận chạy production.** Không có thao tác tự động nào vào dự án Supabase thực tế và chưa triển khai lên Cloudflare Pages. Môi trường xử lý không thể truy cập npm registry, nên **chưa chạy được `npm install`, `npm run build` và Vitest**. Công việc cần hoàn tất trước khi sử dụng thực tế: chạy SQL trên Supabase, cài thư viện/build, chạy smoke test và kiểm thử quyền truy cập trên dự án của bạn.

Đã kiểm tra ngoại tuyến: 124 file TS/TSX đọc được bởi bộ phân tích cú pháp TypeScript; tất cả đường dẫn import nội bộ phân giải được; 4 ca kiểm thử tính điểm độc lập đều PASS. Các ca test này *không* chứng minh tất cả RPC hoạt động trong Supabase thật.

## A. Giữ nguyên dự án Supabase đã có

- Project URL: `https://yjtmgfqwtdgxjddxxuhd.supabase.co`.
- Không cần xuất/import lại dữ liệu Hercules, **không tạo tài xế mẫu**.
- Giữ 11 bảng, Supabase Auth Admin và các RPC backend 01, 02, 03 đã tạo.
- **Sao lưu schema trước khi chạy SQL.** Vào Supabase → SQL Editor → New Query và dán toàn bộ `SUPABASE_SETUP_FOR_EXISTING_PROJECT.sql`, chọn Run. File này bổ sung chức năng còn thiếu: quản lý tài xế/import hàng loạt, cấu hình, sửa Pass, đăng ký/duyệt tài xế, danh mục mới, quản lý Admin, bảng điểm công khai và ảnh Supabase Storage.
- SQL này có các lệnh tạo/chỉnh quyền, trigger và bucket; hãy kiểm tra kết quả và chính sách của dự án trước khi dùng thật. Không chạy trên một dự án đang sử dụng thật nếu chưa sao lưu.

### Kiểm tra SQL sau khi chạy

Chạy các truy vấn **chỉ đọc** sau trong SQL Editor:

```sql
SELECT proname, pg_get_function_identity_arguments(oid) AS args
FROM pg_proc WHERE pronamespace='public'::regnamespace
  AND proname IN ('admin_save_driver','admin_import_drivers','admin_update_pass',
  'admin_save_config','submit_driver_registration','admin_review_registration',
  'admin_manage_account','public_scoreboard','public_driver_history','public_group_info')
ORDER BY proname;

SELECT id,public FROM storage.buckets
WHERE id IN ('driver-avatars','registration-avatars','group-assets');

SELECT tablename,policyname,roles,cmd FROM pg_policies
WHERE schemaname='public' OR (schemaname='storage' AND tablename='objects')
ORDER BY schemaname,tablename,policyname;
```

Chỉ sử dụng thật khi kiểm tra được quyền Admin, anon và các ràng buộc dữ liệu phù hợp.

## B. Thử ứng dụng trên máy tính (Node.js 22)

1. Giải nén file nguồn; mở Terminal trong thư mục có `package.json`.
2. Tạo `.env.local` từ `.env.example` và điền **Publishable key** lấy ở Supabase → API Keys. **KHÔNG dùng `service_role`, `sb_secret_` hoặc mật khẩu database**.
3. Chạy:

```bash
npm install
npm run test:business
npm run build
npm run dev
```

4. Mở địa chỉ hiện trong Terminal, đăng nhập email/mật khẩu Admin đã tạo trong Supabase Auth.
5. Tạo thử 2 tài xế, tạo Pass, điều chỉnh và san điểm thử. Kiểm tra số dư âm được chấp nhận; hủy Pass/san điểm trả điểm đúng; mã trùng bị chặn; đăng ký công khai không tiết lộ SĐT trùng; tài xế có nhóm ẩn không xuất hiện trên `/bang-diem`.
6. Kiểm thử Admin thường, Super Admin, user bị khóa và người chưa đăng nhập: không được truy cập dữ liệu private/RPC chỉnh sửa.

### Mẫu `.env.local`

```dotenv
VITE_SUPABASE_URL=https://yjtmgfqwtdgxjddxxuhd.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_THAY_BANG_KHOA_CUA_BAN
```

## C. Cloudflare Pages (sau khi build đạt)

1. Đưa thư mục mã nguồn vào GitHub private repository, **không commit `.env.local`**.
2. Cloudflare → Workers & Pages → Create → Pages → Connect to Git; chọn repo.
3. Framework **Vite**, build command `npm run build`, output directory `dist`.
4. Tại Settings → Variables and Secrets, thêm `VITE_SUPABASE_URL` và `VITE_SUPABASE_PUBLISHABLE_KEY` vào môi trường **Production** (và Preview nếu dùng).
5. Node.js dùng 22 tương thích Vite. Deploy; `public/_redirects` đã có fallback cho các đường dẫn React Router.
6. Supabase Authentication → URL Configuration: đặt **Site URL** và các **Redirect URLs** phù hợp với domain Cloudflare của bạn, nếu dùng email recovery/redirect.
7. Kiểm thử lại toàn bộ trên đường dẫn thật; **không xóa Hercules** trước khi kiểm thử đạt.

## D. Các lưu ý bảo mật / tính năng

- Đăng nhập Supabase Auth; quyền từ bảng `admins` và `public.is_active_admin()`; Super Admin cấp quyền cho người **đã có Supabase Auth user**. Để thêm một Admin, trước tiên phải tạo user ở Supabase Authentication → Users rồi mới thêm email ở ứng dụng.
- Driver avatar công khai: bucket `driver-avatars`. Avatar hồ sơ đăng ký: bucket `registration-avatars` **private**; Admin sao chép sang bucket công khai sau khi duyệt. Logo công khai: `group-assets`.
- Bảng điểm công khai chỉ trả về mã, tên Zalo, avatar và các chỉ số điểm; không công bố SĐT/địa chỉ/biển số hoặc nội dung chi tiết giao dịch.
- Điểm san được ghi thành 2 điều chỉnh bù trừ; không giới hạn số dư âm. Không có dữ liệu tài xế demo nào được thêm vào Supabase bởi file SQL này.
- `public.submit_driver_registration` hạn chế đăng ký lặp theo SĐT trong 30 phút, có honeypot và kiểm tra định dạng nhưng **chưa có Turnstile/chống spam ở tầng IP**. Trước khi phổ biến link đăng ký công khai rộng rãi, nên bổ sung Cloudflare Turnstile/rate-limiting thực tế.
- Trên frontend Store, đọc toàn bộ lịch sử tài chính để tính số dư cộng dồn, với giới hạn an toàn 200.000 dòng. Khi dữ liệu lớn cần phân trang/tổng hợp server.
- Một số thống kê/thông báo hiển thị theo dữ liệu truy vấn tại thời điểm tải, chưa có kênh Realtime.

## E. Trường hợp lỗi phổ biến

- **`Could not find function ... in schema cache`**: SQL chưa được chạy hoặc PostgREST chưa cập nhật; kiểm tra bằng truy vấn ở phần A.
- **`Admin access required`**: Kiểm tra Supabase Auth user, `admins.auth_user_id` trỏ đúng UUID, `status='active'`.
- **`permission denied` / kết quả trống**: Kiểm tra RLS và quyền SELECT/EXECUTE theo từng role. Không tắt RLS để sửa nhanh.
- **`Failed to resolve import` / build error**: Gửi log `npm run build`; mã nguồn chưa được build trong môi trường tạo file do không tải được npm dependencies.
- **Ảnh đăng ký không tải được**: Kiểm tra bucket và policies `storage.objects`; không mở bucket ảnh đăng ký thành public.

### Tài liệu kỹ thuật

- `src/lib/supabase-store.tsx`: Store sử dụng Supabase; bao gồm quản lý tài xế, import, pass, điều chỉnh, san điểm, cấu hình, avatar.
- `src/lib/data-api.ts`: lớp dữ liệu Supabase cho các màn hình đọc/ghi cũ.
- `src/lib/supabase-rpc.ts`: các hàm giao dịch tài chính có kiểm tra Admin trên server.
- `SUPABASE_SETUP_FOR_EXISTING_PROJECT.sql`: SQL cho schema 11 bảng đã có; không bao gồm CREATE TABLE cho dự án mới.
- `scripts/business-rules.test.mjs`: test điểm âm/hủy/số dư cộng dồn.
