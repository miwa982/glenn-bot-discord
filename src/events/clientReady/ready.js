import { REST, Routes } from 'discord.js';
import { BOT_CONFIG } from '../../constants/bot.js';
import { startScheduleNotifier } from '../../features/schedule/scheduleNotifier.js';

export default async function ready(client, readyClient) {
  const targetClient = readyClient ?? client;
  console.log(`${BOT_CONFIG.NAME} đã đăng nhập: ${targetClient.user.tag}`);

  const clientId = targetClient.application?.id || process.env.CLIENT_ID;
  const commandsPayload = [...client.commands.values()].map((command) => command.data.toJSON());

  try {
    const rest = new REST({ timeout: BOT_CONFIG.REST_TIMEOUT_MS }).setToken(process.env.TOKEN);
    await rest.put(Routes.applicationCommands(clientId), { body: commandsPayload });
    console.log(`[Commands] Đã đăng ký ${commandsPayload.length} slash command(s) toàn cục.`);
  } catch (error) {
    console.error('[Commands] Không thể đăng ký slash commands:', error.message);
  }

  startScheduleNotifier(targetClient);
}
