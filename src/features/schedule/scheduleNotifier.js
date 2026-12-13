import { SCHEDULE_BREAKPOINTS } from '../../constants/schedule.js';
import GuildConfig from '../../db/GuildConfig/guildConfigSchema.js';
import { resolveRegisteredChannel } from '../../utils/guildConfig.js';
import { VietnamScheduler } from '../../utils/scheduler.js';
import { getVietnamTimeParts } from '../../utils/time.js';
import marketService from '../market/marketService.js';
import { MarketView } from '../../components/Market/marketEmbed.js';
import { attachMarketCollector } from '../../commands/market.js';

function formatDateKey(nowMs = Date.now()) {
  const parts = getVietnamTimeParts(nowMs);
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
}

export async function broadcastScheduleMessage(client, breakpoint, dateKey = formatDateKey()) {
  const configs = await GuildConfig.find({
    scheduleChannelId: { $ne: null },
    [`lastSentSlots.${breakpoint.id}`]: { $ne: dateKey },
  }).lean();

  if (!configs.length) return;

  let snapshot = null;
  let initialState = null;
  if (breakpoint.includeMarket) {
    try {
      snapshot = await marketService.getMarket({ forceRefresh: true });
      initialState = MarketView.render(snapshot, snapshot.crops[0].id);
    } catch (error) {
      console.warn(`[Schedule] Không thể tải bảng giá Chợ Xanh cho ${breakpoint.id}:`, error.message);
    }
  }

  await Promise.allSettled(
    configs.map(async (config) => {
      try {
        const claimed = await GuildConfig.findOneAndUpdate(
          {
            guildId: config.guildId,
            [`lastSentSlots.${breakpoint.id}`]: { $ne: dateKey },
          },
          { $set: { [`lastSentSlots.${breakpoint.id}`]: dateKey } },
        ).lean();

        if (!claimed) return;

        const guild =
          client.guilds.cache.get(config.guildId) ??
          (await client.guilds.fetch(config.guildId).catch(() => null));
        if (!guild) return;

        const channel = await resolveRegisteredChannel(guild, 'schedule');
        if (!channel) return;

        const payload = {
          content: breakpoint.message,
          allowedMentions: { parse: ['everyone'] },
          ...(initialState ? initialState.message : {}),
        };

        const sentMessage = await channel.send(payload);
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

export function startScheduleNotifier(client) {
  const scheduler = new VietnamScheduler({
    jobs: SCHEDULE_BREAKPOINTS.map((breakpoint) => ({
      id: breakpoint.id,
      hour: breakpoint.hour,
      minute: breakpoint.minute,
      run: ({ dateKey }) => broadcastScheduleMessage(client, breakpoint, dateKey),
    })),
  });

  scheduler.start();
  console.log('[Schedule] Đã bật lịch nhắc mốc thời gian (GMT+7): 03:00, 11:00, 19:00.');
  return scheduler;
}
