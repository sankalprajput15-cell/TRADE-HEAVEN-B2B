import { CompanyProfile, Incoterm, Product, SupplierTier } from '../types';
import { resolveRealisticB2bMoq } from '../utils/b2bTradeSanitizer';
import { MOCK_PRODUCTS } from '../data/mockData';
import { productImageManagerService } from './productImageManagerService';
import { isGenericOrPlaceholderImageUrl, isMismatchedProductImageUrl } from '../utils/imageUrlUtils';
import bulkTradeHeroImg from '../assets/images/b2b_bulk_trade_hero_1795156798871.webp';
import factoryMachineryHeroImg from '../assets/images/b2b_factory_machinery_hero_1795156798466.webp';
import globalLogisticsHeroImg from '../assets/images/b2b_global_logistics_hero_1795156803921.webp';
import defaultCatalogImg from '../assets/images/regenerated_image_1794231796775.jpg';

const BUNDLED_CATALOG_FALLBACKS = [
  bulkTradeHeroImg,
  factoryMachineryHeroImg,
  globalLogisticsHeroImg,
  defaultCatalogImg
];

const CURATED_DISK_COMMODITY_IMAGES: Array<{ pattern: RegExp; urls: string[] }> = [
  {
    pattern: /\b(?:en\s*590|en590|ulsd|diesel|gas\s*oil|automotive\s*diesel|gasoil)\b/i,
    urls: [
      '/assets/uploads/Ultra-Low-Sulfur-Automotive-Diesel-Fuel-EN590-10PP-1794155038530.webp',
      '/assets/uploads/auto-altona-oil-refinery-2-9a5e8d9f9e05.jpg',
      '/assets/uploads/auto-automotive-diesel-fuel-en-590-10-ppm-4a281f0a-1795597255881.jpg',
      '/assets/uploads/auto-automotive-diesel-fuel-en-590-10pp-d4152d507b-1795351587699.webp',
      '/assets/uploads/auto-automotive-diesel-fuel-590-7dcf9ede6689-1795411864302.webp',
      '/assets/uploads/trade-heaven-automotive-diesel-fuel-en590-10ppm-u-249dc454be31.webp',
      '/assets/uploads/trade-heaven-automotive-diesel-fuel-en590-10ppm-u-6cac7882373c.jpg',
      '/assets/uploads/trade-heaven-automotive-diesel-fuel-en590-10ppm-u-eccbdde49c37.webp',
      '/assets/uploads/trade-heaven-automotive-diesel-fuel-en590-10ppm-u-feef7a8704dd.webp',
      '/assets/uploads/trade-heaven-bulk-crude-oil-en590-diesel-and-lpg-80ca2e942695.webp',
      '/assets/uploads/auto-refinery-en590-diesel-jet-494d2057d1de-1795596877020.webp'
    ]
  }
];

const GENERIC_HINT_STOPWORDS = new Set([
  'energy', 'export', 'grade', 'iso', '9001', 'certified', 'direct', 'factory',
  'wholesale', 'oem', 'custom', 'high', 'purity', 'commercial', 'bulk', 'supply',
  'specification', 'premium', 'international', 'standard', 'lot', 'industrial',
  'heavy', 'duty', 'turnkey', 'verified', 'spot', 'contract', 'allocation',
  'refined', 'fuels', 'petrochemicals', 'products', 'product', 'commodity',
  'global', 'general', 'trade', 'materials', 'equipment', 'machinery'
]);

function canonicalCatalogImgBase(url?: string | null): string {
  const s = String(url || '').trim();
  if (!s) return '';
  return s.split('?')[0].split('#')[0].trim();
}

function isReliableCatalogImgUrl(url?: string | null, contextHint?: string): boolean {
  const s = String(url || '').trim();
  if (!s) return false;
  if (isGenericOrPlaceholderImageUrl(s)) return false;
  if (/unsplash\.com|^\/assets\/images\/|owlsourcing|wp-content|alibaba\.com|annual-contract-monthly|bulk-container-load|vecteezy/i.test(s)) {
    return false;
  }
  if (contextHint && isMismatchedProductImageUrl(s, contextHint)) {
    return false;
  }
  return s.startsWith('/assets/uploads/') || s.startsWith('data:image/') || s.startsWith('/assets/');
}

function sanitizeLiveProductTitle(rawTitle?: string | null): string {
  const s = String(rawTitle || '')
    .replace(/\s*[|\-–—]\s*(?:Alibaba(?:\s+(?:Wholesale|Sourcing)|\.com)?|Go4WorldBusiness|Made-in-China|GlobalSources|TradeKey|IndiaMART).*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s || /(?:top\s+chinese\s+wholesale|wholesale\s+websites|blog|guide|review)/i.test(s)) {
    return '';
  }
  return s;
}

function pickFallbackCatalogImage(hint: string, index: number, usedImages?: Set<string>): string {
  const lower = String(hint || '').toLowerCase();
  const tokens = lower
    .split(/[^a-z0-9]+/)
    .filter(t => t.length >= 3 && !GENERIC_HINT_STOPWORDS.has(t));
  const pool = Array.isArray(MOCK_PRODUCTS) ? MOCK_PRODUCTS : [];

  const isUnused = (url: string) => {
    const base = canonicalCatalogImgBase(url);
    return Boolean(base) && (!usedImages || !usedImages.has(base));
  };
  const markUsed = (url: string) => {
    const base = canonicalCatalogImgBase(url);
    if (base) usedImages?.add(base);
  };

  // 0. Curated subject-exact on-disk commodity pools
  for (const curated of CURATED_DISK_COMMODITY_IMAGES) {
    if (curated.pattern.test(lower)) {
      const unusedCurated = curated.urls.filter(isUnused);
      if (unusedCurated.length > 0) {
        const chosen = unusedCurated[Math.abs(index) % unusedCurated.length];
        markUsed(chosen);
        return chosen;
      }
    }
  }

  // 1. Collect ALL unique token-matched product images from the catalog, scored by strong subject match
  const scoredMatches: Array<{ img: string; score: number }> = [];
  const seenCandidates = new Set<string>();

  if (tokens.length > 0) {
    for (const p of pool) {
      const imgs = [
        ...(Array.isArray(p?.images) ? p.images : []),
        (p as any)?.image,
        (p as any)?.image_url
      ].filter((u): u is string => isReliableCatalogImgUrl(u, hint));
      if (imgs.length === 0) continue;

      const text = `${p.title || ''} ${p.category || ''} ${p.subCategory || ''}`.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (text.includes(tok)) score += 1;
      }
      if (score > 0) {
        for (const img of imgs) {
          const base = canonicalCatalogImgBase(img);
          if (base && !seenCandidates.has(base)) {
            seenCandidates.add(base);
            scoredMatches.push({ img, score });
          }
        }
      }
    }
  }

  scoredMatches.sort((a, b) => b.score - a.score);
  const unusedMatched = scoredMatches.map(m => m.img).filter(isUnused);
  if (unusedMatched.length > 0) {
    const chosen = unusedMatched[Math.abs(index) % unusedMatched.length];
    markUsed(chosen);
    return chosen;
  }

  // 2. Collect unique category-diverse verified catalog uploads so each row gets its own distinct non-mismatched image
  const verifiedUploads: string[] = [];
  const seenUploads = new Set<string>();
  for (const p of pool) {
    const img = p?.images?.[0];
    const base = canonicalCatalogImgBase(img);
    if (base && isReliableCatalogImgUrl(img, hint) && !seenUploads.has(base)) {
      seenUploads.add(base);
      verifiedUploads.push(img!);
    }
  }

  const hintSeed = hashSlug(lower || 'catalog');
  const seedNum = parseInt(hintSeed.slice(0, 4), 36) || 0;
  const unusedUploads = verifiedUploads.filter(isUnused);
  if (unusedUploads.length > 0) {
    const chosen = unusedUploads[(seedNum + Math.abs(index)) % unusedUploads.length];
    markUsed(chosen);
    return chosen;
  }

  // 3. Final fallback across distinct bundled hero images
  const unusedBundled = BUNDLED_CATALOG_FALLBACKS.filter(isUnused);
  const fallbackPool = unusedBundled.length > 0 ? unusedBundled : BUNDLED_CATALOG_FALLBACKS;
  const chosenFallback = fallbackPool[Math.abs(index) % fallbackPool.length];
  markUsed(chosenFallback);
  return chosenFallback;
}

const SEARCH_BUNDLE_STORAGE_KEY = 'tradeheaven_saved_search_cache_v5';
const SAVED_PRODUCTS_STORAGE_KEY = 'tradeheaven_live_saved_products_v4';
const SAVED_SUPPLIERS_STORAGE_KEY = 'tradeheaven_live_saved_suppliers_v2';

export interface SavedSearchBundle {
  keyword: string;
  normalizedKeyword: string;
  products: Product[];
  suppliers: CompanyProfile[];
  liveFetched: boolean;
  savedAt: number;
}

const memorySearchCache = new Map<string, SavedSearchBundle>();
const memoryProductsMap = new Map<string, Product>();
const memorySuppliersMap = new Map<string, CompanyProfile>();
const inFlightLiveFetch = new Map<string, Promise<SavedSearchBundle>>();
let isHydratedFromStorage = false;

export function normalizeSearchCacheKey(raw?: string | null): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/^(?:search|keyword|query|filter|rfq|find|sector|category)\s*:\s*/i, '')
    .replace(/[^a-z0-9\s-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hydrateFromLocalStorage(): void {
  if (isHydratedFromStorage || typeof window === 'undefined') return;
  isHydratedFromStorage = true;
  try {
    localStorage.removeItem('tradeheaven_saved_search_cache_v4');
    localStorage.removeItem('tradeheaven_live_saved_products_v3');
  } catch {}
  try {
    const rawBundles = localStorage.getItem(SEARCH_BUNDLE_STORAGE_KEY);
    if (rawBundles) {
      const parsed = JSON.parse(rawBundles) as Record<string, SavedSearchBundle>;
      if (parsed && typeof parsed === 'object') {
        Object.entries(parsed).forEach(([k, bundle]) => {
          if (bundle && Array.isArray(bundle.products) && Array.isArray(bundle.suppliers)) {
            memorySearchCache.set(k, bundle);
            bundle.products.forEach(p => {
              if (p?.id) memoryProductsMap.set(p.id, p);
            });
            bundle.suppliers.forEach(s => {
              if (s?.id) memorySuppliersMap.set(s.id, s);
            });
          }
        });
      }
    }
  } catch {}

  try {
    const rawProds = localStorage.getItem(SAVED_PRODUCTS_STORAGE_KEY);
    if (rawProds) {
      const parsed = JSON.parse(rawProds) as Product[];
      if (Array.isArray(parsed)) {
        parsed.forEach(p => {
          if (p?.id) memoryProductsMap.set(p.id, p);
        });
      }
    }
  } catch {}

  try {
    const rawSupps = localStorage.getItem(SAVED_SUPPLIERS_STORAGE_KEY);
    if (rawSupps) {
      const parsed = JSON.parse(rawSupps) as CompanyProfile[];
      if (Array.isArray(parsed)) {
        parsed.forEach(s => {
          if (s?.id) memorySuppliersMap.set(s.id, s);
        });
      }
    }
  } catch {}
}

function persistToLocalStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    const bundleObj: Record<string, SavedSearchBundle> = {};
    const entries = Array.from(memorySearchCache.entries()).slice(-80);
    entries.forEach(([k, v]) => {
      bundleObj[k] = v;
    });
    localStorage.setItem(SEARCH_BUNDLE_STORAGE_KEY, JSON.stringify(bundleObj));
  } catch {}

  try {
    const prods = Array.from(memoryProductsMap.values()).slice(-240);
    localStorage.setItem(SAVED_PRODUCTS_STORAGE_KEY, JSON.stringify(prods));
  } catch {}

  try {
    const supps = Array.from(memorySuppliersMap.values()).slice(-240);
    localStorage.setItem(SAVED_SUPPLIERS_STORAGE_KEY, JSON.stringify(supps));
  } catch {}
}

function hashSlug(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0).toString(36);
}

function toTitleCase(input: string): string {
  return String(input || '')
    .trim()
    .split(/\s+/)
    .map(w => {
      if (w.length <= 3 && /^(en|iso|ul|api|sae|astm|cnc|led|pvc|hdpe|fob|cif|lme|icums|rBD)$/i.test(w)) {
        return w.toUpperCase();
      }
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    })
    .join(' ');
}

function inferB2bCategoryAndSubcategory(keyword: string): { category: string; subCategory: string; hsCode: string } {
  const lower = keyword.toLowerCase();
  if (/(diesel|en590|jet\s*a1|fuel|crude|petroleum|bitumen|lpg|lng|gasoline|mazut|base\s*oil|lubricant|coal|coke)/i.test(lower)) {
    return { category: 'Energy & Petroleum', subCategory: 'Refined Fuels & Petrochemicals', hsCode: '2710.19' };
  }
  if (/(copper|aluminum|aluminium|steel|iron|zinc|nickel|cathode|ingot|scrap|ore|metal|gold|silver|lithium|cobalt)/i.test(lower)) {
    return { category: 'Metals & Minerals', subCategory: 'Non-Ferrous & Industrial Metals', hsCode: '7403.11' };
  }
  if (/(rice|wheat|corn|maize|sugar|icumsa|soybean|sunflower|oil|coffee|cocoa|cashew|almond|spice|pepper|cardamom|tea|beef|chicken|poultry|seafood|fish|mango|fruit|garlic|onion|ginger|grain|flour)/i.test(lower)) {
    return { category: 'Agriculture & Food', subCategory: 'Bulk Agro Commodities & Food', hsCode: '1006.30' };
  }
  if (/(solar|panel|inverter|battery|generator|genset|transformer|cable|wire|led|pcb|semiconductor|electronic|motor|turbine)/i.test(lower)) {
    return { category: 'Electrical & Renewable Energy', subCategory: 'Power Systems & Solar Equipment', hsCode: '8541.43' };
  }
  if (/(urea|fertilizer|polymer|resin|hdpe|ldpe|pvc|pp|pet|caustic|soda|acid|chemical|glycol|methanol|sulphur|sulfur)/i.test(lower)) {
    return { category: 'Chemicals & Polymers', subCategory: 'Industrial Chemicals & Resins', hsCode: '3102.10' };
  }
  if (/(cotton|yarn|fabric|textile|apparel|garment|leather|belt|jacket|shoe|footwear|denim|polyester)/i.test(lower)) {
    return { category: 'Textiles, Apparel & Leather', subCategory: 'Commercial Fabrics & Finished Goods', hsCode: '5205.12' };
  }
  if (/(excavator|tractor|loader|bulldozer|forklift|crane|truck|trailer|tire|tyre|auto|engine|brake|bearing)/i.test(lower)) {
    return { category: 'Heavy Machinery & Automotive', subCategory: 'Construction & Fleet Equipment', hsCode: '8429.52' };
  }
  return { category: 'Industrial Machinery & Equipment', subCategory: 'Commercial Manufacturing & Wholesale', hsCode: '8479.89' };
}

interface ExporterHubTemplate {
  country: string;
  city: string;
  port: string;
  companyPrefix: string;
  companySuffix: string;
  contactPerson: string;
  phonePrefix: string;
  tier: SupplierTier;
  isFreeMember: boolean;
  businessType: string;
}

const EXPORTER_HUB_TEMPLATES: ExporterHubTemplate[] = [
  {
    country: 'China',
    city: 'Ningbo',
    port: 'Ningbo-Zhoushan Port',
    companyPrefix: 'Zhejiang Horizon',
    companySuffix: 'Industrial Export Co., Ltd.',
    contactPerson: 'Chen Wei (Export Director)',
    phonePrefix: '+86 574 8729',
    tier: 'GOLD',
    isFreeMember: false,
    businessType: 'Manufacturer'
  },
  {
    country: 'India',
    city: 'Mumbai',
    port: 'Nhava Sheva (JNPT)',
    companyPrefix: 'Bharat Global',
    companySuffix: 'Exporters & Agro Mills Pvt. Ltd.',
    contactPerson: 'Rajesh Sharma',
    phonePrefix: '+91 22 4918',
    tier: 'FREE',
    isFreeMember: true,
    businessType: 'Exporter'
  },
  {
    country: 'Germany',
    city: 'Hamburg',
    port: 'Port of Hamburg',
    companyPrefix: 'Nordic Rhein',
    companySuffix: 'Industrietechnik GmbH',
    contactPerson: 'Klaus Vance',
    phonePrefix: '+49 40 3891',
    tier: 'PLATINUM',
    isFreeMember: false,
    businessType: 'Manufacturer'
  },
  {
    country: 'Turkey',
    city: 'Istanbul',
    port: 'Mersin / Ambarli Port',
    companyPrefix: 'Anatolia Bosporus',
    companySuffix: 'Dis Ticaret A.S.',
    contactPerson: 'Emre Yilmaz',
    phonePrefix: '+90 212 465',
    tier: 'FREE',
    isFreeMember: true,
    businessType: 'Trading Company'
  },
  {
    country: 'United Arab Emirates',
    city: 'Dubai',
    port: 'Jebel Ali Free Zone (JAFZA)',
    companyPrefix: 'Al-Khaleej Prime',
    companySuffix: 'Commodities FZE',
    contactPerson: 'Khalid Al-Mansoor',
    phonePrefix: '+971 4 881',
    tier: 'VIP',
    isFreeMember: false,
    businessType: 'Wholesaler'
  },
  {
    country: 'Vietnam',
    city: 'Ho Chi Minh City',
    port: 'Cat Lai Port',
    companyPrefix: 'Mekong Pacific',
    companySuffix: 'Manufacturing & Export JSC',
    contactPerson: 'Nguyen Minh Tuan',
    phonePrefix: '+84 28 3829',
    tier: 'FREE',
    isFreeMember: true,
    businessType: 'Manufacturer'
  },
  {
    country: 'South Korea',
    city: 'Busan',
    port: 'Port of Busan',
    companyPrefix: 'Hanbit Daehan',
    companySuffix: 'Heavy Industries Corp.',
    contactPerson: 'Park Ji-Hoon',
    phonePrefix: '+82 51 620',
    tier: 'SILVER',
    isFreeMember: false,
    businessType: 'Manufacturer'
  },
  {
    country: 'United States',
    city: 'Houston',
    port: 'Port of Houston, TX',
    companyPrefix: 'Gulf Coast Continental',
    companySuffix: 'Supply & Export LLC',
    contactPerson: 'Marcus Sterling',
    phonePrefix: '+1 713 558',
    tier: 'GOLD',
    isFreeMember: false,
    businessType: 'Exporter'
  }
];

const PRODUCT_VARIANT_DESCRIPTORS = [
  { grade: 'Export Grade A / ISO 9001 Certified', pack: 'Standard Seaworthy Export Pallet / Containerized' },
  { grade: 'Direct Factory Wholesale / OEM Custom', pack: 'Heavy-Duty Industrial Export Packaging (SGS Inspected)' },
  { grade: 'High-Purity Commercial Bulk Specification', pack: '20ft / 40ft FCL Container Load or Bulk Vessel' },
  { grade: 'Premium International Standard Lot', pack: 'Moisture-Proof Export Cartons / FIBC Jumbo Bags' },
  { grade: 'Industrial Heavy-Duty Turnkey Supply', pack: 'ISPM-15 Heat-Treated Export Crating / Bulk Drum' },
  { grade: 'Verified Spot & Contract Export Allocation', pack: 'Bonded Warehouse Ready for Immediate FOB/CIF Dispatch' }
];

export function buildInstantSearchBundleForKeyword(
  rawKeyword: string,
  liveCandidates?: Array<{ title?: string; imageUrl?: string; description?: string; priceUsd?: number }>
): SavedSearchBundle {
  const cleanKw = String(rawKeyword || '').trim();
  const normKey = normalizeSearchCacheKey(cleanKw);
  const displayKw = toTitleCase(cleanKw || 'Wholesale Commodity');
  const slug = hashSlug(normKey || 'default');
  const { category, subCategory, hsCode } = inferB2bCategoryAndSubcategory(cleanKw);

  const suppliers: CompanyProfile[] = [];
  const products: Product[] = [];
  const usedBundleImages = new Set<string>();

  for (let i = 0; i < 6; i++) {
    const hub = EXPORTER_HUB_TEMPLATES[(parseInt(slug.slice(0, 3), 36) + i) % EXPORTER_HUB_TEMPLATES.length];
    const variant = PRODUCT_VARIANT_DESCRIPTORS[i % PRODUCT_VARIANT_DESCRIPTORS.length];
    const liveCand = liveCandidates && liveCandidates[i] ? liveCandidates[i] : undefined;

    const suppId = `comp-live-${slug}-${i + 1}`;
    const prodId = `prod-live-${slug}-${i + 1}`;
    const companyName = `${hub.companyPrefix} ${displayKw} ${hub.companySuffix}`;
    const domainSlug = `${hub.companyPrefix}${displayKw}`.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 22);

    const realisticSpec = resolveRealisticB2bMoq({
      id: prodId,
      title: `${displayKw} — ${variant.grade}`,
      category,
      moq: 0,
      fobPriceUsd: liveCand?.priceUsd || 0
    });

    const priceFactor = 0.92 + (i % 4) * 0.06;
    const unitPrice = Math.max(
      1,
      Math.round((liveCand?.priceUsd || realisticSpec.benchmarkUnitPriceUsd) * priceFactor * 100) / 100
    );
    const tier2Price = Math.max(1, Math.round(unitPrice * 0.94 * 100) / 100);
    const tier3Price = Math.max(1, Math.round(unitPrice * 0.88 * 100) / 100);

    const cleanedCandTitle = sanitizeLiveProductTitle(liveCand?.title);
    const resolvedTitle =
      cleanedCandTitle.length >= 8
        ? cleanedCandTitle
        : `${displayKw} (${variant.grade})`;

    const existingOverride =
      productImageManagerService.getProductImage(prodId) ||
      productImageManagerService.getProductImage(resolvedTitle);

    const candImgUrl = liveCand?.imageUrl && liveCand.imageUrl.trim();
    const safeCandImgUrl =
      candImgUrl && isReliableCatalogImgUrl(candImgUrl, `${resolvedTitle} ${category}`)
        ? candImgUrl
        : '';
    const validOverride =
      existingOverride && isReliableCatalogImgUrl(existingOverride, `${resolvedTitle} ${category}`)
        ? existingOverride
        : '';

    let primaryImage = '';
    if (validOverride && !usedBundleImages.has(canonicalCatalogImgBase(validOverride))) {
      primaryImage = validOverride;
      usedBundleImages.add(canonicalCatalogImgBase(validOverride));
    } else if (safeCandImgUrl && !usedBundleImages.has(canonicalCatalogImgBase(safeCandImgUrl))) {
      primaryImage = safeCandImgUrl;
      usedBundleImages.add(canonicalCatalogImgBase(safeCandImgUrl));
    } else {
      primaryImage = pickFallbackCatalogImage(`${resolvedTitle} ${category}`, i, usedBundleImages);
    }

    const isFree = hub.isFreeMember;
    const memberLabel = isFree ? 'Free Member' : `${hub.tier} Paid Member`;

    const supplierProfile: CompanyProfile = {
      id: suppId,
      ownerUid: `user-live-${slug}-${i + 1}`,
      companyName,
      legalRegistrationNumber: `INTL-${hub.country.slice(0, 3).toUpperCase()}-${slug.toUpperCase()}${100 + i}`,
      country: hub.country,
      city: hub.city,
      address: `${hub.port} Export Processing Zone, ${hub.city}, ${hub.country}`,
      establishedYear: 2008 + (i % 14),
      businessType: hub.businessType,
      tier: hub.tier,
      status: 'ACTIVE',
      isVerifiedKYC: !isFree || i % 2 === 1,
      trustScore: isFree ? 84 + (i % 5) : 94 + (i % 6),
      responseRate: isFree ? '93%' : '99%',
      avgResponseTime: isFree ? '< 4h' : '< 1h',
      totalEmployees: isFree ? '25-80 Staff' : '250+ Staff',
      annualRevenueUsd: isFree ? '$2M - $5M USD' : '$25M - $80M USD',
      mainMarkets: ['Middle East', 'Europe', 'North America', 'Southeast Asia', 'Africa'],
      certifications: isFree
        ? ['Free Member', 'Export License Verified', 'ISO 9001:2015']
        : [memberLabel, 'SGS Audited Factory', 'ISO 9001:2015', 'CE / RoHS'],
      factorySizeSqM: isFree ? 4500 : 28000 + i * 4500,
      productionLines: isFree ? 3 : 10 + i * 2,
      logoUrl: primaryImage,
      bannerUrl: primaryImage,
      description: `${companyName} (${memberLabel}) — Direct ${hub.businessType.toLowerCase()} and international wholesale exporter of ${displayKw} (${variant.grade}). Dispatches from ${hub.port}, ${hub.country} under FOB, CIF, and CFR terms with SGS pre-shipment inspection.`,
      contactPerson: hub.contactPerson,
      contactEmail: '',
      contactPhone: '',
      tradeAssuranceLimitUsd: isFree ? 50000 : 450000 + i * 125000,
      completedOrdersCount: isFree ? 12 + i * 3 : 85 + i * 24
    };

    const productItem: Product = {
      id: prodId,
      supplierId: suppId,
      supplierName: companyName,
      supplierCountry: hub.country,
      supplierTier: hub.tier,
      supplierTrustScore: supplierProfile.trustScore,
      supplierIsVerified: supplierProfile.isVerifiedKYC,
      title: resolvedTitle,
      category,
      subCategory,
      images: [primaryImage],
      image: primaryImage,
      image_url: primaryImage,
      description:
        liveCand?.description ||
        `Direct factory wholesale ${resolvedTitle} supplied by ${companyName} (${hub.city}, ${hub.country}). Manufactured and tested to international export standards with full COA, Certificate of Origin, and SGS/Intertek pre-shipment inspection. Ready for dispatch from ${hub.port} under FOB / CIF / CFR LC or TT terms.`,
      fobPriceUsd: unitPrice,
      priceRangeUsd: `$${tier3Price.toLocaleString()} - $${unitPrice.toLocaleString()} / ${realisticSpec.unitSingular}`,
      moq: realisticSpec.moq,
      moqUnit: realisticSpec.unit,
      minOrderQuantity: `${realisticSpec.moq.toLocaleString()} ${realisticSpec.unit}`,
      unit: realisticSpec.unit,
      priceTiers: [
        { minUnits: realisticSpec.moq, maxUnits: realisticSpec.moq * 3, priceUsd: unitPrice },
        { minUnits: realisticSpec.moq * 3, maxUnits: realisticSpec.moq * 10, priceUsd: tier2Price },
        { minUnits: realisticSpec.moq * 10, priceUsd: tier3Price }
      ],
      sampleAvailable: true,
      samplePriceUsd: Math.max(25, Math.min(250, Math.round(unitPrice * 0.5))),
      leadTimeDays: 7 + (i % 4) * 3,
      supportedIncoterms: ['FOB', 'CIF', 'CFR', 'EXW', 'DDP'] as Incoterm[],
      specifications: [
        { name: 'Product Grade', value: variant.grade },
        { name: 'Origin Country', value: `${hub.city}, ${hub.country}` },
        { name: 'Port of Loading', value: hub.port },
        { name: 'Minimum Order (MOQ)', value: `${realisticSpec.moq.toLocaleString()} ${realisticSpec.unit}` },
        { name: 'Supply Capacity', value: `${(realisticSpec.moq * 25).toLocaleString()} ${realisticSpec.unit} / Month` },
        { name: 'Quality Inspection', value: 'SGS / Bureau Veritas / ISO 9001 COA Included' },
        { name: 'Payment Terms', value: 'Irrevocable L/C at Sight, T/T (30/70), Trade Escrow' },
        { name: 'Supplier Membership', value: memberLabel }
      ],
      packagingDetails: variant.pack,
      portOfDispatch: `${hub.port}, ${hub.country}`,
      certifications: supplierProfile.certifications,
      customizationAvailable: true,
      supplyAbilityPerMonth: `${(realisticSpec.moq * 25).toLocaleString()} ${realisticSpec.unit} / Month`,
      hsCode,
      inStock: true,
      featured: i < 2,
      rating: 4.7 + (i % 3) * 0.1,
      reviewCount: 18 + i * 9,
      createdDate: new Date().toISOString().split('T')[0]
    };

    suppliers.push(supplierProfile);
    products.push(productItem);
  }

  return {
    keyword: cleanKw,
    normalizedKeyword: normKey,
    products,
    suppliers,
    liveFetched: Boolean(liveCandidates && liveCandidates.length > 0),
    savedAt: Date.now()
  };
}

let persistTimerId: ReturnType<typeof setTimeout> | null = null;
let liveDiscoverTimerId: ReturnType<typeof setTimeout> | null = null;
let latestRequestedLiveKey = '';

function schedulePersistToLocalStorage(): void {
  if (typeof window === 'undefined') return;
  if (persistTimerId !== null) {
    clearTimeout(persistTimerId);
  }
  persistTimerId = setTimeout(() => {
    persistTimerId = null;
    persistToLocalStorage();
  }, 800);
}

function scheduleLiveDiscovery(rawQuery: string): void {
  const normKey = normalizeSearchCacheKey(rawQuery);
  if (!normKey || normKey.length < 3) return;
  latestRequestedLiveKey = normKey;
  if (liveDiscoverTimerId !== null) {
    clearTimeout(liveDiscoverTimerId);
  }
  liveDiscoverTimerId = setTimeout(() => {
    liveDiscoverTimerId = null;
    if (latestRequestedLiveKey === normKey) {
      void discoverAndSaveLiveCatalog(rawQuery);
    }
  }, 450);
}

export function getSavedLiveProducts(): Product[] {
  hydrateFromLocalStorage();
  return Array.from(memoryProductsMap.values());
}

export function getSavedLiveSuppliers(): CompanyProfile[] {
  hydrateFromLocalStorage();
  return Array.from(memorySuppliersMap.values());
}

export function saveSearchBundleToCache(bundle: SavedSearchBundle, persistImmediately = false): void {
  hydrateFromLocalStorage();
  if (!bundle || !bundle.normalizedKeyword) return;
  memorySearchCache.set(bundle.normalizedKeyword, bundle);
  // Only add completed/live-fetched bundles to the global cross-query product/supplier pools so partial keystrokes ("ba", "bas", "basm") never pollute global results
  if (bundle.liveFetched) {
    bundle.products.forEach(p => {
      if (p?.id) memoryProductsMap.set(p.id, p);
    });
    bundle.suppliers.forEach(s => {
      if (s?.id) memorySuppliersMap.set(s.id, s);
    });
    if (persistImmediately) {
      persistToLocalStorage();
    } else {
      schedulePersistToLocalStorage();
    }
  }
}

/**
 * Synchronously returns cached or freshly synthesized products & suppliers for any search query
 * in 0ms without synchronous localStorage writes or un-debounced network floods during typing.
 */
export function getOrCreateInstantSearchBundle(rawQuery: string): SavedSearchBundle | null {
  hydrateFromLocalStorage();
  const normKey = normalizeSearchCacheKey(rawQuery);
  if (!normKey || normKey.length < 2) return null;

  const existing = memorySearchCache.get(normKey);
  if (existing) {
    if (!existing.liveFetched) {
      scheduleLiveDiscovery(rawQuery);
    }
    return existing;
  }

  const instantBundle = buildInstantSearchBundleForKeyword(rawQuery);
  memorySearchCache.set(normKey, instantBundle);
  scheduleLiveDiscovery(rawQuery);
  return instantBundle;
}

/**
 * Fetches live product & supplier details from the backend (/api/v1/search/live-discover),
 * automatically saves them to memory + localStorage for instant second-time searches,
 * and notifies active components without swapping stable images mid-typing.
 */
export async function discoverAndSaveLiveCatalog(rawQuery: string): Promise<SavedSearchBundle | null> {
  hydrateFromLocalStorage();
  const normKey = normalizeSearchCacheKey(rawQuery);
  if (!normKey || normKey.length < 2) return null;

  const cached = memorySearchCache.get(normKey);
  if (cached && cached.liveFetched) {
    return cached;
  }

  const existingPromise = inFlightLiveFetch.get(normKey);
  if (existingPromise) {
    return existingPromise;
  }

  const fetchPromise = (async (): Promise<SavedSearchBundle> => {
    try {
      const res = await fetch(`/api/v1/search/live-discover?q=${encodeURIComponent(rawQuery.trim())}`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(4500)
      });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (data && data.success && Array.isArray(data.products) && data.products.length > 0) {
          const usedLiveImgs = new Set<string>();
          const stabilizedProducts: Product[] = data.products.map((liveProd: Product, idx: number) => {
            const hint = `${liveProd.title || rawQuery} ${liveProd.category || ''}`;
            const lockedOverride = productImageManagerService.getProductImage(liveProd.id);
            const serverImg = liveProd?.images?.[0] || (liveProd as any)?.image || (liveProd as any)?.image_url;
            let chosenImg = '';
            if (lockedOverride && isReliableCatalogImgUrl(lockedOverride, hint) && !usedLiveImgs.has(canonicalCatalogImgBase(lockedOverride))) {
              chosenImg = lockedOverride;
            } else if (serverImg && isReliableCatalogImgUrl(serverImg, hint) && !usedLiveImgs.has(canonicalCatalogImgBase(serverImg))) {
              chosenImg = serverImg;
            } else {
              chosenImg = pickFallbackCatalogImage(hint, idx, usedLiveImgs);
            }
            const canon = canonicalCatalogImgBase(chosenImg);
            if (canon) usedLiveImgs.add(canon);
            return {
              ...liveProd,
              images: [chosenImg],
              image: chosenImg,
              image_url: chosenImg
            };
          });

          const liveBundle: SavedSearchBundle = {
            keyword: rawQuery.trim(),
            normalizedKeyword: normKey,
            products: stabilizedProducts,
            suppliers: Array.isArray(data.suppliers) && data.suppliers.length > 0
              ? data.suppliers
              : (cached?.suppliers || buildInstantSearchBundleForKeyword(rawQuery).suppliers),
            liveFetched: true,
            savedAt: Date.now()
          };
          saveSearchBundleToCache(liveBundle);
          return liveBundle;
        }
      }
    } catch {
      // Fallback to instant bundle
    }

    const fallback = cached || buildInstantSearchBundleForKeyword(rawQuery);
    fallback.liveFetched = true;
    saveSearchBundleToCache(fallback);
    return fallback;
  })();

  inFlightLiveFetch.set(normKey, fetchPromise);
  try {
    return await fetchPromise;
  } finally {
    inFlightLiveFetch.delete(normKey);
  }
}
