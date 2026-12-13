import {
  ChannelType,
  EmbedBuilder,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import { BOT_CONFIG, DISCORD_FLAGS } from '../constants/bot.js';
import {
  checkBotChannelPermissions,
  getGuildConfig,
  resetGuildChannel,
  setGuildChannel,
} from '../utils/guildConfig.js';

const CHANNEL_TYPE_CHOICES = [
  { name: '🌟 Tất cả tính năng (Chợ xanh & Lịch thông báo)', value: 'all' },
  { name: '🌿 Kênh dùng lệnh /market', value: 'market' },
  { name: '🐿️ Kênh nhận thông báo reset & đổi giá (GMT+7)', value: 'schedule' },
];

const SUPPORTED_CHANNELS = [
  ChannelType.GuildText,
  ChannelType.GuildAnnouncement,
  ChannelType.PublicThread,
  ChannelType.PrivateThread,
];

function formatChannelLine(label, channelId) {
  return `${label}: ${channelId ? `<#${channelId}>` : '*Chưa đăng ký (hoạt động tự do)*'}`;
}

export default {
  data: new SlashCommandBuilder()
    .setName('config')
    .setDescription('Đăng ký channel/thread và cấp quyền hoạt động cho Glenn')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((sub) =>
      sub
        .setName('set-channel')
        .setDescription('Đăng ký channel hoặc thread cho bot hoạt động')
        .addStringOption((opt) =>
          opt
            .setName('type')
            .setDescription('Loại tính năng cần đăng ký')
            .setRequired(true)
            .addChoices(...CHANNEL_TYPE_CHOICES),
        )
        .addChannelOption((opt) =>
          opt
            .setName('channel')
            .setDescription('Channel hoặc Thread muốn cấp quyền cho bot')
            .setRequired(true)
            .addChannelTypes(...SUPPORTED_CHANNELS),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('view')
        .setDescription('Xem cấu hình channel/thread hiện tại của server'),
    )
    .addSubcommand((sub) =>
      sub
        .setName('reset')
        .setDescription('Hủy đăng ký channel/thread của bot')
        .addStringOption((opt) =>
          opt
            .setName('type')
            .setDescription('Loại tính năng muốn đặt lại')
            .setRequired(true)
            .addChoices(...CHANNEL_TYPE_CHOICES),
        ),
    ),

  run: async ({ interaction }) => {
    if (!interaction.guild) {
      await interaction.reply({
        content: 'Lệnh này chỉ dùng được trong server Discord.',
        flags: DISCORD_FLAGS.EPHEMERAL,
      });
      return;
    }

    const subcommand = interaction.options.getSubcommand();

    if (subcommand === 'set-channel') {
      const type = interaction.options.getString('type', true);
      const targetChannel = interaction.options.getChannel('channel', true);
      if (targetChannel.isThread?.() && !targetChannel.joined) {
        await targetChannel.join().catch(() => {});
      }
      const me = interaction.guild.members.me ?? (await interaction.guild.members.fetchMe());
      const permCheck = checkBotChannelPermissions(targetChannel, me);

      await setGuildChannel(interaction.guildId, type, targetChannel.id);

      const warning = permCheck.ok
        ? ''
        : `\n⚠️ Lưu ý: Glenn đang thiếu quyền \`${permCheck.missing.join(', ')}\` trong <#${targetChannel.id}>, nhớ cấp đủ quyền để bot gửi tin nhắn nhé!`;

      await interaction.reply({
        content: `🐿️ *Chíp chíp!* Đã đăng ký <#${targetChannel.id}> cho mục **${type}** thành công rồi nè!${warning}`,
        flags: DISCORD_FLAGS.EPHEMERAL,
      });
      return;
    }

    if (subcommand === 'reset') {
      const type = interaction.options.getString('type', true);
      await resetGuildChannel(interaction.guildId, type);

      await interaction.reply({
        content: `🧹 Đã gỡ đăng ký kênh cho mục **${type}**!`,
        flags: DISCORD_FLAGS.EPHEMERAL,
      });
      return;
    }

    const config = await getGuildConfig(interaction.guildId);
    const embed = new EmbedBuilder()
      .setColor(BOT_CONFIG.EMBED_COLOR)
      .setTitle(`🐿️ Cấu hình kênh của ${BOT_CONFIG.NAME}`)
      .setDescription(
        [
          formatChannelLine('🌿 Kênh `/market`', config?.marketChannelId),
          formatChannelLine('⏰ Kênh thông báo lịch (GMT+7)', config?.scheduleChannelId),
          '',
          '*Mẹo: Dùng `/config set-channel` để chọn channel hoặc thread cho Glenn hoạt động.* ',
        ].join('\n'),
      );

    await interaction.reply({ embeds: [embed], flags: DISCORD_FLAGS.EPHEMERAL });
  },
};
