import { config } from 'dotenv';
import { Client, GatewayIntentBits } from 'discord.js';
import mongoose from 'mongoose';
import { BOT_CONFIG } from './constants/bot.js';
import marketService from './features/market/marketService.js';
import commandHandler from './handlers/commandHandler.js';
import eventHandler from './handlers/eventHandler.js';
import { logStartupError, validateEnv } from './utils/env.js';

config();

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
  rest: { timeout: BOT_CONFIG.REST_TIMEOUT_MS },
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});

try {
  validateEnv();
  await commandHandler(client);
  eventHandler(client);

  mongoose.set('strictQuery', false);
  await mongoose.connect(process.env.DB_URL, {
    keepAliveInitialDelay: BOT_CONFIG.MONGO_KEEP_ALIVE_MS,
  });
  console.log('Đã kết nối MongoDB.');

  await marketService.initializeRecords();
  await client.login(process.env.TOKEN);
} catch (error) {
  logStartupError(error);
  client.destroy();
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
}
