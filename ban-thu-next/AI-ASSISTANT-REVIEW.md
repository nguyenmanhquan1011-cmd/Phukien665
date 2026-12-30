# 665 AI – bản nháp triển khai

- Chat nổi trên các trang cửa hàng, tiếng Việt, tư vấn theo danh mục đã công khai, hiển thị thẻ sản phẩm thật từ dữ liệu server.
- Báo giá qua Zalo nếu cấu hình kênh Zalo chính thức trong CMS hoặc biến môi trường PK665_ZALO_URL (HTTPS zalo.me). Khách tự sao chép và gửi yêu cầu; không tự gửi tin nhắn.
- Khi Zalo chưa cấu hình, chuyển /lien-he hoặc /ban-si.
- Không thay đổi sản phẩm, ảnh, giá, đơn hàng, hoặc dữ liệu quản trị.
- Không hiện chat nếu chưa đặt PK665_ASSISTANT_ENABLED=1, OPENAI_API_KEY, PK665_ASSISTANT_MODEL. Key chỉ ở server. Không bật trong preview chỉ đọc.
- Giới hạn lịch sử 9 tin, tối đa 1600 ký tự/tin, timeout 25 giây; chưa có giới hạn phân tán theo IP.
- **Trước khi bật:** xác nhận tài khoản Zalo, model có quyền sử dụng, ngân sách, áp dụng giới hạn tốc độ tại hosting (POST /api/assistant), kiểm tra chính sách bảo mật và nội dung giá/bảo hành, xác nhận deployment root, thử hội thoại AI thực tế và responsive. Không bật production chỉ để xem thử.

Preview Vercel hiển thị widget ở chế độ minh họa, có sản phẩm từ danh mục, không gọi API OpenAI. Production giữ nguyên cờ bật/tắt.

## Bản thử AI chuyên sâu
- Preview riêng nhánh codex/665-ai-zalo-assistant-draft sử dụng GPT-5 mini qua OIDC AI Gateway; không đọc/chép khóa OpenAI production. Giới hạn đầu vào, đầu ra, 5 lượt/phút/IP và 40 lượt/giờ/instance, chỉ dùng cùng origin deployment; chưa phải hạn mức phân tán. Không mở public preview, không promote production. Model đọc danh mục công khai, không tự báo giá, tạo thẻ ảnh biến thể đúng khi có ảnh được duyệt, thiếu ảnh thì không dùng ảnh màu khác. Đã gắn hành động hỏi tiếp và nút reset. Vẫn cần xác nhận Zalo và hạn mức trước khi bật public.

Gateway trả 403 trong lần kiểm thử. Bản xem trước chuyển sang minh họa có nhãn rõ ràng, không tiếp tục gọi model trong phiên. Cần cấu hình quyền/credits hoặc tạo khóa OpenAI riêng cho Preview trước khi nghiệm thu AI thật.

## Sửa tra cứu danh mục và 403
- Truy vấn nhóm sản phẩm chạy trực tiếp trên danh mục công khai, không gọi mô hình, trả đủ mẫu theo nhóm (không cắt 3 mẫu); hiện tên, SKU, thông số tóm tắt, màu, ảnh thật và link tới sản phẩm.
- Gọi thử Gateway trực tiếp trả 403: cần chủ tài khoản thêm thẻ để sử dụng credit miễn phí. Không tự thay đổi thanh toán. Có thể dùng PK665_PREVIEW_OPENAI_KEY được cấu hình Secret riêng ở Preview, không sao chép khóa production. Không gửi thông tin thẻ/khóa qua chat. Website chính thức chưa bật.
