# v1.7.1 - Đăng nhập bằng mật khẩu

- Bỏ yêu cầu TOTP ở giao diện, backend, setup và mẫu ENV.
- Giữ nguyên khóa mã hóa, hash mật khẩu, phiên đăng nhập và dữ liệu cũ.
- Biến ADMIN_TOTP_SECRET cũ không còn được sử dụng; có thể xóa sau khi nâng cấp.
- Không xóa thêm file mã nguồn; tiếp tục duy trì công cụ clean:legacy.

# v1.6.0

- Nhóm STORAGE_* thống nhất, alias theo provider, kiểm tra chế độ xác thực.
- Adapter nhận object cấu hình; cập nhật cache instance theo cấu hình đầy đủ.
- Công cụ env:check, env:validate, env:migrate, env:migrate:apply có sao lưu và không in khóa.
- Ghi chú tiếng Việt trong .env.example và docs/CAU-HINH-ENV.md.
- Giữ công cụ clean:legacy và cấu trúc dữ liệu v1.5; không có file mã nguồn bị loại bỏ thêm.

# v1.4.0

- Binary storage v3, minify + GZIP tùy kích thước + AES-256-GCM, đọc v1/v2.
- Bảo trì chuyển đổi theo lô; gộp nhật ký/thống kê, chống đếm trùng, lưu giữ có xác nhận.
- Endpoint Cron tùy chọn, mặc định tắt; không tự triển khai lịch.
- Giữ nguyên khóa, đường dẫn HMAC, mã ngắn và cache v1.3.
- 8 bộ kiểm thử backend; chưa kiểm thử production build/Blob thật.

# v1.3.0 (2026-12-14)

- Nén GZIP có điều kiện trước mã hóa, đọc tương thích v1; bảo trì theo lô và dọn dữ liệu tùy chọn.
- Mã ngắn mới 4-6 ký tự, mặc định 5; giữ nguyên mã cũ.
- Gộp API tổng quan, cache theo tab, chống yêu cầu trùng đang chạy, bỏ đọc trùng khi chuyển hướng.
- Nâng SDK Blob lên ^2.3.0; thêm kiểm thử hồi quy.

# Changelog

## 1.1.0 - 2026-12-14

- Biome 2.3.10, scripts lint/format/check/ci/verify.
- VS Code và EditorConfig.
- Hỗ trợ ALLOWED_DOMAINS=*; mặc định setup mới dùng wildcard.
- Lỗi URL không hợp lệ trả HTTP 400 với thông báo cụ thể.
- Regression tests cho wildcard và whitelist.
- Không thay đổi storage schema hoặc khóa mã hóa.

## 1.2.0
- Tổng quan, thống kê trạng thái, cảnh báo hết hạn, biểu đồ 7 ngày và liên kết mở nhiều.
- Việt hóa nhãn vai trò, nhật ký, nút thao tác, thanh điều hướng và chân trang.
- Bộ lọc trạng thái, nhóm, chế độ; phân trang; cải thiện bố cục responsive.
- Lấy mẫu lượt mở tùy chọn, mã hóa từng sự kiện; mặc định tắt.
- Giữ định dạng dữ liệu cũ, thêm lệnh Biome fix và fix:all.

## v1.5.0 - Một nhà cung cấp lưu trữ hoạt động

- Thay lib/storage.mjs bằng facade lib/storage/index.mjs và adapter local/blob/firebase/supabase; lazy initialization, không hybrid/fallback.
- Chuẩn hóa .env.example, cấu hình theo provider, SQL Supabase và Firebase rules mẫu.
- Giữ nguyên blob pathname, khóa, định dạng v1/v2/v3, cache và mã ngắn cũ.
- Xuất/nhập/đối chiếu gói mã hóa có HMAC, không ghi đè và không chuyển session.
- CLI doctor/info và giao diện xem provider hiện tại theo yêu cầu, không polling.
- Công cụ clean:legacy có preview, manifest hash, cách ly file lỗi thời, bảo vệ dữ liệu và secrets.
- 12 kiểm thử Node.js (local + REST giả lập), chưa thử remote hoặc production build.

## v1.7.0 - Cấu hình riêng theo Provider

- Tách mẫu local, Blob, Firebase và Supabase tại config/env; ghi chú tiếng Việt và giữ mẫu tổng hợp.
- STORAGE_CONFIG_STYLE=provider không lấy khóa từ nhóm gộp; auto giữ tương thích v1.6; unified ép dùng cách cũ.
- Đổi hướng env:migrate sang nhóm biến riêng, kiểm tra tương đương, sao lưu trước khi ghi, không tự xóa biến cũ.
- Setup mới dùng LOCAL_DATA_DIR; cập nhật phiên bản giao diện và tài liệu. Duy trì cleanup và định dạng dữ liệu.
- 15/15 kiểm thử Node.js; chưa xác minh remote, Next.js build hoặc Biome CLI.
