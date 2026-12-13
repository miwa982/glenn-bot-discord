import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  SlashCommandBuilder,
} from 'discord.js';
import { BOT_CONFIG } from '../constants/bot.js';
import {
  formatDurationHMS,
  getNextDailyReset,
  getNextMarketReset,
} from '../utils/time.js';

const TIMELINE_REFRESH_ID = 'timeline:refresh';

export function buildTimelineMessage(nowMs = Date.now()) {
  const nextDaily = getNextDailyReset(nowMs);
  const nextMarket = getNextMarketReset(nowMs);

  const dailyUnix = Math.floor(nextDaily.getTime() / 1000);
  const marketUnix = Math.floor(nextMarket.getTime() / 1000);

  const dailyRemaining = formatDurationHMS(nextDaily.getTime() - nowMs);
  const marketRemaining = formatDurationHMS(nextMarket.getTime() - nowMs);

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
