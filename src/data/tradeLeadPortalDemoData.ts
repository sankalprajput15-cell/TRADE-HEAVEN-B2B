export type LeadOrderStatus = 'pending_review' | 'live' | 'rejected';

export interface TradeLeadOrder {
  id: number;
  reference_code: string;
  source_channel: string;
  message_url: string;
  product_name: string;
  trade_type: 'BUY' | 'RFQ' | 'TENDER';
  buyer_company: string | null;
  buyer_contact: string | null;
  quantity_mt: number | null;
  quantity_display: string;
  target_price: string;
  incoterms: string;
  destination_port: string;
  payment_terms: string;
  is_corporate_email: 0 | 1;
  lead_score: number;
  summary: string;
  raw_message: string;
  red_flags: string[];
  status: LeadOrderStatus;
  posted_date: string;
}

export interface PortalSupplierQuote {
  id: number;
  order_id: number;
  order_product_name: string;
  order_destination_port: string;
  order_quantity_mt: number | null;
  supplier_name: string;
  company_name: string;
  email: string;
  whatsapp_phone: string;
  offered_price_mt: string;
  remarks: string;
  created_at: string;
}

export const DEMO_TRADE_LEAD_ORDERS: TradeLeadOrder[] = [
  {
    id: 1041,
    reference_code: 'TH-1041',
    source_channel: 'dieselandureasourcing',
    message_url: 'https://t.me/dieselandureasourcing/4821',
    product_name: 'EN590 Ultra-Low Sulfur Diesel (10 PPM)',
    trade_type: 'BUY',
    buyer_company: 'Rheinland Kraftstoff Handels GmbH',
    buyer_contact: 'procurement@rheinland-kraftstoff.de | +49 40 8821 4410',
    quantity_mt: 50000,
    quantity_display: '50,000 MT',
    target_price: '$645 / MT',
    incoterms: 'CIF',
    destination_port: 'Rotterdam, Netherlands',
    payment_terms: 'DLC / SBLC MT700 at Discharge Port',
    is_corporate_email: 1,
    lead_score: 9,
    summary:
      'German fuel distributor seeking 50,000 MT monthly trial followed by 12-month contract of EN590 10 PPM meeting Euro 5 specs, SGS dip-test at Rotterdam.',
    raw_message:
      'DIRECT BUYER RFQ: Rheinland Kraftstoff Handels GmbH requires 50,000 MT EN590 10PPM ULSD CIF Rotterdam. SGS Q&Q at discharge port. Payment via non-transferable DLC MT700. Send SCO directly to procurement@rheinland-kraftstoff.de.',
    red_flags: [],
    status: 'live',
    posted_date: '2026-12-05T14:20:00Z',
  },
  {
    id: 1042,
    reference_code: 'TH-1042',
    source_channel: 'oziq_ovqat',
    message_url: 'https://t.me/oziq_ovqat/9104',
    product_name: 'Refined ICUMSA 45 White Cane Sugar',
    trade_type: 'RFQ',
    buyer_company: 'Al-Mizan Foodstuffs Trading LLC',
    buyer_contact: 'imports@almizanfoods.ae | +971 4 339 8120',
    quantity_mt: 12500,
    quantity_display: '12,500 MT',
    target_price: '$488 / MT',
    incoterms: 'CIF',
    destination_port: 'Jebel Ali, UAE',
    payment_terms: 'Irrevocable L/C at Sight',
    is_corporate_email: 1,
    lead_score: 9,
    summary:
      'Dubai food importer requesting 12,500 MT Brazilian origin ICUMSA 45 white sugar packed in 50kg PP bags with PE liner for Q1 shipment.',
    raw_message:
      'Urgent Purchase Inquiry (Translated from Arabic/Uzbek): Al-Mizan Foodstuffs Trading LLC requires 12,500 MT Brazilian ICUMSA 45 Sugar in 50kg bags, CIF Jebel Ali. Irrevocable L/C at sight from Emirates NBD. Contact imports@almizanfoods.ae.',
    red_flags: [],
    status: 'live',
    posted_date: '2026-12-05T11:45:00Z',
  },
  {
    id: 1043,
    reference_code: 'TH-1043',
    source_channel: 'BagiriMetals',
    message_url: 'https://t.me/BagiriMetals/3312',
    product_name: 'Grade A Electrolytic Copper Cathodes (99.99%)',
    trade_type: 'BUY',
    buyer_company: 'Anatolia Kablo & Metal Sanayi A.S.',
    buyer_contact: 'sourcing@anatoliakablo.com.tr | +90 212 441 7205',
    quantity_mt: 3000,
    quantity_display: '3,000 MT',
    target_price: 'LME - 4.5%',
    incoterms: 'CIF',
    destination_port: 'Mersin, Turkey',
    payment_terms: 'L/C at Sight (Top 25 Bank)',
    is_corporate_email: 1,
    lead_score: 8,
    summary:
      'Turkish cable manufacturer sourcing 3,000 MT LME Grade A non-registered or registered copper cathodes (Cu 99.99% min) with Alex Stewart inspection.',
    raw_message:
      'BUYING REQUIREMENT: Anatolia Kablo & Metal Sanayi A.S. needs 3,000 MT Copper Cathodes 99.99% purity, CIF Mersin Port. Target LME minus 4.5%. Direct refineries/exporters email sourcing@anatoliakablo.com.tr.',
    red_flags: [],
    status: 'live',
    posted_date: '2026-12-05T08:10:00Z',
  },
  {
    id: 1044,
    reference_code: 'TH-1044',
    source_channel: 'constructiontenders',
    message_url: 'https://t.me/constructiontenders/7640',
    product_name: 'Ordinary Portland Cement CEM I 42.5N (Bulk & Jumbo Bags)',
    trade_type: 'TENDER',
    buyer_company: 'East Africa Infrastructure Consortium Ltd.',
    buyer_contact: 'tenders@eaic-projects.co.ke | Tender Ref #EAIC-2026-884',
    quantity_mt: 25000,
    quantity_display: '25,000 MT',
    target_price: '$79 / MT',
    incoterms: 'CFR',
    destination_port: 'Mombasa, Kenya',
    payment_terms: 'Confirmed L/C 30 Days',
    is_corporate_email: 1,
    lead_score: 9,
    summary:
      'Infrastructure highway tender requiring 25,000 MT CEM I 42.5N Portland cement in 1.5 MT jumbo bags, EN 197-1 certified, delivered CFR Mombasa.',
    raw_message:
      'PUBLIC TENDER #EAIC-2026-884: Supply of 25,000 MT Ordinary Portland Cement CEM I 42.5N in 1.5MT sling bags, CFR Mombasa Port. Bid bond required. Official submissions: tenders@eaic-projects.co.ke.',
    red_flags: [],
    status: 'live',
    posted_date: '2026-12-04T19:30:00Z',
  },
  {
    id: 1045,
    reference_code: 'TH-1045',
    source_channel: 'Import_Export_B2B',
    message_url: 'https://t.me/Import_Export_B2B/12490',
    product_name: 'Granular Urea 46% Nitrogen (Agricultural Grade)',
    trade_type: 'BUY',
    buyer_company: 'AgroSul Fertilizantes S.A.',
    buyer_contact: 'compras@agrosul-fert.com.br | +55 41 3092 1800',
    quantity_mt: 30000,
    quantity_display: '30,000 MT',
    target_price: '$352 / MT',
    incoterms: 'CFR',
    destination_port: 'Paranagua, Brazil',
    payment_terms: '100% Irrevocable L/C at Sight',
    is_corporate_email: 1,
    lead_score: 9,
    summary:
      'Brazilian fertilizer importer purchasing 30,000 MT bulk granular Urea 46% N (biuret max 1.0%, moisture max 0.5%) for January vessel arrival.',
    raw_message:
      'FIRM BUY ORDER: AgroSul Fertilizantes S.A. seeking 30,000 MT Bulk Granular Urea 46% N CFR Paranagua. Target $352/MT. Payment 100% Irrevocable L/C at Sight. Direct producers only: compras@agrosul-fert.com.br.',
    red_flags: [],
    status: 'live',
    posted_date: '2026-12-04T15:05:00Z',
  },
  {
    id: 1046,
    reference_code: 'TH-1046',
    source_channel: 'APKpt',
    message_url: 'https://t.me/APKpt/6018',
    product_name: 'Milling Wheat 12.5% Protein (Bulk Vessel)',
    trade_type: 'RFQ',
    buyer_company: 'Nile Delta Flour Mills SAE',
    buyer_contact: 'graindesk@niledeltamills.com.eg',
    quantity_mt: 20000,
    quantity_display: '20,000 MT',
    target_price: '$248 / MT',
    incoterms: 'FOB',
    destination_port: 'Alexandria, Egypt',
    payment_terms: 'CAD / L/C at Sight',
    is_corporate_email: 1,
    lead_score: 8,
    summary:
      'Egyptian flour mill seeking 20,000 MT milling wheat min 12.5% protein, max 13.5% moisture, Black Sea or EU origin, FOB loading for Alexandria discharge.',
    raw_message:
      'Translated from Russian: Nile Delta Flour Mills SAE buying 20,000 MT Milling Wheat 12.5% protein, wet gluten 25% min, FOB Black Sea / Constanta for Egypt. Contact graindesk@niledeltamills.com.eg.',
    red_flags: [],
    status: 'live',
    posted_date: '2026-12-04T09:15:00Z',
  },
  {
    id: 1047,
    reference_code: 'TH-1047',
    source_channel: 'Petroniyan',
    message_url: 'https://t.me/Petroniyan/2298',
    product_name: 'Bitumen Penetration Grade 60/70 (New Steel Drums)',
    trade_type: 'BUY',
    buyer_company: 'Deccan Roadways Infrastructure Pvt. Ltd.',
    buyer_contact: 'purchase@deccanroadways.in | +91 22 4018 9920',
    quantity_mt: 4500,
    quantity_display: '4,500 MT',
    target_price: '$395 / MT',
    incoterms: 'CIF',
    destination_port: 'Nhava Sheva (JNPT), India',
    payment_terms: '30% Advance, 70% Against B/L Copy',
    is_corporate_email: 1,
    lead_score: 8,
    summary:
      'Indian highway contractor requesting 4,500 MT Bitumen 60/70 packed in 180kg new steel drums, SGS quality certificate required prior to loading.',
    raw_message:
      'Translated from Persian: Urgent buyer in India (Deccan Roadways Infrastructure Pvt. Ltd.) wants 4,500 MT Bitumen 60/70 in new steel drums CIF Nhava Sheva. Target $395/MT. Send COA & offer to purchase@deccanroadways.in.',
    red_flags: [],
    status: 'pending_review',
    posted_date: '2026-12-05T17:40:00Z',
  },
  {
    id: 1048,
    reference_code: 'TH-1048',
    source_channel: 'textilemachineryturkey',
    message_url: 'https://t.me/textilemachineryturkey/1855',
    product_name: '100% Combed Compact Cotton Yarn Ne 30/1 (Hosiery)',
    trade_type: 'RFQ',
    buyer_company: 'Bursa Dokuma Tekstil Ltd. Sti.',
    buyer_contact: 'import@bursadokuma.com.tr | +90 224 251 6090',
    quantity_mt: 180,
    quantity_display: '180 MT',
    target_price: '$3,120 / MT',
    incoterms: 'CIF',
    destination_port: 'Gemlik / Istanbul, Turkey',
    payment_terms: 'Irrevocable L/C 60 Days',
    is_corporate_email: 1,
    lead_score: 8,
    summary:
      'Turkish knitting mill buying 180 MT (8x40HQ containers) Ne 30/1 combed compact cotton yarn on cones, contamination-controlled Indian or Uzbek origin.',
    raw_message:
      'ALIM TALEBI (Turkish): Bursa Dokuma Tekstil Ltd. Sti. requires 180 MT Ne 30/1 Combed Compact Cotton Yarn for knitting, CIF Gemlik Port. 60-day L/C. Offers to import@bursadokuma.com.tr.',
    red_flags: [],
    status: 'pending_review',
    posted_date: '2026-12-05T16:55:00Z',
  },
  {
    id: 1049,
    reference_code: 'TH-1049',
    source_channel: 'Nationaltenders',
    message_url: 'https://t.me/Nationaltenders/8492',
    product_name: 'Refined Sunflower Cooking Oil (1L & 5L PET Bottles)',
    trade_type: 'TENDER',
    buyer_company: 'Regional Public Food Distribution Authority',
    buyer_contact: 'bids@rpfd-tenders.org | Tender #RPFD-2026-119',
    quantity_mt: 2200,
    quantity_display: '2,200 MT',
    target_price: '$1,140 / MT',
    incoterms: 'DDP',
    destination_port: 'Aqaba, Jordan',
    payment_terms: 'Bank Guarantee / Government L/C',
    is_corporate_email: 1,
    lead_score: 7,
    summary:
      'Public tender for 2,200 MT refined winterized sunflower oil in retail PET bottles with Arabic/English labeling and 18-month shelf life.',
    raw_message:
      'TENDER NOTICE #RPFD-2026-119: Supply of 2,200 MT Refined Sunflower Oil in 1L and 5L PET bottles, DDP Aqaba bonded warehouse. Halal & ISO 22000 mandatory. Inquiries: bids@rpfd-tenders.org.',
    red_flags: [],
    status: 'pending_review',
    posted_date: '2026-12-05T16:12:00Z',
  },
  {
    id: 1050,
    reference_code: 'TH-1050',
    source_channel: 'b2bmarketplace',
    message_url: 'https://t.me/b2bmarketplace/5520',
    product_name: 'HMS 1&2 Heavy Melting Steel Scrap (80:20)',
    trade_type: 'BUY',
    buyer_company: 'Indus Foundry Works',
    buyer_contact: 'indusfoundry.buyers@gmail.com | +92 300 4412098',
    quantity_mt: 1500,
    quantity_display: '1,500 MT',
    target_price: '$368 / MT',
    incoterms: 'CFR',
    destination_port: 'Port Qasim, Pakistan',
    payment_terms: 'L/C at Sight',
    is_corporate_email: 0,
    lead_score: 6,
    summary:
      'Steel foundry seeking 1,500 MT containerized HMS 1&2 (80:20) scrap per ISRI 200-206 specification. Verify corporate registration before publishing.',
    raw_message:
      'Indus Foundry Works looking for 1,500 MT HMS 1&2 80:20 in 20ft containers CFR Port Qasim, L/C at sight. Email indusfoundry.buyers@gmail.com or WhatsApp +92 300 4412098.',
    red_flags: ['Personal Gmail contact used; verify company registration before approval'],
    status: 'pending_review',
    posted_date: '2026-12-05T15:30:00Z',
  },
  {
    id: 1051,
    reference_code: 'TH-1051',
    source_channel: 'busin',
    message_url: 'https://t.me/busin/1903',
    product_name: 'Jet Fuel A1 (2,000,000 Barrels — Broker Chain)',
    trade_type: 'BUY',
    buyer_company: null,
    buyer_contact: 'fastmandate2026@gmail.com',
    quantity_mt: 250000,
    quantity_display: '250,000 MT',
    target_price: 'Platts - $12',
    incoterms: 'FOB',
    destination_port: 'Houston / Rotterdam',
    payment_terms: 'MT103 Dip & Pay',
    is_corporate_email: 0,
    lead_score: 2,
    summary:
      'Rejected broker mandate posting requesting NCNDA/IMFPA commission split with personal Gmail address.',
    raw_message:
      'My buyer needs 2M BBL Jet A1 FOB Rotterdam. Buyer mandate direct. NCNDA and IMFPA commission split 50/50. Jokers stay away! Contact fastmandate2026@gmail.com.',
    red_flags: [
      'Broker keyword detected: my buyer needs',
      'Broker keyword detected: ncnda',
      'Broker keyword detected: imfpa',
      'Free personal email only without verifiable company',
    ],
    status: 'rejected',
    posted_date: '2026-12-05T10:15:00Z',
  },
];

export const DEMO_SUPPLIER_QUOTES: PortalSupplierQuote[] = [
  {
    id: 301,
    order_id: 1041,
    order_product_name: 'EN590 Ultra-Low Sulfur Diesel (10 PPM)',
    order_destination_port: 'Rotterdam, Netherlands',
    order_quantity_mt: 50000,
    supplier_name: 'Henrik Lindqvist',
    company_name: 'Nordic Refining & Bunkering AB',
    email: 'desk@nordicrefining.se',
    whatsapp_phone: '+46 8 559 24100',
    offered_price_mt: '$642 / MT CIF Rotterdam',
    remarks:
      'Ready allocation ex-Baltic terminal, Euro 5 EN590 10 PPM compliant, SGS inspection certificate and POP ready upon RWA.',
    created_at: '2026-12-05T15:12:00Z',
  },
  {
    id: 302,
    order_id: 1042,
    order_product_name: 'Refined ICUMSA 45 White Cane Sugar',
    order_destination_port: 'Jebel Ali, UAE',
    order_quantity_mt: 12500,
    supplier_name: 'Carlos Eduardo Mendes',
    company_name: 'Santana Agro Exportadora Ltda.',
    email: 'exports@santanaagro.com.br',
    whatsapp_phone: '+55 13 3284 9910',
    offered_price_mt: '$484 / MT CIF Jebel Ali',
    remarks:
      'Direct mill allocation ex-Santos Port, 2026 crop ICUMSA 45 RBU, 50kg PP+PE bags, SGS loading inspection included.',
    created_at: '2026-12-05T13:05:00Z',
  },
];
