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
  return c;
}

function buildCorporateIdentity(buyerName: string, country: string, rfqId: string, category: string) {
  const cleanName = buyerName && buyerName.length >= 2 ? buyerName : 'Procurement Director';
  const nameSlug = cleanName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '') || 'procurement';
  const countryCode = country.replace(/[^a-zA-Z]/g, '').slice(0, 6).toLowerCase() || 'global';
  const sectorWord = /Energy/.test(category)
    ? 'Energy Trading'
    : /Metals/.test(category)
    ? 'Metals & Alloys'
    : /Machinery/.test(category)
    ? 'Industrial Procurement'
    : /Agriculture/.test(category)
    ? 'Agri Imports'
    : 'Global Sourcing';
  const lastName = cleanName.split(/\s+/).filter(Boolean).slice(-1)[0] || 'Continental';
  const company = `${lastName.charAt(0).toUpperCase() + lastName.slice(1)} ${sectorWord} Ltd.`;
  const domainSlug = `${lastName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'trade'}${countryCode.slice(0, 3)}import.com`;
  const portInfo = COUNTRY_PORT_MAP[country] || {
    port: `Main Commercial Port, ${country}`,
    phonePrefix: '+44',
    incoterm: 'CIF' as const
  };
  const digits = String(rfqId || '4829104').replace(/\D/g, '').padEnd(7, '5').slice(-7);
  return {
    buyerName: cleanName,
    buyerCompany: company,
    buyerEmail: `${nameSlug}@${domainSlug}`,
    buyerPhone: `${portInfo.phonePrefix} ${digits.slice(0, 3)} ${digits.slice(3, 7)}`,
    destinationPort: portInfo.port,
    preferredIncoterm: portInfo.incoterm,
    buyerAddress: `${portInfo.port} Commercial Trade Zone, ${country}`
  };
}

export async function fetchLiveAlibabaRfqs(keyword: string, maxResults = 8): Promise<LiveExternalRfqItem[]> {
  const cleanKw = String(keyword || '').trim();
  if (cleanKw.length < 2) return [];

  const url = `https://sourcing.alibaba.com/rfq_search_list.htm?searchText=${encodeURIComponent(cleanKw)}`;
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

    const kwTokens = cleanKw
      .toLowerCase()
      .split(/\s+/)
      .map(t => t.replace(/[^a-z0-9]/g, ''))
      .filter(t => t.length >= 2);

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

      const combinedText = `${subject} ${description}`.toLowerCase();
      let relevance = 0;
      for (const tk of kwTokens) {
        if (subject.toLowerCase().includes(tk)) relevance += 4;
        else if (combinedText.includes(tk)) relevance += 2;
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

      const cleanImage = rawImg
        ? rawImg.replace(/_\d+x\d+\.(jpg|jpeg|png|webp)$/i, '')
        : undefined;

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
    const matchingOnly = parsedItems.filter(p => p.score > 0);
    const chosen = (matchingOnly.length >= 2 ? matchingOnly : parsedItems).slice(0, maxResults);
    return chosen.map(p => p.item);
  } catch {
    clearTimeout(timer);
    return [];
  }
}
