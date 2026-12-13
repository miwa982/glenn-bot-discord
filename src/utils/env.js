import { ENV_CONFIG } from '../constants/bot.js';

/**
 * Expands `${VAR}` placeholders in env values using already-loaded variables.
 */
export function expandEnvVars(env = process.env) {
  const keys = Object.keys(env);
  for (let pass = 0; pass < 5; pass += 1) {
    let changed = false;
    for (const key of keys) {
      const value = env[key];
      if (typeof value !== 'string' || !value.includes('${')) continue;
      const expanded = value.replace(/\$\{([A-Za-z0-9_]+)\}/g, (match, ref) =>
        Object.prototype.hasOwnProperty.call(env, ref) && env[ref] !== undefined ? env[ref] : match,
      );
      if (expanded !== value) {
        env[key] = expanded;
        changed = true;
      }
    }
    if (!changed) break;
  }
}

export function isPlaceholderValue(value) {
  if (!value || !value.trim()) return true;
  return ENV_CONFIG.PLACEHOLDER_MARKERS.some((marker) => value.includes(marker));
}

export function validateEnv() {
  const missing = ENV_CONFIG.REQUIRED_KEYS.filter((key) => isPlaceholderValue(process.env[key]));
  if (missing.length === 0) return;

  throw new Error(`Thiếu hoặc chưa điền cấu hình thật trong .env: ${missing.join(', ')}`);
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
