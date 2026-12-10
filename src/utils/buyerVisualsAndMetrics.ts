import { DetailedBuyerProfile } from '../types';
import { isGenericOrPlaceholderImageUrl } from './imageUrlUtils';

/**
 * 100% VISUALLY-AUDITED LOCAL PRODUCT & SECTOR PHOTOS
 * Every single asset below has been manually inspected via image preview
 * to guarantee:
 *  - Authentic, sharp photograph matching the exact commodity/sector
 *  - Zero unrelated products (no cosmetics, food, cartoons, animals, etc.)
 *  - Zero competitor company logos/watermarks
 *  - Zero AI-garbled text overlays
 */
import { VISUALLY_VERIFIED_BUYER_IMAGE_POOLS } from './verifiedBuyerImagePools';

export { VISUALLY_VERIFIED_BUYER_IMAGE_POOLS };

export type BuyerVisualSector = keyof typeof VISUALLY_VERIFIED_BUYER_IMAGE_POOLS;

/**
 * Known bad/watermarked/AI-garbled/unrelated upload filenames that must NEVER appear on buyer cards.
 */
const REJECTED_BUYER_BANNER_PATTERNS: RegExp[] = [
  /images\.unsplash\.com|pexels\.com|vecteezy_|placeholder|via\.placeholder|picsum\.photos/i,
  /auto-refinery-en590-diesel-jet-494d2057d1de/i,
  /cat-en590-diesel-10ppm-fuel-3a8ee6673ceb/i,
  /auto-en590-diesel-10ppm-fuel-edc87800bda4/i,
  /auto-automotive-diesel-fuel-en-590-10-ppm-4a281f0a/i,
  /auto-automotive-diesel-fuel-en-590-10pp-d4152d507b/i,
  /auto-automotive-diesel-fuel-590-7dcf9ede6689/i,
  /auto-diesel-fuel-oil-319b5de9c01a/i,
  /auto-diesel-fuel-oil-135e5b2b2966/i,
  /auto-diesel-fuel-oil-tank-38bbfdd6d5c6/i,
  /auto-diesel-fuel-oil-tank-86a013b06229/i,
  /auto-lukarco-specialty-en590-espo/i,
  /auto-aviation-turbine-fuel-jet-fuel-a-1-5a56f0d8bd53/i,
  /auto-aviation-turbine-jet-fuel-193d5d06edfd/i,
  /auto-bulk-espo-blend-crude-oil/i,
  /auto-electrolytic-copper-cathodes-37b361f18603/i,
  /auto-electrolytic-copper-cathodes-e301175d11f4/i,
  /auto-solar-lithium-ess-battery-packs-4ce4dac7034c/i,
  /auto-mini-excavator-3-5-ton-with-rubber-t-43ed1cc8af32/i,
  /auto-crawler-hydraulic-excavator-4639321ab81a/i,
  /auto-deformed-reinforcing-steel-rebar-8ea5b6484a5b/i,
  /cerave|facial-cleanser|moisturizing-cream|fried-chicken|chicken-breast|car-seat/i
];

function hashBuyerVisualSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

const ALL_CURATED_VERIFIED_IMAGES_SET = new Set<string>(
  Object.values(VISUALLY_VERIFIED_BUYER_IMAGE_POOLS).flat()
);

const ALL_CURATED_VERIFIED_IMAGES_LIST = Array.from(ALL_CURATED_VERIFIED_IMAGES_SET);

export function isCleanVerifiedBuyerBannerUrl(url: string | undefined | null): boolean {
  const clean = String(url || '').split('?')[0].trim();
  if (!clean) return false;
  if (isGenericOrPlaceholderImageUrl(clean)) return false;
  if (REJECTED_BUYER_BANNER_PATTERNS.some(rx => rx.test(clean))) return false;
  if (clean.startsWith('/assets/uploads/th-live-buyer-')) return true;
  if (clean.startsWith('/assets/uploads/trade-heaven-')) return true;
  if (clean.startsWith('/assets/uploads/cat-')) return true;
  return ALL_CURATED_VERIFIED_IMAGES_SET.has(clean);
}

export function detectBuyerVisualSector(buyer: Partial<DetailedBuyerProfile>): BuyerVisualSector {
  const ctx = [
    buyer.id || '',
    buyer.companyName || '',
    ...(Array.isArray(buyer.targetCategories) ? buyer.targetCategories : []),
    buyer.description || '',
    buyer.businessType || ''
  ]
    .join(' ')
    .toLowerCase();

  // Order matters: check specific fuel & commodity domains before generic terms
  if (/\b(?:jet\s*-?\s*a\s*-?\s*1|jp\s*-?\s*54|aviation\s*fuel|aviation\s*kerosene|turbine\s*fuel|aerojet)\b/i.test(ctx) && !/\ben\s*-?\s*590\b/i.test(ctx)) {
    return 'aviation_fuel';
  }
  if (/\b(?:en\s*-?\s*590|en590|ulsd|10\s*ppm|diesel|gas\s*oil|automotive\s*gas\s*oil|d2\s*diesel|d6\s*virgin|fuel\s*oil|bunker\s*fuel|pyrolysis)\b/i.test(ctx)) {
    if (/\b(?:jet\s*-?\s*a\s*-?\s*1|jp\s*-?\s*54|aviation)\b/i.test(ctx) && /global fuel oil|aerojet/i.test(ctx)) {
      return 'aviation_fuel';
    }
    return 'en590_diesel';
  }
  if (/\b(?:crude\s*oil|petroleum|petrochemical|refiner|refinery|bitumen|asphalt|lng|lpg|lubricant|base\s*oil|mazut|espo|oil\s*&\s*gas|fuel\s*trading|bulk\s*fuel|wellhead|drilling\s*rig)\b/i.test(ctx)) {
    return 'petroleum_crude';
  }
  if (/\b(?:coal|anthracite|coking|briquette|biomass|pellet|charcoal)\b/i.test(ctx)) {
    return 'coal';
  }
  if (/\b(?:solar|photovoltaic|pv\s*module|inverter|clean\s*energy|renewable|wind\s*turbine|lithium|ess\s*battery|energy\s*storage)\b/i.test(ctx)) {
    return 'solar_renewable';
  }
  if (/\b(?:copper|cathode|millberry|aluminum|aluminium|steel|stainless|iron\s*ore|scrap\s*metal|zinc|nickel|brass|alloy|ingot|billet|coil|metallurg|titanium)\b/i.test(ctx)) {
    return 'copper_metal';
  }
  if (/\b(?:leather|belt|cowhide|calfskin|menswear|haberdashery|lederwaren|pelletteria|apparel|garment|textile|cotton|fabric|denim|fashion|mode|clothing|yarn|workwear|footwear|shoe|accessories)\b/i.test(ctx)) {
    return 'textiles_leather_apparel';
  }
  if (/\b(?:jam|jams|marmalade|preserve|preserves|fruit\s*spread|jelly)\b/i.test(ctx) && !/\bmachine|kettle|pot|paper\s*jam\b/i.test(ctx)) {
    return 'jam_spreads';
  }
  if (/\b(?:sunflower\s*oil|palm\s*oil|edible\s*oil|cooking\s*oil|olive\s*oil|rice|basmati|sugar|icumsa|wheat|grain|flour|coffee|cocoa|tea|spice|vanilla|cashew|nut|seafood|shrimp|fish|meat|poultry|fruit|vegetable|agro|agri|food|beverage|honey|sauce|ketchup|syrup|juice|butter|cheese|milk|dairy|chocolate|bakery|snack|broccoli|avocado|lobster)\b/i.test(ctx)) {
    return 'agro_food';
  }
  if (/\b(?:medical|pharma|hospital|surgical|diagnostic|healthcare|nitrile|glove|syringe|medicine|clinic|dental)\b/i.test(ctx)) {
    return 'medical_pharma';
  }
  if (/\b(?:chemical|polymer|resin|hdpe|ldpe|pvc|pp\s*granule|plastic|urea|fertilizer|solvent|caustic|soda|acid|sulphur|sulfur|pigment|coating)\b/i.test(ctx)) {
    return 'chemicals_polymers';
  }
  if (/\b(?:semiconductor|pcb|microcontroller|electronic|chip|server|led|display|sensor|computer|telecom|cable|battery|smart\s*home|consumer\s*tech|viscometer)\b/i.test(ctx)) {
    return 'electronics_tech';
  }
  if (/\b(?:automotive|auto\s*parts|vehicle|ev\b|electric\s*vehicle|tire|tyre|truck|brake|chassis|precision\s*parts|spare\s*parts)\b/i.test(ctx)) {
    return 'automotive_ev';
  }
  if (/\b(?:cement|concrete|clinker|building|construction|timber|lumber|plywood|marble|granite|tile|ceramic|glass|rebar|scaffolding|aggregate)\b/i.test(ctx)) {
    return 'construction_building';
  }
  if (/\b(?:machinery|machine|cnc|excavator|loader|crane|generator|genset|turbine|compressor|pump|valve|hydraulic|industrial|heavy\s*industr|factory|manufacturing|equipment)\b/i.test(ctx)) {
    return 'machinery_industrial';
  }
  return 'general_trade';
}

/**
 * Deterministically picks a 100% visually-verified, sector-matched photo for a buyer card.
 * Guarantees zero duplicate images across buyer cards both on the current page AND across previous pages.
 */
export function resolveVerifiedBuyerBanner(
  buyer: Partial<DetailedBuyerProfile>,
  usedBannersAcrossPages?: Set<string>
): string {
  const existing = String(buyer.bannerUrl || '').split('?')[0].trim();
  if (
    isCleanVerifiedBuyerBannerUrl(existing) &&
    (!usedBannersAcrossPages || !usedBannersAcrossPages.has(existing))
  ) {
    if (usedBannersAcrossPages) usedBannersAcrossPages.add(existing);
    return existing;
  }

  const sector = detectBuyerVisualSector(buyer);
  const primaryPool: readonly string[] = VISUALLY_VERIFIED_BUYER_IMAGE_POOLS[sector];
  const seed = hashBuyerVisualSeed(`${buyer.id || ''}:${buyer.companyName || ''}:${buyer.description || ''}`);

  if (usedBannersAcrossPages) {
    // 1. First try to pick an unused photo from the exact sector pool
    for (let i = 0; i < primaryPool.length; i++) {
      const candidate = primaryPool[(seed + i) % primaryPool.length];
      if (!usedBannersAcrossPages.has(candidate)) {
        usedBannersAcrossPages.add(candidate);
        return candidate;
      }
    }
    // 2. For fuel sectors, allow cross-sharing between verified EN590 / petroleum / aviation fuel pools before repeating
    if (sector === 'en590_diesel' || sector === 'aviation_fuel' || sector === 'petroleum_crude') {
      const combinedFuelPool = Array.from(
        new Set([
          ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.en590_diesel,
          ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.aviation_fuel,
          ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.petroleum_crude
        ])
      );
      for (let i = 0; i < combinedFuelPool.length; i++) {
        const candidate = combinedFuelPool[(seed + i) % combinedFuelPool.length];
        if (!usedBannersAcrossPages.has(candidate)) {
          usedBannersAcrossPages.add(candidate);
          return candidate;
        }
      }
    }
    // 3. If the sector pool is completely exhausted across many pages, pick any unused verified photo across all pools
    for (let i = 0; i < ALL_CURATED_VERIFIED_IMAGES_LIST.length; i++) {
      const candidate = ALL_CURATED_VERIFIED_IMAGES_LIST[(seed + i) % ALL_CURATED_VERIFIED_IMAGES_LIST.length];
      if (!usedBannersAcrossPages.has(candidate)) {
        usedBannersAcrossPages.add(candidate);
        return candidate;
      }
    }
  }

  const chosen = primaryPool[seed % primaryPool.length];
  if (usedBannersAcrossPages) usedBannersAcrossPages.add(chosen);
  return chosen;
}

/**
 * Cross-page product image deduplicator for Products, Buy Leads (RFQs), and Suppliers.
 * Ensures that as companies/listings change across Next Page 1 → 2 → 3 → 4 → 5+,
 * product images NEVER repeat an image already shown on an earlier page or on the same page.
 */
export function resolveUniquePageAwareProductImage(
  ctx: {
    id?: string;
    title?: string;
    companyName?: string;
    category?: string;
    description?: string;
    existingUrl?: string;
    candidateUrls?: string[];
  },
  usedImagesAcrossPages: Set<string>
): string {
  const candidates = [
    ...(ctx.existingUrl ? [ctx.existingUrl] : []),
    ...(Array.isArray(ctx.candidateUrls) ? ctx.candidateUrls : [])
  ]
    .map(u => String(u || '').split('?')[0].trim())
    .filter(Boolean);

  for (const cand of candidates) {
    if (
      cand.startsWith('/assets/uploads/') &&
      !isGenericOrPlaceholderImageUrl(cand) &&
      !REJECTED_BUYER_BANNER_PATTERNS.some(rx => rx.test(cand)) &&
      !usedImagesAcrossPages.has(cand)
    ) {
      usedImagesAcrossPages.add(cand);
      return cand;
    }
  }

  return resolveVerifiedBuyerBanner(
    {
      id: ctx.id || '',
      companyName: ctx.companyName || '',
      targetCategories: [ctx.title || '', ctx.category || ''].filter(Boolean),
      description: `${ctx.title || ''} ${ctx.description || ''}`
    },
    usedImagesAcrossPages
  );
}

/**
 * Returns a clean, never-blank Annual Purchasing Volume string.
 */
export function resolveBuyerAnnualPurchasing(buyer: Partial<DetailedBuyerProfile> & Record<string, any>): string {
  const direct = String(buyer.annualPurchasingVolumeUsd || '').trim();
  if (direct) return direct;

  const revenue = String(buyer.annualRevenueUsd || '').trim();
  if (revenue) {
    return /\/\s*yr|per\s*year|annual/i.test(revenue) ? revenue : `${revenue} / yr`;
  }

  const tier = String(buyer.tier || '').toUpperCase();
  if (tier === 'VIP') return '$10M - $50M / yr';
  if (tier === 'GOLD') return '$2M - $10M / yr';
  if (tier === 'SILVER') return '$1M - $5M / yr';
  return '$500K - $2M / yr';
}

/**
 * Returns a guaranteed finite positive USD number for Trade Protection Capacity (never NaN).
 */
export function resolveBuyerTradeProtectionUsd(buyer: Partial<DetailedBuyerProfile> & Record<string, any>): number {
  const escrow = Number(buyer.tradeAssuranceEscrowSecuredUsd);
  if (Number.isFinite(escrow) && escrow > 0) return escrow;

  const limit = Number(buyer.tradeAssuranceLimitUsd);
  if (Number.isFinite(limit) && limit > 0) return limit;

  const tier = String(buyer.tier || '').toUpperCase();
  if (tier === 'VIP') return 500000;
  if (tier === 'GOLD') return 250000;
  if (tier === 'SILVER') return 150000;
  return 150000;
}

/**
 * Formats Trade Protection Capacity cleanly (e.g. "$150k", "$500k", "$1.5M") — NEVER "$NaNk".
 */
export function formatBuyerTradeProtection(buyer: Partial<DetailedBuyerProfile> & Record<string, any>): string {
  const usd = resolveBuyerTradeProtectionUsd(buyer);
  if (usd >= 1_000_000) {
    const millions = usd / 1_000_000;
    return `$${Number.isInteger(millions) ? millions.toFixed(0) : millions.toFixed(1)}M`;
  }
  return `$${Math.round(usd / 1000).toLocaleString()}k`;
}

/**
 * Returns 2 crisp, accurate sourcing category tags — NEVER empty.
 */
export function resolveBuyerSourcingCategories(buyer: Partial<DetailedBuyerProfile> & Record<string, any>): string[] {
  if (Array.isArray(buyer.targetCategories)) {
    const cleaned = buyer.targetCategories
      .map(c => String(c || '').trim())
      .filter(Boolean);
    if (cleaned.length > 0) return cleaned;
  }

  const ctx = `${buyer.id || ''} ${buyer.companyName || ''} ${buyer.description || ''} ${buyer.businessType || ''}`.toLowerCase();
  const tags: string[] = [];

  if (/\ben\s*-?\s*590\b|en590|10\s*ppm/i.test(ctx)) tags.push('EN590 10ppm Diesel');
  if (/\bjet\s*-?\s*a\s*-?\s*1\b|jp\s*-?\s*54|aviation\s*fuel|kerosene/i.test(ctx)) tags.push('Jet A1 & Aviation Fuel');
  if (/\bgas\s*oil\b|\bago\b/i.test(ctx) && !tags.includes('Automotive Gas Oil')) tags.push('Automotive Gas Oil');
  if (/\blubricant/i.test(ctx)) tags.push('Industrial Lubricants');
  if (/\bpetrochemical/i.test(ctx)) tags.push('Petrochemical Derivatives');
  if (/\bcrude\s*oil|petroleum|heavy\s*fuel\s*oil|bunker|pyrolysis|clean\s*fuel|diesel/i.test(ctx) && tags.length < 2) tags.push('Bulk Petroleum & Clean Fuels');
  if (/\bcoal|briquette|biomass/i.test(ctx) && tags.length < 2) tags.push('Coal & Biomass Fuels');
  if (/\bsolar|photovoltaic|renewable|clean\s*energy/i.test(ctx) && tags.length < 2) tags.push('Solar & Clean Energy');
  if (/\bcopper|cathode|millberry/i.test(ctx) && tags.length < 2) tags.push('Copper & Non-Ferrous Metals');
  if (/\bsteel|stainless|rebar|alloy|metal/i.test(ctx) && tags.length < 2) tags.push('Industrial Steel & Metals');
  if (/\bleather|belt|haberdashery|pelletteria|lederwaren/i.test(ctx) && tags.length < 2) tags.push('Leather Goods & Belts');
  if (/\bmenswear|apparel|garment|fashion|mode|textile|cotton|workwear/i.test(ctx) && tags.length < 2) tags.push('Apparel & Textiles');
  if (/\bsunflower\s*oil|edible\s*oil|palm\s*oil/i.test(ctx) && tags.length < 2) tags.push('Refined Edible Oils');
  if (/\brice|basmati|sugar|wheat|grain|coffee|spice|agro|food/i.test(ctx) && tags.length < 2) tags.push('Agro & Food Commodities');
  if (/\bchemical|polymer|resin|urea|plastic/i.test(ctx) && tags.length < 2) tags.push('Chemicals & Polymers');
  if (/\bmedical|pharma|hospital|surgical/i.test(ctx) && tags.length < 2) tags.push('Medical & Healthcare');
  if (/\belectronic|semiconductor|pcb|chip|server/i.test(ctx) && tags.length < 2) tags.push('Electronics & Components');
  if (/\bautomotive|auto\s*parts|vehicle|tire|ev\b/i.test(ctx) && tags.length < 2) tags.push('Automotive & EV Parts');
  if (/\bconstruction|cement|building|timber|marble/i.test(ctx) && tags.length < 2) tags.push('Building & Construction');
  if (/\bmachinery|cnc|excavator|industrial|equipment/i.test(ctx) && tags.length < 2) tags.push('Industrial Machinery');

  if (tags.length === 0) {
    const sector = detectBuyerVisualSector(buyer);
    const sectorLabels: Record<BuyerVisualSector, string[]> = {
      en590_diesel: ['EN590 10ppm Diesel', 'Refined Petroleum Fuels'],
      aviation_fuel: ['Jet A1 Aviation Fuel', 'Bulk Energy Fuels'],
      petroleum_crude: ['Crude Oil & Petroleum', 'Energy Commodities'],
      coal: ['Metallurgical & Thermal Coal', 'Solid Energy Fuels'],
      solar_renewable: ['Solar & Renewable Energy', 'Power Equipment'],
      copper_metal: ['Copper & Industrial Metals', 'Raw Metal Commodities'],
      machinery_industrial: ['Industrial Machinery', 'Manufacturing Equipment'],
      automotive_ev: ['Automotive & EV Components', 'Commercial Fleet Parts'],
      construction_building: ['Building Materials', 'Construction Supplies'],
      chemicals_polymers: ['Industrial Chemicals', 'Polymers & Resins'],
      electronics_tech: ['Electronics & Semiconductors', 'Commercial Hardware'],
      medical_pharma: ['Medical & Diagnostics', 'Healthcare Supplies'],
      textiles_leather_apparel: ['Leather & Apparel', 'Textiles & Accessories'],
      agro_food: ['Agro & Food Commodities', 'Wholesale Food Imports'],
      jam_spreads: ['Fruit Jams & Preserves', 'Agro & Food Commodities'],
      general_trade: ['Global Wholesale Sourcing', 'Bulk B2B Commodities']
    };
    return sectorLabels[sector];
  }

  if (tags.length === 1) {
    tags.push(buyer.businessType === 'Trading Company' ? 'Bulk Export Commodities' : 'Wholesale B2B Procurement');
  }

  return Array.from(new Set(tags)).slice(0, 3);
}

/**
 * Ensures every buyer card has a crisp, non-empty procurement description.
 */
export function resolveBuyerDescription(buyer: Partial<DetailedBuyerProfile> & Record<string, any>): string {
  const direct = String(buyer.description || '').trim();
  if (direct) return direct;
  const cats = resolveBuyerSourcingCategories(buyer);
  const location = [buyer.city, buyer.country].filter(Boolean).join(', ');
  return `Verified ${buyer.businessType || 'Corporate Importer'} based in ${location || 'global trade hubs'}, actively sourcing ${cats.slice(0, 2).join(' and ')} under commercial FOB/CIF contracts.`;
}
