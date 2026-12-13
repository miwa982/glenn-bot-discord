import { MessageFlags } from 'discord.js';

export const BOT_CONFIG = Object.freeze({
  NAME: 'Glenn',
  DEFAULT_TIMEZONE: 'Asia/Bangkok',
  EMBED_COLOR: 0xc6b524,
  REST_TIMEOUT_MS: 20_000,
  COLLECTOR_TIMEOUT_MS: 15 * 60_000,
  MONGO_KEEP_ALIVE_MS: 300_000,
});

export const DISCORD_FLAGS = Object.freeze({
  EPHEMERAL: MessageFlags.Ephemeral,
});

export const ENV_CONFIG = Object.freeze({
  REQUIRED_KEYS: ['TOKEN', 'CLIENT_ID', 'DB_URL'],
  PLACEHOLDER_MARKERS: ['****', 'your_discord_bot_token', 'your_client_id', 'your_username', 'your_cluster'],
});
