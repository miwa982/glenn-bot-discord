import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  SlashCommandBuilder,
} from 'discord.js';
import { BOT_CONFIG } from '../constants/bot.js';
import {
  formatDurationDaysHours,
  formatDurationHMS,
  formatResetTimestamp,
  getNextDailyReset,
  getNextMarketCycleReset,
  getNextMarketReset,
} from '../utils/time.js';

const TIMELINE_REFRESH_ID = 'timeline:refresh';

export function buildTimelineMessage(nowMs = Date.now()) {
  const nextDaily = getNextDailyReset(nowMs);
  const nextMarket = getNextMarketReset(nowMs);
  const nextCycle = getNextMarketCycleReset(nowMs);

  const dailyUnix = Math.floor(nextDaily.getTime() / 1000);
  const marketUnix = Math.floor(nextMarket.getTime() / 1000);
  const cycleUnix = Math.floor(nextCycle.getTime() / 1000);

  const dailyRemaining = formatDurationHMS(nextDaily.getTime() - nowMs);
  const marketRemaining = formatDurationHMS(nextMarket.getTime() - nowMs);
  const cycleRemaining = formatDurationDaysHours(nextCycle.getTime() - nowMs);

  const embed = new EmbedBuilder()
    .setColor(BOT_CONFIG.EMBED_COLOR)
    .setTitle('🐿️ Thời gian đếm ngược các mốc Reset')
    .addFields(
      {
        name: '🕒 Đến lúc đổi ngày',
        value: `**${dailyRemaining}** (<t:${dailyUnix}:R>)\nMỗi ngày vào 05:00`,
        inline: true,
      },
      {
        name: '🧺 Đến lúc cập nhật giá thu mua ở Chợ Xanh',
        value: `**${marketRemaining}** (<t:${marketUnix}:R>)\n11:00 và 19:00 hằng ngày`,
        inline: true,
      },
      {
        name: '🔄 Vòng Chợ Xanh tiếp theo (3 nông sản mới)',
        value: `**${cycleRemaining}** (<t:${cycleUnix}:R>)\nMỗi Chủ Nhật vào 05:00 (${formatResetTimestamp(nextCycle)})`,
        inline: false,
      },
    )
    .setFooter({ text: 'Đếm ngược tự động cập nhật theo thời gian thực' })
    .setTimestamp(nowMs);

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(TIMELINE_REFRESH_ID)
      .setLabel('🔄 Làm mới')
      .setStyle(ButtonStyle.Secondary),
  );

  return { embeds: [embed], components: [row] };
}

export default {
  data: new SlashCommandBuilder()
    .setName('timeline')
    .setDescription('Xem thời gian thực còn lại trước khi đổi ngày và cập nhật giá Chợ Xanh'),

  run: async ({ interaction }) => {
    const response = await interaction.reply({
      ...buildTimelineMessage(),
      withResponse: true,
    });

    const message = response.resource?.message ?? (await interaction.fetchReply());
    const collector = message.createMessageComponentCollector({
      time: BOT_CONFIG.COLLECTOR_TIMEOUT_MS,
    });

    collector.on('collect', async (component) => {
      if (component.customId !== TIMELINE_REFRESH_ID) return;
      await component.update(buildTimelineMessage()).catch(() => {});
    });

    collector.on('end', () => message.edit({ components: [] }).catch(() => {}));
  },
};
