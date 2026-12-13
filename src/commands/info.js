import { SlashCommandBuilder } from 'discord.js';
import { BOT_CONFIG, DISCORD_FLAGS } from '../constants/bot.js';
import cropCatalogService from '../features/market/cropCatalogService.js';
import { CropInfoView, INFO_CROP_SELECT_ID } from '../components/Market/cropInfoEmbed.js';

export default {
  data: new SlashCommandBuilder()
    .setName('info')
    .setDescription('View Petit Planet crop information and prices')
    .addSubcommand((sub) =>
      sub
        .setName('crops-price')
        .setDescription('View sell price, market range, and variants for a crop')
        .addIntegerOption((opt) =>
          opt
            .setName('price')
            .setDescription('Price value to highlight matching variants')
            .setMinValue(1)
            .setRequired(false),
        )
        .addStringOption((opt) =>
          opt
            .setName('crop')
            .setDescription('Crop name to inspect')
            .setAutocomplete(true)
            .setRequired(false),
        ),
    ),

  autocomplete: async ({ interaction }) => {
    const focused = interaction.options.getFocused(true);
    if (focused.name !== 'crop') return;

    const query = focused.value.trim().toLowerCase();
    const crops = cropCatalogService.getAllCrops();
    const choices = crops
      .filter(
        (crop) =>
          !query ||
          crop.name.toLowerCase().includes(query) ||
          (crop.slug && crop.slug.toLowerCase().includes(query)),
      )
      .slice(0, 25)
      .map((crop) => ({ name: crop.name, value: crop._id }));

    await interaction.respond(choices);
  },

  run: async ({ interaction }) => {
    const subcommand = interaction.options.getSubcommand();
    if (subcommand !== 'crops-price') return;

    await interaction.deferReply();

    let crops = cropCatalogService.getAllCrops();
    const needsSync =
      !crops.length ||
      crops.some((crop) => crop.slug && (!Array.isArray(crop.variants) || !crop.variants.length));

    if (needsSync) {
      await cropCatalogService.ensureCatalogReady().catch(() => {});
      crops = cropCatalogService.getAllCrops();
    }

    if (!crops.length) {
      await interaction.editReply({
        content: 'Chưa có dữ liệu nông sản trong MongoDB. Vui lòng thử lại sau.',
      });
      return;
    }

    const filterPrice = interaction.options.getInteger('price');
    const cropOption = interaction.options.getString('crop');
    let selectedKey = crops[0]._id;

    if (cropOption) {
      const normalized = cropOption.trim().toLowerCase();
      const matched = crops.find(
        (c) =>
          c._id === cropOption ||
          c.slug === normalized ||
          c.name.toLowerCase() === normalized ||
          c.name.toLowerCase().includes(normalized),
      );
      if (matched) selectedKey = matched._id;
    }

    const rendered = CropInfoView.render(crops, selectedKey, filterPrice);
    const message = await interaction.editReply(rendered.message);

    const collector = message.createMessageComponentCollector({
      time: BOT_CONFIG.COLLECTOR_TIMEOUT_MS,
    });

    collector.on('collect', async (component) => {
      if (component.customId !== INFO_CROP_SELECT_ID) return;
      try {
        const nextRendered = CropInfoView.render(crops, component.values[0], filterPrice);
        await component.update(nextRendered.message);
      } catch (error) {
        console.error('Lỗi chuyển đổi nông sản /info:', error.message);
        await component
          .reply({ content: 'Không thể cập nhật thông tin nông sản.', flags: DISCORD_FLAGS.EPHEMERAL })
          .catch(() => {});
      }
    });

    collector.on('end', () => message.edit({ components: [] }).catch(() => {}));
  },
};
