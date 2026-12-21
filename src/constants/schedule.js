export const SCHEDULE_TIMEZONE = 'Asia/Bangkok';
export const GMT7_OFFSET_MS = 7 * 60 * 60_000;
export const DAILY_RESET_HOUR_GMT7 = 5;
export const MARKET_RESET_HOURS_GMT7 = Object.freeze([11, 19]);
export const MARKET_CYCLE_RESET_DAY_OF_WEEK = 0; // Chủ Nhật
export const MARKET_CYCLE_RESET_HOUR_GMT7 = 5; // 05:00 sáng Chủ Nhật

export const SCHEDULE_BREAKPOINTS = Object.freeze([
  {
    id: 'daily-reset',
    cronExpression: '0 5 * * *',
    hour: DAILY_RESET_HOUR_GMT7,
    minute: 0,
    includeMarket: false,
    message:
      '🐿️ *Chíp chíp!* 05:00 sáng rồi nè! Nhiệm vụ ngày mới, hoạt động thường nhật, tiệm của Glenn và **cửa hàng Loomix (24h)** vừa làm mới xong xuôi! Nhớ tích đủ dấu chân mua Mỏ Neo Sao đi Biển Sao nha cả nhà ơi~ ✨🌰',
  },
  {
    id: 'market-noon',
    cronExpression: '0 11 * * *',
    hour: 11,
    minute: 0,
    includeMarket: true,
    message:
      '🐿️ *Ting ting!* 11:00 trưa tới rồi! **Chợ Xanh** vừa đổi giá nông sản mới tinh đó, Glenn bày sẵn bảng giá bên dưới cho cả nhà xem luôn nè~ 🌿💰',
    sundayMessage:
      '🐿️ *Chíp chíp! Chủ Nhật vui vẻ!* 11:00 trưa rồi nè — **Vòng Chợ Xanh tuần mới** đã đổi **3 loại nông sản thu mua mới** và vừa cập nhật giá đợt trưa đó! Mau xem ngay để chốt lời tuần này nha cả nhà ơi~ 🌟🌿💰',
  },
  {
    id: 'market-evening',
    cronExpression: '0 19 * * *',
    hour: 19,
    minute: 0,
    includeMarket: true,
    message:
      '🐿️ *Chíp chíp!* 19:00 tối điểm giờ vàng! **Chợ Xanh** vừa cập nhật giá đợt tối rồi nè, cùng Glenn xem ngay nông sản nào đang được giá đỉnh nha~ 🌟🧺',
  },
]);
