# Cấu hình eLink v1.7 - từng nhà cung cấp

## 1. Chọn mẫu

- `config/env/local.env.example`: phát triển local.
- `config/env/blob.env.example`: Vercel Private Blob.
- `config/env/firebase.env.example`: Cloud Firestore.
- `config/env/supabase.env.example`: Supabase.
- `.env.example`: bản tổng hợp để tra cứu.

Mỗi mẫu có ghi chú ngay cạnh biến, cùng nhóm cấu hình bảo mật. Chỉ sao chép mẫu thành `.env.local` khi tạo mới; không chép đè file đang dùng. Trên Vercel, khai báo các biến cần thiết trong Settings > Environment Variables, sau đó redeploy. Không đưa file thực chứa khóa vào Git. Không dùng tiền tố NEXT_PUBLIC_ cho khóa.

## 2. Biến dùng chung

`STORAGE_DRIVER` chọn duy nhất một trong local, blob, firebase, supabase. `STORAGE_CONFIG_STYLE=provider` chỉ đọc biến riêng của driver đang chọn. `STORAGE_NAMESPACE=elink` dành cho Firestore và Supabase; giữ nguyên khi đã có dữ liệu. Giữ `APP_ORIGIN`, `DATA_KEY`, `INDEX_KEY`, `ADMIN_PASSWORD_HASH` khi nâng cấp. Không chạy lại setup. Các thông số thống kê, bảo trì vẫn như trước.

## 3. Vercel Blob

Tạo hoặc chọn Private Blob Store, kết nối project. OIDC: giữ `BLOB_STORE_ID` tự động cấp và chọn `BLOB_AUTH_MODE=oidc` (hoặc để trống nếu không có token). Không xóa biến do Vercel quản lý. Token: `BLOB_AUTH_MODE=token`, `BLOB_READ_WRITE_TOKEN` lấy từ đúng kho; `BLOB_STORE_ID` không bắt buộc khi dùng token. Nếu có cả token và ID, mode tự động chọn token. Không để token cũ nếu muốn OIDC. Local CLI cần credentials hợp lệ, thường dùng token. Không tạo kho mới nếu muốn giữ dữ liệu cũ.

## 4. Firebase

Tạo Firestore Native trong dự án, chọn database phù hợp. Project settings > Service accounts > Generate new private key: từ JSON sao chép `project_id` vào `FIREBASE_PROJECT_ID`, `client_email` vào `FIREBASE_CLIENT_EMAIL`, `private_key` vào `FIREBASE_PRIVATE_KEY`. Trong file dotenv đặt PEM trong ngoặc kép, dùng xuống dòng thật hoặc chuỗi `\n`; trên dashboard nhập giá trị PEM không kèm dấu ngoặc JSON. `FIREBASE_DATABASE_ID=(default)` nếu dùng database mặc định. Không dùng Web API key. Cấp quyền IAM phù hợp cho service account; rules mẫu từ chối truy cập client trực tiếp, chỉ áp dụng cho dự án/database riêng, không ghi đè rules ứng dụng khác. Xóa file service account tải về khỏi nơi không an toàn.

## 5. Supabase

Từ dashboard lấy Project URL (`SUPABASE_URL`) và Secret Key (`SUPABASE_SECRET_KEY`, `sb_secret_...` hoặc legacy service_role JWT). Không dùng publishable/anon key. Chạy `database/supabase/schema.sql` trên đúng dự án, bật Data API cho public schema. Schema dùng RLS và quyền backend. Giữ namespace. Không cấp quyền client cho bảng bản ghi mã hóa.

## 6. Chuyển từ cấu hình v1.6

Nếu không đặt `STORAGE_CONFIG_STYLE`, mặc định `auto` giữ cách ưu tiên biến gộp v1.6 nếu biến kết nối gộp liên quan hoặc STORAGE_AUTH_MODE có giá trị; nếu không có thì đọc biến riêng. `unified` ép dùng cách đọc cũ. `provider` ép chỉ đọc nhóm riêng, không dùng biến gộp cũ dù còn tồn tại. Dùng `provider` cho cấu hình mới và khi chuyển driver để không lấy nhầm khóa. Không trộn nhóm cũ và mới nếu chưa xác định chế độ.

| Biến gộp v1.6 | Blob | Firebase | Supabase | Local |
|---|---|---|---|---|
| STORAGE_ENDPOINT | - | - | SUPABASE_URL | LOCAL_DATA_DIR |
| STORAGE_PROJECT_ID | BLOB_STORE_ID | FIREBASE_PROJECT_ID | - | - |
| STORAGE_CLIENT_ID | - | FIREBASE_CLIENT_EMAIL | - | - |
| STORAGE_SECRET_KEY | BLOB_READ_WRITE_TOKEN | FIREBASE_PRIVATE_KEY | SUPABASE_SECRET_KEY | - |
| STORAGE_DATABASE | - | FIREBASE_DATABASE_ID | - | - |
| STORAGE_AUTH_MODE | BLOB_AUTH_MODE | tự chọn | tự chọn | tự chọn |

`npm run env:check` kiểm tra cấu hình file. `npm run env:migrate` xem trước tên biến sẽ thêm; `npm run env:migrate:apply` sao lưu và bổ sung nhóm riêng, đặt STORAGE_CONFIG_STYLE=provider. Không in khóa, không xóa biến cũ. Công cụ từ chối dòng trống hoặc giá trị mâu thuẫn đã tồn tại để tránh ghi đè; xử lý thủ công các dòng đó rồi chạy lại. Nếu đã khai báo STYLE=auto/unified, hãy chuyển thủ công theo bảng sau khi đối chiếu. Không sửa Vercel Dashboard tự động. `npm run doctor` kiểm tra kết nối đọc. Với Vercel, xác nhận đúng kho/project trước và sau redeploy. Nếu đổi nhà cung cấp thực sự, dùng quy trình export/import/verify trong README, không chỉ đổi env.

## 7. Bảo trì

Không đổi khóa mã hóa hoặc namespace khi đang có dữ liệu. Dùng `npm run clean:legacy` và `npm run clean:legacy:apply` để cách ly file lỗi thời theo manifest. Phiên bản này không bỏ thêm file. Mẫu không chứa khóa thật; giữ backup env và file xuất mã hóa ngoài Git.
