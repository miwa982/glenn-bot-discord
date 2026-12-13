import { DISCORD_FLAGS } from '../../constants/bot.js';

export default async function handleCommands(client, interaction) {
  if (interaction.isAutocomplete()) {
    const command = client.commands.get(interaction.commandName);
    if (typeof command?.autocomplete !== 'function') return;
    await command.autocomplete({ interaction, client }).catch(() => {});
    return;
  }

  if (!interaction.isChatInputCommand()) return;

  const command = client.commands.get(interaction.commandName);
  if (!command) return;

  try {
    await command.run({ interaction, client });
  } catch (error) {
    console.error(`[Commands] Lỗi khi chạy /${interaction.commandName}:`, error);
    const content = 'Đã xảy ra lỗi khi thực thi lệnh. Vui lòng thử lại sau.';
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply({ content }).catch(() => {});
    } else {
      await interaction.reply({ content, flags: DISCORD_FLAGS.EPHEMERAL }).catch(() => {});
    }
  }
}
