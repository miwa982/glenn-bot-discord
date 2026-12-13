import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { BOT_CONFIG, DISCORD_FLAGS } from '../constants/bot.js';

export default {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Xem hướng dẫn sử dụng các lệnh và lịch thông báo của Glenn'),

  run: async ({ interaction }) => {
    const embed = new EmbedBuilder()
      .setColor(BOT_CONFIG.EMBED_COLOR)
      .setTitle(`🐿️ Hướng dẫn sử dụng ${BOT_CONFIG.NAME} Bot`)
      .setDescription(
        '*Chíp chíp!* Mình là Glenn — chú sóc con canh giá Chợ Xanh và nhắc giờ reset cho cả nhà đây! 🌰✨',
      )
      .addFields(
        {
          name: '🌿 Chợ Xanh Petit Planet (`/market`)',
          value: [
            '`/market` → Xem giá thu mua nông sản cao nhất hiện tại trên máy chủ **Châu Á** kèm **Mã Trời Sao**.',
            '• **So sánh giá & %:** Hiển thị giá bán gốc, khoảng giá dao động, `%` tăng/giảm và kỷ lục (`Xu`).',
            '• **Xem mã gọn gàng:** Mặc định hiện 10 mã đầu (3 mã/trang); bấm **`📋 Lấy tất cả`** để xem toàn bộ danh sách.',
            '• **Kỷ lục bot:** Lưu giá cao nhất kèm mốc reset gần nhất (`11:00` hoặc `19:00`).',
          ].join('\n'),
          inline: false,
        },
        {
          name: '📖 Giá bán & Biến thể (`/info crops-price`)',
          value: [
            '`/info crops-price [price] [crop]` → Xem giá bán thường, khoảng giá chợ và bảng biến thể đầy đủ của từng nông sản (có menu chuyển đổi nhanh).',
          ].join('\n'),
          inline: false,
        },
        {
          name: '🕒 Đếm ngược thời gian (`/timeline`)',
          value: [
            '`/timeline` → Xem thời gian thực còn lại đến mốc **đổi ngày (05:00)** và **cập nhật giá Chợ Xanh (11:00 & 19:00)**.',
          ].join('\n'),
          inline: false,
        },
        {
          name: '⏰ Lịch thông báo tự động',
          value: [
            '• **05:00 sáng**: Reset nhiệm vụ ngày, hoạt động thường nhật, tiệm Glenn & **Loomix (24h)**.',
            '• **11:00 trưa**: **Chợ Xanh** đổi giá — bot tự gửi bảng giá tương tác.',
            '• **19:00 tối**: **Chợ Xanh** đổi giá đợt tối — bot tự gửi bảng giá tương tác.',
          ].join('\n'),
          inline: false,
        },
        {
          name: '⚙️ Cấu hình kênh & thread (`/glenn-config`) — *Admin*',
          value: [
            '`/glenn-config set-channel` → Đăng ký channel hoặc thread cho `/market` và lịch thông báo.',
            '`/glenn-config view` → Kiểm tra kênh/thread đã đăng ký và quyền hoạt động của bot.',
            '`/glenn-config reset` → Gỡ giới hạn/đăng ký kênh đã cài.',
          ].join('\n'),
          inline: false,
        },
      )
      .setFooter({ text: 'Glenn Discord Bot • Dữ liệu Chợ Xanh từ Gameta' });

    await interaction.reply({ embeds: [embed], flags: DISCORD_FLAGS.EPHEMERAL });
  },
};
