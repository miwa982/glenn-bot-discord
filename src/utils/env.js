import { ENV_CONFIG } from '../constants/bot.js';

export function isPlaceholderValue(value) {
  if (!value || !value.trim()) return true;
  return ENV_CONFIG.PLACEHOLDER_MARKERS.some((marker) => value.includes(marker));
}

export function validateEnv() {
  const missing = ENV_CONFIG.REQUIRED_KEYS.filter((key) => isPlaceholderValue(process.env[key]));
  if (missing.length === 0) return;

  throw new Error(`Thiếu hoặc chưa điền cấu hình thật trong .env: ${missing.join(', ')}`);
}

export function getGuildIds() {
  if (!process.env.GUILD_ID) return [];
  try {
    const parsed = JSON.parse(process.env.GUILD_ID);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return [process.env.GUILD_ID];
  }
}

export function getRedactedMongoUrlInfo() {
  if (!process.env.DB_URL) return 'DB_URL is not set';

  try {
    const dbUrl = new URL(process.env.DB_URL);
    const database = dbUrl.pathname.replace('/', '') || '(none)';
    const authSource = dbUrl.searchParams.get('authSource') || '(default)';

    return [
      `user=${decodeURIComponent(dbUrl.username || '(none)')}`,
      `host=${dbUrl.host}`,
      `database=${database}`,
      `authSource=${authSource}`,
    ].join(', ');
  } catch {
    return 'DB_URL is not a valid MongoDB URL.';
  }
}

export function logStartupError(error) {
  const isMongoAuthError =
    error?.code === 8000 ||
    error?.codeName === 'AtlasError' ||
    error?.message?.includes('Authentication failed');

  if (isMongoAuthError) {
    console.error('❌ MongoDB authentication failed. Check DB_URL username/password, permissions, and authSource.');
    console.error(`MongoDB URL info: ${getRedactedMongoUrlInfo()}`);
    return;
  }

  console.error('❌ Không thể khởi động Glenn:', error?.message ?? error);
}
