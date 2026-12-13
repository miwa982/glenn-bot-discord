# Kế hoạch chợ xanh Petit Planet

## Nguồn dữ liệu

- API dự kiến: https://gameta.gg/petit-planet/api/planets/market?server=asia
- Trang Greenmarket của Gameta hiển thị các hành tinh được chia sẻ, giá mua từng nông sản và Star Code; dữ liệu là danh sách do cộng đồng cung cấp, không đảm bảo đầy đủ mọi hành tinh.
- Mẫu phản hồi ngày 13/12/2026 có `server`, `more` và mảng `planets`. Mỗi hành tinh có `code` (Star Code), `current`, `greenmarket` và `resets`.
- `greenmarket` có thể là `null`; khi có dữ liệu, `greenmarket.open` và `greenmarket.crops` chứa `item_id`, `coin` (giá) và `pct` (phần trăm). Cần xác minh ý nghĩa chính xác của `current`, `pct` và timestamp trước khi sử dụng làm điều kiện lọc hoặc hiển thị.
- API chỉ trả ID nông sản trong các bản ghi đã quan sát; cần tìm nguồn ánh xạ ID sang tên. `more` trong mẫu là `false`, chưa xác định được cơ chế phân trang nếu là `true`.
- API trả nhiều dữ liệu và các mã đồng giá có thể rất nhiều; cần tính đến giới hạn embed và tải dữ liệu. Header mẫu có cache 60 giây; cần xử lý dữ liệu cũ sau mốc reset.
- Theo lựa chọn của người dùng, lọc `current === true` và bản ghi có `greenmarket.crops` hợp lệ. Chỉ dùng bản chụp bot lấy thành công trong 6 giờ qua; điều này không chứng minh thời gian cập nhật của từng hành tinh.
- Trang Gameta dùng ảnh theo ID tại `/petit-planet/_ipx/q_80&fit_inside&s_60x60/planets/i/{item_id}.webp`. Đã xác nhận ảnh `120082` trả HTTP 200, `image/webp`; kiểm tra từng ảnh và tên trước khi dùng. Có thể đặt ảnh làm thumbnail embed, kèm phương án dự phòng khi ảnh không tải được.

## Các bước tiếp theo

Đã triển khai: `/market`, lọc và tổng hợp giá, phân trang, thumbnail, collection lưu kỷ lục theo server và ID, nút lấy từng mã qua tin nhắn riêng. Kỷ lục bắt đầu từ 0 và chỉ phản ánh các lần bot lấy dữ liệu thành công. Discord không cho bot tự ghi clipboard; người dùng sao chép từ khối mã của tin nhắn riêng.

1. Xác minh ý nghĩa các trường, nguồn tên nông sản, thời gian dữ liệu và phân trang; xử lý lỗi và giới hạn truy cập.
2. Xây dựng client lấy dữ liệu server Asia, lọc `current` và `crops`, giới hạn tuổi bản chụp 6 giờ, tìm giá cao nhất cho từng loại nông sản và giữ mọi Star Code đồng giá. Lọc trùng và tôn trọng giới hạn độ dài embed Discord, phân trang khi cần.
3. Tạo `/market` để hiển thị kết quả bằng embed, kèm nguồn và thời gian lấy dữ liệu; báo rõ khi không có dữ liệu hoặc API lỗi.
4. Cho quản trị viên đăng ký, xem và hủy đăng ký channel hoặc thread nhận thông báo; lưu guild ID và channel/thread ID trong MongoDB riêng. Xử lý thread đã lưu trữ, bị xóa hoặc bot thiếu quyền.
5. Gửi thông báo lúc 06:00, 12:00 và 19:00 mỗi ngày theo `Asia/Bangkok` (GMT+7). Theo yêu cầu, xem 19:00 là mốc reset; nội dung 06:00 và 12:00 là cập nhật giá. Tránh gửi trùng khi khởi động lại và xử lý lỗi riêng cho từng nơi nhận.
6. Kiểm thử dữ liệu đồng giá, rỗng, lỗi API, giới hạn embed, cấu hình và lịch; chạy thử với Discord và MongoDB riêng.

Giờ thay đổi giá hoặc reset thực tế cần xác minh thêm với dữ liệu game/API; lịch trên là yêu cầu vận hành, chưa phải kết luận về thời gian cập nhật của API.
