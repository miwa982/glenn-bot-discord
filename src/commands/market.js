import { SlashCommandBuilder } from 'discord.js';
import { BOT_CONFIG, DISCORD_FLAGS } from '../constants/bot.js';
import { MARKET_CUSTOM_IDS, MARKET_MESSAGES } from '../constants/market.js';
import marketService from '../features/market/marketService.js';
import { MarketView } from '../components/Market/marketEmbed.js';
import GuildConfig from '../db/GuildConfig/guildConfigSchema.js';

/**
 * Attaches interactive crop-select, pagination, refresh, and mobile copy collectors to a market message.
 */
export function attachMarketCollector(message, initialSnapshot, initialState) {
  let snapshot = initialSnapshot;
  let state = initialState;

  const collector = message.createMessageComponentCollector({
    time: BOT_CONFIG.COLLECTOR_TIMEOUT_MS,
  });

  collector.on('collect', async (component) => {
    try {
      if (component.customId === MARKET_CUSTOM_IDS.REFRESH) {
        await component.deferUpdate();
        try {
          snapshot = await marketService.getMarket({ forceRefresh: true });
          state = MarketView.render(snapshot, state.cropId, state.page, { showAll: state.showAll });
          await component.editReply(state.message);
        } catch (refreshError) {
          console.error('Lỗi làm mới chợ:', refreshError.message);
          const fallback = MarketView.buildFallbackMessage({
            isBlocked: refreshError?.status === 403,
          });
          await component
            .followUp({ ...fallback, flags: DISCORD_FLAGS.EPHEMERAL })
            .catch(() => {});
        }
        return;
      }

      if (!marketService.isSnapshotUsable(snapshot.fetchedAt)) {
        await component.reply({
          content: MARKET_MESSAGES.EXPIRED_SNAPSHOT,
          flags: DISCORD_FLAGS.EPHEMERAL,
        });
        return;
      }

      if (component.customId === MARKET_CUSTOM_IDS.TOGGLE_ALL) {
        state = MarketView.render(snapshot, state.cropId, 0, { showAll: !state.showAll });
        await component.update(state.message);
        return;
      }

      const isSelect = component.customId === MARKET_CUSTOM_IDS.CROP_SELECT;
      const selectedCropId = isSelect ? Number(component.values[0]) : state.cropId;
      const showAll = isSelect ? false : state.showAll;
      const nextPage = isSelect
        ? 0
        : state.page + (component.customId === MARKET_CUSTOM_IDS.NEXT_PAGE ? 1 : -1);

      state = MarketView.render(snapshot, selectedCropId, nextPage, { showAll });
      await component.update(state.message);
    } catch (error) {
      console.error('Lỗi thao tác chợ:', error.message);
    }
  });

  collector.on('end', () => message.edit({ components: [] }).catch(() => {}));
}

export default {
  data: new SlashCommandBuilder()
    .setName(MARKET_MESSAGES.COMMAND_NAME)
    .setDescription(MARKET_MESSAGES.COMMAND_DESCRIPTION),

  run: async ({ interaction }) => {
    try {
      if (interaction.guildId) {
        const guildConfig = await GuildConfig.findOne({ guildId: interaction.guildId }).lean();
        const registeredId = guildConfig?.marketChannelId;
        const isAllowed =
          !registeredId ||
          interaction.channelId === registeredId ||
          interaction.channel?.parentId === registeredId;

        if (!isAllowed) {
          await interaction.reply({
            content: `🐿️ *Chíp!* Kênh này chưa được cấp quyền dùng \`/market\` nè! Hãy qua <#${registeredId}> hoặc nhờ quản trị viên dùng \`/glenn-config set-channel\` nha~`,
            flags: DISCORD_FLAGS.EPHEMERAL,
          });
          return;
        }
      }

      await interaction.deferReply();
      const snapshot = await marketService.getMarket();
      const state = MarketView.render(snapshot, snapshot.crops[0].id);
      const message = await interaction.editReply(state.message);
      attachMarketCollector(message, snapshot, state);
    } catch (error) {
      console.error('Không thể tải chợ:', error.message);
      const fallback = MarketView.buildFallbackMessage({ isBlocked: error?.status === 403 });
      if (interaction.deferred) {
        await interaction.editReply(fallback);
      } else {
        await interaction.reply({ ...fallback, flags: DISCORD_FLAGS.EPHEMERAL });
      }
    }
  },
};
