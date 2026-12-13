import { GMT7_OFFSET_MS, MARKET_RESET_HOURS_GMT7 } from '../constants/schedule.js';

/**
 * Returns calendar and clock parts in Vietnam time (GMT+7).
 */
export function getVietnamTimeParts(dateOrMs = Date.now()) {
  const ms = dateOrMs instanceof Date ? dateOrMs.getTime() : Number(dateOrMs);
  const shifted = new Date(ms + GMT7_OFFSET_MS);

  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  };
}

function fromVietnamParts(year, month, day, hour, minute = 0) {
  return new Date(Date.UTC(year, month - 1, day, hour, minute, 0, 0) - GMT7_OFFSET_MS);
}

/**
 * Returns the most recent market reset timestamp (11:00 or 19:00 GMT+7) at or before `nowMs`.
 */
export function getNearestMarketReset(nowMs = Date.now()) {
  const { year, month, day, hour } = getVietnamTimeParts(nowMs);
  const [morningHour, eveningHour] = MARKET_RESET_HOURS_GMT7;

  if (hour >= eveningHour) {
    return fromVietnamParts(year, month, day, eveningHour);
  }
  if (hour >= morningHour) {
    return fromVietnamParts(year, month, day, morningHour);
  }
  return fromVietnamParts(year, month, day - 1, eveningHour);
}

/**
 * Formats a timestamp in Vietnam time (GMT+7) as `HH:mm • DD/MM`.
 */
export function formatResetTimestamp(dateOrMs) {
  if (!dateOrMs) return null;
  const { day, month, hour, minute } = getVietnamTimeParts(dateOrMs);
  const pad = (value) => String(value).padStart(2, '0');
  return `${pad(hour)}:${pad(minute)} • ${pad(day)}/${pad(month)}`;
}
