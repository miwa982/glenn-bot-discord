import { MARKET_CONFIG } from '../../constants/market.js';
import Crop from '../../db/Market/cropSchema.js';

const GAMETA_ORIGIN = 'https://gameta.gg';
const DEFAULT_CROP_EMOJI = '🌱';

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

/**
 * Fetches, parses, and persists the Petit Planet crop catalog in MongoDB.
 */
export class CropCatalogService {
  constructor({ fetchImpl = globalThis.fetch, cropModel = Crop } = {}) {
    this.fetchImpl = fetchImpl;
    this.cropModel = cropModel;
    this.cropsByItemId = new Map();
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

  static mergeCatalog(marketCropsMap = {}, htmlEntries = []) {
    const byNormalizedName = new Map(
      htmlEntries.map((entry) => [normalizeName(entry.name), entry]),
    );
    const matchedSlugs = new Set();
    const documents = [];

    for (const [idText, name] of Object.entries(marketCropsMap)) {
      const itemId = Number(idText);
      if (!Number.isSafeInteger(itemId) || typeof name !== 'string' || !name.trim()) continue;

      const htmlEntry = byNormalizedName.get(normalizeName(name));
      if (htmlEntry) matchedSlugs.add(htmlEntry.slug);

      documents.push({
        _id: String(itemId),
        itemId,
        slug: htmlEntry?.slug ?? null,
        name: name.trim(),
        imageUrl: `${MARKET_CONFIG.IMAGE_BASE_URL}/${itemId}.webp`,
        emoji: resolveDefaultEmoji(htmlEntry?.slug, name),
        harvestCount: htmlEntry?.harvestCount ?? null,
        farmingLevel: htmlEntry?.farmingLevel ?? null,
        seedPrice: htmlEntry?.seedPrice ?? null,
        sellPrice: htmlEntry?.sellPrice ?? null,
        isMarketCrop: true,
      });
    }

    for (const entry of htmlEntries) {
      if (matchedSlugs.has(entry.slug)) continue;

      documents.push({
        _id: entry.slug,
        itemId: null,
        slug: entry.slug,
        name: entry.name,
        imageUrl: entry.imageUrl,
        emoji: resolveDefaultEmoji(entry.slug, entry.name),
        harvestCount: entry.harvestCount,
        farmingLevel: entry.farmingLevel,
        seedPrice: entry.seedPrice,
        sellPrice: entry.sellPrice,
        isMarketCrop: false,
      });
    }

    return documents;
  }

  async loadFromDb() {
    const records = await this.cropModel.find({ itemId: { $ne: null } }).lean();
    this.cropsByItemId = new Map(records.map((record) => [record.itemId, record]));
    return this.cropsByItemId;
  }

  async syncFromGameta() {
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

    const [dataJson, htmlText] = await Promise.all([dataRes.json(), htmlRes.text()]);
    const htmlEntries = CropCatalogService.parseCatalogHtml(htmlText);
    const documents = CropCatalogService.mergeCatalog(dataJson?.crops ?? {}, htmlEntries);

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

    await this.loadFromDb();
    console.log(`[Crops] Đã đồng bộ ${documents.length} nông sản vào MongoDB.`);
    return documents;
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
