import { BOT_CONFIG } from '../../constants/bot.js';

export default function consoleLog(client, readyClient) {
  const user = (readyClient ?? client).user;
  console.log(`${BOT_CONFIG.NAME} đã đăng nhập: ${user.tag}`);
}
