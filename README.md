# Glenn Discord Bot

Bot Discord theo dõi giá **Chợ Xanh (Greenmarket)** tựa game **Petit Planet** (máy chủ Châu Á) và nhắc lịch reset tự động, xây dựng bằng Node.js, Discord.js và MongoDB theo cấu trúc của `ely-bot-discord`.

## Tính năng chính

- **`/market`**: Xem giá nông sản cao nhất hiện tại, giá bán gốc, khoảng giá dao động, `%` tăng/giảm, so sánh kỷ lục (`Xu`) kèm mốc reset ghi nhận (`HH:mm • DD/MM`), phân trang Star Code, làm mới dữ liệu và nút `Lấy mã` tiện sao chép trên cả PC lẫn Mobile.
- **`/info crops-price`**: Tra cứu giá bán thường, khoảng giá Chợ Xanh và bảng biến thể đầy đủ của từng nông sản (lưu sẵn trong MongoDB, tự động đồng bộ từ Gameta khi thiếu).
- **`/timeline`**: Hiển thị đếm ngược thời gian thực tới mốc đổi ngày (`05:00`) và mốc cập nhật giá Chợ Xanh (`11:00` và `19:00`).
- **`/glenn-config`**: Quản trị viên (`Manage Server`) đăng ký, kiểm tra (`view`) hoặc gỡ (`reset`) channel/thread được phép dùng `/market` và nhận thông báo tự động.
- **`/help`**: Hiển thị hướng dẫn nhanh toàn bộ lệnh và khung giờ hoạt động của Glenn.
- **Lịch thông báo tự động**:
  - **05:00 sáng**: Nhắc reset nhiệm vụ ngày, hoạt động thường nhật, tiệm của Glenn và cửa hàng Loomix (24h).
  - **11:00 trưa & 19:00 tối**: Nhắc Chợ Xanh đổi giá và tự động gửi kèm bảng giá tương tác.

## Cài đặt & Chạy bot

1. Cài **Node.js 22.x**, chuẩn bị **Discord Bot** (bật Guild Install, scope `bot` + `applications.commands`) và **MongoDB**.
2. Tạo/cập nhật file `.env` dựa theo `.env.example`:
   ```env
   TOKEN=your_discord_bot_token
   CLIENT_ID=your_client_id
   DB_NAME=your_username
   DB_PASSWORD=your_password
   DB_URL=mongodb+srv://${DB_NAME}:${DB_PASSWORD}@your_cluster/your_glenn_database?appName=discord-bot
   ```
3. Cài dependencies và chạy bot:
   ```powershell
   npm ci
   npm start
   ```

### Scripts
- `npm start`: Khởi chạy bot.
- `npm run check`: Kiểm tra cú pháp `src/index.js`.
- `npm test`: Chạy unit tests (`node --test`).

## Cấu trúc thư mục & Dữ liệu

```text
src/
├── commands/        # Slash commands (/market, /timeline, /glenn-config, /help)
├── components/      # Embed & interactive UI components
├── constants/       # Cấu hình bot, market, lịch thông báo
├── db/              # Mongoose schemas (crops, marketrecords, guildconfigs)
├── events/          # clientReady, interactionCreate
├── features/        # Logic nghiệp vụ (marketService, cropCatalogService, scheduleNotifier)
├── handlers/        # Tự động nạp commands & events
└── utils/           # Env loader, time/reset helpers, scheduler, guildConfig
```

- **`crops`**: Danh mục nông sản đồng bộ tự động từ Gameta (`/petit-planet/vi/crops/` và `data/planets/vi.json`), lưu tên tiếng Việt, `itemId`, thông số mùa vụ và `emoji` / `emojiId`.
- **`marketrecords`**: Lưu giá kỷ lục cao nhất của từng nông sản trên server Asia kèm mốc reset gần nhất (`recordedAt`).
- **`guildconfigs`**: Lưu `marketChannelId`, `scheduleChannelId` và `lastSentSlots` (chống gửi trùng khi khởi động lại).
