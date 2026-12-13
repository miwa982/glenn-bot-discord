import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  StringSelectMenuBuilder,
} from 'discord.js';
import { BOT_CONFIG } from '../../constants/bot.js';
import {
  MARKET_CONFIG,
  MARKET_CUSTOM_IDS,
  MARKET_MESSAGES,
} from '../../constants/market.js';
import { cropEmoji, cropName, imageUrl } from '../../features/market/marketService.js';
import { formatResetTimestamp, getNextMarketReset } from '../../utils/time.js';

/**
 * Builds Discord embeds and interactive components for the /market command.
 */
export class MarketView {
  static formatComparison(price, record) {
    const delta = price - record;
    return delta === 0
      ? 'Bằng kỷ lục'
      : `Thấp hơn kỷ lục ${Math.abs(delta)} ${MARKET_CONFIG.CURRENCY}`;
  }

  static formatCodeBlocks(pageCodes, startIndex) {
    return pageCodes
      .map((code, index) => `**#${startIndex + index + 1}**\n\`\`\`\n${code}\n\`\`\``)
      .join('\n');
  }

  static buildEmbed(crop, snapshot, page, pages, pageCodes) {
    const startIndex = page * MARKET_CONFIG.PAGE_SIZE;
    const rangeStart = startIndex + 1;
    const rangeEnd = startIndex + pageCodes.length;
    const emoji = cropEmoji(crop.id);
    const titlePrefix = typeof emoji === 'string' ? emoji : '🌿';
    const recordedTimeText = formatResetTimestamp(crop.recordedAt);
    const recordDateSuffix = recordedTimeText ? ` (${recordedTimeText})` : '';
    const nextReset = getNextMarketReset(snapshot.fetchedAt);
    const nextResetUnix = Math.floor(nextReset.getTime() / 1000);
    const nextResetText = formatResetTimestamp(nextReset);

    return new EmbedBuilder()
      .setColor(BOT_CONFIG.EMBED_COLOR)
      .setTitle(`${titlePrefix} Chợ xanh • ${cropName(crop.id)}`)
      .setURL(MARKET_CONFIG.WEB_URL)
      .setThumbnail(imageUrl(crop.id))
      .setDescription(
        [
          `🌏 Máy chủ: ${MARKET_CONFIG.SERVER_LABEL}`,
          `💰 Giá cao nhất: **${crop.price} ${MARKET_CONFIG.CURRENCY}**`,
          `🏆 Kỷ lục bot ghi nhận: **${crop.record} ${MARKET_CONFIG.CURRENCY}**${recordDateSuffix} • ${MarketView.formatComparison(crop.price, crop.record)}`,
          `🌍 ${crop.codes.length} hành tinh cùng giá`,
          `⏳ Cập nhật giá lần tới: **${nextResetText}** (<t:${nextResetUnix}:R>)`,
          '',
          `**Mã Trời Sao (${rangeStart}–${rangeEnd}/${crop.codes.length})**`,
          MarketView.formatCodeBlocks(pageCodes, startIndex),
        ].join('\n'),
      )
      .setFooter({ text: `Trang ${page + 1}/${pages} • ${MARKET_MESSAGES.FOOTER_NOTE}` })
      .setTimestamp(snapshot.fetchedAt);
  }

  static buildSelectRow(crops, selectedCropId) {
    const select = new StringSelectMenuBuilder()
      .setCustomId(MARKET_CUSTOM_IDS.CROP_SELECT)
      .setPlaceholder(MARKET_MESSAGES.SELECT_PLACEHOLDER)
      .addOptions(
        crops.slice(0, MARKET_CONFIG.MAX_SELECT_OPTIONS).map((crop) => ({
          label: cropName(crop.id),
          description: `Giá: ${crop.price} ${MARKET_CONFIG.CURRENCY} • Kỷ lục: ${crop.record} • ${crop.codes.length} mã`,
          value: String(crop.id),
          emoji: cropEmoji(crop.id),
          default: crop.id === selectedCropId,
        })),
      );

    return new ActionRowBuilder().addComponents(select);
  }

  static buildNavigationRow(page, pages) {
    return new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(MARKET_CUSTOM_IDS.PREV_PAGE)
        .setLabel(MARKET_MESSAGES.PREV_BUTTON)
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(page === 0),
      new ButtonBuilder()
        .setCustomId(MARKET_CUSTOM_IDS.PAGE_INFO)
        .setLabel(`${page + 1} / ${pages}`)
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(true),
      new ButtonBuilder()
        .setCustomId(MARKET_CUSTOM_IDS.NEXT_PAGE)
        .setLabel(MARKET_MESSAGES.NEXT_BUTTON)
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(page === pages - 1),
      new ButtonBuilder()
        .setCustomId(MARKET_CUSTOM_IDS.REFRESH)
        .setLabel(MARKET_MESSAGES.REFRESH_BUTTON)
        .setStyle(ButtonStyle.Primary),
    );
  }

  static buildCodeButtonsRow(pageCodes, page) {
    const startIndex = page * MARKET_CONFIG.PAGE_SIZE;
    return new ActionRowBuilder().addComponents(
      pageCodes.map((code, index) =>
        new ButtonBuilder()
          .setCustomId(`${MARKET_CUSTOM_IDS.CODE_PREFIX}${code}`)
          .setLabel(`Lấy mã ${startIndex + index + 1}`)
          .setStyle(ButtonStyle.Primary),
      ),
    );
  }

  static render(snapshot, selectedId, requestedPage = 0) {
    const crop = snapshot.crops.find((item) => item.id === selectedId) ?? snapshot.crops[0];
    const pages = Math.max(1, Math.ceil(crop.codes.length / MARKET_CONFIG.PAGE_SIZE));
    const page = Math.max(0, Math.min(requestedPage, pages - 1));
    const start = page * MARKET_CONFIG.PAGE_SIZE;
    const pageCodes = crop.codes.slice(start, start + MARKET_CONFIG.PAGE_SIZE);

    return {
      page,
      cropId: crop.id,
      message: {
        embeds: [MarketView.buildEmbed(crop, snapshot, page, pages, pageCodes)],
        components: [
          MarketView.buildSelectRow(snapshot.crops, crop.id),
          MarketView.buildNavigationRow(page, pages),
          MarketView.buildCodeButtonsRow(pageCodes, page),
        ],
      },
    };
  }
}

export const renderMarket = MarketView.render;
export default MarketView;
