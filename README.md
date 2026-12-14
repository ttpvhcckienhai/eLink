# eLink 1.1 - Quản lý liên kết nội bộ

Next.js 16, React 19, Node.js 22, Vercel Functions và Private Blob. Không cần database riêng. Giao diện tiếng Việt, emerald, responsive. Mã nguồn JavaScript ES modules.

## Chạy thử trên Windows

Cài Node.js 22 LTS hoặc mới hơn. Mở PowerShell tại thư mục dự án:

```powershell
npm install
npm run setup
npm test
npm run dev
```

Truy cập http://localhost:3000/admin. Lệnh setup tạo `.env.local` một lần và in mật khẩu ngẫu nhiên của `admin` cùng khóa TOTP Base32. Thêm khóa vào ứng dụng xác thực (SHA1, 6 chữ số, 30 giây), lưu mật khẩu/khóa an toàn. Không chạy lại để thay khóa dữ liệu đang sử dụng. Local dùng file mã hóa trong `.local-data`, không dùng dữ liệu thật khi thử.

## Triển khai Vercel

1. Tạo private Git repository, đưa source lên (không đưa `.env.local` hoặc `.local-data`). Import repository vào Vercel, framework Next.js, Node.js 22.
2. Tạo **Private Blob Store** trong Storage và kết nối vào project. Dùng thông tin xác thực Vercel cấp, ví dụ `BLOB_READ_WRITE_TOKEN`. Không chọn Public Blob.
3. Khai báo biến môi trường production từ cấu hình tạo ở bước setup, nhưng dùng bộ khóa riêng cho production. `APP_ORIGIN=https://TEN-MIEN-THAT` (không có dấu `/` cuối); `STORAGE_DRIVER=blob`; `DATA_KEY`, `INDEX_KEY`, `ADMIN_PASSWORD_HASH`, `ADMIN_TOTP_SECRET`, `ALLOWED_DOMAINS`. Không dùng tiền tố NEXT_PUBLIC_. Preview phải dùng store và khóa riêng hoặc không cấp credentials.
4. Deploy; vào `/admin`, tạo liên kết thử, kiểm tra QR, đổi URL, tắt liên kết, thử mở với trình duyệt chưa đăng nhập. Kiểm tra `npm run build` trước khi deploy. Không chuyển dữ liệu local bằng cách đổi driver; tạo lại liên kết trên production.
5. Cấu hình Firewall trước khi công khai: rate limit `/api/login` và `/api/resolve` theo IP (ví dụ 5 yêu cầu/phút/IP cho đăng nhập và 10/phút/IP cho resolve, điều chỉnh theo NAT cơ quan). Chặn truy cập ngoài IP cơ quan nếu dùng IP tĩnh. Bật MFA tài khoản Vercel. Nếu gói hiện tại không có tính năng WAF cần thiết, không mở hệ thống ra Internet khi chưa có phương án chống dò mật khẩu. Bảo vệ preview deployments. Kiểm tra tính phù hợp của gói dịch vụ đối với cơ quan.

## Tính năng

- Shortlink tùy chỉnh hoặc mã ngẫu nhiên 72 bit; 302; không cache chuyển hướng thành công.
- Công khai, không niêm yết, mật khẩu, nội bộ (mọi tài khoản đang hoạt động). Không niêm yết không phải cơ chế xác thực; editor có thể xem link mình sở hữu, viewer thấy danh mục internal, admin quản lý tất cả.
- Tạo/sửa/xóa (admin), tắt/bật, hết hạn, phân nhóm, tìm kiếm, QR PNG.
- Admin bootstrap từ biến môi trường bắt buộc TOTP; tài khoản editor/viewer do admin tạo. Mật khẩu scrypt, session token ngẫu nhiên 256 bit, cookie HttpOnly/SameSite=Strict/Secure trên HTTPS, hết hạn 8 giờ; đổi quyền/mật khẩu hoặc khóa tài khoản làm mất hiệu lực session cũ.
- Mỗi bản ghi mã hóa AES-256-GCM với IV ngẫu nhiên, AAD theo pathname, tên file HMAC-SHA256. Private Blob đọc từ server, không trả credentials cho client. URL HTTPS theo allowlist, không tự fetch URL đích. Kiểm tra Origin với mọi API ghi.
- Nhật ký thao tác thành công; bản sao lưu mã hóa trong cùng store; khôi phục liên kết còn thiếu, không ghi đè, không khôi phục tài khoản tự động.

## Giới hạn / vận hành an toàn

- Không lưu thông tin công dân, URL chứa token hoặc bí mật nhà nước. Shortlink không thay thế xác thực của tài nguyên đích. Allowlist không kiểm soát chuyển hướng tiếp theo tại website đích.
- WAF/rate limit và IP allowlist là cấu hình Vercel thủ công, không được thực thi trong source. TOTP chưa chống replay trong cùng cửa sổ thời gian; chỉ admin bootstrap có MFA. CSP dùng unsafe-inline để tương thích Next.js, cần harden nonce khi vận hành chính thức. Không phải sản phẩm đã kiểm định an toàn thông tin.
- Blob không có transaction nhiều bản ghi; cập nhật đồng thời có thể mất thay đổi (last write wins), nhật ký có thể không ghi được sau khi dữ liệu đã thay đổi. Phù hợp ít người quản trị; tránh thao tác đồng thời cùng bản ghi. Bản sao lưu không phải snapshot nhất quán trong lúc đang ghi. Không có cơ chế rotation khóa tự động; giữ bản sao khóa ngoại tuyến và lập quy trình di chuyển trước khi đổi khóa. INDEX_KEY khác DATA_KEY.
- File session hết hạn, nhật ký và backups tích lũy; quản trị viên cần có chính sách dọn dẹp và sao lưu độc lập khỏi Vercel. Không có thống kê lượt bấm, CSV, nhập hàng loạt, API key, ACL từng link hoặc sao lưu tải xuống trong bản này. Restore chỉ bổ sung link thiếu, có thể hoàn thành một phần nếu lỗi giữa chừng. Không có chống ghi đè bản ghi khi hai editor sửa đồng thời. Không có SSO.
- Không ghi log URL đích trong mã nguồn; vẫn cần xem xét log tầng nền tảng và tránh đưa dữ liệu nhạy cảm vào slug. Dữ liệu và khóa cùng thuộc tài khoản Vercel, cần bảo vệ tài khoản này.
- Quota và chi phí phụ thuộc gói Vercel; danh mục đọc từng blob, nên giới hạn vài trăm liên kết, không dùng với tải lớn. Hobby dành cho mục đích cá nhân phi thương mại theo điều khoản Vercel; xác minh trước khi dùng cho cơ quan.

## Kiểm thử

`npm test` dùng Node.js test runner, không cần npm install, tạo thư mục tạm và xóa sau khi chạy. Kiểm tra mã hóa, xác thực, vai trò, CRUD, URL allowlist, mật khẩu link, hết hạn, backup/restore và logout. Môi trường tạo source không truy cập được npm Registry; chưa xác nhận build Next.js, trình duyệt hoặc Blob production. Cần chạy các kiểm tra trên tại môi trường có Internet trước khi vận hành.

## Tài liệu

- https://vercel.com/docs/vercel-blob/private-storage
- https://vercel.com/docs/vercel-firewall
- https://vercel.com/docs/environment-variables

## Cập nhật 1.1 - Biome và tên miền

Giữ nguyên DATA_KEY, INDEX_KEY, thông tin admin và Blob hiện có khi nâng cấp. Đặt `ALLOWED_DOMAINS=*` trên Vercel để cho phép mọi HTTPS URL hợp lệ (không có username/password hoặc cổng tùy chỉnh). Cấu hình whitelist cũ vẫn hoạt động. Nếu biến không được khai báo, mặc định vẫn là gov.vn. HTTPS không đảm bảo đích đáng tin cậy; chỉ cấp quyền tạo link cho người có thẩm quyền.

Biome 2.3.10 được pin chính xác, dùng recommended lint rules, organize imports, 2 spaces, double quotes, semicolon, LF, line width 100. VS Code dùng extension Biome.

```powershell
npm install
npm run check:fix
npm run check
npm test
npm run build
```

Các script: `lint` kiểm tra lint; `format` định dạng và ghi file; `format:check` kiểm tra định dạng; `check` kiểm tra tổng hợp; `check:fix` áp dụng sửa an toàn; `ci` kiểm tra không ghi file; `verify` chạy CI + test + build. Không dùng --unsafe tự động.

Do môi trường bàn giao không truy cập được npm Registry, chưa chạy được Biome thật hoặc sinh package-lock.json. Mã nguồn kế thừa chưa được xác nhận sạch lint/format; hãy chạy check:fix, sửa các chẩn đoán còn lại rồi commit package-lock.json sinh ra bởi npm install. Không cấu hình chặn build production bằng Biome khi chưa xử lý hết các chẩn đoán.
