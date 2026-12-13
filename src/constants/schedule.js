export const SCHEDULE_TIMEZONE = 'Asia/Bangkok';
export const GMT7_OFFSET_MS = 7 * 60 * 60_000;
export const DAILY_RESET_HOUR_GMT7 = 5;
export const MARKET_RESET_HOURS_GMT7 = Object.freeze([11, 19]);

export const SCHEDULE_BREAKPOINTS = Object.freeze([
  {
    id: 'daily-reset',
    hour: DAILY_RESET_HOUR_GMT7,
    minute: 0,
    includeMarket: false,
    message:
      '@everyone 🐿️ *Chíp chíp!* 05:00 sáng rồi nè! Nhiệm vụ ngày mới, hoạt động thường nhật, tiệm của Glenn và **cửa hàng Loomix (24h)** vừa làm mới xong xuôi! Nhớ tích đủ dấu chân mua Mỏ Neo Sao đi Biển Sao nha cả nhà ơi~ ✨🌰',
  },
  {
    id: 'market-noon',
    hour: 11,
    minute: 0,
    includeMarket: true,
    message:
      '@everyone 🐿️ *Ting ting!* 11:00 trưa tới rồi! **Chợ Xanh** vừa đổi giá nông sản mới tinh đó, Glenn bày sẵn bảng giá bên dưới cho cả nhà xem luôn nè~ 🌿💰',
  },
  {
    id: 'market-evening',
    hour: 19,
    minute: 0,
    includeMarket: true,
    message:
      '@everyone 🐿️ *Chíp chíp!* 19:00 tối điểm giờ vàng! **Chợ Xanh** vừa cập nhật giá đợt tối rồi nè, cùng Glenn xem ngay nông sản nào đang được giá đỉnh nha~ 🌟🧺',
  },
]);
