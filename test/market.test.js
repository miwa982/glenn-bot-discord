import { test } from 'node:test';
import assert from 'node:assert/strict';
import cropCatalogService, { CropCatalogService } from '../src/features/market/cropCatalogService.js';
import { MarketService, summarize } from '../src/features/market/marketService.js';
import { MarketView, renderMarket } from '../src/components/Market/marketEmbed.js';
import { expandEnvVars, isPlaceholderValue } from '../src/utils/env.js';
import {
  formatDurationHMS,
  formatResetTimestamp,
  getNearestMarketReset,
  getNextDailyReset,
  getNextMarketReset,
} from '../src/utils/time.js';
import { VietnamScheduler } from '../src/utils/scheduler.js';
import { buildTimelineMessage } from '../src/commands/timeline.js';
import { CropInfoView } from '../src/components/Market/cropInfoEmbed.js';

test('chỉ tổng hợp hành tinh hiện hành, giữ mã đồng giá và loại trùng', () => {
  const planet = (code, current, crops) => ({ code, current, greenmarket: { crops } });
  const crop = (coin) => ({ item_id: 120082, coin });
  const results = summarize([
    planet('ASIA-A', true, [crop(10)]),
    planet('ASIA-B', true, [crop(20)]),
    planet('ASIA-C', true, [crop(20)]),
    planet('ASIA-C', true, [crop(20)]),
    planet('ASIA-D', false, [crop(99)]),
    planet('ASIA-E', true, null),
  ]);
  assert.deepEqual(results, [{ id: 120082, price: 20, codes: ['ASIA-B', 'ASIA-C'] }]);
});

test('embed so sánh kỷ lục, % giá bán, 3 mã/trang và nút Lấy tất cả', () => {
  cropCatalogService.cropsByItemId.set(120082, {
    _id: '120082',
    itemId: 120082,
    name: 'Ớt',
    emoji: '🌶️',
    baseSellPrice: 12,
    marketMinPrice: 6,
    marketMaxPrice: 24,
  });
  const codes = Array.from({ length: 12 }, (_, i) => `ASIA-${i + 1}`);
  const snapshot = {
    fetchedAt: Date.now(),
    crops: [{ id: 120082, price: 20, record: 25, codes }],
  };

  const previewFirst = renderMarket(snapshot, 120082);
  const previewLast = MarketView.render(snapshot, 120082, 3);
  const allLast = MarketView.render(snapshot, 120082, 3, { showAll: true });

  assert.match(previewFirst.message.embeds[0].data.title, /🌶️ Chợ xanh • Ớt/);
  assert.match(previewFirst.message.embeds[0].data.description, /💵 Giá bán: \*\*12 Xu\*\*/);
  assert.match(previewFirst.message.embeds[0].data.description, /📊 Giá dao động thị trường: \*\*6 – 24 Xu\*\*/);
  assert.match(previewFirst.message.embeds[0].data.description, /💰 Giá cao nhất hiện tại: \*\*20 Xu\*\* \(⬆️ \+67%\)/);
  assert.match(previewFirst.message.embeds[0].data.description, /Thấp hơn kỷ lục 5 Xu/);
  assert.match(previewFirst.message.embeds[0].data.description, /⏳ Cập nhật giá (?:lần )?tới: \*\*\d{2}:\d{2} • \d{2}\/\d{2}\*\* \(<t:\d+:R>\)/);
  assert.match(previewFirst.message.embeds[0].data.description, /\*\*#1\*\* ```ASIA-1```/);
  assert.match(previewFirst.message.embeds[0].data.description, /Mã Trời Sao \(1–3\/10 • Tổng 12\)/);

  // Trang 4 của chế độ mặc định (10 mã) chỉ có #10
  assert.match(previewLast.message.embeds[0].data.description, /\*\*#10\*\* ```ASIA-10```/);
  assert.doesNotMatch(previewLast.message.embeds[0].data.description, /ASIA-11/);

  // Khi bật Lấy tất cả thì trang 4 có đủ #10, #11, #12
  assert.match(allLast.message.embeds[0].data.description, /\*\*#12\*\* ```ASIA-12```/);

  assert.equal(previewFirst.message.components.length, 2);
  assert.equal(previewFirst.message.components[0].components[0].options[0].data.emoji.name, '🌶️');
  assert.match(previewFirst.message.components[0].components[0].options[0].data.description, /⬆️ \+67%/);
  assert.equal(previewFirst.message.components[1].components.length, 5);
  assert.equal(previewFirst.message.components[1].components[4].data.label, '📋 Lấy tất cả');
  assert.equal(allLast.message.components[1].components[4].data.label, '🔽 Thu gọn');
});

test('MarketService lưu kỷ lục kèm mốc reset và dùng cache trong 60 giây', async () => {
  cropCatalogService.cropsByItemId.set(120082, { itemId: 120082, name: 'Ớt' });
  let fetchCalls = 0;
  // 2026-12-13 19:25 GMT+7 => 2026-12-13T12:25:00Z
  let clock = Date.UTC(2026, 11, 13, 12, 25, 0);
  const store = new Map();

  const fakeModel = {
    async updateOne({ _id }, update) {
      const current = store.get(_id) ?? { highestPrice: 0, recordedAt: null };
      const setData = update.$set ?? update.$setOnInsert ?? {};
      store.set(_id, {
        highestPrice: setData.highestPrice ?? current.highestPrice,
        recordedAt: setData.recordedAt ?? current.recordedAt,
      });
    },
    find({ _id: { $in: keys } }) {
      return {
        lean: async () =>
          keys
            .filter((key) => store.has(key))
            .map((key) => ({ _id: key, ...store.get(key) })),
      };
    },
  };

  const fakeFetch = async () => {
    fetchCalls += 1;
    return {
      ok: true,
      json: async () => ({
        server: 'asia',
        more: false,
        planets: [
          { code: 'ASIA-X1', current: true, greenmarket: { crops: [{ item_id: 120082, coin: 30 }] } },
        ],
      }),
    };
  };

  const service = new MarketService({
    fetchImpl: fakeFetch,
    recordModel: fakeModel,
    now: () => clock,
  });

  const first = await service.getMarket();
  clock += 10_000;
  const second = await service.getMarket();

  assert.equal(fetchCalls, 1);
  assert.equal(first.crops[0].record, 30);
  assert.equal(formatResetTimestamp(first.crops[0].recordedAt), '19:00 • 13/12');
  assert.strictEqual(first, second);
});

test('nhận diện biến môi trường placeholder hoặc rỗng', () => {
  assert.equal(isPlaceholderValue(''), true);
  assert.equal(isPlaceholderValue('your_discord_bot_token_****'), true);
  assert.equal(isPlaceholderValue('mongodb+srv://realuser:realpass@cluster.mongodb.net/glenn'), false);
});

test('mở rộng biến ${VAR} trong env', () => {
  const mockEnv = {
    DB_NAME: 'glenn_user',
    DB_PASS: 'secret123',
    DB_URL: 'mongodb+srv://${DB_NAME}:${DB_PASS}@cluster.mongodb.net/glenn',
  };
  expandEnvVars(mockEnv);
  assert.equal(mockEnv.DB_URL, 'mongodb+srv://glenn_user:secret123@cluster.mongodb.net/glenn');
});

test('CropCatalogService phân tích HTML và hợp nhất với dữ liệu item_id vào DB', async () => {
  const sampleHtml = `
    <main>
      <a href="/petit-planet/vi/crops/wheat/"><img src="/petit-planet/pp/wheat.webp">Lúa Mì 1 lần thu hoạch · Trồng trọt Lv 2 12 → 150</a>
      <a href="/petit-planet/vi/crops/pepper/"><img src="/petit-planet/pp/pepper.webp">Ớt 1 lần thu hoạch 12 → 150</a>
      <a href="/petit-planet/vi/crops/garlic/"><img src="/petit-planet/pp/garlic.webp">Tỏi 1 lần thu hoạch 12 → 150</a>
    </main>
  `;
  const sampleData = {
    crops: {
      30215: 'Lúa Mì',
      120082: 'Ớt',
    },
  };

  let savedOps = [];
  const stored = [];
  const fakeModel = {
    async bulkWrite(ops) {
      savedOps = ops;
      stored.length = 0;
      for (const op of ops) {
        stored.push(op.updateOne.update.$set);
      }
    },
    async updateOne({ _id }, update) {
      const target = stored.find((doc) => doc._id === _id);
      if (target && update.$set) Object.assign(target, update.$set);
    },
    find() {
      return {
        lean: async () => [...stored],
      };
    },
  };

  const fakeFetch = async (url) => ({
    ok: true,
    json: async () => sampleData,
    text: async () => sampleHtml,
  });

  const catalog = new CropCatalogService({ fetchImpl: fakeFetch, cropModel: fakeModel });
  const docs = await catalog.syncFromGameta();

  assert.equal(savedOps.length, 3);
  assert.equal(docs.length, 3);
  assert.equal(catalog.getCropName(120082), 'Ớt');
  assert.equal(catalog.getCropEmoji(120082), '🌶️');
  assert.equal(catalog.getCropName(30215), 'Lúa Mì');
  assert.equal(catalog.getCropEmoji(30215), '🌾');
  assert.deepEqual(catalog.getMarketCropIds(), [30215, 120082]);

  const garlic = docs.find((d) => d.slug === 'garlic');
  assert.equal(garlic.isMarketCrop, false);
  assert.equal(garlic.seedPrice, 12);
  assert.equal(garlic.sellPrice, 150);
});

test('tính mốc reset chợ xanh gần nhất theo GMT+7', () => {
  // 14:30 GMT+7 (07:30 UTC) -> 11:00 cùng ngày
  const afternoon = Date.UTC(2026, 11, 13, 7, 30, 0);
  assert.equal(formatResetTimestamp(getNearestMarketReset(afternoon)), '11:00 • 13/12');

  // 21:15 GMT+7 (14:15 UTC) -> 19:00 cùng ngày
  const night = Date.UTC(2026, 11, 13, 14, 15, 0);
  assert.equal(formatResetTimestamp(getNearestMarketReset(night)), '19:00 • 13/12');

  // 08:00 GMT+7 (01:00 UTC) -> 19:00 hôm trước
  const morning = Date.UTC(2026, 11, 13, 1, 0, 0);
  assert.equal(formatResetTimestamp(getNearestMarketReset(morning)), '19:00 • 12/12');
});

test('VietnamScheduler chạy đúng mốc 05:00 trong cửa sổ 5 phút và không lặp lại trong ngày', async () => {
  let runs = 0;
  // 05:02 GMT+7 -> 22:02 UTC ngày hôm trước (nằm trong grace window 05:00–05:04)
  let clock = Date.UTC(2026, 11, 12, 22, 2, 0);
  const scheduler = new VietnamScheduler({
    now: () => clock,
    jobs: [{ id: 'daily-reset', hour: 5, minute: 0, run: async () => { runs += 1; } }],
  });

  await scheduler.tick();
  clock += 60_000; // 05:03 cùng ngày
  await scheduler.tick();
  assert.equal(runs, 1);

  // 05:05 ngày khác -> ngoài grace window
  clock = Date.UTC(2026, 11, 13, 22, 5, 0);
  await scheduler.tick();
  assert.equal(runs, 1);
});

test('buildTimelineMessage tính đúng thời gian còn lại tới mốc đổi ngày 05:00 và Chợ Xanh', () => {
  // 20:11:43 GMT+7 -> 13:11:43 UTC
  // Còn 8:48:17 tới 05:00 sáng hôm sau; còn 14:48:17 tới 11:00 trưa hôm sau
  const now = Date.UTC(2026, 11, 13, 13, 11, 43);
  assert.equal(formatDurationHMS(getNextDailyReset(now).getTime() - now), '8:48:17');
  assert.equal(formatDurationHMS(getNextMarketReset(now).getTime() - now), '14:48:17');

  const msg = buildTimelineMessage(now);
  const fields = msg.embeds[0].data.fields;
  assert.equal(fields.length, 2);
  assert.match(fields[0].value, /\*\*8:48:17\*\*/);
  assert.match(fields[0].value, /<t:\d+:R>/);
  assert.match(fields[1].value, /\*\*14:48:17\*\*/);
  assert.match(fields[1].value, /11:00 và 19:00 hằng ngày/);
});

test('MarketService vô hiệu hóa cache khi vượt qua mốc reset 19:00 GMT+7', async () => {
  cropCatalogService.cropsByItemId.set(120082, { itemId: 120082, name: 'Ớt' });
  let fetchCalls = 0;
  // 18:59:45 GMT+7 -> 11:59:45 UTC
  let clock = Date.UTC(2026, 11, 13, 11, 59, 45);
  const store = new Map();

  const fakeModel = {
    async updateOne({ _id }, update) {
      const current = store.get(_id) ?? { highestPrice: 0, recordedAt: null };
      const setData = update.$set ?? update.$setOnInsert ?? {};
      store.set(_id, {
        highestPrice: setData.highestPrice ?? current.highestPrice,
        recordedAt: setData.recordedAt ?? current.recordedAt,
      });
    },
    find({ _id: { $in: keys } }) {
      return {
        lean: async () =>
          keys.filter((key) => store.has(key)).map((key) => ({ _id: key, ...store.get(key) })),
      };
    },
  };

  const fakeFetch = async () => {
    fetchCalls += 1;
    return {
      ok: true,
      json: async () => ({
        server: 'asia',
        more: false,
        planets: [
          { code: 'ASIA-X1', current: true, greenmarket: { crops: [{ item_id: 120082, coin: 20 + fetchCalls }] } },
        ],
      }),
    };
  };

  const service = new MarketService({ fetchImpl: fakeFetch, recordModel: fakeModel, now: () => clock });
  await service.getMarket();
  assert.equal(fetchCalls, 1);

  // 20 giây sau là 19:00:05 GMT+7 -> vượt mốc reset, dù < 60s vẫn phải fetch mới
  clock += 20_000;
  const afterReset = await service.getMarket();
  assert.equal(fetchCalls, 2);
  assert.equal(afterReset.crops[0].price, 22);
});

test('CropCatalogService parse bảng biến thể, ưu tiên DB và CropInfoView hiển thị đầy đủ', async () => {
  const detailHtml = `
    <section>
      <h2>Thu hoạch và giá Cà Chua</h2>
      <tr><td><img src="/petit-planet/pp/t1.webp"></td><td>Cà Chua Nhỏ Còm\nCòi cọc</td><td>12</td><td>6 đến 24</td></tr>
      <tr><td><img src="/petit-planet/pp/t2.webp"></td><td>Cà Chua\nThường</td><td>24</td><td>12 đến 48</td></tr>
      <tr><td><img src="/petit-planet/pp/t3.webp"></td><td>Vua Cà Chua Ánh Cầu Vồng\nCây Trồng Vua Rực Rỡ</td><td>540</td><td>270 đến 1.080</td></tr>
    </section>
  `;

  const variants = CropCatalogService.parseCropDetailHtml(detailHtml);
  assert.equal(variants.length, 3);
  assert.equal(variants[2].marketMax, 1080);

  const base = CropCatalogService.extractBasePrices(variants);
  assert.deepEqual(base, { baseSellPrice: 24, marketMinPrice: 12, marketMaxPrice: 48 });

  // DB-first: nếu DB đã có sẵn variants thì ensureCatalogReady() không gọi fetch
  let fetchCalled = 0;
  const cachedDoc = {
    _id: '30220',
    itemId: 30220,
    slug: 'tomato',
    name: 'Cà Chua',
    emoji: '🍅',
    ...base,
    variants,
  };
  const catalog = new CropCatalogService({
    fetchImpl: async () => {
      fetchCalled += 1;
      throw new Error('Should not fetch');
    },
    cropModel: {
      find: () => ({ lean: async () => [cachedDoc] }),
    },
  });

  await catalog.ensureCatalogReady();
  assert.equal(fetchCalled, 0);

  const infoView = CropInfoView.render([cachedDoc], '30220', 24);
  assert.match(infoView.message.embeds[0].data.title, /🍅 Thu hoạch và giá • Cà Chua/);
  assert.match(infoView.message.embeds[0].data.description, /⭐ \*\*Cà Chua\*\*/);
  assert.match(infoView.message.embeds[0].data.description, /270 – 1\.080 Xu/);
});
