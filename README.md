# Lưu ý bản 1.7.1

Đăng nhập bằng tài khoản và mật khẩu, không cần Authenticator. Khi nâng cấp, giữ nguyên DATA_KEY, INDEX_KEY, ADMIN_PASSWORD_HASH; biến ADMIN_TOTP_SECRET có thể bỏ sau khi triển khai. Không chạy lại setup nếu đã có dữ liệu. Cần giới hạn tần suất đăng nhập qua Vercel Firewall.

# eLink v1.7.0 - Quản lý liên kết nội bộ

**Cấu hình riêng theo Provider v1.7:** xem [hướng dẫn từng Provider và chuyển đổi .env](docs/CAU-HINH-ENV.md). Bốn mẫu riêng trong config/env/. Cấu hình v1.6 vẫn được hỗ trợ; không bắt buộc đổi ngay khi nâng cấp.

Next.js 16, React 19, Node.js >=22, Biome 2.3.10. Một mã nguồn, một nhà cung cấp lưu trữ hoạt động. Không hybrid, không fallback, không tự động đồng bộ. Vercel Blob vẫn dùng nguyên các đường dẫn mã hóa trước đây. Firebase và Supabase lưu bản ghi nhị phân mã hóa, chưa chuyển sang schema nghiệp vụ quan hệ hay bộ đếm nguyên tử.

## Nâng cấp từ v1.0-v1.6 (Windows/PowerShell)

1. Sao lưu source, dữ liệu và khóa ở nơi an toàn. Giải nén nội dung thư mục eLink-v1.7 đè lên thư mục dự án cũ, không chép đè `.env.local` hoặc các biến trên Vercel. Giữ nguyên DATA_KEY, INDEX_KEY, ADMIN_PASSWORD_HASH. Không chạy lại setup.
2. Chạy `npm run clean:legacy` để xem file không còn sử dụng. Sau đó `npm run clean:legacy:apply` để chuyển file nhận diện được vào `.upgrade-trash/`. Nếu file đã được Biome format hoặc sửa riêng, mặc định công cụ bỏ qua và báo modified. Kiểm tra file trước, rồi dùng `npm run clean:legacy:apply -- --include-modified` nếu muốn cách ly cả phiên bản đã sửa. Có thể khôi phục bằng cách chép file từ thư mục cách ly về vị trí cũ. Không tự xóa thư mục cách ly. Công cụ chỉ xử lý manifest cố định, hiện là lib/storage.mjs; không xóa node_modules, lockfile, .git, .env, dữ liệu local hay source tùy chỉnh. Chạy trước npm install cũng được.
3. `npm install`, `npm run fix`, `npm test`, `npm run build`. Kiểm tra lại Biome và các chẩn đoán không thể tự sửa bằng `npm run check`. Commit cả thay đổi xóa file và lockfile. Không commit secrets hoặc file xuất dữ liệu.
4. Nếu tiếp tục Blob, giữ STORAGE_DRIVER=blob. Không cần chuyển đổi dữ liệu. Không hạ cấp v1.3 sau khi đã ghi định dạng nhị phân v3.

## Khởi tạo mới

`npm install`, `npm run setup`, `npm run dev` (chỉ setup lần đầu, tạo .env.local không ghi đè). Admin đăng nhập bằng tên tài khoản và mật khẩu ngẫu nhiên. Trang quản trị /admin. Local dùng phát triển, không dùng trên Vercel/production. .env.example là mẫu tham khảo, không phải secrets.

## Chọn nhà cung cấp

Mẫu mới dùng STORAGE_CONFIG_STYLE=provider để chỉ đọc nhóm biến riêng đang hoạt động. Nếu không đặt biến này, auto giữ ưu tiên v1.6 khi có biến kết nối gộp; xem tài liệu cấu hình trước khi đổi. Không phải chuyển dữ liệu nếu chỉ đổi tên biến mà vẫn kết nối cùng kho.

Chọn duy nhất STORAGE_DRIVER=local|blob|firebase|supabase trong .env.local hoặc Vercel Settings > Environment Variables, rồi khởi động/redeploy. Các biến provider khác không được khởi tạo hoặc kiểm tra. Không đổi provider khi chưa chuyển dữ liệu; không tự fallback. Giữ APP_ORIGIN đúng origin HTTPS (không slash cuối), các khóa bảo mật như cũ. STORAGE_NAMESPACE (mặc định elink) chỉ dùng cho Firebase/Supabase; local dùng LOCAL_DATA_DIR, Blob giữ nguyên pathname cũ để tương thích. Không đổi namespace khi đang dùng dữ liệu.

### Vercel Private Blob

STORAGE_DRIVER=blob. Tạo hoặc kết nối private store. Dùng BLOB_READ_WRITE_TOKEN (token) hoặc BLOB_STORE_ID cùng OIDC được Vercel cấp; BLOB_AUTH_MODE có thể bỏ trống để tự nhận diện. Khi chạy CLI ngoài Vercel, cần token hoặc credentials OIDC hợp lệ. Không dùng store public. Không tạo lại kho khi nâng cấp.

### Firebase Cloud Firestore

STORAGE_DRIVER=firebase, FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY từ service account; FIREBASE_DATABASE_ID=(default) hoặc ID database đã tạo. Nhập private key với newline thực hoặc chuỗi \\n. Không dùng Firebase Web API Key thay cho service account. Tạo Cloud Firestore ở chế độ Native, cấp quyền IAM tối thiểu phù hợp cho backend (ví dụ Cloud Datastore User). Không đưa service account xuống frontend. Chỉ sử dụng dự án/database riêng cho eLink nếu áp dụng toàn bộ rules mẫu: database/firebase/firestore.rules từ chối mọi client trực tiếp, không ảnh hưởng Firebase Admin SDK vốn dùng IAM. Không ghi đè rules của ứng dụng khác. Collections được tạo khi ghi; ID chứa namespace và nhóm. Firestore giới hạn 1 MiB/document; adapter từ chối payload trên 900 KiB để chừa overhead. Bản sao lưu lớn không thể lưu dạng một document; dùng db:export hoặc provider khác, chưa hỗ trợ chia nhỏ backup. File indexes mẫu không cần deploy để dùng truy vấn hiện tại; cân nhắc miễn index cho payload/revision trên các collection eLink để giảm chi phí. Không thay đổi index của ứng dụng khác.

### Supabase PostgreSQL

STORAGE_DRIVER=supabase, SUPABASE_URL=https://<project-ref>.supabase.co, SUPABASE_SECRET_KEY=sb_secret_... (hoặc service_role JWT legacy). Chạy database/supabase/schema.sql một lần trong SQL Editor trên dự án đích, bật Data API cho public schema. SQL tạo bảng elink_records (namespace,path,payload BYTEA,revision), khóa chính, RLS, không cấp quyền anon/authenticated, chỉ service_role. Không cung cấp khóa này cho trình duyệt. REST adapter dùng apikey và chỉ thêm Bearer cho legacy JWT. Không yêu cầu thêm SDK Supabase. Không dùng publishable/anon key. Dữ liệu vẫn là khối nhị phân mã hóa để tương thích tất cả chức năng, chưa lập index theo thuộc tính nghiệp vụ.

## Kiểm tra và di chuyển dữ liệu (ngoại tuyến, không đồng bộ)

- `npm run doctor` hoặc `npm run db:info`: kiểm tra cấu hình và quyền đọc danh sách nhóm, hiển thị số bản ghi. Không ghi thử và không xác nhận quyền ghi. Các khóa không được in. Trong giao diện Tối ưu lưu trữ có nút xem provider hiện tại, không polling.
- Tạo hai file cấu hình riêng `.env.source` và `.env.target` (không commit). Giữ cùng DATA_KEY và INDEX_KEY, thông tin admin, cấu hình URL; khác STORAGE_DRIVER và thông tin provider. Node ưu tiên biến đã có trong process; tránh export env mâu thuẫn trước khi chạy CLI.
- Tạm dừng tất cả thao tác ghi ở source/target, kể cả phiên đăng nhập mới, thống kê lượt mở, Cron, tối ưu và ứng dụng cũ. Tạo schema/rules ở đích trước. Đích nên rỗng. Không tự xóa source.

```powershell
npm run db:export -- --env=.env.source --file=backup.elink-export
npm run db:import -- --env=.env.target --file=backup.elink-export
npm run db:import -- --env=.env.target --file=backup.elink-export --apply
npm run db:verify -- --env=.env.target --file=backup.elink-export
```

Xuất toàn bộ nhóm nghiệp vụ (liên kết, tài khoản, nhật ký, thống kê, gói nén, backup), ngoại trừ phiên đăng nhập để yêu cầu đăng nhập lại. Không mang admin bootstrap secrets; cần cấu hình ngoài gói. Gói trung gian JSON minify gồm payload nhị phân mã hóa Base64 và HMAC; không giải mã thành dữ liệu rõ trên đĩa. Giới hạn 128 MiB mỗi gói, công cụ giữ gói trong RAM. Không ghi đè file export. Preview kiểm tra xung đột; apply chỉ tạo bản ghi chưa tồn tại, không ghi đè, kiểm tra lại bytes. Nếu gián đoạn chạy lại với cùng gói; nếu xung đột dừng để xử lý thủ công. Verify đối chiếu bản ghi thiếu/thừa và byte trùng khớp (không gồm sessions). Sau khi thành công mới đổi STORAGE_DRIVER trên Vercel và redeploy. Đăng nhập kiểm tra, thử shortlink, thống kê và tạo/sửa/xóa một link thử trước mở lại hệ thống. Không có chuyển đổi nóng hoặc tự rollback. Giữ source offline để phục hồi nếu cần. Không chuyển ngược sau phát sinh dữ liệu mới mà chưa xuất/nhập và đối soát.

## Chức năng và giới hạn

Duy trì giao diện tiếng Việt, Shortlink 4-6 ký tự (mặc định 5, giữ nguyên slug cũ), QR, phân quyền, mật khẩu link, phiên đăng nhập, bảng tổng quan, cache theo phiên, không polling, sao lưu/khôi phục liên kết còn thiếu, GZIP level 6, JSON minify, AES-256-GCM, HMAC-SHA256 và định dạng nhị phân v3 (đọc v1/v2). Bảo trì nén, gộp nhật ký/thống kê, chính sách lưu giữ và Cron tùy chọn. Tất cả provider hiện dùng cùng model bản ghi mã hóa; chưa có truy vấn nghiệp vụ SQL, pagination server, bộ đếm nguyên tử hay ACL từng link. Danh sách có thể đọc nhiều bản ghi, chú ý hạn mức. ANALYTICS_SAMPLE_PERCENT=0 mặc định, 10 để lấy mẫu, 100 để ghi mọi lượt mở hợp lệ. Thống kê không lưu IP/thiết bị; không phải số người dùng duy nhất. Giữ KEEP_BACKUPS=10, KEEP_VISIT_DAYS=30; AUTO_MAINTENANCE=0 mặc định. Cron /api/maintenance-cron cần CRON_SECRET >=32 ký tự và cấu hình lịch Vercel riêng; chưa tự kích hoạt. Bảo trì/di chuyển nên chạy khi không có ghi đồng thời. CAS cho thao tác bảo trì remote, không có transaction đa bản ghi giữa nghiệp vụ và audit. CRUD chỉnh sửa vẫn last-write-wins. Local không đảm bảo CAS liên tiến trình. Không tự động xoay khóa.

Bảo vệ Vercel account, IAM, Supabase và Firebase secrets, cấu hình WAF/rate limit cho login/resolve, HTTPS, hạn chế quyền quản trị. Đăng nhập chỉ bằng mật khẩu; bắt buộc cấu hình giới hạn tần suất đăng nhập trước khi vận hành công khai. Shortlink không bảo vệ tài nguyên đích. Không lưu dữ liệu công dân, token, tài liệu bí mật; kiểm tra điều kiện gói dịch vụ, chính sách cơ quan và an toàn thông tin trước khi vận hành. Không có tuyên bố đã kiểm định bảo mật.

## Kiểm thử và Biome

`npm test` dùng Node.js test runner, gồm hồi quy local, adapter Supabase REST giả lập, chuyển dữ liệu và cleanup. `npm run fix`, `npm run fix:all` (commit trước khi chạy unsafe), `npm run check`, `npm run verify`. Chưa kiểm thử thực tế Firebase/Supabase/Blob remote, chưa build Next.js và chạy Biome CLI trong môi trường bàn giao; cần xác nhận trên môi trường có dependencies và credentials. Chưa sinh package-lock.json; commit lockfile sau npm install. Không tự động bật lịch Cron.
