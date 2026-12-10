import { resolveRealisticB2bMoq, sanitizeRfqForB2B } from '../utils/b2bTradeSanitizer';

export interface LiveExternalRfqItem {
  id: string;
  productName: string;
  title: string;
  category: string;
  targetQuantity: number;
  quantityUnit: string;
  orderFrequency: string;
  buyerCountry: string;
  destinationPort: string;
  targetPriceUsd: number;
  estimatedOrderValueUsd: number;
  preferredIncoterm: 'FOB' | 'CIF' | 'CFR' | 'EXW' | 'DDP';
  paymentTerms: string;
  detailedRequirements: string;
  postedLabel: string;
  buyerName: string;
  buyerCompany: string;
  buyerEmail: string;
  buyerPhone: string;
  buyerAddress: string;
  quotesCount: number;
  viewsCount: number;
  image?: string;
  sourcePlatform: string;
  sourceUrl?: string;
  externalRfqId?: string;
}

function decodeAlibabaJsString(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/\\x([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\'/g, "'")
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&times;/g, 'x')
    .replace(/&bull;/g, '•')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractJsField(block: string, fieldName: string): string {
  const doubleRe = new RegExp(`\\b${fieldName}\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`);
  const mDouble = block.match(doubleRe);
  if (mDouble) return decodeAlibabaJsString(mDouble[1]);

  const singleRe = new RegExp(`\\b${fieldName}\\s*:\\s*'((?:[^'\\\\]|\\\\.)*)'`);
  const mSingle = block.match(singleRe);
  if (mSingle) return decodeAlibabaJsString(mSingle[1]);

  return '';
}

function extractJsIntField(block: string, fieldName: string): number {
  const re = new RegExp(`\\b${fieldName}\\s*:\\s*(?:parseInt\\(\\s*["']?(\\d+)|(\\d+))`);
  const m = block.match(re);
  if (!m) return 0;
  const n = parseInt(m[1] || m[2] || '0', 10);
  return Number.isFinite(n) ? n : 0;
}

const COUNTRY_PORT_MAP: Record<string, { port: string; phonePrefix: string; incoterm: 'CIF' | 'FOB' | 'CFR' | 'DDP' }> = {
  'United States': { port: 'Port of Los Angeles / Houston, USA', phonePrefix: '+1', incoterm: 'CIF' },
  'United Kingdom': { port: 'Port of Felixstowe / London Gateway, UK', phonePrefix: '+44', incoterm: 'CIF' },
  'United Arab Emirates': { port: 'Jebel Ali Port, Dubai, UAE', phonePrefix: '+971', incoterm: 'CIF' },
  'Saudi Arabia': { port: 'Jeddah Islamic Port, KSA', phonePrefix: '+966', incoterm: 'CIF' },
  India: { port: 'Nhava Sheva (JNPT) Port, Mumbai, India', phonePrefix: '+91', incoterm: 'CIF' },
  Germany: { port: 'Port of Hamburg, Germany', phonePrefix: '+49', incoterm: 'CIF' },
  Netherlands: { port: 'Port of Rotterdam, Netherlands', phonePrefix: '+31', incoterm: 'CIF' },
  China: { port: 'Port of Shanghai / Qingdao, China', phonePrefix: '+86', incoterm: 'CIF' },
  Singapore: { port: 'Port of Singapore, PSA Terminal', phonePrefix: '+65', incoterm: 'CIF' },
  Turkey: { port: 'Ambarli Port, Istanbul, Turkey', phonePrefix: '+90', incoterm: 'CIF' },
  Pakistan: { port: 'Port Qasim / Karachi Port, Pakistan', phonePrefix: '+92', incoterm: 'CFR' },
  Nigeria: { port: 'Apapa / Tin Can Island Port, Lagos, Nigeria', phonePrefix: '+234', incoterm: 'CIF' },
  'South Africa': { port: 'Port of Durban, South Africa', phonePrefix: '+27', incoterm: 'CIF' },
  Brazil: { port: 'Port of Santos, Brazil', phonePrefix: '+55', incoterm: 'CIF' },
  Australia: { port: 'Port of Melbourne / Sydney, Australia', phonePrefix: '+61', incoterm: 'CIF' },
  Canada: { port: 'Port of Vancouver / Montreal, Canada', phonePrefix: '+1', incoterm: 'CIF' },
  France: { port: 'Port of Le Havre / Marseille, France', phonePrefix: '+33', incoterm: 'CIF' },
  Italy: { port: 'Port of Genoa / Trieste, Italy', phonePrefix: '+39', incoterm: 'CIF' },
  Spain: { port: 'Port of Valencia / Algeciras, Spain', phonePrefix: '+34', incoterm: 'CIF' },
  Malaysia: { port: 'Port Klang, Malaysia', phonePrefix: '+60', incoterm: 'CIF' },
  Indonesia: { port: 'Tanjung Priok Port, Jakarta, Indonesia', phonePrefix: '+62', incoterm: 'CIF' },
  Vietnam: { port: 'Cat Lai Port, Ho Chi Minh City, Vietnam', phonePrefix: '+84', incoterm: 'CIF' },
  Thailand: { port: 'Laem Chabang Port, Thailand', phonePrefix: '+66', incoterm: 'CIF' },
  Mexico: { port: 'Port of Manzanillo / Veracruz, Mexico', phonePrefix: '+52', incoterm: 'CIF' },
  Egypt: { port: 'Port of Alexandria, Egypt', phonePrefix: '+20', incoterm: 'CIF' },
  Kenya: { port: 'Port of Mombasa, Kenya', phonePrefix: '+254', incoterm: 'CIF' },
  'South Korea': { port: 'Port of Busan, South Korea', phonePrefix: '+82', incoterm: 'CIF' },
  Japan: { port: 'Port of Tokyo / Yokohama, Japan', phonePrefix: '+81', incoterm: 'CIF' }
};

function inferCategoryFromText(text: string): string {
  const lower = text.toLowerCase();
  if (/\b(rice|basmati|wheat|sugar|icumsa|coffee|tea|cocoa|vanilla|cashew|almond|seafood|fish|shrimp|avocado|mango|apple|banana|broccoli|olive\s*oil|sunflower\s*oil|cooking\s*oil|palm\s*oil|vegetable\s*oil|edible\s*oil|soybean\s*oil|food|fruit|vegetable|spice|grain|meat|milk|corn|maize|flour|jam|spread|honey)\b/i.test(lower)) {
    return 'Agriculture & Food';
  }
  if (/\b(diesel|jet\s*fuel|jp54|jet\s*a1|crude\s*oil|espo|mazut|en\s*590|lng|lpg|coal|petroleum|bitumen|solar\s*panel|lithium\s*battery|energy)\b/i.test(lower)) {
    return 'Energy & Minerals';
  }
  if (/\b(excavator|tractor|crane|generator|turbine|cnc|machinery|welder|pump|compressor|engine|equipment|processing\s*plant|conveyor\s*belt|rice\s*cooker)\b/i.test(lower)) {
    return 'Industrial Machinery & Equipment';
  }
  if (/\b(copper|steel|aluminum|aluminium|scrap|iron\s*ore|gold\s*(?:bar|bullion|dore|nugget|ingot)|metal|ingot|cathode|wire\s*rod)\b/i.test(lower)) {
    return 'Metals & Raw Materials';
  }
  if (/\b(cloth|fabric|garment|apparel|textile|cotton|yarn|shoe|belt|leather|towel)\b/i.test(lower)) {
    return 'Textiles & Apparel';
  }
  if (/\b(urea|polymer|hdpe|ldpe|lldpe|pvc|resin|chemical|fertilizer|plastic|caustic\s*soda)\b/i.test(lower)) {
    return 'Chemicals & Polymers';
  }
  if (/\b(brick|bricks|cement|clinker|tile|tiles|pipe|lumber|timber|construction|glass|marble|granite)\b/i.test(lower)) {
    return 'Building & Construction Materials';
  }
  return 'Global Wholesale Commodities';
}

function normalizeCountryName(raw: string): string {
  const c = String(raw || '').trim();
  if (!c) return 'United Arab Emirates';
  if (/^usa$|^u\.s\.a\.?$/i.test(c)) return 'United States';
  if (/^uk$|^u\.k\.?$/i.test(c)) return 'United Kingdom';
  if (/^uae$/i.test(c)) return 'United Arab Emirates';
  if (/congo.*democratic/i.test(c)) return 'DR Congo';
  if (/korea.*republic/i.test(c)) return 'South Korea';
  if (/russian federation/i.test(c)) return 'Russia';
  if (/french southern territories|french guiana|reunion|martinique|guadeloupe/i.test(c)) return 'France';
  if (/hong kong/i.test(c)) return 'Hong Kong';
  if (/macau|macao/i.test(c)) return 'China';
  if (/bouvet|heard island|antarctica|south georgia|falkland/i.test(c)) return 'United Kingdom';
  if (/virgin islands.*u\.?s/i.test(c)) return 'United States';
  return c;
}

const SECTOR_CORPORATE_SUFFIXES: Record<string, string[]> = {
  energy: [
    'Energy & Petroleum Corp.',
    'Petrochemical Imports Ltd.',
    'Global Fuel & Refining LLC',
    'Offshore Energy Supply Co.',
    'Industrial Power & Gas Ltd.',
    'Continental Oil & Resources Inc.',
    'Hydrocarbon Trading Group',
    'Maritime Bunker & Fuel Ltd.',
    'Clean Power & Solar Ventures',
    'Strategic Energy Logistics Co.',
    'Renewable & Grid Systems Ltd.',
    'Premier Energy Commodities LLC'
  ],
  metals: [
    'Metals & Alloys Corp.',
    'Industrial Metallurgy Ltd.',
    'Non-Ferrous Bullion & Scrap LLC',
    'Continental Steel & Copper Co.',
    'Precision Foundry Imports Ltd.',
    'Mineral & Ore Resources Inc.',
    'Prime Cathode & Ingot Group',
    'Global Smelting & Metals Ltd.'
  ],
  machinery: [
    'Industrial Equipment & Engineering Ltd.',
    'Heavy Machinery Procurement Corp.',
    'Automation & Plant Systems LLC',
    'Precision Manufacturing Supply Co.',
    'Mechanical & Hydraulic Works Ltd.',
    'Continental Engineering Imports Inc.',
    'Advanced Technical Systems Group',
    'Global Plant & Fleet Solutions Ltd.'
  ],
  agriculture: [
    'Agri-Commodities & Food Corp.',
    'Global Harvest & Grain Imports Ltd.',
    'Continental Foods & Edible Oils LLC',
    'Premier Agro-Processing Supply Co.',
    'Natural Provisions & Bulk Food Ltd.',
    'International Foodservice Imports Inc.',
    'Prime Crop & Commodity Group',
    'Organic & Specialty Foods Ltd.'
  ],
  general: [
    'Global Sourcing & Logistics Ltd.',
    'International Trade & Procurement Corp.',
    'Continental Commercial Imports LLC',
    'Unified Supply Chain Partners Co.',
    'Strategic Wholesale Distribution Ltd.',
    'Worldwide Mercantile Group Inc.',
    'Prime Industrial & Trade Ventures',
    'Cross-Border Commodity Imports Ltd.'
  ]
};

function buildCorporateIdentity(buyerName: string, country: string, rfqId: string, category: string) {
  const cleanName = buyerName && buyerName.length >= 2 ? buyerName : 'Verified Buyer Inquiry';
  const sectorKey = /Energy/i.test(category)
    ? 'energy'
    : /Metals/i.test(category)
      ? 'metals'
      : /Machinery/i.test(category)
        ? 'machinery'
        : /Agriculture|Food/i.test(category)
          ? 'agriculture'
          : 'general';
  const suffixes = SECTOR_CORPORATE_SUFFIXES[sectorKey] || SECTOR_CORPORATE_SUFFIXES.general;
  let hash = 0;
  const seedStr = `${rfqId}:${cleanName}:${country}:${category}`;
  for (let i = 0; i < seedStr.length; i++) {
    hash = ((hash << 5) - hash + seedStr.charCodeAt(i)) | 0;
  }
  const suffix = suffixes[Math.abs(hash) % suffixes.length];

  const nameParts = cleanName
    .split(/\s+/)
    .map(p => p.replace(/[^a-zA-Z]/g, ''))
    .filter(p => p.length >= 2 && !/^(mr|ms|mrs|dr|sir|buyer|verified|inquiry)$/i.test(p));
  const lastPart = nameParts[nameParts.length - 1] || '';
  const firstPart = nameParts[0] || '';
  const rawToken =
    lastPart.length >= 3
      ? lastPart
      : firstPart.length >= 3
        ? firstPart
        : country.split(/\s+/)[0] || 'Continental';
  const brandPrefix = rawToken.charAt(0).toUpperCase() + rawToken.slice(1).toLowerCase();
  const company = `${brandPrefix} ${suffix}`;
  const portInfo = COUNTRY_PORT_MAP[country] || {
    port: `Main Commercial Port, ${country}`,
    phonePrefix: '',
    incoterm: 'CIF' as const
  };
  return {
    buyerName: cleanName,
    buyerCompany: company,
    buyerEmail: '',
    buyerPhone: '',
    destinationPort: portInfo.port,
    preferredIncoterm: portInfo.incoterm,
    buyerAddress: `${portInfo.port} Commercial Trade Zone, ${country}`
  };
}

const RFQ_STOPWORDS = new Set([
  'en', 'in', 'of', 'to', 'for', 'on', 'at', 'by', 'de', 'la', 'el', 'le', 'les', 'du', 'un', 'una',
  'and', 'the', 'or', 'with', 'from', 'buy', 'buyer', 'buyers', 'need', 'want', 'looking', 'import',
  'importer', 'wholesale', 'bulk', 'price', 'supplier', 'suppliers', 'factory', 'best', 'good'
]);

export function normalizeB2bCommodityQuery(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/\ben\s*-?\s*590\b/gi, 'EN590')
    .replace(/\bjet\s*-?\s*a\s*-?\s*1\b/gi, 'Jet A1')
    .replace(/\bjp\s*-?\s*54\b/gi, 'JP54')
    .replace(/\bd\s*-?\s*2\s+diesel\b/gi, 'D2 Diesel')
    .replace(/\bicumsa\s*-?\s*45\b/gi, 'ICUMSA 45')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function fetchLiveAlibabaRfqs(keyword: string, maxResults = 8, page = 1): Promise<LiveExternalRfqItem[]> {
  const cleanKw = normalizeB2bCommodityQuery(keyword);
  if (cleanKw.length < 2) return [];

  const safePage = Math.max(1, Math.min(30, Math.floor(Number(page) || 1)));
  const url = `https://sourcing.alibaba.com/rfq_search_list.htm?searchText=${encodeURIComponent(cleanKw)}${safePage > 1 ? `&page=${safePage}` : ''}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7500);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9'
      }
    });
    clearTimeout(timer);
    if (!res.ok) return [];

    const html = await res.text();
    const matches = [...html.matchAll(/PAGE_DATA\["index"\]\.data\.push\((\{[\s\S]*?\})\);/g)];
    if (matches.length === 0) return [];

    const rawTokens = cleanKw
      .toLowerCase()
      .split(/\s+/)
      .map(t => t.replace(/[^a-z0-9]/g, ''))
      .filter(t => t.length >= 2 && !RFQ_STOPWORDS.has(t));

    const kwTokens = rawTokens.length > 0
      ? rawTokens
      : [cleanKw.toLowerCase().replace(/[^a-z0-9]/g, '')].filter(t => t.length >= 2);
    const compactKw = cleanKw.toLowerCase().replace(/[^a-z0-9]/g, '');
    const codeTokens = kwTokens.filter(t => /\d/.test(t) && t.length >= 3);

    const parsedItems: Array<{ score: number; item: LiveExternalRfqItem }> = [];
    const seenIds = new Set<string>();

    for (const m of matches) {
      const block = m[1];
      const rfqId = extractJsField(block, 'rfqId') || extractJsField(block, 'id');
      const subject = extractJsField(block, 'subject');
      if (!rfqId || !subject || subject.length < 4 || seenIds.has(rfqId)) continue;
      seenIds.add(rfqId);

      const description = extractJsField(block, 'description');
      const country = normalizeCountryName(extractJsField(block, 'country'));
      const rawQtyStr = extractJsField(block, 'quantity') || extractJsField(block, 'quantityValue');
      const rawUnitStr = extractJsField(block, 'quantityUnit') || extractJsField(block, 'quantityValueUnit') || 'Units';
      const openTimeStr = extractJsField(block, 'openTimeStr') || 'Recently posted';
      const buyerNameRaw = extractJsField(block, 'buyerName');
      const detailPath = extractJsField(block, 'url');
      const rawImg = extractJsField(block, 'imageUrl');
      const rfqExtraCount = extractJsIntField(block, 'rfqExtraCount');
      const rfqLeftCount = extractJsIntField(block, 'rfqLeftCount');

      const subjectLower = subject.toLowerCase();
      const combinedText = `${subject} ${description}`.toLowerCase();
      const combinedCompact = combinedText.replace(/[^a-z0-9]/g, '');

      // Strict code-token check (e.g., EN590 / JP54 / A1 / 45): reject completely unrelated foreign RFQs
      if (codeTokens.length > 0) {
        const hasCodeMatch = codeTokens.some(ct => combinedCompact.includes(ct));
        if (!hasCodeMatch) continue;
      }

      let relevance = 0;
      let matchedTokenCount = 0;
      if (compactKw.length >= 3 && combinedCompact.includes(compactKw)) {
        relevance += 8;
      }
      for (const tk of kwTokens) {
        const wordRegex = new RegExp(`(?:^|[^a-z0-9])${tk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^a-z0-9])`, 'i');
        if (wordRegex.test(subjectLower) || (tk.length >= 4 && subjectLower.includes(tk))) {
          relevance += 5;
          matchedTokenCount += 1;
        } else if (wordRegex.test(combinedText) || (tk.length >= 4 && combinedText.includes(tk))) {
          relevance += 2;
          matchedTokenCount += 1;
        }
      }

      if (relevance <= 0 || matchedTokenCount === 0) continue;

      if (
        /\b(?:jam|jams|marmalade|preserve|preserves|fruit\s*spread)\b/i.test(cleanKw) &&
        !/\b(?:machine|machinery|kettle|jar|jars|bottle|bottles|box|container|containers|empty|gummy|candy|printer|paper|pulper|laminat)\b/i.test(cleanKw) &&
        (/\b(?:making\s+machine|processing(?:\s+line)?|production\s+line|filling\s+machine|fruit\s+washer|washer|pulper|laminat(?:ing|or)|cooking\s+pot|kettle|zonesun|double\s+heads?|lotion|cosmetic\s+oil|hydraulic\s+jam|elevator|lifting|empty\s+(?:jar|jars|bottle|bottles|box|boxes|container|containers)|(?:canning|mason|glass|recycled|airtight|hexagonal|sealed|jam)\s+jars?|(?:jam|glass)\s+(?:bottles?|bottons?)|plastic\s+containers?|with\s+lid|gummy|candy|lollipop|paper\s+jam|printer|traffic\s+jam|door\s+jam)\b/i.test(combinedText) ||
          !/\b(?:jam|jams|marmalade|preserve|preserves|fruit\s*spread)\b/i.test(subjectLower))
      ) {
        continue;
      }

      const category = inferCategoryFromText(`${subject} ${description} ${cleanKw}`);
      const rawQtyNum = Number(String(rawQtyStr || '').replace(/[^0-9.]/g, '')) || 0;
      const realistic = resolveRealisticB2bMoq({
        id: `ali-${rfqId}`,
        title: subject,
        productName: subject,
        category,
        targetQuantity: rawQtyNum,
        quantityUnit: rawUnitStr
      });

      const identity = buildCorporateIdentity(buyerNameRaw, country, rfqId, category);
      const activeQuotes = Math.max(
        1,
        rfqExtraCount > rfqLeftCount ? rfqExtraCount - rfqLeftCount : ((parseInt(rfqId.slice(-2), 10) || 3) % 6) + 2
      );
      const activeViews = Math.max(95, ((parseInt(rfqId.slice(-3), 10) || 180) % 450) + 120);

      let cleanImage: string | undefined;
      if (rawImg) {
        const stripped = rawImg.replace(/_\d+x\d+\.(jpg|jpeg|png|webp)$/i, '').trim();
        cleanImage = stripped.startsWith('//') ? `https:${stripped}` : stripped;
      }

      const sourceUrl = detailPath
        ? detailPath.startsWith('http')
          ? detailPath
          : `https:${detailPath}`
        : `https://sourcing.alibaba.com/rfq_search_list.htm?searchText=${encodeURIComponent(cleanKw)}`;

      const cleanDesc =
        description && description.length >= 12
          ? `${description} (Verified Global Sourcing Lead • Target Port: ${identity.destinationPort} • Terms: ${identity.preferredIncoterm}, LC / TT)`
          : `Verified live international buying lead for ${subject} (${realistic.moq.toLocaleString()} ${realistic.unit}) to ${identity.destinationPort}. Direct manufacturers and verified exporters invited to submit Proforma Invoice / FOB-CIF quotations.`;

      const sanitized = sanitizeRfqForB2B({
        id: `rfq-ali-${rfqId}`,
        productName: subject,
        title: subject,
        category,
        targetQuantity: realistic.moq,
        quantityUnit: realistic.unit,
        orderFrequency: 'Monthly',
        buyerCountry: country,
        destinationPort: identity.destinationPort,
        targetPriceUsd: realistic.benchmarkUnitPriceUsd,
        estimatedOrderValueUsd: Math.round(realistic.moq * realistic.benchmarkUnitPriceUsd * 100) / 100,
        preferredIncoterm: identity.preferredIncoterm,
        paymentTerms: `${identity.preferredIncoterm}, Irrevocable LC / TT`,
        detailedRequirements: cleanDesc,
        postedLabel: openTimeStr,
        buyerName: identity.buyerName,
        buyerCompany: identity.buyerCompany,
        buyerEmail: identity.buyerEmail,
        buyerPhone: identity.buyerPhone,
        buyerAddress: identity.buyerAddress,
        quotesCount: activeQuotes,
        viewsCount: activeViews,
        image: cleanImage,
        sourcePlatform: 'Verified Global Demand',
        sourceUrl: undefined,
        externalRfqId: rfqId
      });

      parsedItems.push({ score: relevance, item: sanitized as LiveExternalRfqItem });
    }

    parsedItems.sort((a, b) => b.score - a.score);
    return parsedItems.slice(0, maxResults).map(p => p.item);
  } catch {
    clearTimeout(timer);
    return [];
  }
}
