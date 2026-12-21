export const MARKET_CONFIG = Object.freeze({
  SERVER: 'asia',
  SERVER_LABEL: 'Châu Á',
  CURRENCY: 'Xu',
  API_URL: 'https://gameta.gg/petit-planet/api/planets/market?server=asia&v=2',
  WEB_URL: 'https://gameta.gg/petit-planet/vi/greenmarket/',
  CROPS_CATALOG_URL: 'https://gameta.gg/petit-planet/vi/crops/',
  CROPS_DATA_URL: 'https://gameta.gg/petit-planet/data/planets/vi.json',
  IMAGE_BASE_URL: 'https://gameta.gg/petit-planet/_ipx/q_80&fit_inside&s_60x60/planets/i',
  STAR_CODE_PATTERN: /^ASIA-[A-Z0-9]+$/,
  FETCH_TIMEOUT_MS: 20_000,
  CACHE_TTL_MS: 60_000,
  MAX_SNAPSHOT_AGE_MS: 6 * 60 * 60_000,
  PAGE_SIZE: 3,
  DEFAULT_PREVIEW_LIMIT: 10,
  MAX_SELECT_OPTIONS: 25,
});

export const MARKET_CUSTOM_IDS = Object.freeze({
  CROP_SELECT: 'market:crop',
  PREV_PAGE: 'market:previous',
  PAGE_INFO: 'market:page_info',
  NEXT_PAGE: 'market:next',
  REFRESH: 'market:refresh',
  TOGGLE_ALL: 'market:all',
});

export const MARKET_MESSAGES = Object.freeze({
  COMMAND_NAME: 'market',
  COMMAND_DESCRIPTION: 'Xem giá chợ xanh cao nhất',
  SELECT_PLACEHOLDER: 'Chọn nông sản',
  PREV_BUTTON: '◀ Trước',
  NEXT_BUTTON: 'Sau ▶',
  REFRESH_BUTTON: '🔄 Làm mới',
  SHOW_ALL_BUTTON: '📋 Lấy tất cả',
  COLLAPSE_BUTTON: '🔽 Thu gọn',
  OPEN_WEB_BUTTON: '🌐 Mở Chợ Xanh trên Gameta',
  EXPIRED_SNAPSHOT: 'Dữ liệu đã quá 6 giờ. Hãy bấm Làm mới hoặc chạy lại /market.',
  LOAD_ERROR: 'Không thể lấy dữ liệu chợ xanh lúc này. Bạn có thể bấm nút bên dưới để xem trực tiếp trên Gameta nhé!',
  BLOCKED_ERROR:
    '🐿️ *Chíp chíp!* Trang Gameta hiện đang bật xác thực trình duyệt nên Glenn chưa tự lấy bảng giá trực tiếp được.\nBạn bấm nút bên dưới để mở thẳng **Chợ Xanh** trên trình duyệt và xem giá + Star Code mới nhất nha~',
  INVALID_RESPONSE: 'Phản hồi Gameta không đầy đủ hoặc không hợp lệ',
  NO_VALID_DATA: 'Không có dữ liệu chợ hợp lệ',
  FOOTER_NOTE: 'Dữ liệu cộng đồng',
});
