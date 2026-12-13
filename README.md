# Glenn Discord Bot

Bộ khung dựa trên Elysia: Node.js, Discord.js và MongoDB. Lệnh `/market` hiển thị giá cao nhất và kỷ lục do bot ghi nhận trên server Asia. Chưa có đăng ký nơi nhận và lịch thông báo.

## Chạy bot

1. Cài Node.js 22.x và chuẩn bị Discord bot cùng MongoDB riêng.
2. Thay các giá trị mẫu trong `.env` bằng token và chuỗi kết nối MongoDB thật. Không chia sẻ file `.env`.
3. Chạy `npm ci`, sau đó `npm start`. Mời bot vào server với scope `bot` và `applications.commands`.

Chạy `npm run check` để kiểm tra cú pháp. Xem [PLAN.md](PLAN.md) để biết kế hoạch phát triển chợ xanh.

## Sử dụng /market

Chọn nông sản, chuyển trang mã và nhấn `Lấy mã` để nhận riêng một khối mã có thể sao chép bằng Discord. Discord không cho bot trực tiếp ghi clipboard. Nút hết hạn sau 15 phút; chạy lại lệnh để xem bản mới.

Collection `marketrecords` khởi tạo kỷ lục bằng 0 cho các ID đã biết và cập nhật khi bot lấy được dữ liệu chợ. Kỷ lục chỉ tính từ lúc bot hoạt động, không phải toàn bộ lịch sử của trò chơi. Bản chụp có thể được dùng tối đa 6 giờ khi API lỗi; thời điểm trong embed là lúc bot lấy dữ liệu, không phải lúc từng hành tinh cập nhật. Tên chưa được xác minh sẽ hiển thị theo ID.
