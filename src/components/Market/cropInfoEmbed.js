import { ActionRowBuilder, EmbedBuilder, StringSelectMenuBuilder } from 'discord.js';
import { BOT_CONFIG } from '../../constants/bot.js';
import { MARKET_CONFIG } from '../../constants/market.js';

export const INFO_CROP_SELECT_ID = 'info:crop';

function formatPrice(value) {
  return typeof value === 'number' ? value.toLocaleString('vi-VN') : '?';
}

function formatVariantLine(variant, filterPrice) {
  const rarityText = variant.rarity ? ` *(${variant.rarity})*` : '';
  const isMatch =
    typeof filterPrice === 'number' &&
    (variant.sellPrice === filterPrice ||
      (filterPrice >= variant.marketMin && filterPrice <= variant.marketMax));
  const prefix = isMatch ? '⭐ ' : '• ';
  return `${prefix}**${variant.name}**${rarityText} — Bán: **${formatPrice(variant.sellPrice)} ${MARKET_CONFIG.CURRENCY}** | Chợ: **${formatPrice(variant.marketMin)} – ${formatPrice(variant.marketMax)} ${MARKET_CONFIG.CURRENCY}**`;
}

/**
 * Builds the embed and crop-switcher dropdown for `/info crops-price`.
 */
export class CropInfoView {
  static render(crops, selectedKey, filterPrice = null) {
    const crop =
      crops.find(
        (item) =>
          item._id === String(selectedKey) ||
          item.slug === String(selectedKey) ||
          String(item.itemId) === String(selectedKey),
      ) ?? crops[0];

    const baseSell = crop.baseSellPrice ?? crop.seedPrice ?? null;
    const minMarket = crop.marketMinPrice ?? (baseSell != null ? Math.floor(baseSell / 2) : null);
    const maxMarket = crop.marketMaxPrice ?? (baseSell != null ? baseSell * 2 : null);

    const variants = Array.isArray(crop.variants) ? crop.variants : [];
    const matchedVariant =
      typeof filterPrice === 'number'
        ? variants.find((v) => v.sellPrice === filterPrice) ??
          variants.find((v) => filterPrice >= v.marketMin && filterPrice <= v.marketMax)
        : null;

    const thumbnailUrl = matchedVariant?.imageUrl ?? crop.imageUrl ?? null;
    const titlePrefix = typeof crop.emoji === 'string' ? crop.emoji : '🌱';

    const metaParts = [];
    if (crop.farmingLevel != null) metaParts.push(`Trồng trọt Lv ${crop.farmingLevel}`);
    if (crop.harvestCount != null) metaParts.push(`${crop.harvestCount} lần thu hoạch`);
    if (crop.seedPrice != null) metaParts.push(`Hạt giống: ${formatPrice(crop.seedPrice)} ${MARKET_CONFIG.CURRENCY}`);

    const summaryLines = [
      metaParts.length ? `📌 ${metaParts.join(' • ')}` : null,
      baseSell != null
        ? `💵 Giá bán (Thường): **${formatPrice(baseSell)} ${MARKET_CONFIG.CURRENCY}**`
        : null,
      minMarket != null && maxMarket != null
        ? `📊 Khoảng giá Chợ Xanh: **${formatPrice(minMarket)} – ${formatPrice(maxMarket)} ${MARKET_CONFIG.CURRENCY}**`
        : null,
      typeof filterPrice === 'number'
        ? `🔎 Đang đối chiếu mức giá: **${formatPrice(filterPrice)} ${MARKET_CONFIG.CURRENCY}**`
        : null,
    ].filter(Boolean);

    const variantLines = variants.length
      ? variants.map((variant) => formatVariantLine(variant, filterPrice))
      : ['*Chưa có dữ liệu biến thể chi tiết trong DB.*'];

    const embed = new EmbedBuilder()
      .setColor(BOT_CONFIG.EMBED_COLOR)
      .setTitle(`${titlePrefix} Thu hoạch và giá • ${crop.name}`)
      .setURL(
        crop.slug
          ? `${MARKET_CONFIG.CROPS_CATALOG_URL}${crop.slug}/`
          : MARKET_CONFIG.CROPS_CATALOG_URL,
      )
      .setDescription(
        [...summaryLines, '', `**Bảng biến thể (${variants.length})**`, ...variantLines].join('\n'),
      )
      .setFooter({ text: 'Dữ liệu nông sản lưu trong MongoDB • Nguồn Gameta' });

    if (thumbnailUrl) {
      embed.setThumbnail(thumbnailUrl);
    }

    const select = new StringSelectMenuBuilder()
      .setCustomId(INFO_CROP_SELECT_ID)
      .setPlaceholder('Chọn nông sản để xem chi tiết')
      .addOptions(
        crops.slice(0, MARKET_CONFIG.MAX_SELECT_OPTIONS).map((item) => {
          const itemBase = item.baseSellPrice ?? item.seedPrice;
          const itemMin = item.marketMinPrice ?? (itemBase != null ? Math.floor(itemBase / 2) : null);
          const itemMax = item.marketMaxPrice ?? (itemBase != null ? itemBase * 2 : null);
          const desc =
            itemBase != null && itemMin != null && itemMax != null
              ? `Bán: ${itemBase} ${MARKET_CONFIG.CURRENCY} • Chợ: ${itemMin}–${itemMax} ${MARKET_CONFIG.CURRENCY}`
              : 'Xem chi tiết nông sản';

          return {
            label: item.name,
            description: desc,
            value: item._id,
            emoji: item.emojiId ? { id: item.emojiId } : item.emoji || '🌱',
            default: item._id === crop._id,
          };
        }),
      );

    return {
      cropId: crop._id,
      message: {
        embeds: [embed],
        components: [new ActionRowBuilder().addComponents(select)],
      },
    };
  }
}
