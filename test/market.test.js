import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MarketService, summarize } from '../src/features/market/marketService.js';
import { MarketView, renderMarket } from '../src/components/Market/marketEmbed.js';
import { isPlaceholderValue } from '../src/utils/env.js';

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

test('embed so sánh kỷ lục và phân trang mã', () => {
  const snapshot = {
    fetchedAt: Date.now(),
    crops: [{ id: 120082, price: 20, record: 25, codes: ['A', 'B', 'C', 'D', 'E', 'F'] }],
  };
  const first = renderMarket(snapshot, 120082);
  const second = MarketView.render(snapshot, 120082, 1);
  assert.match(first.message.embeds[0].data.description, /Thấp hơn kỷ lục 5 Dough/);
  assert.equal(first.message.components[2].components.length, 5);
  assert.equal(second.message.components[2].components.length, 1);
  assert.equal(second.page, 1);
});

test('MarketService lưu kỷ lục và dùng cache trong 60 giây', async () => {
  let fetchCalls = 0;
  let clock = 1_000_000;
  const store = new Map();

  const fakeModel = {
    async updateOne({ _id }, update) {
      const current = store.get(_id) ?? 0;
      const candidate = update.$max?.highestPrice ?? update.$setOnInsert?.highestPrice ?? 0;
      store.set(_id, Math.max(current, candidate));
    },
    find({ _id: { $in: keys } }) {
      return {
        lean: async () => keys.map((key) => ({ _id: key, highestPrice: store.get(key) ?? 0 })),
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
  assert.strictEqual(first, second);
});

test('nhận diện biến môi trường placeholder hoặc rỗng', () => {
  assert.equal(isPlaceholderValue(''), true);
  assert.equal(isPlaceholderValue('your_discord_bot_token_****'), true);
  assert.equal(isPlaceholderValue('mongodb+srv://realuser:realpass@cluster.mongodb.net/glenn'), false);
});
