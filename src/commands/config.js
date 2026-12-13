import {
  ChannelType,
  EmbedBuilder,
  InteractionContextType,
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
  { name: '🐿️ Kênh nhận thông báo reset & đổi giá', value: 'schedule' },
];

const SUPPORTED_CHANNELS = [
  ChannelType.GuildText,
  ChannelType.GuildAnnouncement,
  ChannelType.PublicThread,
  ChannelType.PrivateThread,
];

async function describeChannel(guild, me, label, channelId) {
  if (!channelId) {
    return `${label}: *Chưa đăng ký*`;
  }

  const channel = await guild.channels.fetch(channelId).catch(() => null);
  if (!channel) {
    return `${label}: <#${channelId}> — ❌ *Không tìm thấy kênh/thread hoặc bot không có quyền xem*`;
  }

  const permCheck = checkBotChannelPermissions(channel, me);
  const status = permCheck.ok
    ? '✅ Sẵn sàng'
    : `⚠️ Thiếu quyền: \`${permCheck.missing.join(', ')}\``;
  return `${label}: <#${channelId}> (${status})`;
}

export default {
  data: new SlashCommandBuilder()
    .setName('glenn-config')
    .setDescription('Đăng ký channel/thread và cấp quyền hoạt động cho Glenn')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setContexts(InteractionContextType.Guild)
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
    if (!interaction.guildId) {
      await interaction.reply({
        content: 'Lệnh này chỉ dùng được trong server Discord.',
        flags: DISCORD_FLAGS.EPHEMERAL,
      });
      return;
    }

    const guild =
      interaction.guild ??
      (await interaction.client.guilds.fetch(interaction.guildId).catch(() => null));
    if (!guild) {
      await interaction.reply({
        content:
          'Glenn chưa có mặt trong server này (có thể bạn đang dùng bot qua User Install). Hãy mời bot vào server với **Guild Install** (`scope=bot applications.commands`) trước nhé!',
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
      const me = guild.members.me ?? (await guild.members.fetchMe());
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
    const me = guild.members.me ?? (await guild.members.fetchMe());
    const [marketLine, scheduleLine] = await Promise.all([
      describeChannel(guild, me, '🌿 Kênh `/market`', config?.marketChannelId),
      describeChannel(guild, me, '⏰ Kênh thông báo lịch', config?.scheduleChannelId),
    ]);

    const embed = new EmbedBuilder()
      .setColor(BOT_CONFIG.EMBED_COLOR)
      .setTitle(`🐿️ Cấu hình kênh của ${BOT_CONFIG.NAME}`)
      .setDescription(
        [
          marketLine,
          scheduleLine,
          '',
          '*Mẹo: Dùng `/glenn-config set-channel` để chọn channel hoặc thread cho Glenn hoạt động.*',
        ].join('\n'),
      );

    await interaction.reply({ embeds: [embed], flags: DISCORD_FLAGS.EPHEMERAL });
  },
};
