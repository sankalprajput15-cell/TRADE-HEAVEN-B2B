import { CompanyProfile, DetailedVendorProfile, Product } from '../types';
import { getCatalogProducts } from '../data/catalogLoader';
import {
  productImageManagerService,
  isBlockedAdminUploadedAssetUrl
} from '../services/productImageManagerService';
import { isGenericOrPlaceholderImageUrl } from './imageUrlUtils';

const VERIFIED_SECTOR_PRODUCT_IMAGES: Record<string, string[]> = {
  fuel: [
    '/assets/uploads/trade-heaven-certified-en590-diesel-10ppm-d6-virg-882b9c8285a0.webp',
    '/assets/uploads/trade-heaven-high-purity-technical-en590-10ppm-jp-6ef101407f04.webp',
    '/assets/uploads/trade-heaven-high-purity-technical-petroleum-fuel-740ff020a846.webp',
    '/assets/uploads/trade-heaven-industrial-export-grade-petroleum-fu-75e494403315.webp',
    '/assets/uploads/trade-heaven-premium-export-grade-light-sweet-cru-c5a34feaae80.webp',
    '/assets/uploads/auto-aviation-turbine-fuel-jet-2dbb1d699a1f-1795597229347.webp',
    '/assets/uploads/trade-heaven-en590-10ppm-ultra-low-sulfur-diesel-3c598e827d4a.webp',
    '/assets/uploads/trade-heaven-en590-diesel-10ppm-ulsd-refinery-dir-b876a89a21cc.webp'
  ],
  coal: [
    '/assets/uploads/trade-heaven-bulk-coking-coal-metallurgical-russi-9014a78c7e75.webp',
    '/assets/uploads/trade-heaven-veined-nephrite-jade-boulder-turquoise-mat-ade6f29a4af6.jpg'
  ],
  metal: [
    '/assets/uploads/trade-heaven-electrolytic-copper-cathodes-grade-a-65785f901945.webp',
    '/assets/uploads/trade-heaven-bulk-copper-wire-scrap-millberry-ger-5f8c7e9b9fd8.webp',
    '/assets/uploads/trade-heaven-millberry-copper-wire-scrap-99-95-ba-57557f0a6cec.webp',
    '/assets/uploads/auto-me-high-purity-certified-export-lot-56f17db72b19.jpg',
    '/assets/uploads/trade-heaven-aluminum-steel-modular-trench-shorin-3d9973311bc8.webp',
    '/assets/uploads/trade-heaven-commercial-foundry-manufacturing-equ-5c78f8d9c099.webp'
  ],
  jade: [
    '/assets/uploads/trade-heaven-natural-hand-polished-black-jade-cabochon-030ac4d9198d.webp',
    '/assets/uploads/trade-heaven-veined-nephrite-jade-boulder-turquoise-mat-ade6f29a4af6.jpg',
    '/assets/uploads/trade-heaven-wyoming-black-jade-cabochon-nephrite-7135e13c13e6.jpg'
  ],
  vanilla: [
    '/assets/uploads/auto-bourbon-gourmet-black-vanilla-beans-9fffd39ebbd3.jpg',
    '/assets/uploads/auto-gourmet-grade-a-madagascar-bourbon-v-99c41d23cf61.jpg',
    '/assets/uploads/auto-vanilla-iso-9001-sgs-inspected-batch-41e68f55416f.jpg',
    '/assets/uploads/auto-vanilla-iso-9001-sgs-inspected-batch-48f3e95a3cb0.jpg',
    '/assets/uploads/auto-vanilla-iso-9001-sgs-inspected-batch-70e2c61cb26f.jpg',
    '/assets/uploads/auto-vanilla-iso-9001-sgs-inspected-batch-b69c383d59c9.jpg'
  ],
  rice: [
    '/assets/uploads/auto-indian-basmati-rice-1121-extra-long--b9611999a625.webp',
    '/assets/uploads/trade-heaven-indian-basmati-rice-1121-extra-long-grain-e413688443ca.jpg',
    '/assets/uploads/trade-heaven-korean-rice-cake-tteokbokki-hmr-rice-meals-fb3a880ed687.jpg',
    '/assets/uploads/trade-heaven-commercial-rice-milling-machine-paddy-plan-205fcf87c665.jpg'
  ],
  seafood: [
    '/assets/uploads/auto-high-quality-frozen-vannamei-shrimp--c9baf33d336a.jpg',
    '/assets/uploads/auto-high-quality-frozen-vannamei-shrimp--eb64f3a87a7a.jpg'
  ],
  oil: [
    '/assets/uploads/cat-bulk-export-refined-sunflower-oil-in-60d356e150b6.webp',
    '/assets/uploads/cat-refined-sunflower-oil-biodiesel-feed-273bfabad480.jpg',
    '/assets/uploads/trade-heaven-refined-sunflower-oil-rfso-biodiesel--1795633069437.webp',
    '/assets/uploads/trade-heaven-refined-sunflower-oil-rfso-biodiesel-4f3b49788b76.webp'
  ],
  agro: [
    '/assets/uploads/category-agriculture-agro.jpg',
    '/assets/uploads/auto-raw-cashew-nuts-w320-w240-export-ker-f4a3e9d74f16.jpg',
    '/assets/uploads/cat-jam-iso-9001-sgs-inspected-batch-56e0c633c350.jpg',
    '/assets/uploads/auto-bamboo-canes-wire-baskets-flower-sti-0161742a4151.jpg',
    '/assets/uploads/trade-heaven-aseptic-totapuri-alphonso-mango-pulp-e1a66680183c.webp',
    '/assets/uploads/trade-heaven-bulk-commodity-sugar-mill-processing-8e8b69d739bc.webp',
    '/assets/uploads/trade-heaven-industrial-specification-sug-direct--469b757d171f.webp',
    '/assets/uploads/trade-heaven-organic-certified-bulk-sugar-free-fr-571c0fb5e1fc.webp',
    '/assets/uploads/trade-heaven-organic-certified-high-quality-su-ce-7a75fc19f018.webp',
    '/assets/uploads/trade-heaven-organic-certified-high-quality-sugar-8f7a645a4fc4.webp'
  ],
  machinery: [
    '/assets/uploads/category-machinery-industrial.jpg',
    '/assets/uploads/trade-heaven-cat-heavy-earth-moving-excavator-machinery-d1430e397be8.jpg',
    '/assets/uploads/trade-heaven-commercial-rice-milling-machine-paddy-plan-205fcf87c665.jpg',
    '/assets/uploads/cat-boton-publicly-listed-ultra-high-str-0bbc29831586.webp',
    '/assets/uploads/trade-heaven-heavy-duty-hydraulic-wood-chipper-fo-0b1fc4ef1a3c.webp',
    '/assets/uploads/trade-heaven-aluminum-steel-modular-trench-shorin-3d9973311bc8.webp',
    '/assets/uploads/trade-heaven-commercial-foundry-manufacturing-equ-5c78f8d9c099.webp',
    '/assets/uploads/trade-heaven-jinflex-high-tension-conveyor-belt-ep-3f3f4a62666c.webp',
    '/assets/uploads/trade-heaven-boton-publicly-listed-ultra-high-str-2984f603eb87.webp',
    '/assets/uploads/trade-heaven-bulk-commercial-multi-ribbed-serpent-4895eb544f08.webp',
    '/assets/uploads/trade-heaven-49mw-natural-gas-generation-system-c-948159500a08.webp',
    '/assets/uploads/trade-heaven-high-efficiency-49mw-natural-gas-gen-4391a666f73e.webp'
  ],
  automotive: [
    '/assets/uploads/category-automotive-ev.jpg',
    '/assets/uploads/trade-heaven-bulk-commercial-multi-ribbed-serpent-4895eb544f08.webp'
  ],
  electronics: [
    '/assets/uploads/category-electronics-semiconductors.jpg',
    '/assets/uploads/auto-custom-flexible-rigid-pcb-manufactur-1c8d5d08f584.jpg',
    '/assets/uploads/auto-custom-flexible-rigid-pcb-manufactur-30e548a947a4.jpg',
    '/assets/uploads/auto-custom-flexible-rigid-pcb-manufactur-37cf73b37d60.jpg',
    '/assets/uploads/auto-custom-flexible-rigid-pcb-manufactur-544ef0d0a985.jpg',
    '/assets/uploads/auto-custom-flexible-rigid-pcb-manufactur-827e7835cb3d.jpg',
    '/assets/uploads/auto-custom-flexible-rigid-pcb-manufactur-953087f1e780.jpg'
  ],
  chemicals: [
    '/assets/uploads/category-chemicals-polymers.jpg',
    '/assets/uploads/trade-heaven-bulk-commercial-deep-penetrating-u-c-a70f6f51b711.webp',
    '/assets/uploads/trade-heaven-bulk-contract-industrial-solvents-a--b53363195462.webp',
    '/assets/uploads/trade-heaven-high-purity-technical-industrial-sol-8d8dc86c43e3.webp',
    '/assets/uploads/trade-heaven-industrial-export-grade-industrial-s-687c759a2d5a.webp',
    '/assets/uploads/trade-heaven-refined-industrial-solvents-co-95f44-6782a6f07e47.webp'
  ],
  leather: [
    '/assets/uploads/trade-heaven-custom-private-label-full-grain-cowh-a43b7b7269e6.webp',
    '/assets/uploads/trade-heaven-turkish-genuine-buffalo-calfskin-men-734e1342670f.webp',
    '/assets/uploads/trade-heaven-bulk-commercial-classic-top-grain-le-29132197e69d.webp',
    '/assets/uploads/trade-heaven-bulk-commercial-wholesale-buffalo-le-35790073399a.webp',
    '/assets/uploads/trade-heaven-mens-full-grain-leather-dress-casual-e9f63150e877.webp',
    '/assets/uploads/trade-heaven-wholesale-genuine-leather-belts-cust-c887ca46b77f.webp',
    '/assets/uploads/auto-high-quality-vintage-denim-bales-jap-b2f1389225aa.jpg',
    '/assets/uploads/trade-heaven-high-precision-3d-puff-embroidery-fi-1ea901318f82.webp',
    '/assets/uploads/category-textiles-garments.jpg'
  ],
  textiles: [
    '/assets/uploads/category-textiles-garments.jpg',
    '/assets/uploads/auto-high-quality-vintage-denim-bales-jap-b2f1389225aa.jpg',
    '/assets/uploads/trade-heaven-high-precision-3d-puff-embroidery-fi-1ea901318f82.webp',
    '/assets/uploads/trade-heaven-custom-private-label-full-grain-cowh-a43b7b7269e6.webp',
    '/assets/uploads/trade-heaven-turkish-genuine-buffalo-calfskin-men-734e1342670f.webp',
    '/assets/uploads/trade-heaven-bulk-commercial-classic-top-grain-le-29132197e69d.webp',
    '/assets/uploads/trade-heaven-bulk-commercial-wholesale-buffalo-le-35790073399a.webp',
    '/assets/uploads/trade-heaven-mens-full-grain-leather-dress-casual-e9f63150e877.webp',
    '/assets/uploads/trade-heaven-wholesale-genuine-leather-belts-cust-c887ca46b77f.webp'
  ],
  solar: [
    '/assets/uploads/category-renewable-solar.jpg',
    '/assets/uploads/trade-heaven-49mw-natural-gas-generation-system-c-948159500a08.webp',
    '/assets/uploads/trade-heaven-high-efficiency-49mw-natural-gas-gen-4391a666f73e.webp'
  ],
  medical: [
    '/assets/uploads/category-medical-diagnostics.jpg',
    '/assets/uploads/auto-medical-healthcare-export-0dc171fabf9f.jpg',
    '/assets/uploads/auto-medi-premium-industrial-commercial-g-e994d1b3cf6f.jpg',
    '/assets/uploads/auto-medi-iso-9001-sgs-inspected-batch-07ce16a468bf.jpg',
    '/assets/uploads/auto-medi-iso-9001-sgs-inspected-batch-09878bc036d2.jpg',
    '/assets/uploads/auto-medi-iso-9001-sgs-inspected-batch-3eb572ce13e1.jpg',
    '/assets/uploads/auto-medi-iso-9001-sgs-inspected-batch-835390d4bc1d.jpg',
    '/assets/uploads/auto-medi-iso-9001-sgs-inspected-batch-a7807f8d38d1.jpg',
    '/assets/uploads/auto-medi-iso-9001-sgs-inspected-batch-cb5029e539e0.jpg',
    '/assets/uploads/auto-medi-iso-9001-sgs-inspected-batch-e7b0e893f8eb.jpg',
    '/assets/uploads/auto-medi-iso-9001-sgs-inspected-batch-f6582a238411.jpg',
    '/assets/uploads/auto-medi-high-purity-certified-export-lo-d2429a087ec8.jpg',
    '/assets/uploads/trade-heaven-cut-level-a4-kevlar-lined-industrial-6c5f50ef6d1c.webp'
  ],
  building: [
    '/assets/uploads/category-building-construction.jpg',
    '/assets/uploads/trade-heaven-infinity-edge-custom-swimming-pool-d-54d4f0f56654.webp',
    '/assets/uploads/trade-heaven-socal-lifestyle-resort-swimming-pool-5cc950df8bc1.webp',
    '/assets/uploads/trade-heaven-shotcrete-gunite-pool-shell-construc-34a627b616e0.webp',
    '/assets/uploads/trade-heaven-custom-freeform-family-swimming-pool-25107428c0ea.webp',
    '/assets/uploads/trade-heaven-custom-gunite-spa-pool-construction--56c5425bc3cc.webp',
    '/assets/uploads/trade-heaven-3d-rendered-custom-swimming-pool-arc-0ec7fb80df62.webp',
    '/assets/uploads/trade-heaven-aluminum-steel-modular-trench-shorin-3d9973311bc8.webp'
  ]
};

const ALL_VERIFIED_FALLBACK_IMAGES = Array.from(
  new Set(Object.values(VERIFIED_SECTOR_PRODUCT_IMAGES).flat())
);

function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

/**
 * Returns true ONLY if the given URL is a genuine uploaded raster photograph
 * (never an SVG hologram/monogram, stock placeholder, or blocked asset).
 */
export function isGenuineUploadedSupplierImage(url?: string | null): boolean {
  const raw = String(url || '').trim();
  if (!raw) return false;
  const lower = raw.toLowerCase();
  if (lower.startsWith('data:image/svg') || lower.endsWith('.svg')) return false;
  if (isBlockedAdminUploadedAssetUrl(raw)) return false;
  if (isGenericOrPlaceholderImageUrl(raw)) return false;
  if (
    lower.includes('leather_belt_') ||
    lower.includes('verified-belt-') ||
    lower.includes('vecteezy_') ||
    lower.includes('default-avatar') ||
    lower.includes('placeholder')
  ) {
    return false;
  }
  return (
    raw.startsWith('/assets/uploads/') ||
    raw.startsWith('/src/assets/images/') ||
    raw.startsWith('data:image/png') ||
    raw.startsWith('data:image/jpeg') ||
    raw.startsWith('data:image/webp') ||
    raw.startsWith('blob:') ||
    (/^https?:\/\//i.test(raw) && !lower.includes('unsplash.com') && !lower.includes('pexels.com'))
  );
}

function resolveProductPrimaryPhoto(prod: Product): string {
  const resolved = productImageManagerService.resolveImageSrc({
    src: prod.images?.[0],
    productId: prod.id,
    productTitle: prod.title,
    category: prod.category,
    imageIndex: 0
  });
  const candidate = (resolved || prod.images?.[0] || '').trim();
  const lowerCandidate = candidate.toLowerCase();
  if (lowerCandidate.includes('verified-belt-') || lowerCandidate.includes('leather_belt_')) {
    return pickVerifiedSectorImage('leather belt cowhide calfskin', prod.id || prod.title || 'leather');
  }
  if (
    candidate &&
    isGenuineUploadedSupplierImage(candidate) &&
    !isBlockedAdminUploadedAssetUrl(candidate) &&
    !isGenericOrPlaceholderImageUrl(candidate)
  ) {
    return candidate;
  }
  return pickVerifiedSectorImage(`${prod.title || ''} ${prod.category || ''}`, prod.id || prod.title || 'prod');
}

export function pickVerifiedSectorImage(
  subjectText: string,
  seed = '',
  usedImageUrls?: Set<string>
): string {
  const s = String(subjectText || '').toLowerCase();
  let pool: string[] = [];
  if (/diesel|en590|jet\s*a1|avgas|petrol|crude|espo|bitumen|fuel|lng|lpg|gasoline|bunker|refiner|petroleum/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.fuel;
  } else if (/\bcoal\b|anthracite|coking|thermal\s*coal/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.coal;
  } else if (/vanilla|spice|cinnamon|cardamom|clove|pepper|saffron/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.vanilla;
  } else if (/rice|basmati|paddy|flour|grain|wheat/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.rice;
  } else if (/shrimp|seafood|fish|lobster|crab|tuna|salmon|prawn|marine\s*food/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.seafood;
  } else if (/sunflower|cooking\s*oil|edible\s*oil|biodiesel|palm\s*oil|olive\s*oil/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.oil;
  } else if (/jade|nephrite|gem|cabochon|gold|bullion|dore|mineral/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.jade;
  } else if (/copper|alumin|steel|metal|iron|wire|scrap|cathode|ingot|zinc|nickel|brass|alloy|rebar|coil/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.metal;
  } else if (/solar|battery|lithium|photovoltaic|inverter|wind|renewable|clean\s*energy/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.solar;
  } else if (/auto|vehicle|car|truck|tire|tyre|wheel|motorsport|ev\b|brake|engine/.test(s) && !/clearing|sewer|pool|construct/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.automotive;
  } else if (/pcb|electronic|semiconductor|chip|led|sensor|server|laptop|cable|circuit|computer|tech/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.electronics;
  } else if (/medical|surgical|pharma|hospital|glove|nitrile|mask|syringe|diagnostic|health/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.medical;
  } else if (/leather|cowhide|calfskin|saddlery|belt|wallet|hide/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.leather;
  } else if (/textile|garment|apparel|denim|cotton|silk|fabric|shirt|shoe|embroid|cloth|yarn/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.textiles;
  } else if (/chemical|polymer|resin|hdpe|ldpe|pvc|plastic|urea|fertilizer|solvent|acid|sulphur|sulfur/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.chemicals;
  } else if (/brick|cement|concrete|building|construct|pipe|tile|pool|glass|timber|wood|plywood|marble|granite/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.building;
  } else if (/cashew|nut|coffee|cocoa|sugar|fruit|veg|broccoli|avocado|garlic|jam|food|agro|agri|bamboo|corn|maize|soy|tea|honey|meat|beef|chicken|farm/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.agro;
  } else if (/machin|excavat|cnc|mill|weld|crane|pump|valve|motor|generator|genset|turbine|compressor|conveyor|tractor|power\s*equip|industrial|manufactur/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.machinery;
  } else {
    pool = ALL_VERIFIED_FALLBACK_IMAGES;
  }

  const h = hashSeed(seed || subjectText || 'trade-heaven');
  if (usedImageUrls) {
    // First search within the sector pool for an unused image
    for (let i = 0; i < pool.length; i++) {
      const candidate = pool[(h + i) % pool.length];
      if (!usedImageUrls.has(candidate)) {
        usedImageUrls.add(candidate);
        return candidate;
      }
    }
    // If all images in the specific sector pool are used on the page, pick a fresh image from the broader verified fallback pool
    for (let i = 0; i < ALL_VERIFIED_FALLBACK_IMAGES.length; i++) {
      const candidate = ALL_VERIFIED_FALLBACK_IMAGES[(h + i) % ALL_VERIFIED_FALLBACK_IMAGES.length];
      if (!usedImageUrls.has(candidate)) {
        usedImageUrls.add(candidate);
        return candidate;
      }
    }
  }
  return pool[h % pool.length];
}

export type SupplierLike = Omit<Partial<CompanyProfile & DetailedVendorProfile>, 'tier'> & {
  id?: string;
  companyName?: string;
  businessType?: string;
  description?: string;
  tagline?: string;
  logoUrl?: string;
  bannerUrl?: string;
  contactEmail?: string;
  tier?: string;
};

/**
 * Returns products belonging directly to this supplier, or sector-matched supply products
 * so every supplier has authentic product-of-supply images and never an empty catalog or hologram.
 */
export function getSupplierSupplyProducts(
  supplier: SupplierLike,
  catalogProducts: Product[] = getCatalogProducts()
): { directProducts: Product[]; matchedProducts: Product[] } {
  const pool = catalogProducts && catalogProducts.length > 0 ? catalogProducts : getCatalogProducts();
  const sid = String(supplier.id || '').trim().toLowerCase();
  const sname = String(supplier.companyName || '').trim().toLowerCase();
  const shortName = sname.replace(/\b(ltd|limited|llc|inc|corp|co|pty|pvt|gmbh|b\.?v\.?|s\.?a\.?|plc|llp|too)\b\.?/gi, '').trim();

  const directProducts = pool.filter(p => {
    if (!p) return false;
    const pid = String(p.supplierId || '').trim().toLowerCase();
    if (sid && pid && pid === sid) return true;
    const pname = String(p.supplierName || '').trim().toLowerCase();
    if (sname && pname && (pname === sname || (shortName.length >= 4 && pname.includes(shortName)))) {
      return true;
    }
    return false;
  });

  if (directProducts.length > 0) {
    return { directProducts, matchedProducts: directProducts };
  }

  // Sector keyword matching across catalog so suppliers without direct product rows show authentic products of supply
  const haystack = `${supplier.companyName || ''} ${supplier.businessType || ''} ${supplier.tagline || ''} ${supplier.description || ''}`.toLowerCase();
  const tokens = Array.from(
    new Set(
      haystack
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter(
          w =>
            w.length >= 4 &&
            ![
              'company', 'trading', 'limited', 'export', 'exporter', 'supplier', 'verified',
              'global', 'international', 'products', 'product', 'wholesale', 'direct',
              'manufacturer', 'factory', 'industrial', 'solutions', 'group', 'enterprises',
              'services', 'private', 'corp', 'holdings', 'trade', 'heaven', 'worldwide',
              'agency', 'exports', 'industry', 'sialkot', 'punjab', 'pakistan', 'china',
              'states', 'united', 'india', 'germany', 'turkey'
            ].includes(w)
        )
    )
  );

  const scored: Array<{ prod: Product; score: number }> = [];
  for (const prod of pool) {
    const prodHay = `${prod.title || ''} ${prod.category || ''} ${prod.description || ''}`.toLowerCase();
    let score = 0;
    for (const tk of tokens) {
      if (prodHay.includes(tk)) score += tk.length >= 6 ? 3 : 2;
    }
    if (score > 0) scored.push({ prod, score });
  }

  scored.sort((a, b) => b.score - a.score);
  if (scored.length > 0) {
    const topBucket = scored.slice(0, Math.min(36, scored.length));
    const offset = hashSeed(`${sid}::${sname}::supp`) % Math.max(1, topBucket.length);
    const rotated = [
      ...topBucket.slice(offset),
      ...topBucket.slice(0, offset)
    ].map(s => s.prod);
    return { directProducts: [], matchedProducts: rotated.slice(0, 8) };
  }

  // Deterministic slice from catalog as final fallback
  const h = hashSeed(`${sid}::${sname}::supplier`);
  const start = h % Math.max(1, pool.length - 6);
  return { directProducts: [], matchedProducts: pool.slice(start, start + 6) };
}

export interface ResolvedSupplierMedia {
  /** Primary product-of-supply photo for supplier cards & image holders */
  productOfSupplyImage: string;
  /** Product title matching productOfSupplyImage */
  productOfSupplyTitle: string;
  /** Category matching productOfSupplyImage */
  productOfSupplyCategory: string;
  /** Product ID matching productOfSupplyImage (if directly owned) */
  productOfSupplyId?: string;
  /** Banner image for opened storefront (uploaded banner if genuine, else product-of-supply photo) */
  storefrontBannerImage: string;
  /** Logo/avatar image for opened storefront (uploaded logo if genuine, else product-of-supply photo) */
  storefrontLogoImage: string;
  /** Real product-of-supply gallery images so opened storefront never has an empty image section */
  galleryImages: Array<{ url: string; title: string; category: string; productId?: string }>;
  /** Direct or matched supply products */
  directProducts: Product[];
  matchedProducts: Product[];
}

export function resolveSupplierProductMedia(
  supplier: SupplierLike,
  catalogProducts: Product[] = getCatalogProducts(),
  usedImageUrls?: Set<string>
): ResolvedSupplierMedia {
  const { directProducts, matchedProducts } = getSupplierSupplyProducts(supplier, catalogProducts);

  // Special-case Reverse Energy coal supplier
  const sid = String(supplier.id || '').toLowerCase();
  const sname = String(supplier.companyName || '').toLowerCase();
  const isReverseEnergy =
    sid === 'user-supplier-emmanuel-reverse-energy' ||
    sid === 'comp-reverse-energy-sa' ||
    sname.includes('reverse energy');

  const galleryMap = new Map<string, { url: string; title: string; category: string; productId?: string }>();

  if (isReverseEnergy) {
    const coalImg = '/assets/uploads/trade-heaven-bulk-coking-coal-metallurgical-russi-9014a78c7e75.webp';
    galleryMap.set(coalImg, {
      url: coalImg,
      title: 'South African Export Thermal & Coking Coal',
      category: 'Energy, Minerals & Metals',
      productId: 'prod-reverse-energy-sa-coal'
    });
    if (usedImageUrls) usedImageUrls.add(coalImg);
  }

  // First pass: prefer matched products whose resolved photo is NOT yet in usedImageUrls
  for (const prod of matchedProducts) {
    const url = resolveProductPrimaryPhoto(prod);
    if (url && !galleryMap.has(url) && (!usedImageUrls || !usedImageUrls.has(url))) {
      galleryMap.set(url, {
        url,
        title: prod.title,
        category: prod.category,
        productId: prod.id
      });
      if (usedImageUrls && galleryMap.size === 1) {
        usedImageUrls.add(url);
      }
    }
    if (galleryMap.size >= 6) break;
  }

  // If all matched products shared an already-used photo on the page, pick a fresh sector-matched image first
  if (galleryMap.size === 0) {
    const freshSectorUrl = pickVerifiedSectorImage(
      `${supplier.companyName || ''} ${supplier.businessType || ''} ${supplier.description || ''} ${matchedProducts[0]?.title || ''}`,
      `${supplier.id || ''}-${supplier.companyName || ''}`,
      usedImageUrls
    );
    const refProd = matchedProducts[0];
    galleryMap.set(freshSectorUrl, {
      url: freshSectorUrl,
      title: refProd?.title || `${supplier.companyName || 'Verified Exporter'} Export Supply`,
      category: refProd?.category || supplier.businessType || 'B2B Export Supply',
      productId: refProd?.id
    });
  }

  // Fill additional gallery slots from remaining matched products
  for (const prod of matchedProducts) {
    if (galleryMap.size >= 6) break;
    const url = resolveProductPrimaryPhoto(prod);
    if (url && !galleryMap.has(url)) {
      galleryMap.set(url, {
        url,
        title: prod.title,
        category: prod.category,
        productId: prod.id
      });
    }
  }

  const galleryImages = Array.from(galleryMap.values());
  const primary = galleryImages[0];

  const hasUploadedBanner = isGenuineUploadedSupplierImage(supplier.bannerUrl);
  const hasUploadedLogo = isGenuineUploadedSupplierImage(supplier.logoUrl);

  return {
    productOfSupplyImage: primary.url,
    productOfSupplyTitle: primary.title,
    productOfSupplyCategory: primary.category,
    productOfSupplyId: primary.productId,
    storefrontBannerImage: hasUploadedBanner ? String(supplier.bannerUrl).trim() : (galleryImages[1]?.url || primary.url),
    storefrontLogoImage: hasUploadedLogo ? String(supplier.logoUrl).trim() : primary.url,
    galleryImages,
    directProducts,
    matchedProducts
  };
}
