import mongoose from 'mongoose';

const variantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    rarity: { type: String, default: null },
    sellPrice: { type: Number, required: true },
    marketMin: { type: Number, required: true },
    marketMax: { type: Number, required: true },
    imageUrl: { type: String, default: null },
  },
  { _id: false },
);

const cropSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    itemId: { type: Number, default: null, index: true },
    slug: { type: String, default: null },
    name: { type: String, required: true },
    imageUrl: { type: String, default: null },
    emoji: { type: String, default: null },
    emojiId: { type: String, default: null },
    harvestCount: { type: Number, default: null },
    farmingLevel: { type: Number, default: null },
    seedPrice: { type: Number, default: null },
    sellPrice: { type: Number, default: null },
    baseSellPrice: { type: Number, default: null },
    marketMinPrice: { type: Number, default: null },
    marketMaxPrice: { type: Number, default: null },
    variants: { type: [variantSchema], default: [] },
    isMarketCrop: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false },
);

export const Crop = mongoose.models.Crop ?? mongoose.model('Crop', cropSchema);
export default Crop;
