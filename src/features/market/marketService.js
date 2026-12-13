import {
  CROP_NAMES,
  KNOWN_CROPS,
  MARKET_CONFIG,
  MARKET_MESSAGES,
} from '../../constants/market.js';
import MarketRecord from '../../db/Market/marketRecordSchema.js';

export const cropName = (id) => CROP_NAMES[id] ?? `Nông sản #${id}`;
export const imageUrl = (id) => `${MARKET_CONFIG.IMAGE_BASE_URL}/${id}.webp`;

/**
 * Fetches, summarizes, and caches Petit Planet greenmarket data and crop price records.
 */
export class MarketService {
  constructor({
    fetchImpl = globalThis.fetch,
    recordModel = MarketRecord,
    now = () => Date.now(),
  } = {}) {
    this.fetchImpl = fetchImpl;
    this.recordModel = recordModel;
    this.now = now;
    this.snapshot = undefined;
    this.pending = undefined;
  }

  static recordKey(cropId, server = MARKET_CONFIG.SERVER) {
    return `${server}:${cropId}`;
  }

  static summarize(planets) {
    const crops = new Map();
    for (const planet of planets) {
      if (
        planet.current !== true ||
        !MARKET_CONFIG.STAR_CODE_PATTERN.test(planet.code ?? '') ||
        !Array.isArray(planet.greenmarket?.crops)
      ) {
        continue;
      }

      for (const crop of planet.greenmarket.crops) {
        if (!Number.isSafeInteger(crop.item_id) || !Number.isFinite(crop.coin) || crop.coin < 0) {
          continue;
        }

        const existing = crops.get(crop.item_id);
        if (!existing || crop.coin > existing.price) {
          crops.set(crop.item_id, {
            id: crop.item_id,
            price: crop.coin,
            codes: new Set([planet.code]),
          });
        } else if (crop.coin === existing.price) {
          existing.codes.add(planet.code);
        }
      }
    }

    return [...crops.values()]
      .sort((a, b) => a.id - b.id)
      .map((crop) => ({ ...crop, codes: [...crop.codes].sort() }));
  }

  isSnapshotFresh(fetchedAt = this.snapshot?.fetchedAt) {
    return typeof fetchedAt === 'number' && this.now() - fetchedAt < MARKET_CONFIG.CACHE_TTL_MS;
  }

  isSnapshotUsable(fetchedAt = this.snapshot?.fetchedAt) {
    return typeof fetchedAt === 'number' && this.now() - fetchedAt <= MARKET_CONFIG.MAX_SNAPSHOT_AGE_MS;
  }

  async initializeRecords() {
    await Promise.all(
      KNOWN_CROPS.map((id) =>
        this.recordModel.updateOne(
          { _id: MarketService.recordKey(id) },
          { $setOnInsert: { highestPrice: 0 } },
          { upsert: true },
        ),
      ),
    );
  }

  async getMarket() {
    if (this.snapshot && this.isSnapshotFresh()) return this.snapshot;
    if (this.pending) return this.pending;

    this.pending = (async () => {
      try {
        const response = await this.fetchImpl(MARKET_CONFIG.API_URL, {
          signal: AbortSignal.timeout(MARKET_CONFIG.FETCH_TIMEOUT_MS),
        });
        if (!response.ok) throw new Error(`Gameta HTTP ${response.status}`);

        const data = await response.json();
        if (
          data.server !== MARKET_CONFIG.SERVER ||
          !Array.isArray(data.planets) ||
          data.more !== false
        ) {
          throw new Error(MARKET_MESSAGES.INVALID_RESPONSE);
        }

        const crops = MarketService.summarize(data.planets);
        if (!crops.length) throw new Error(MARKET_MESSAGES.NO_VALID_DATA);

        await Promise.all(
          crops.map((crop) =>
            this.recordModel.updateOne(
              { _id: MarketService.recordKey(crop.id) },
              { $max: { highestPrice: crop.price } },
              { upsert: true },
            ),
          ),
        );

        const keys = crops.map((crop) => MarketService.recordKey(crop.id));
        const records = await this.recordModel.find({ _id: { $in: keys } }).lean();
        const byId = new Map(records.map((record) => [record._id, record.highestPrice]));

        this.snapshot = {
          fetchedAt: this.now(),
          crops: crops.map((crop) => ({
            ...crop,
            record: byId.get(MarketService.recordKey(crop.id)) ?? 0,
          })),
        };
        return this.snapshot;
      } catch (error) {
        if (this.snapshot && this.isSnapshotUsable()) return this.snapshot;
        throw error;
      } finally {
        this.pending = undefined;
      }
    })();

    return this.pending;
  }
}

export const summarize = MarketService.summarize;
export const marketService = new MarketService();
export default marketService;
