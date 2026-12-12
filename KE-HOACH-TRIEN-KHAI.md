# Kế hoạch triển khai Phụ Kiện 665

Làm lại cửa hàng theo phong cách đen than, cam và ảnh phụ kiện nổi bật của ảnh đính kèm. Hoàn thiện một trang quản trị riêng cho nội dung, sản phẩm, đơn hàng, vận chuyển, khách hàng, SEO và mạng xã hội. Chủ cửa hàng có thể làm việc qua MCP bằng OAuth. Mọi nội dung công khai phải có bản nháp và được chính chủ cửa hàng duyệt trước khi xuất bản.

## 1. Hiện trạng đã kiểm tra

| Khu vực | Hiện trạng và việc cần làm |
|---|---|
| Bản ở thư mục gốc | Các mục trang chủ, sản phẩm, linh kiện, bán sỉ, tư vấn và quản trị nằm trong một tệp HTML. Giá chỉnh ở bản này lưu theo trình duyệt. [Mã nguồn bản gốc](https://github.com/nguyenmanhquan1011-cmd/Phukien665/blob/main/index.html) |
| Bản `demo-ban-moi` | Đã có danh sách, lọc, xem chi tiết, hỗ trợ Zalo, tư vấn và đăng nhập quản trị bằng liên kết email. Danh mục ghép dữ liệu trong HTML với dữ liệu Supabase. Thêm giỏ mới cập nhật bộ đếm. [Mã nguồn bản demo](https://github.com/nguyenmanhquan1011-cmd/Phukien665/blob/main/demo-ban-moi/index.html) |
| API sản phẩm | Có API đọc danh mục và API quản trị đọc/lưu vào `pk665_products`. Luồng hiện tại là cơ sở để chuyển dữ liệu, cần bổ sung trạng thái duyệt, phân quyền theo vai trò và dữ liệu giao dịch. [API công khai](https://github.com/nguyenmanhquan1011-cmd/Phukien665/blob/main/demo-ban-moi/api/public-products.js) · [API quản trị](https://github.com/nguyenmanhquan1011-cmd/Phukien665/blob/main/demo-ban-moi/api/admin-products.js) |
| Triển khai | Vercel ghi nhận bản triển khai production ở trạng thái READY. Thư mục làm việc ban đầu trống. Hiện trạng trên dựa vào mã GitHub và metadata Vercel. URL đang phục vụ khách, cấu hình Supabase, dữ liệu thực tế và tài khoản tích hợp cần được đối chiếu ở giai đoạn 0. |

## 2. Giao diện và luồng sử dụng

**Cửa hàng.** Trang chủ dùng hero nền than với ảnh sản phẩm thật của cửa hàng, một nút chính “Mua ngay”, dải chính sách gọn, danh mục trực quan trên nền sáng, banner ưu đãi và lưới sản phẩm. Áp dụng chung màu, chữ có dấu tiếng Việt, khoảng cách, icon và trạng thái tương tác cho trang danh mục, tìm kiếm, chi tiết, khuyến mãi, bài viết, liên hệ, bán sỉ, giỏ, thanh toán, xác nhận và tra cứu đơn. Cập nhật các tuyên bố về giao hàng, giá, bảo hành và đánh giá theo dữ liệu đã xác nhận của Phụ Kiện 665.

- **Tìm và mua.** Tìm kiếm có dấu hoặc không dấu theo tên, SKU và dòng máy. Lọc theo loại phụ kiện, dòng máy, giá và còn hàng. Trang chi tiết ưu tiên thông tin tương thích, biến thể, giá, tồn và nút mua. Trên điện thoại, hiển thị hành động mua gần ngón tay và giữ bộ lọc khi quay lại danh sách. Tách luồng yêu cầu báo giá sỉ để nhân viên theo dõi.
- **Đặt hàng.** Mua không cần tài khoản, sửa số lượng trong giỏ, xem tổng và phí trước khi xác nhận, tra cứu trạng thái qua liên kết riêng. Khi giá hoặc tồn thay đổi, giải thích ngay tại dòng hàng và giữ các thông tin khách đã nhập. Đề xuất COD cho đợt đầu, sau khi đối chiếu với cách cửa hàng thu tiền thực tế.
- **Quản trị.** Dùng nền sáng, điểm cam cho hành động chính và thanh điều hướng theo công việc. Trang tổng quan ưu tiên đơn chờ xử lý, nội dung chờ tôi duyệt, vận đơn lỗi, liên hệ chưa trả lời và SKU sắp hết. Các màn hình có tìm kiếm, bộ lọc lưu được, trạng thái trống hữu ích, tự lưu nháp và lỗi ngay cạnh trường liên quan. Trên điện thoại, ưu tiên duyệt nội dung, xử lý đơn và liên hệ.
- **Thiết kế và kiểm tra sớm.** Dựng mẫu tương tác cho trang chủ, chi tiết, thanh toán, tạo sản phẩm, duyệt nháp và xử lý đơn. Thử trên điện thoại nhỏ và desktop với người lần đầu sử dụng. Kiểm tra nhãn trường, điều hướng bàn phím, focus, tương phản và kích thước vùng chạm theo WCAG 2.2 AA. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## 3. Phạm vi quản trị

| Phân hệ | Luồng hoàn chỉnh | Kiểm tra nghiệm thu |
|---|---|---|
| Nội dung và giao diện | Soạn bài, trang, banner, khối trang chủ và menu. Thư viện ảnh, xem trước trên điện thoại/desktop, lịch xuất bản, phiên bản và khôi phục bằng bản nháp mới. | Khách vẫn thấy phiên bản cũ trong lúc nội dung mới chờ duyệt. |
| Sản phẩm và tồn kho | Quản lý danh mục, biến thể, SKU, dòng máy, ảnh, giá lẻ/sỉ, tồn và trạng thái bán. Nhập CSV có xem trước, báo lỗi từng dòng, xuất CSV và lịch sử điều chỉnh. | Nhập lại cùng tệp theo SKU không tạo trùng. SKU trùng hoặc tồn bất hợp lệ được báo rõ. |
| Đơn hàng | Xác nhận, soạn hàng, bàn giao, giao thành công, hủy/hoàn theo quy trình. Tìm theo mã đơn, có timeline và ghi chú nội bộ. Theo dõi trạng thái đơn, thu tiền và vận đơn theo từng vòng đời. | Hai người thao tác đồng thời với một đơn được báo xung đột nếu dữ liệu đã đổi. Đơn giữ giá và thông tin sản phẩm tại thời điểm đặt. |
| Vận chuyển | Quản lý phí, khu vực, đóng gói, mã vận đơn, theo dõi và đối soát COD. Đi từ nhập mã thủ công đến một hãng có tài khoản đã xác minh. Cho phép thử lại, xử lý sự cố và xem trạng thái đồng bộ. | Mất kết nối, webhook gửi lại hoặc đến sai thứ tự đều có kết quả đối soát rõ, không tạo trùng vận đơn. |
| Liên hệ và khách hàng | Nhận form web, quản lý yêu cầu tư vấn/báo sỉ, gán người xử lý, gắn thẻ, ghi chú và tra cứu đơn liên quan theo quyền. Dùng mẫu phản hồi có xem trước. | Form tạo yêu cầu một lần. Nhân viên có quyền tiếp nhận và theo dõi đến khi đóng yêu cầu. |
| SEO | Tiêu đề, mô tả, slug, canonical, ảnh chia sẻ, sitemap, robots, chuyển hướng và báo lỗi liên kết. Kiểm tra dữ liệu có cấu trúc Product/Offer, BreadcrumbList hoặc Article phù hợp với dữ liệu hiển thị. | Trang mới có URL truy cập trực tiếp và metadata đúng. URL cũ có đích tương ứng. Bản nháp yêu cầu quyền truy cập. [Google Search Central](https://developers.google.com/search/docs/specialty/ecommerce) |
| Mạng xã hội | Quản lý liên kết kênh, nút chia sẻ, ảnh đại diện khi chia sẻ và nhật ký. Đề xuất ưu tiên Zalo vì demo đã có điểm liên hệ. Chọn thêm Facebook/Instagram/TikTok theo tài khoản cửa hàng và quyền API. Tích hợp lập lịch, đăng hoặc nhận tin nhắn theo năng lực đã xác minh của từng kênh. | Chỉ gửi ra kênh đã chọn khi bản nháp tương ứng đã được chủ duyệt. Lỗi kết nối có trạng thái, lý do và phương án đăng thủ công. |
| Người dùng và cấu hình | Vai trò chủ cửa hàng, biên tập, bán hàng, kho/giao hàng và CSKH. Quản lý thông tin cửa hàng, kết nối, phiên làm việc và nhật ký thao tác. | Mỗi vai trò chỉ nhìn thấy dữ liệu và thao tác cần cho công việc. Thay đổi quan trọng truy được người thực hiện và nguồn Web/MCP. |

## 4. MCP qua OAuth và duyệt nháp bắt buộc

1. **Kết nối.** Dùng MCP qua HTTPS, OAuth theo đặc tả MCP và thử với ứng dụng MCP sẽ dùng thực tế. Xác minh token, đối tượng nhận, thời hạn, quyền được cấp và vai trò hiện tại mỗi khi thực hiện thao tác. Cho chủ cửa hàng xem và thu hồi kết nối. Giới hạn dữ liệu khách đưa vào ngữ cảnh theo vai trò, ghi nhật ký và che dữ liệu cần bảo vệ. [Đặc tả OAuth của MCP](https://modelcontextprotocol.io/specification/latest/basic/authorization)
2. **Công cụ MCP.** Tra cứu sản phẩm, tồn, đơn, vận đơn, yêu cầu liên hệ và lỗi SEO. Tạo/sửa nháp bài, sản phẩm, banner, SEO, bài mạng xã hội và phản hồi khách. Hỗ trợ nghiệp vụ nội bộ như gán người phụ trách, ghi chú và cập nhật trạng thái hợp lệ. Với thay đổi nghiệp vụ có hậu quả như hủy đơn, tạo vận đơn hoặc chỉnh tồn hàng loạt, hiển thị tác động cụ thể trước khi xác nhận và ghi nhật ký.
3. **Quy tắc xuất bản.** Mọi nội dung công khai từ Web hay MCP đi qua **Nháp → Chờ chủ cửa hàng duyệt → Đã duyệt → Đã xuất bản**. MCP trả mã nháp, phiên bản, mục/kênh đích và liên kết xem trước trong trang quản trị. Chủ cửa hàng xem phần thay đổi rồi duyệt hoặc yêu cầu sửa. Quyền gửi duyệt qua MCP chỉ đưa nội dung vào hàng chờ, kể cả khi kết nối OAuth bằng tài khoản chủ cửa hàng. Việc duyệt do chủ cửa hàng thực hiện trong trang quản trị.
4. **Duyệt đúng phiên bản.** Gắn quyết định duyệt với phiên bản, kênh đích và lịch xuất bản. Sửa bất kỳ phần nào trong số đó sẽ tạo phiên bản cần duyệt lại. Máy chủ kiểm tra quy tắc cả khi đăng ngay, chạy theo lịch, ghi hàng loạt và gửi sang mạng xã hội. Lưu người duyệt, thời điểm, phiên bản và kết quả từng kênh. Lưu kết quả cho từng yêu cầu đăng để một lần thử lại không phát hai bài.
5. **Thử nghiệm bắt buộc.** Qua MCP, tạo nháp sản phẩm và bài social. Từ trình duyệt khách, xác nhận cả hai chưa công khai. Chủ cửa hàng duyệt sản phẩm, yêu cầu sửa bài social, sau đó duyệt đúng phiên bản mới. Kiểm tra thêm token hết hạn/thu hồi, sai vai trò, nháp thay đổi sau duyệt, tác vụ theo lịch và thử lại khi mạng lỗi.

## 5. Kế hoạch thực thi

Ước lượng sơ bộ theo tuần công việc của một người phát triển toàn thời gian. Hai mốc cần chốt lại sau giai đoạn 0 là khối lượng dữ liệu cần chuyển và thời gian cấp quyền của các đối tác.

| Đợt | Công việc theo thứ tự | Điều kiện chuyển đợt |
|---|---|---|
| **0 · Khảo sát · ½–1 tuần** | Kiểm tra URL triển khai, đường dẫn đang dùng, số SKU, bảng dữ liệu và quyền quản trị. Lập mẫu trường sản phẩm, tạo bản dự phòng và bảng ánh xạ dữ liệu. Xác minh cách nhận đơn, phí, hãng vận chuyển, kênh liên hệ và tài khoản social. Đo tốc độ và lập danh sách URL hiện có. | Chốt nguồn dữ liệu chuẩn, danh sách URL, quy trình đơn hàng và dữ liệu kiểm thử hợp lệ. |
| **1 · Thiết kế và nền tảng · 2 tuần** | Chốt mẫu tương tác và thư viện thành phần. Đề xuất Next.js/TypeScript cho ứng dụng có trang công khai render phía máy chủ, khu `/admin` riêng và API. Giữ Supabase/Postgres nếu kiểm tra thấy phù hợp. Tạo môi trường thử, phân quyền, nhật ký, bảng phiên bản và cơ chế duyệt. | Chạy được luồng nháp → chủ duyệt → xuất bản trong môi trường thử, với cùng quy tắc phân quyền ở cả Web và API. |
| **2 · Cửa hàng, danh mục, nội dung và SEO · 2–3 tuần** | Chạy thử nhập dữ liệu từ HTML và Supabase, kiểm tra khác biệt rồi chuyển ảnh và SKU. Làm trang cửa hàng và nội dung, tìm kiếm, bộ lọc, trang chi tiết và giỏ. Hoàn thiện quản trị sản phẩm, nội dung, banner, SEO và chuyển hướng. | Đối chiếu SKU, giá, biến thể, ảnh và trạng thái. Kiểm thử trang cũ mới, nháp và tìm kiếm trên điện thoại. |
| **3 · Giao dịch và vận hành · 2–3 tuần** | Làm checkout, giao dịch tồn kho, đơn hàng, phí giao, thông báo xác nhận, tra cứu đơn và hộp thư liên hệ. Tích hợp một hãng vận chuyển khi có tài khoản thử. Hoàn thiện cấu hình kênh social và tích hợp kênh đủ quyền. | Chạy xuyên suốt đặt đơn → đóng gói → bàn giao → tra cứu. Thử hủy/hoàn, gửi lại request và hai khách mua SKU cuối. |
| **4 · MCP và phát hành · 2–3 tuần** | Mở MCP OAuth với công cụ đọc trước, sau đó bật nháp và nghiệp vụ ghi theo vai trò. Chạy nghiệm thu duyệt bài/sản phẩm/social, phân quyền, khả năng truy cập, hiệu năng, sao lưu/khôi phục và đối soát. Chuyển danh mục, chạy smoke test và theo dõi sau phát hành. | Hoàn tất các ca nghiệp vụ, xác thực kênh thực tế và diễn tập quay lui trước khi chuyển lưu lượng. |

### Dữ liệu và chuyển phiên bản

- Nhập dữ liệu theo ID ổn định và SKU. Mô phỏng cách demo ghép dữ liệu HTML với dữ liệu Supabase, sau đó lập báo cáo xung đột, ảnh lỗi, biến thể thiếu và giá chưa xác minh. Rà các sửa giá từng lưu trong trình duyệt của người vận hành nếu dữ liệu đó còn giá trị.
- Tính giá, phí và kiểm tra tồn ở máy chủ. Khi đặt đơn, lưu dòng đơn và cập nhật tồn trong một giao dịch. Gắn mã chống ghi trùng cho thao tác có thể bị gửi lại. Tích hợp bên ngoài qua tác vụ có trạng thái, có lịch sử và cho phép thử lại.
- Trước khi đổi lưu lượng, chụp bản dự phòng, đồng bộ thay đổi cuối và kiểm tra đặt hàng, quản trị, chuyển hướng và quyền lập chỉ mục. Nếu phải quay lui sau khi có đơn mới, tạm ngừng nhận đơn để đối soát đơn/vận đơn phát sinh, sau đó khôi phục luồng phục vụ với dữ liệu giao dịch đã được bảo toàn. Giữ URL hiện có khi phù hợp và dùng 301 cho URL thay đổi có đích tương ứng. [Google Search Central về chuyển URL](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes)

## 6. Tự phản biện và quyết định

| Phương án dễ chọn | Vấn đề với Phụ Kiện 665 | Quyết định |
|---|---|---|
| Chỉnh CSS trên demo một tệp | Nhanh có ảnh chụp đẹp, nhưng trang chi tiết, SEO theo URL, quyền và trạng thái đơn vẫn khó mở rộng. | Xây lại tầng ứng dụng, tái sử dụng dữ liệu và luồng bán hàng hữu ích. Chuyển dần trên môi trường thử. |
| Dùng nhiều ảnh lớn, hiệu ứng và video ở trang chủ | Tăng tải trang và giảm độ rõ của hành động mua trên điện thoại. | Dùng một ảnh hero tối ưu, ảnh có kích thước theo màn hình và giới hạn hiệu ứng vào phản hồi thao tác. |
| Tích hợp tất cả hãng vận chuyển và mạng xã hội cùng lúc | Mỗi đối tác có quyền API, dữ liệu và tốc độ xét duyệt khác nhau. Một kênh có thể kéo lùi cả đợt phát hành. | Hoàn thiện vận hành thủ công song song với tích hợp một hãng và kênh đã sẵn sàng. Mỗi kết nối có trạng thái riêng trong quản trị. |
| Cho MCP tự đăng để tiết kiệm thao tác | Sai giá, thông số hoặc kênh đăng có thể lan ra ngoài trước khi chủ phát hiện. | OAuth xác định đúng người và quyền. Bản nháp, xem trước và duyệt chính xác phiên bản giữ quyền xuất bản cho chủ cửa hàng. |
| Xem “dễ dùng” qua bản thiết kế | Giao diện có thể đẹp nhưng người mới vẫn mắc ở việc tìm SKU, duyệt nháp hoặc tìm đơn lỗi. | Đo bằng thao tác thật, sửa giao diện theo điểm người dùng vướng. |

## 7. Tiêu chí phát hành

- **UX.** Thử với ít nhất 5 người mua và 3 người vận hành. Mục tiêu đề xuất là ít nhất 80% hoàn thành các tác vụ chính ngay lần đầu mà không cần được hướng dẫn. Tác vụ gồm tìm phụ kiện đúng dòng máy, đặt hàng, tạo sản phẩm nháp, duyệt bài và xử lý một đơn.
- **Hiệu năng.** Mục tiêu dữ liệu thực tế ở phân vị 75 là LCP ≤ 2,5 giây, INP ≤ 200 ms, CLS ≤ 0,1, đo riêng điện thoại và desktop. Trước phát hành đo trên môi trường thử. Sau phát hành đối chiếu khi thu đủ mẫu. [Core Web Vitals](https://web.dev/articles/vitals)
- **Dữ liệu và SEO.** Đối chiếu số bản ghi và giá theo SKU, kiểm tra từng URL trong bảng chuyển hướng, thử dữ liệu có cấu trúc và nộp sitemap sau khi phát hành.
- **Vận hành và MCP.** Qua các ca bắt buộc về quyền, duyệt đúng phiên bản, retry không tạo trùng, khả năng khôi phục và đối soát đơn. Dùng dữ liệu thử cho các thao tác tích hợp trước khi bật tài khoản thật.
