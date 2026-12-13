import { PermissionFlagsBits } from 'discord.js';
import GuildConfig from '../db/GuildConfig/guildConfigSchema.js';

export async function getGuildConfig(guildId) {
  if (!guildId) return null;
  let config = await GuildConfig.findOne({ guildId }).lean();
  if (!config) {
    config = (await GuildConfig.create({ guildId })).toObject();
  }
  return config;
}

export async function setGuildChannel(guildId, channelType, channelId) {
  if (!guildId) return null;

  const update = {};
  if (channelType === 'all' || channelType === 'market') {
    update.marketChannelId = channelId;
  }
  if (channelType === 'all' || channelType === 'schedule') {
    update.scheduleChannelId = channelId;
  }

  return GuildConfig.findOneAndUpdate(
    { guildId },
    { $set: update },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  ).lean();
}

export async function resetGuildChannel(guildId, channelType = 'all') {
  if (!guildId) return null;

  const update = {};
  if (channelType === 'all' || channelType === 'market') {
    update.marketChannelId = null;
  }
  if (channelType === 'all' || channelType === 'schedule') {
    update.scheduleChannelId = null;
  }

  return GuildConfig.findOneAndUpdate({ guildId }, { $set: update }, { new: true }).lean();
}

export function checkBotChannelPermissions(channel, me) {
  if (!channel || !me) return { ok: false, missing: ['ViewChannel'] };

  const perms = channel.permissionsFor(me);
  if (!perms) return { ok: false, missing: ['ViewChannel'] };

  const required = [
    PermissionFlagsBits.ViewChannel,
    channel.isThread?.() ? PermissionFlagsBits.SendMessagesInThreads : PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.EmbedLinks,
  ];

  const missing = [];
  if (!perms.has(PermissionFlagsBits.ViewChannel)) missing.push('ViewChannel');
  if (!perms.has(required[1])) {
    missing.push(channel.isThread?.() ? 'SendMessagesInThreads' : 'SendMessages');
  }
  if (!perms.has(PermissionFlagsBits.EmbedLinks)) missing.push('EmbedLinks');

  return { ok: missing.length === 0, missing };
}

export async function resolveRegisteredChannel(guild, channelType = 'schedule') {
  if (!guild) return null;
  const config = await GuildConfig.findOne({ guildId: guild.id }).lean();
  const channelId =
    channelType === 'market' ? config?.marketChannelId : config?.scheduleChannelId;

  if (!channelId) return null;

  const channel = await guild.channels.fetch(channelId).catch(() => null);
  if (!channel || !channel.isTextBased?.()) return null;

  if (channel.isThread?.()) {
    if (channel.archived) {
      await channel.setArchived(false).catch(() => {});
    }
    if (!channel.joined) {
      await channel.join().catch(() => {});
    }
  }

  const me = guild.members.me ?? (await guild.members.fetchMe().catch(() => null));
  const permCheck = checkBotChannelPermissions(channel, me);
  if (!permCheck.ok) {
    console.warn(
      `[GuildConfig] Bot thiếu quyền (${permCheck.missing.join(', ')}) tại #${channel.name} (${channel.id}) ở server ${guild.id}.`,
    );
    return null;
  }

  return channel;
}
