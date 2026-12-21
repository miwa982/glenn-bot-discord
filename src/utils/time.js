import {
  DAILY_RESET_HOUR_GMT7,
  GMT7_OFFSET_MS,
  MARKET_CYCLE_RESET_DAY_OF_WEEK,
  MARKET_CYCLE_RESET_HOUR_GMT7,
  MARKET_RESET_HOURS_GMT7,
} from '../constants/schedule.js';

/**
 * Returns calendar and clock parts in Vietnam time (UTC+7).
 */
export function getVietnamTimeParts(dateOrMs = Date.now()) {
  const ms = dateOrMs instanceof Date ? dateOrMs.getTime() : Number(dateOrMs);
  const shifted = new Date(ms + GMT7_OFFSET_MS);

  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    dayOfWeek: shifted.getUTCDay(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  };
}

function fromVietnamParts(year, month, day, hour, minute = 0) {
  return new Date(Date.UTC(year, month - 1, day, hour, minute, 0, 0) - GMT7_OFFSET_MS);
}

/**
 * Returns the most recent market reset timestamp (11:00 or 19:00) at or before `nowMs`.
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
 * Returns the next daily reset timestamp (05:00) strictly after `nowMs`.
 */
export function getNextDailyReset(nowMs = Date.now()) {
  const { year, month, day, hour } = getVietnamTimeParts(nowMs);
  const targetDay = hour < DAILY_RESET_HOUR_GMT7 ? day : day + 1;
  return fromVietnamParts(year, month, targetDay, DAILY_RESET_HOUR_GMT7);
}

/**
 * Returns the next market price reset timestamp (11:00 or 19:00) strictly after `nowMs`.
 */
export function getNextMarketReset(nowMs = Date.now()) {
  const { year, month, day, hour } = getVietnamTimeParts(nowMs);
  const [morningHour, eveningHour] = MARKET_RESET_HOURS_GMT7;

  if (hour < morningHour) {
    return fromVietnamParts(year, month, day, morningHour);
  }
  if (hour < eveningHour) {
    return fromVietnamParts(year, month, day, eveningHour);
  }
  return fromVietnamParts(year, month, day + 1, morningHour);
}

/**
 * Returns the next weekly Greenmarket 3-crop rotation timestamp (Sunday 05:00) strictly after `nowMs`.
 */
export function getNextMarketCycleReset(nowMs = Date.now()) {
  const { year, month, day, dayOfWeek, hour } = getVietnamTimeParts(nowMs);
  let daysUntilReset = (MARKET_CYCLE_RESET_DAY_OF_WEEK - dayOfWeek + 7) % 7;
  if (daysUntilReset === 0 && hour >= MARKET_CYCLE_RESET_HOUR_GMT7) {
    daysUntilReset = 7;
  }
  return fromVietnamParts(year, month, day + daysUntilReset, MARKET_CYCLE_RESET_HOUR_GMT7);
}

/**
 * Formats a positive millisecond duration as `H:MM:SS`.
 */
export function formatDurationHMS(diffMs) {
  const totalSeconds = Math.max(0, Math.floor(diffMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value) => String(value).padStart(2, '0');
  return `${hours}:${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Formats a multi-day remaining duration as `X ngày Y giờ` (or `Y giờ Z phút` if < 1 day).
 */
export function formatDurationDaysHours(diffMs) {
  const totalMinutes = Math.max(0, Math.floor(diffMs / 60_000));
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return `${days} ngày ${hours} giờ`;
  }
  if (hours > 0) {
    return `${hours} giờ ${minutes} phút`;
  }
  return `${minutes} phút`;
}

/**
 * Formats a timestamp in Vietnam time as `HH:mm • DD/MM`.
 */
export function formatResetTimestamp(dateOrMs) {
  if (!dateOrMs) return null;
  const { day, month, hour, minute } = getVietnamTimeParts(dateOrMs);
  const pad = (value) => String(value).padStart(2, '0');
  return `${pad(hour)}:${pad(minute)} • ${pad(day)}/${pad(month)}`;
}
