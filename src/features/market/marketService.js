import {
  MARKET_CONFIG,
  MARKET_MESSAGES,
} from '../../constants/market.js';
import MarketRecord from '../../db/Market/marketRecordSchema.js';
import { getNearestMarketReset } from '../../utils/time.js';
import cropCatalogService from './cropCatalogService.js';

export const cropName = (id) => cropCatalogService.getCropName(id);
export const cropEmoji = (id) => cropCatalogService.getCropEmoji(id);
export const cropInfo = (id) => cropCatalogService.getCropByKey(id);
export const imageUrl = (id) => `${MARKET_CONFIG.IMAGE_BASE_URL}/${id}.webp`;

export function formatPriceChangePct(marketPrice, baseSellPrice) {
  if (typeof marketPrice !== 'number' || typeof baseSellPrice !== 'number' || baseSellPrice <= 0) {
    return null;
  }
  const pct = Math.round(((marketPrice - baseSellPrice) / baseSellPrice) * 100);
  if (pct > 0) return `⬆️ +${pct}%`;
  if (pct < 0) return `⬇️ ${pct}%`;
  return '➖ 0%';
}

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
    const validPlanets = new Set();
    for (const planet of planets) {
      if (
        planet.current !== true ||
        !MARKET_CONFIG.STAR_CODE_PATTERN.test(planet.code ?? '') ||
        !Array.isArray(planet.greenmarket?.crops)
      ) {
        continue;
      }

      let hasValidCrop = false;
      for (const crop of planet.greenmarket.crops) {
        if (!Number.isSafeInteger(crop.item_id) || !Number.isFinite(crop.coin) || crop.coin < 0) {
          continue;
        }
        hasValidCrop = true;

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
      if (hasValidCrop) validPlanets.add(planet.code);
    }

    const list = [...crops.values()]
      .sort((a, b) => a.id - b.id)
      .map((crop) => ({ ...crop, codes: [...crop.codes].sort() }));
    Object.defineProperty(list, 'planetCount', { value: validPlanets.size, enumerable: false });
    return list;
  }

  belongsToCurrentCycle(fetchedAt = this.snapshot?.fetchedAt) {
    if (typeof fetchedAt !== 'number') return false;
    return fetchedAt >= getNearestMarketReset(this.now()).getTime();
  }

  isSnapshotFresh(fetchedAt = this.snapshot?.fetchedAt) {
    return (
      typeof fetchedAt === 'number' &&
      this.belongsToCurrentCycle(fetchedAt) &&
      this.now() - fetchedAt < MARKET_CONFIG.CACHE_TTL_MS
    );
  }

  isSnapshotUsable(fetchedAt = this.snapshot?.fetchedAt) {
    return (
      typeof fetchedAt === 'number' &&
      this.belongsToCurrentCycle(fetchedAt) &&
      this.now() - fetchedAt <= MARKET_CONFIG.MAX_SNAPSHOT_AGE_MS
    );
  }

  async initializeRecords(cropIds = cropCatalogService.getMarketCropIds()) {
    if (!cropIds.length) return;

    await Promise.all(
      cropIds.map((id) =>
        this.recordModel.updateOne(
          { _id: MarketService.recordKey(id) },
          { $setOnInsert: { highestPrice: 0 } },
          { upsert: true },
        ),
      ),
    );
  }

  async getMarket({ forceRefresh = false } = {}) {
    if (!forceRefresh && this.snapshot && this.isSnapshotFresh()) return this.snapshot;
    if (this.pending) return this.pending;

    this.pending = (async () => {
      try {
        const response = await this.fetchImpl(MARKET_CONFIG.API_URL, {
          signal: AbortSignal.timeout(MARKET_CONFIG.FETCH_TIMEOUT_MS),
        });
        if (!response.ok) {
          const error = new Error(`Gameta HTTP ${response.status}`);
          error.status = response.status;
          throw error;
        }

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

        const hasUnknownCrop = crops.some(
          (crop) => !cropCatalogService.cropsByItemId.has(crop.id),
        );
        if (hasUnknownCrop) {
          await cropCatalogService.syncFromGameta().catch(() => {});
        }

        const keys = crops.map((crop) => MarketService.recordKey(crop.id));
        const existingRecords = await this.recordModel.find({ _id: { $in: keys } }).lean();
        const existingById = new Map(existingRecords.map((record) => [record._id, record]));
        const resetAt = getNearestMarketReset(this.now());

        await Promise.all(
          crops.map((crop) => {
            const key = MarketService.recordKey(crop.id);
            const existing = existingById.get(key);
            const currentBest = existing?.highestPrice ?? 0;

            if (crop.price > currentBest) {
              return this.recordModel.updateOne(
                { _id: key },
                { $set: { highestPrice: crop.price, recordedAt: resetAt } },
                { upsert: true },
              );
            }

            if (!existing) {
              return this.recordModel.updateOne(
                { _id: key },
                { $setOnInsert: { highestPrice: crop.price, recordedAt: crop.price > 0 ? resetAt : null } },
                { upsert: true },
              );
            }

            if (existing.highestPrice > 0 && !existing.recordedAt) {
              return this.recordModel.updateOne(
                { _id: key },
                { $set: { recordedAt: resetAt } },
              );
            }

            return Promise.resolve();
          }),
        );

        const records = await this.recordModel.find({ _id: { $in: keys } }).lean();
        const byId = new Map(records.map((record) => [record._id, record]));

        this.snapshot = {
          fetchedAt: this.now(),
          planetCount: crops.planetCount ?? 0,
          crops: crops.map((crop) => {
            const record = byId.get(MarketService.recordKey(crop.id));
            return {
              ...crop,
              record: record?.highestPrice ?? 0,
              recordedAt: record?.recordedAt ?? null,
            };
          }),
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
