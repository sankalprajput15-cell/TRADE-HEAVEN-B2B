import { Product, RfqRequirement } from '../types';

function hashSeed(input: string): number {
  let h = 2166136261;
  const str = String(input || 'tradeheaven');
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pickFrom<T>(seed: string, list: readonly T[]): T {
  return list[hashSeed(seed) % list.length];
}

export interface RealisticB2bSpec {
  moq: number;
  unit: string;
  unitSingular: string;
  minOrderQuantity: string;
  benchmarkUnitPriceUsd: number;
}

const PETROLEUM_REGEX =
  /\b(jet\s*fuel|jet\s*a-?1|ts-?1|avgas|en\s*590|diesel\s*fuel|ulsd|crude\s*oil|espo|mazut|d6|virgin\s*fuel|lng|lpg|petroleum|gasoline|kerosene|bitumen|fuel\s*oil|base\s*oil|bunker|petcoke|gasoil)\b/i;
const COAL_ORE_BULK_REGEX =
  /\b(coal|anthracite|coking|iron\s*ore|urea|fertilizer|clinker|cement|bauxite|limestone|gypsum|potash|sulfur|sulphur|phosphate)\b/i;
const METAL_SCRAP_REGEX =
  /\b(copper\s*cathod(?:e|es)?|copper\s*powder|copper\s*wire|copper\s*millberry|metal\s*scrap|hms\s*1|aluminum\s*ingot|aluminium\s*ingot|steel\s*billet|rebar|germanium|ingot|cathod(?:e|es)?|scrap)\b/i;
const PRECIOUS_METAL_REGEX = /\b(gold\s*bar|gold\s*bullion|gold\s*dore|au\s*metal|bullion|silver\s*bar|platinum\s*bar)\b/i;
const HEAVY_MACHINERY_REGEX =
  /\b(excavator|bulldozer|wheel\s*loader|tower\s*crane|mobile\s*crane|crawler\s*crane|wind\s*turbine|gas\s*turbine|steam\s*turbine|power\s*plant|processing\s*plant|generation\s*system|generator\s*set|genset|cnc\s*machining|conveyor\s*system|forklift|tractor|harvester|drilling\s*rig|crusher\s*plant|diesel\s*engine|truck|engine|motor)\b/i;
const LIGHT_MACHINERY_REGEX =
  /\b(welder|welding\s*machine|inverter|compressor|water\s*pump|solar\s*panel|battery\s*pack|transformer|switchgear|chiller|boiler)\b/i;
const SPICE_HIGH_VALUE_REGEX = /\b(vanilla\s*bean|saffron|cardamom|clove|cinnamon|essential\s*oil|truffle)\b/i;
const PACKAGED_FOOD_REGEX = /\b(jam|marmalade|preserve|sauce|honey\s*jar|canned|juice|beverage|olive\s*oil\s*bottle)\b/i;
const USED_CLOTHES_REGEX = /\b(used\s*cloth|second\s*hand\s*cloth|bales?\s*of\s*cloth|vintage\s*cloth|thrift\s*bale)\b/i;
const AGRI_BULK_REGEX =
  /\b(rice|wheat|corn|maize|sugar|icumsa|sunflower\s*oil|soybean|cashew|almond|seafood|shrimp|prawn|lobster|fish|tuna|salmon|mackerel|avocado|broccoli|garlic|onion|potato|coffee\s*bean|cocoa|bamboo\s*stick|briquette|animal\s*feed|pellet|flour|lentil|chickpea|sesame|peanut)\b/i;
const TIRES_APPAREL_REGEX = /\b(tire|tyre|leather\s*belt|belt|shoe|garment|t-?shirt|jacket|hotel\s*towel|bedsheet|linen|brick|tile|pipe)\b/i;

function singularizeUnit(unit: string): string {
  const u = String(unit || 'Units').trim();
  const map: Record<string, string> = {
    Barrels: 'Barrel',
    Gallons: 'Gallon',
    'Metric Tons': 'Metric Ton',
    MT: 'MT',
    Tons: 'Ton',
    Pieces: 'Piece',
    Units: 'Unit',
    Sets: 'Set',
    Cartons: 'Carton',
    Bales: 'Bale',
    Containers: 'Container',
    Bags: 'Bag',
    Drums: 'Drum',
    Boxes: 'Box',
    Pairs: 'Pair',
    Rolls: 'Roll',
    KG: 'KG',
    Kilograms: 'KG',
    'Square Meters': 'Sq. Meter'
  };
  return map[u] || (u.endsWith('s') && u.length > 3 ? u.slice(0, -1) : u);
}

function normalizeUnitLabel(rawUnit?: string | null): string {
  let clean = String(rawUnit || '').trim();
  if (!clean) return '';
  if (clean.includes('/')) {
    const parts = clean.split('/').map(p => p.trim()).filter(Boolean);
    clean = parts[parts.length - 1] || clean;
  }
  if (/^barrels?|^bbls?$/i.test(clean)) return 'Barrels';
  if (/^gallons?|^gal$/i.test(clean)) return 'Gallons';
  if (/^(mt|metric\s*tons?|tons?|tonnes?)$/i.test(clean)) return 'Metric Tons';
  if (/^(kg|kgs|kilograms?)$/i.test(clean)) return 'KG';
  if (/^(pcs|pieces?)$/i.test(clean)) return 'Pieces';
  if (/^(units?)$/i.test(clean)) return 'Units';
  if (/^(sets?)$/i.test(clean)) return 'Sets';
  if (/^(cartons?|ctns?)$/i.test(clean)) return 'Cartons';
  if (/^(bales?)$/i.test(clean)) return 'Bales';
  if (/^(containers?|fcl)$/i.test(clean)) return 'Containers';
  if (/^(bags?)$/i.test(clean)) return 'Bags';
  if (/^(drums?)$/i.test(clean)) return 'Drums';
  if (/^(pairs?)$/i.test(clean)) return 'Pairs';
  if (/^(cubic\s*meters?|cbm)$/i.test(clean)) return 'Cubic Meters';
  return clean;
}

function parseLeadingNumber(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  const s = String(val ?? '').replace(/,/g, '');
  const m = s.match(/(\d+(?:\.\d+)?)/);
  if (!m) return 0;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : 0;
}

function parsePriceFromRange(priceRange?: string | null): number {
  if (!priceRange) return 0;
  const matches = String(priceRange).replace(/,/g, '').match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length === 0) return 0;
  const nums = matches.map(Number).filter(n => Number.isFinite(n) && n > 0);
  if (nums.length === 0) return 0;
  return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 100) / 100;
}

export function resolveRealisticB2bMoq(item: {
  id?: string;
  title?: string;
  productName?: string;
  category?: string;
  subCategory?: string;
  moq?: number;
  minOrderQuantity?: string | number;
  targetQuantity?: number;
  unit?: string;
  moqUnit?: string;
  quantityUnit?: string;
  fobPriceUsd?: number;
  targetPriceUsd?: number;
  priceRangeUsd?: string;
}): RealisticB2bSpec {
  const seed = `${item.id || ''}|${item.title || item.productName || ''}|${item.category || ''}`;
  const text = `${item.title || ''} ${item.productName || ''} ${item.category || ''} ${item.subCategory || ''}`.trim();
  const existingQty =
    parseLeadingNumber(item.moq) ||
    parseLeadingNumber(item.targetQuantity) ||
    parseLeadingNumber(item.minOrderQuantity);

  let rawUnit = normalizeUnitLabel(item.moqUnit || item.quantityUnit || item.unit);
  if (!rawUnit && typeof item.minOrderQuantity === 'string') {
    const unitMatch = item.minOrderQuantity.replace(/^[\d,.\s]+/, '').trim();
    if (unitMatch) rawUnit = normalizeUnitLabel(unitMatch);
  }

  let moq = existingQty;
  let unit = rawUnit || 'Units';
  let benchmarkUnitPriceUsd =
    parseLeadingNumber(item.fobPriceUsd) ||
    parseLeadingNumber(item.targetPriceUsd) ||
    parsePriceFromRange(item.priceRangeUsd);

  if (HEAVY_MACHINERY_REGEX.test(text)) {
    if (unit === 'Metric Tons' || unit === 'Barrels' || unit === 'KG' || unit === 'Pieces' || !rawUnit) {
      unit = /system|plant|line|conveyor/i.test(text) ? 'Sets' : 'Units';
    }
    if (moq < 1 || moq > 100) moq = pickFrom(seed, [1, 2, 3, 5]);
    if (benchmarkUnitPriceUsd <= 0) benchmarkUnitPriceUsd = pickFrom(seed, [12500, 45000, 85000, 145000]);
  } else if (PETROLEUM_REGEX.test(text) || unit === 'Barrels' || unit === 'Gallons') {
    if (unit === 'Gallons' || /avgas|gasoline/i.test(text)) {
      unit = 'Gallons';
      if (moq < 25000) moq = pickFrom(seed, [42000, 50000, 84000, 100000, 210000]);
      if (benchmarkUnitPriceUsd <= 0) benchmarkUnitPriceUsd = pickFrom(seed, [3.4, 3.85, 4.2, 4.65]);
    } else if (unit === 'Metric Tons' || /en\s*590|diesel|mazut|d6|bitumen|lng|lpg|petcoke/i.test(text)) {
      unit = 'Metric Tons';
      if (moq < 5000) moq = pickFrom(seed, [5000, 10000, 25000, 50000, 100000]);
      if (benchmarkUnitPriceUsd <= 0) benchmarkUnitPriceUsd = pickFrom(seed, [560, 610, 645, 720]);
    } else {
      unit = 'Barrels';
      if (moq < 50000) moq = pickFrom(seed, [50000, 100000, 250000, 500000, 1000000]);
      if (benchmarkUnitPriceUsd <= 0) benchmarkUnitPriceUsd = pickFrom(seed, [72, 78, 84, 92]);
    }
  } else if (PRECIOUS_METAL_REGEX.test(text)) {
    unit = 'KG';
    if (moq < 5 || moq > 5000) moq = pickFrom(seed, [5, 10, 20, 25, 50]);
    if (benchmarkUnitPriceUsd <= 0) benchmarkUnitPriceUsd = pickFrom(seed, [72500, 76800, 79400, 82000]);
  } else if (COAL_ORE_BULK_REGEX.test(text)) {
    unit = 'Metric Tons';
    if (moq < 1000) moq = pickFrom(seed, [1000, 2500, 5000, 10000, 25000]);
    if (benchmarkUnitPriceUsd <= 0) benchmarkUnitPriceUsd = pickFrom(seed, [95, 118, 135, 320]);
  } else if (METAL_SCRAP_REGEX.test(text)) {
    if (/germanium/i.test(text)) {
      unit = 'KG';
      if (moq < 50) moq = pickFrom(seed, [50, 100, 200, 500]);
      if (benchmarkUnitPriceUsd <= 0) benchmarkUnitPriceUsd = pickFrom(seed, [1450, 1680, 1890]);
    } else {
      unit = 'Metric Tons';
      if (moq < 25) moq = pickFrom(seed, [25, 50, 100, 250, 500]);
      if (benchmarkUnitPriceUsd <= 0) benchmarkUnitPriceUsd = pickFrom(seed, [420, 1850, 7400, 8950]);
    }
  } else if (SPICE_HIGH_VALUE_REGEX.test(text)) {
    unit = 'KG';
    if (moq < 100) moq = pickFrom(seed, [100, 250, 500, 1000]);
    if (benchmarkUnitPriceUsd <= 0) benchmarkUnitPriceUsd = pickFrom(seed, [115, 145, 175, 210]);
  } else if (USED_CLOTHES_REGEX.test(text)) {
    unit = unit === 'Bales' ? 'Bales' : 'Metric Tons';
    if (unit === 'Bales' && moq < 200) moq = pickFrom(seed, [250, 350, 500, 600]);
    if (unit === 'Metric Tons' && moq < 20) moq = pickFrom(seed, [20, 24, 28, 48]);
    if (benchmarkUnitPriceUsd <= 0) benchmarkUnitPriceUsd = unit === 'Bales' ? 68 : 980;
  } else if (PACKAGED_FOOD_REGEX.test(text)) {
    unit = unit === 'Metric Tons' ? 'Metric Tons' : 'Cartons';
    if (unit === 'Metric Tons' && moq < 20) moq = pickFrom(seed, [20, 25, 40]);
    if (unit === 'Cartons' && moq < 500) moq = pickFrom(seed, [500, 1000, 1500, 2500]);
    if (benchmarkUnitPriceUsd <= 0) benchmarkUnitPriceUsd = unit === 'Metric Tons' ? 1450 : 24;
  } else if (AGRI_BULK_REGEX.test(text)) {
    unit = 'Metric Tons';
    if (moq < 20) moq = pickFrom(seed, [20, 25, 40, 50, 100]);
    if (benchmarkUnitPriceUsd <= 0) benchmarkUnitPriceUsd = pickFrom(seed, [680, 950, 1280, 2450]);
  } else if (LIGHT_MACHINERY_REGEX.test(text)) {
    unit = unit === 'Sets' ? 'Sets' : 'Units';
    if (moq < 10) moq = pickFrom(seed, [10, 20, 25, 50, 100]);
    if (benchmarkUnitPriceUsd <= 0) benchmarkUnitPriceUsd = pickFrom(seed, [240, 480, 850, 1250]);
  } else if (TIRES_APPAREL_REGEX.test(text)) {
    if (unit === 'Metric Tons') {
      if (moq < 20) moq = pickFrom(seed, [20, 25, 50]);
    } else if (unit === 'Square Meters') {
      if (moq < 300) moq = pickFrom(seed, [300, 500, 1000]);
    } else {
      unit = 'Pieces';
      if (moq < 100) moq = pickFrom(seed, [100, 200, 300, 500, 1000]);
    }
    if (benchmarkUnitPriceUsd <= 0) benchmarkUnitPriceUsd = pickFrom(seed, [18, 35, 85, 165]);
  } else {
    if (unit === 'Metric Tons' && moq < 20) {
      moq = pickFrom(seed, [20, 25, 50, 100]);
    } else if (unit === 'KG' && moq < 100) {
      moq = pickFrom(seed, [100, 250, 500, 1000]);
    } else if ((unit === 'Pieces' || unit === 'Units' || unit === 'Sets') && moq < 25) {
      moq = pickFrom(seed, [50, 100, 200, 500]);
    } else if (moq < 10) {
      moq = pickFrom(seed, [20, 50, 100, 200]);
    }
    if (benchmarkUnitPriceUsd <= 0) benchmarkUnitPriceUsd = pickFrom(seed, [45, 120, 450, 950]);
  }

  moq = Math.max(1, Math.round(moq));
  const unitSingular = singularizeUnit(unit);
  return {
    moq,
    unit,
    unitSingular,
    minOrderQuantity: `${moq.toLocaleString()} ${moq === 1 ? unitSingular : unit}`,
    benchmarkUnitPriceUsd: Math.max(1, Math.round(benchmarkUnitPriceUsd * 100) / 100)
  };
}

export function sanitizeProductForB2B<T extends Partial<Product> & Record<string, any>>(product: T): T {
  if (!product || typeof product !== 'object') return product;

  const spec = resolveRealisticB2bMoq(product);
  const seed = `${product.id || ''}|${product.title || ''}`;

  const rawFob = parseLeadingNumber(product.fobPriceUsd);
  const effectiveFob = rawFob > 0 ? rawFob : spec.benchmarkUnitPriceUsd;

  let priceRangeUsd = product.priceRangeUsd;
  if (!priceRangeUsd || /\$0\b/.test(String(priceRangeUsd))) {
    const low = Math.max(1, Math.round(effectiveFob * 0.92 * 100) / 100);
    const high = Math.max(low + 1, Math.round(effectiveFob * 1.12 * 100) / 100);
    priceRangeUsd = `$${low.toLocaleString()} - $${high.toLocaleString()} / ${spec.unitSingular}`;
  }

  const priceTiers =
    Array.isArray(product.priceTiers) && product.priceTiers.length > 0
      ? product.priceTiers.map((tier: any, idx: number) => {
          const tPrice = parseLeadingNumber(tier?.priceUsd);
          const tMin = parseLeadingNumber(tier?.minQty);
          return {
            ...tier,
            minQty: Math.max(spec.moq * (idx + 1), tMin),
            priceUsd: tPrice > 0 ? tPrice : Math.max(1, Math.round(effectiveFob * (1 - idx * 0.04) * 100) / 100)
          };
        })
      : product.priceTiers;

  const leadTimeDays =
    typeof product.leadTimeDays === 'number' && product.leadTimeDays > 0
      ? product.leadTimeDays
      : pickFrom(seed, [7, 10, 14, 15, 21]);

  const reviewCount =
    typeof product.reviewCount === 'number' && product.reviewCount > 0
      ? product.reviewCount
      : (hashSeed(`${seed}-rev`) % 96) + 18;

  const rating =
    typeof product.rating === 'number' && product.rating >= 3.5
      ? product.rating
      : Number((4.6 + ((hashSeed(`${seed}-rat`) % 4) * 0.1)).toFixed(1));

  const supplierTrustScore =
    typeof product.supplierTrustScore === 'number' && product.supplierTrustScore >= 70
      ? product.supplierTrustScore
      : 89 + (hashSeed(`${seed}-trust`) % 10);

  return {
    ...product,
    moq: spec.moq,
    unit: spec.unit,
    moqUnit: spec.unit,
    minOrderQuantity: spec.minOrderQuantity,
    fobPriceUsd: effectiveFob,
    priceRangeUsd,
    priceTiers,
    leadTimeDays,
    reviewCount,
    rating,
    supplierTrustScore
  };
}

export function sanitizeRfqForB2B<T extends Partial<RfqRequirement> & Record<string, any>>(rfq: T): T {
  if (!rfq || typeof rfq !== 'object') return rfq;

  const seed = `${rfq.id || ''}|${rfq.productName || rfq.title || ''}|${rfq.buyerCountry || ''}`;
  const spec = resolveRealisticB2bMoq({
    id: rfq.id,
    title: rfq.title,
    productName: rfq.productName,
    category: rfq.category,
    targetQuantity: parseLeadingNumber(rfq.targetQuantity ?? rfq.quantity),
    quantityUnit: rfq.quantityUnit || rfq.unit,
    targetPriceUsd: parseLeadingNumber(rfq.targetPriceUsd ?? rfq.targetPrice)
  });

  const targetQuantity = spec.moq;
  const quantityUnit = spec.unit;
  const rawPrice = parseLeadingNumber(rfq.targetPriceUsd ?? rfq.targetPrice);
  const targetPriceUsd = rawPrice > 0 ? rawPrice : spec.benchmarkUnitPriceUsd;
  const estimatedOrderValueUsd = Math.max(
    targetPriceUsd,
    Math.round(targetQuantity * targetPriceUsd * 100) / 100
  );

  const quotesCount =
    typeof rfq.quotesCount === 'number' && rfq.quotesCount > 0
      ? rfq.quotesCount
      : (hashSeed(`${seed}-q`) % 8) + 2;

  const viewsCount =
    typeof rfq.viewsCount === 'number' && rfq.viewsCount > 0
      ? rfq.viewsCount
      : (hashSeed(`${seed}-v`) % 420) + 95;

  const cleanTitle = String(rfq.title || rfq.productName || 'Wholesale Commodity Sourcing Requirement')
    .replace(/\[?auto[-_\s]?generated\]?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  const cleanProductName = String(rfq.productName || cleanTitle)
    .replace(/\[?auto[-_\s]?generated\]?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    ...rfq,
    title: cleanTitle,
    productName: cleanProductName,
    targetQuantity,
    quantity: String(targetQuantity),
    quantityUnit,
    unit: quantityUnit,
    targetPriceUsd,
    targetPrice: String(targetPriceUsd),
    estimatedOrderValueUsd,
    quotesCount,
    viewsCount,
    buyerCountry: String(rfq.buyerCountry || rfq.destinationCountry || 'United Arab Emirates').trim() || 'United Arab Emirates',
    destinationPort: String(rfq.destinationPort || `Port of ${rfq.buyerCountry || 'Rotterdam'}`).trim(),
    preferredIncoterm: (rfq.preferredIncoterm || 'CIF') as any,
    status: rfq.status || 'OPEN'
  };
}
