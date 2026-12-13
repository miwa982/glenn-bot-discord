export default async function registerCommands(client, readyClient) {
  const targetClient = readyClient ?? client;
  const commandsPayload = [...client.commands.values()].map((command) => command.data.toJSON());

  try {
    await targetClient.application.commands.set(commandsPayload);
    console.log(`[Commands] Đã đăng ký ${commandsPayload.length} slash command(s) toàn cục.`);
  } catch (error) {
    console.error('[Commands] Không thể đăng ký slash commands:', error.message);
  }
}
