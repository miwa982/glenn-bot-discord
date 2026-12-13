import mongoose from 'mongoose';

const marketRecordSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    highestPrice: { type: Number, default: 0, min: 0 },
    recordedAt: { type: Date, default: null },
  },
  { versionKey: false },
);

export const MarketRecord = mongoose.models.MarketRecord ?? mongoose.model('MarketRecord', marketRecordSchema);
export default MarketRecord;
