import { Collection } from 'discord.js';
import path, { dirname } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import getAllFiles from '../utils/getAllFiles.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export default async function commandHandler(client) {
  client.commands = new Collection();
  const commandsDir = path.join(__dirname, '..', 'commands');
  const commandFiles = getAllFiles(commandsDir).sort((a, b) => a.localeCompare(b));

  for (const commandFile of commandFiles) {
    const fileUrl = pathToFileURL(commandFile).href;
    const module = await import(fileUrl);
    const command = module.default;

    if (!command?.data?.name || typeof command.run !== 'function') {
      console.warn(`⚠️ Command module không hợp lệ: ${commandFile}`);
      continue;
    }

    client.commands.set(command.data.name, command);
  }
}
