import { CronJob } from 'cron';
import { BOT_CONFIG } from '../../constants/bot.js';
import { SCHEDULE_BREAKPOINTS } from '../../constants/schedule.js';
import GuildConfig from '../../db/GuildConfig/guildConfigSchema.js';
import { resolveRegisteredChannel } from '../../utils/guildConfig.js';
import { getVietnamTimeParts } from '../../utils/time.js';
import marketService from '../market/marketService.js';
import { MarketView } from '../../components/Market/marketEmbed.js';
import { attachMarketCollector } from '../../commands/market.js';

export const MIN_MARKET_SUBMISSIONS = 3;
export const MARKET_RETRY_INTERVAL_MS = 5 * 60_000;
export const MAX_MARKET_WAIT_ATTEMPTS = 12; // tối đa 60 phút sau mốc reset

const activeRetryTimers = new Map();

function formatDateKey(nowMs = Date.now()) {
  const parts = getVietnamTimeParts(nowMs);
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
}

export function countMarketSubmissions(snapshot) {
  if (!snapshot?.crops?.length) return 0;
  if (typeof snapshot.planetCount === 'number') return snapshot.planetCount;
  return new Set(snapshot.crops.flatMap((crop) => crop.codes ?? [])).size;
}

function clearRetryTimer(breakpointId) {
  const existing = activeRetryTimers.get(breakpointId);
  if (existing) {
    clearInterval(existing);
    activeRetryTimers.delete(breakpointId);
  }
}

function resolveBreakpointMessage(breakpoint, nowMs = Date.now()) {
  if (breakpoint.sundayMessage && getVietnamTimeParts(nowMs).dayOfWeek === 0) {
    return breakpoint.sundayMessage;
  }
  return breakpoint.message;
}

async function sendToRegisteredGuilds(client, breakpoint, dateKey, snapshot, initialState) {
  const configs = await GuildConfig.find({
    scheduleChannelId: { $ne: null },
    [`lastSentSlots.${breakpoint.id}`]: { $ne: dateKey },
  }).lean();

  if (!configs.length) return;

  const content = resolveBreakpointMessage(breakpoint);

  await Promise.allSettled(
    configs.map(async (config) => {
      try {
        const guild =
          client.guilds.cache.get(config.guildId) ??
          (await client.guilds.fetch(config.guildId).catch(() => null));
        if (!guild) return;

        const channel = await resolveRegisteredChannel(guild, 'schedule');
        if (!channel) return;

        const payload = {
          content,
          allowedMentions: { parse: ['everyone'] },
          ...(initialState ? initialState.message : {}),
        };

        const sentMessage = await channel.send(payload);
        await GuildConfig.updateOne(
          { guildId: config.guildId },
          { $set: { [`lastSentSlots.${breakpoint.id}`]: dateKey } },
        );

        console.log(
          `[Schedule] Đã gửi ${breakpoint.id} (embed /market: ${initialState ? 'có' : 'không'}, ${countMarketSubmissions(snapshot)} submit) vào #${channel.name} (${guild.id}).`,
        );

        if (snapshot && initialState) {
          attachMarketCollector(sentMessage, snapshot, initialState);
        }
      } catch (error) {
        console.error(
          `[Schedule] Không thể gửi thông báo ${breakpoint.id} cho server ${config.guildId}:`,
          error.message,
        );
      }
    }),
  );
}

async function tryMarketSnapshot(breakpoint, allowPartial = false) {
  try {
    const snapshot = await marketService.getMarket({ forceRefresh: true });
    const submissions = countMarketSubmissions(snapshot);

    if (submissions < MIN_MARKET_SUBMISSIONS && !allowPartial) {
      console.log(
        `[Schedule] ${breakpoint.id}: mới có ${submissions}/${MIN_MARKET_SUBMISSIONS} submit, sẽ thử lại sau 5 phút.`,
      );
      return null;
    }

    return {
      snapshot,
      initialState: MarketView.render(snapshot, snapshot.crops[0].id),
    };
  } catch (error) {
    if (error?.status === 403) {
      console.warn(
        `[Schedule] ${breakpoint.id}: Gameta trả HTTP 403 (yêu cầu xác thực trình duyệt), gửi kèm nút mở web.`,
      );
      return {
        snapshot: null,
        initialState: { message: { components: [MarketView.buildWebLinkRow()] } },
      };
    }

    console.warn(
      `[Schedule] ${breakpoint.id}: chưa lấy được dữ liệu Chợ Xanh (${error.message}), sẽ thử lại sau 5 phút.`,
    );
    return null;
  }
}

export async function broadcastScheduleMessage(
  client,
  breakpoint,
  dateKey = formatDateKey(),
  { retryIntervalMs = MARKET_RETRY_INTERVAL_MS, maxAttempts = MAX_MARKET_WAIT_ATTEMPTS } = {},
) {
  const pendingCount = await GuildConfig.countDocuments({
    scheduleChannelId: { $ne: null },
    [`lastSentSlots.${breakpoint.id}`]: { $ne: dateKey },
  });
  if (!pendingCount) return;

  if (!breakpoint.includeMarket) {
    await sendToRegisteredGuilds(client, breakpoint, dateKey, null, null);
    return;
  }

  clearRetryTimer(breakpoint.id);

  const immediate = await tryMarketSnapshot(breakpoint, false);
  if (immediate) {
    await sendToRegisteredGuilds(client, breakpoint, dateKey, immediate.snapshot, immediate.initialState);
    return;
  }

  let attempt = 1;
  const timer = setInterval(async () => {
    attempt += 1;
    const isFinalAttempt = attempt >= maxAttempts;
    const result = await tryMarketSnapshot(breakpoint, isFinalAttempt);

    if (result) {
      clearRetryTimer(breakpoint.id);
      await sendToRegisteredGuilds(client, breakpoint, dateKey, result.snapshot, result.initialState);
      return;
    }

    if (isFinalAttempt) {
      clearRetryTimer(breakpoint.id);
      await sendToRegisteredGuilds(client, breakpoint, dateKey, null, null);
    }
  }, retryIntervalMs);

  timer.unref?.();
  activeRetryTimers.set(breakpoint.id, timer);
}

export function startScheduleNotifier(client) {
  const jobs = SCHEDULE_BREAKPOINTS.map(
    (breakpoint) =>
      new CronJob(
        breakpoint.cronExpression,
        () => {
          void broadcastScheduleMessage(client, breakpoint);
        },
        null,
        true,
        BOT_CONFIG.DEFAULT_TIMEZONE,
      ),
  );

  console.log('[Schedule] Đã bật CronJob (Asia/Bangkok): 05:00, 11:00, 19:00.');
  return jobs;
}
