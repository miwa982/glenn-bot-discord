import mongoose from 'mongoose';

const guildConfigSchema = new mongoose.Schema(
  {
    guildId: { type: String, required: true, unique: true },
    marketChannelId: { type: String, default: null },
    scheduleChannelId: { type: String, default: null },
    lastSentSlots: { type: Map, of: String, default: {} },
  },
  { timestamps: true, versionKey: false },
);

export const GuildConfig =
  mongoose.models.GuildConfig ?? mongoose.model('GuildConfig', guildConfigSchema);
export default GuildConfig;
