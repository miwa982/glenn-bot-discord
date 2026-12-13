import { MARKET_CONFIG } from '../../constants/market.js';
import Crop from '../../db/Market/cropSchema.js';

const GAMETA_ORIGIN = 'https://gameta.gg';
const DEFAULT_CROP_EMOJI = '🌱';
const DETAIL_SYNC_CONCURRENCY = 3;

function normalizeName(name) {
  return String(name ?? '')
    .trim()
    .toLowerCase();
}

function decodeHtmlEntities(text) {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&rarr;/g, '→')
    .replace(/&middot;/g, '·')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"');
}

function parseNumberVi(raw) {
  return Number(String(raw).replace(/\./g, '').replace(/,/g, ''));
}

function resolveDefaultEmoji(slug, name) {
  const key = normalizeName(slug || name);
  const byKey = {
    wheat: '🌾',
    'lúa mì': '🌾',
    rice: '🌾',
    'lúa gạo': '🌾',
    'lúa nước': '🌾',
    corn: '🌽',
    ngô: '🌽',
    tomato: '🍅',
    'cà chua': '🍅',
    potato: '🥔',
    'khoai tây': '🥔',
    cabbage: '🥬',
    'bắp cải': '🥬',
    pepper: '🌶️',
    ớt: '🌶️',
    cucumber: '🥒',
    'dưa chuột': '🥒',
    carrot: '🥕',
    'cà rốt': '🥕',
    eggplant: '🍆',
    'cà tím': '🍆',
    garlic: '🧄',
    tỏi: '🧄',
    'passion-fruit': '🍋',
    'chanh dây': '🍋',
    melon: '🍈',
    'dưa lưới': '🍈',
    pineapple: '🍍',
    dứa: '🍍',
    strawberry: '🍓',
    'dâu tây': '🍓',
    'dragon-fruit': '🌺',
    'thanh long': '🌺',
    blueberry: '🫐',
    'việt quất': '🫐',
  };

  return byKey[key] ?? byKey[normalizeName(name)] ?? DEFAULT_CROP_EMOJI;
}

/**
 * Fetches, parses, and persists the Petit Planet crop catalog & variants in MongoDB (DB-first).
 */
export class CropCatalogService {
  constructor({ fetchImpl = globalThis.fetch, cropModel = Crop } = {}) {
    this.fetchImpl = fetchImpl;
    this.cropModel = cropModel;
    this.cropsByItemId = new Map();
    this.cropsBySlug = new Map();
  }

  static parseCatalogHtml(html) {
    const mainMatch = html.match(/<main[\s\S]*?<\/main>/i);
    const scope = mainMatch ? mainMatch[0] : html;
    const linkPattern = /<a[^>]*href="\/petit-planet\/vi\/crops\/([^/"]+)\/"[^>]*>([\s\S]*?)<\/a>/gi;
    const entries = [];

    for (const match of scope.matchAll(linkPattern)) {
      const slug = match[1];
      const innerHtml = match[2];
      const imgMatch = innerHtml.match(/src="(\/petit-planet\/[^"]+)"/i);
      const text = decodeHtmlEntities(innerHtml.replace(/<[^>]+>/g, ' '))
        .replace(/\s+/g, ' ')
        .trim();

      const infoMatch = text.match(
        /^(.+?)\s+(\d+)\s+lần thu hoạch(?:\s+·\s+Trồng trọt Lv\s+(\d+))?\s+(\d+)\s+→\s+(\d+)$/,
      );

      if (!infoMatch) continue;

      entries.push({
        slug,
        name: infoMatch[1].trim(),
        harvestCount: Number(infoMatch[2]),
        farmingLevel: infoMatch[3] ? Number(infoMatch[3]) : null,
        seedPrice: Number(infoMatch[4]),
        sellPrice: Number(infoMatch[5]),
        imageUrl: imgMatch ? `${GAMETA_ORIGIN}${decodeHtmlEntities(imgMatch[1])}` : null,
      });
    }

    return entries;
  }

  static parseCropDetailHtml(html) {
    const headingIdx = html.indexOf('Thu hoạch và giá');
    if (headingIdx === -1) return [];

    const afterHeading = html.slice(headingIdx);
    const sectionEnd = afterHeading.search(/<\/section>|<\/main>/i);
    const section = sectionEnd >= 0 ? afterHeading.slice(0, sectionEnd) : afterHeading;

    // Split by blocks containing variant images or table rows
    const rowPattern = /<(?:tr|div|li)[^>]*>[\s\S]*?<img[^>]+src="(\/petit-planet\/[^"]+)"[^>]*>[\s\S]*?<\/(?:tr|div|li)>/gi;
    const seen = new Set();
    const variants = [];

    for (const match of section.matchAll(rowPattern)) {
      const rawBlock = match[0];
      const imgPath = decodeHtmlEntities(match[1]);
      const text = decodeHtmlEntities(rawBlock.replace(/<[^>]+>/g, '\n'))
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const joined = text.join(' ');
      const priceMatch = joined.match(/([\d.]+)\s+([\d.]+)\s+đến\s+([\d.]+)/);
      if (!priceMatch) continue;

      const sellPrice = parseNumberVi(priceMatch[1]);
      const marketMin = parseNumberVi(priceMatch[2]);
      const marketMax = parseNumberVi(priceMatch[3]);

      const beforePrice = joined.slice(0, priceMatch.index).trim();
      if (!beforePrice) continue;

      const linesBefore = text.filter(
        (line) => !/^[\d.]+$/.test(line) && !line.includes('đến') && !/^Thu hoạch|^Giá bán|^Giá chợ$/i.test(line),
      );
      const name = linesBefore[0] ?? beforePrice;
      const rarity = linesBefore[1] ?? null;

      const dedupeKey = `${name}:${sellPrice}:${marketMin}:${marketMax}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      variants.push({
        name,
        rarity,
        sellPrice,
        marketMin,
        marketMax,
        imageUrl: `${GAMETA_ORIGIN}${imgPath}`,
      });
    }

    return variants;
  }

  static extractBasePrices(variants = [], fallbackSeedPrice = null) {
    const normalVariant =
      variants.find((v) => normalizeName(v.rarity) === 'thường') ?? variants[1] ?? variants[0];

    if (normalVariant) {
      return {
        baseSellPrice: normalVariant.sellPrice,
        marketMinPrice: normalVariant.marketMin,
        marketMaxPrice: normalVariant.marketMax,
      };
    }

    if (typeof fallbackSeedPrice === 'number') {
      return {
        baseSellPrice: fallbackSeedPrice,
        marketMinPrice: Math.floor(fallbackSeedPrice / 2),
        marketMaxPrice: fallbackSeedPrice * 2,
      };
    }

    return { baseSellPrice: null, marketMinPrice: null, marketMaxPrice: null };
  }

  static mergeCatalog(marketCropsMap = {}, htmlEntries = [], existingDocs = []) {
    const byNormalizedName = new Map(
      htmlEntries.map((entry) => [normalizeName(entry.name), entry]),
    );
    const existingById = new Map(existingDocs.map((doc) => [doc._id, doc]));
    const matchedSlugs = new Set();
    const documents = [];

    for (const [idText, name] of Object.entries(marketCropsMap)) {
      const itemId = Number(idText);
      if (!Number.isSafeInteger(itemId) || typeof name !== 'string' || !name.trim()) continue;

      const htmlEntry = byNormalizedName.get(normalizeName(name));
      if (htmlEntry) matchedSlugs.add(htmlEntry.slug);
      const existing = existingById.get(String(itemId));

      documents.push({
        _id: String(itemId),
        itemId,
        slug: htmlEntry?.slug ?? existing?.slug ?? null,
        name: name.trim(),
        imageUrl: `${MARKET_CONFIG.IMAGE_BASE_URL}/${itemId}.webp`,
        emoji: existing?.emoji ?? resolveDefaultEmoji(htmlEntry?.slug, name),
        emojiId: existing?.emojiId ?? null,
        harvestCount: htmlEntry?.harvestCount ?? existing?.harvestCount ?? null,
        farmingLevel: htmlEntry?.farmingLevel ?? existing?.farmingLevel ?? null,
        seedPrice: htmlEntry?.seedPrice ?? existing?.seedPrice ?? null,
        sellPrice: htmlEntry?.sellPrice ?? existing?.sellPrice ?? null,
        baseSellPrice: existing?.baseSellPrice ?? null,
        marketMinPrice: existing?.marketMinPrice ?? null,
        marketMaxPrice: existing?.marketMaxPrice ?? null,
        variants: existing?.variants ?? [],
        isMarketCrop: true,
      });
    }

    for (const entry of htmlEntries) {
      if (matchedSlugs.has(entry.slug)) continue;
      const existing = existingById.get(entry.slug);

      documents.push({
        _id: entry.slug,
        itemId: null,
        slug: entry.slug,
        name: entry.name,
        imageUrl: entry.imageUrl,
        emoji: existing?.emoji ?? resolveDefaultEmoji(entry.slug, entry.name),
        emojiId: existing?.emojiId ?? null,
        harvestCount: entry.harvestCount,
        farmingLevel: entry.farmingLevel,
        seedPrice: entry.seedPrice,
        sellPrice: entry.sellPrice,
        baseSellPrice: existing?.baseSellPrice ?? null,
        marketMinPrice: existing?.marketMinPrice ?? null,
        marketMaxPrice: existing?.marketMaxPrice ?? null,
        variants: existing?.variants ?? [],
        isMarketCrop: false,
      });
    }

    return documents;
  }

  async loadFromDb() {
    const records = await this.cropModel.find({}).lean();
    this.cropsByItemId = new Map(
      records.filter((record) => record.itemId != null).map((record) => [record.itemId, record]),
    );
    this.cropsBySlug = new Map(
      records.filter((record) => record.slug).map((record) => [record.slug, record]),
    );
    return records;
  }

  async ensureCatalogReady() {
    const existing = await this.loadFromDb();
    const needsCatalog = existing.length === 0;
    const missingVariants = existing.some(
      (doc) => doc.slug && (!Array.isArray(doc.variants) || doc.variants.length === 0),
    );

    if (!needsCatalog && !missingVariants) {
      console.log(`[Crops] Đã nạp ${existing.length} nông sản từ MongoDB (không cần gọi lại Gameta).`);
      return existing;
    }

    return this.syncFromGameta({ onlyMissingDetails: !needsCatalog });
  }

  async syncCropDetails(docs) {
    const targets = docs.filter(
      (doc) => doc.slug && (!Array.isArray(doc.variants) || doc.variants.length === 0),
    );
    if (!targets.length) return;

    for (let i = 0; i < targets.length; i += DETAIL_SYNC_CONCURRENCY) {
      const batch = targets.slice(i, i + DETAIL_SYNC_CONCURRENCY);
      await Promise.all(
        batch.map(async (doc) => {
          try {
            const url = `${MARKET_CONFIG.CROPS_CATALOG_URL}${doc.slug}/`;
            const res = await this.fetchImpl(url, {
              signal: AbortSignal.timeout(MARKET_CONFIG.FETCH_TIMEOUT_MS),
            });
            if (!res.ok) return;

            const html = await res.text();
            const variants = CropCatalogService.parseCropDetailHtml(html);
            if (!variants.length) return;

            const prices = CropCatalogService.extractBasePrices(variants, doc.seedPrice);
            await this.cropModel.updateOne(
              { _id: doc._id },
              { $set: { variants, ...prices } },
            );
          } catch {
            // Skip individual detail fetch timeout; will retry on next missing check
          }
        }),
      );
    }
  }

  async syncFromGameta({ onlyMissingDetails = false } = {}) {
    let documents;
    if (onlyMissingDetails) {
      documents = await this.cropModel.find({}).lean();
    } else {
      const [dataRes, htmlRes] = await Promise.all([
        this.fetchImpl(MARKET_CONFIG.CROPS_DATA_URL, {
          signal: AbortSignal.timeout(MARKET_CONFIG.FETCH_TIMEOUT_MS),
        }),
        this.fetchImpl(MARKET_CONFIG.CROPS_CATALOG_URL, {
          signal: AbortSignal.timeout(MARKET_CONFIG.FETCH_TIMEOUT_MS),
        }),
      ]);

      if (!dataRes.ok) throw new Error(`Gameta crop data HTTP ${dataRes.status}`);
      if (!htmlRes.ok) throw new Error(`Gameta crops page HTTP ${htmlRes.status}`);

      const [dataJson, htmlText, existingDocs] = await Promise.all([
        dataRes.json(),
        htmlRes.text(),
        this.cropModel.find({}).lean(),
      ]);

      const htmlEntries = CropCatalogService.parseCatalogHtml(htmlText);
      documents = CropCatalogService.mergeCatalog(dataJson?.crops ?? {}, htmlEntries, existingDocs);

      if (documents.length > 0) {
        await this.cropModel.bulkWrite(
          documents.map((doc) => ({
            updateOne: {
              filter: { _id: doc._id },
              update: { $set: doc },
              upsert: true,
            },
          })),
        );
      }
    }

    await this.syncCropDetails(documents);
    const finalDocs = await this.loadFromDb();
    console.log(`[Crops] Đã đồng bộ ${finalDocs.length} nông sản vào MongoDB.`);
    return finalDocs;
  }

  getAllCrops() {
    const byId = new Map();
    for (const crop of [...this.cropsByItemId.values(), ...this.cropsBySlug.values()]) {
      byId.set(crop._id, crop);
    }
    return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }

  getCropByKey(key) {
    if (key == null) return null;
    const num = Number(key);
    if (Number.isSafeInteger(num) && this.cropsByItemId.has(num)) {
      return this.cropsByItemId.get(num);
    }
    return this.cropsBySlug.get(String(key)) ?? null;
  }

  getCropName(id) {
    return this.cropsByItemId.get(id)?.name ?? `Nông sản #${id}`;
  }

  getCropEmoji(id) {
    const crop = this.cropsByItemId.get(id);
    if (crop?.emojiId) return { id: crop.emojiId };
    return crop?.emoji ?? DEFAULT_CROP_EMOJI;
  }

  getMarketCropIds() {
    return [...this.cropsByItemId.keys()].sort((a, b) => a - b);
  }
}

export const cropCatalogService = new CropCatalogService();
export default cropCatalogService;
