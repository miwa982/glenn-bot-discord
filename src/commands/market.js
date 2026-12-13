import { SlashCommandBuilder } from 'discord.js';
import { BOT_CONFIG, DISCORD_FLAGS } from '../constants/bot.js';
import { MARKET_CUSTOM_IDS, MARKET_MESSAGES } from '../constants/market.js';
import marketService from '../features/market/marketService.js';
import { MarketView } from '../components/Market/marketEmbed.js';

export default {
  data: new SlashCommandBuilder()
    .setName(MARKET_MESSAGES.COMMAND_NAME)
    .setDescription(MARKET_MESSAGES.COMMAND_DESCRIPTION),

  run: async ({ interaction }) => {
    try {
      await interaction.deferReply();
      const snapshot = await marketService.getMarket();
      let state = MarketView.render(snapshot, snapshot.crops[0].id);
      const message = await interaction.editReply(state.message);

      const collector = message.createMessageComponentCollector({
        time: BOT_CONFIG.COLLECTOR_TIMEOUT_MS,
      });

      collector.on('collect', async (component) => {
        try {
          if (component.customId.startsWith(MARKET_CUSTOM_IDS.CODE_PREFIX)) {
            const code = component.customId.slice(MARKET_CUSTOM_IDS.CODE_PREFIX.length);
            await component.reply({
              content: `\`\`\`\n${code}\n\`\`\``,
              flags: DISCORD_FLAGS.EPHEMERAL,
            });
            return;
          }

          if (!marketService.isSnapshotUsable(snapshot.fetchedAt)) {
            await component.reply({
              content: MARKET_MESSAGES.EXPIRED_SNAPSHOT,
              flags: DISCORD_FLAGS.EPHEMERAL,
            });
            return;
          }

          const selectedCropId =
            component.customId === MARKET_CUSTOM_IDS.CROP_SELECT
              ? Number(component.values[0])
              : state.cropId;
          const nextPage =
            component.customId === MARKET_CUSTOM_IDS.CROP_SELECT
              ? 0
              : state.page + (component.customId === MARKET_CUSTOM_IDS.NEXT_PAGE ? 1 : -1);

          state = MarketView.render(snapshot, selectedCropId, nextPage);
          await component.update(state.message);
        } catch (error) {
          console.error('Lỗi thao tác chợ:', error.message);
        }
      });

      collector.on('end', () => message.edit({ components: [] }).catch(() => {}));
    } catch (error) {
      console.error('Không thể tải chợ:', error.message);
      const content = MARKET_MESSAGES.LOAD_ERROR;
      if (interaction.deferred) {
        await interaction.editReply({ content });
      } else {
        await interaction.reply({ content, flags: DISCORD_FLAGS.EPHEMERAL });
      }
    }
  },
};
