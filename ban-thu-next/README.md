# Phụ Kiện 665

Bản thử nghiệm Next.js và TypeScript có cửa hàng, khu quản trị riêng, giỏ hàng và đặt hàng COD thử. Ứng dụng chạy trên một máy với SQLite. Nội dung soạn trong quản trị hoặc qua MCP theo luồng nháp → chờ chủ duyệt → đã duyệt → xuất bản. Bản đang công khai giữ nguyên trong lúc phiên bản mới được soạn hoặc duyệt.

## Xem thử trên máy

Cần **Node.js 24 bản chính thức** và pnpm. Tạo `.env.local` từ `.env.example` và đặt mật khẩu thử dài ít nhất 12 ký tự.

```sh
pnpm install
pnpm dev
```

- Cửa hàng tại [127.0.0.1:3000](http://127.0.0.1:3000/). Quản trị tại [/admin](http://127.0.0.1:3000/admin).
- Trong quản trị, tạo sản phẩm hoặc bài viết, lưu nháp, gửi duyệt, duyệt rồi xuất bản. Thử tải ảnh trước khi duyệt và mở liên kết ảnh từ phiên khách để kiểm tra quyền.
- Trong cửa hàng, tìm `SLM-PD65G-01`, thêm vào giỏ, đặt đơn COD bằng dữ liệu giả và giữ liên kết tra cứu. Quay lại **Đơn hàng** để xác nhận, đóng gói và nhập mã vận đơn thủ công.
- Sản phẩm có thể dùng chung mã nhóm biến thể. Mỗi SKU giữ tồn, giá và ảnh riêng. Chọn ngừng bán trong phiên bản sản phẩm để đưa SKU ra khỏi danh mục khi xuất bản.
- Trình kiểm thử dùng cơ sở dữ liệu riêng. `pnpm test`, `pnpm typecheck` và `pnpm build` kiểm tra logic, kiểu và gói ứng dụng.

Nếu mở bằng một tên máy hoặc cổng khác, đặt `PK665_ORIGIN` trùng với URL trong trình duyệt. Dữ liệu thử mặc định nằm trong `var/demo.sqlite`. Để thử lại với dữ liệu sạch, chọn một đường dẫn mới bằng `PK665_DB`. Với bản Node đi kèm ứng dụng desktop, module native của Next.js có thể không nạp được trên macOS. Dùng Node.js bản chính thức trong môi trường chạy lệnh.

## Bản nháp giao diện đen than – cam

- Tệp [ảnh banner đề xuất](data/drafts/trang-chu-phu-kien-665.jpg) nằm ngoài thư mục công khai. Trong **Nội dung → Soạn banner trang chủ**, dùng slug `trang-chu`, tải ảnh vào bản nháp, nhập tiêu đề và mô tả rồi lưu. Mở **Xem trên trang chủ** trong đúng phiên bản để kiểm tra bố cục trước khi gửi duyệt.
- Trong **Vận chuyển**, soạn bảng phí theo khu vực dưới dạng JSON. Ví dụ `{"Quận 10": 25000}`. Mức phí sẽ có hiệu lực ở thanh toán sau khi chủ cửa hàng duyệt và xuất bản. Dùng `{}` nếu cần tạm ngừng nhận đơn qua thanh toán.
- **Khách hàng** có danh sách khách từ 100 đơn gần nhất, liên kết tới đơn tương ứng và các yêu cầu tư vấn hoặc báo giá.

## Danh mục cũ

- Vercel báo production READY và tên miền xác minh là `phukien665.vercel.app`. Khảo sát ngày 12/12/2026 ghi nhận trang chủ và API công khai trả 200. `/demo-ban-moi/`, `/robots.txt` và `/sitemap.xml` trả 404.
- Mã HTML có 61 mục. Tệp [data/public-overrides.json](data/public-overrides.json) lưu một bản ghi công khai trùng ID để tái hiện cách demo ghép dữ liệu. Khi ghép, 61 mục còn hiển thị, 4 mục thiếu mã SKU gốc, 2 mục thiếu ảnh và 27 mục từng dùng ảnh SVG nhúng. 27 ảnh nhúng đã chuyển sang WebP trong bản thử.
- Chạy `node scripts/doi-chieu-danh-muc.mjs /duong-dan/ban-xuat-public.json` với tệp JSON có mảng `products` để đối chiếu bản xuất khác. Script không ghi dữ liệu vận hành. Bảng đối chiếu chỉ dùng trường công khai và không mang theo giá cũ.
- Dữ liệu thử dùng ID thay thế cho các mục thiếu SKU và đặt giá/tồn mẫu cho một số SKU để chạy checkout. Nguồn giá lẻ, giá sỉ, số lượng tồn, thông tin bảo hành, phí và tài khoản hãng giao vẫn cần dữ liệu chính thức từ cửa hàng.
- Nhập CSV tại **Sản phẩm** với `sku,title,category` và tối đa 100 dòng. Có thể thêm `price,wholesale,image,summary,compatibility`. Xem trước rồi nhập theo SKU. Điều chỉnh tồn từ màn hình tồn kho sau khi duyệt sản phẩm. Tệp mẫu có thể lấy bằng nút **Xuất CSV**.

## MCP và lịch xuất bản

MCP dùng JSON-RPC qua HTTP tại `/api/mcp`. Môi trường kết nối thật cần URL HTTPS, máy chủ OAuth có metadata và endpoint introspection, cùng ID tài khoản khớp với `sub` của token. Metadata tài nguyên có tại `/.well-known/oauth-protected-resource/api/mcp`. Các scope được hỗ trợ gồm `store:read`, `store:drafts` và `store:operations`. Tài khoản có scope ghi có thể tạo, sửa và gửi nháp. Thao tác duyệt và xuất bản dùng phiên Web của chủ cửa hàng.

Nếu `sub` của chủ cửa hàng ở issuer khác với ID đăng nhập Web, đặt `PK665_OAUTH_OWNER_SUB` để liên kết với `PK665_OWNER_ID`. Token cần audience đúng URL `/api/mcp` của môi trường. Với `store:drafts`, ứng dụng có thể tìm và đọc phiên bản được phép qua `list_drafts` và `get_draft`, sau đó dùng `save_draft` và `submit_draft`.

Issuer có thể cấp thêm `store:messages` để dùng `contact_message`. Tool đọc nội dung liên hệ từ website theo mã, lọc theo vai trò và che các mẫu số điện thoại, email trong lời nhắn. Quyền này được cấp riêng cho kết nối cần đọc nội dung.

Bật `PK665_ENABLE_SCHEDULER=1` để xử lý các bản đến lịch trên tiến trình Node đang chạy. Có thể gọi `POST /api/jobs/publish` với Bearer token lấy từ `PK665_JOB_SECRET` nếu môi trường thử dùng trình lập lịch riêng. Bản social đã duyệt được đưa vào hàng chờ đăng thủ công. Chủ cửa hàng xác nhận sau khi đăng lên đúng kênh.

Với đăng nhập thử bằng OTP Supabase, đặt `PK665_DEMO=0`, điền URL, publishable key và ID chủ cửa hàng qua biến môi trường. Mẫu OTP của dự án Supabase cần gửi mã phù hợp với biểu mẫu. Dùng dữ liệu thử và thông tin kết nối của môi trường thử riêng.

## Supabase staging

Hai migration nền trong [supabase/migrations](supabase/migrations) đã được chạy qua SQL Editor trên [phukien665-staging](https://supabase.com/dashboard/project/lnmztossuggyfruwsdow). Schema riêng gồm vai trò quản trị, nội dung, phiên bản, phê duyệt và phiên bản công khai. Đã kiểm tra năm bảng bật RLS, chặn quyền đọc trực tiếp của hai vai trò API thông thường và chặn ghi phiên bản công khai thiếu phê duyệt. Kho ảnh nháp `pk665-drafts` dùng chế độ private, giới hạn 2 MiB và chỉ nhận JPEG, PNG, WebP.

SQL đã chạy thủ công trên staging. Khi chuyển sang pipeline Supabase CLI, đối chiếu schema và đồng bộ trạng thái các migration trước khi tự động chạy. Migration `20261217000100_runtime_store.sql` tạo schema `pk665_runtime` riêng cho ứng dụng. `PK665_DATABASE_URL` bật Postgres trên máy chủ, còn chế độ chạy thử trên máy có thể tiếp tục dùng SQLite. Giữ URL kết nối trong biến bí mật của môi trường triển khai. Trên Vercel, dùng Supavisor ở chế độ transaction pooling.

Kho staging đã có banner trang chủ v3 và hotline v2 do chủ cửa hàng duyệt. Ảnh đã duyệt được đóng gói tại `public/media/approved`. Giá, tồn kho, đơn thử, phiên đăng nhập và token từ bản SQLite xem trước cần được loại khỏi quá trình chuyển dữ liệu thật.

## Công việc còn lại trước phát hành

- Dữ liệu chính thức và lưu trữ dùng chung cần được xác nhận trước khi chuyển production. Bản Vercel Preview hiển thị danh mục tham khảo ở chế độ chỉ đọc, không có giá hoặc tồn thử. Bản cục bộ chạy SQLite trên một máy. Production yêu cầu kho dùng chung.
- Hãng vận chuyển, đối soát COD qua API, gửi thông báo và các kênh social cần tài khoản thử đã cấp quyền. Bản này có nhập mã vận đơn, vòng đời đơn/COD, quản lý liên hệ và xác nhận đăng social thủ công.
- OAuth đã kiểm tra với phản hồi introspection mô phỏng. Cần nghiệm thu bằng ứng dụng MCP và nhà cung cấp OAuth thực tế, gồm thu hồi từ hệ thống cấp token. Cấu hình Web và dữ liệu khách thực tế cần được nghiệm thu riêng.
- Cần kiểm kê URL theo lưu lượng, sao lưu cơ sở dữ liệu chính thức, trải nghiệm 5 người mua và 3 người vận hành, đo Core Web Vitals và diễn tập khôi phục trước khi chuyển lưu lượng. Bản thử mặc định tắt lập chỉ mục.

Nguồn đối chiếu công khai: [mã demo cũ](https://github.com/nguyenmanhquan1011-cmd/Phukien665/blob/main/demo-ban-moi/index.html), [API danh mục](https://phukien665.vercel.app/api/public-products), [MCP Authorization](https://modelcontextprotocol.io/specification/latest/basic/authorization).
