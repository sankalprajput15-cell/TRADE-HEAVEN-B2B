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

function roundPrice(n: number): number {
  if (n < 1) return Math.max(0.04, Math.round(n * 1000) / 1000);
  if (n < 20) return Math.round(n * 100) / 100;
  if (n < 500) return Math.round(n * 10) / 10;
  return Math.round(n);
}

function pickInRange(seed: string, min: number, max: number): number {
  const ratio = (hashSeed(seed) % 1000) / 999;
  return roundPrice(min + ratio * (max - min));
}

function clampOrPickPrice(rawPrice: number, min: number, max: number, seed: string): number {
  if (Number.isFinite(rawPrice) && rawPrice >= min && rawPrice <= max) {
    return roundPrice(rawPrice);
  }
  return pickInRange(`${seed}|price`, min, max);
}

function clampOrPickQty(rawQty: number, min: number, max: number, presets: readonly number[], seed: string): number {
  if (Number.isFinite(rawQty) && rawQty >= min && rawQty <= max) {
    return Math.max(1, Math.round(rawQty));
  }
  return pickFrom(`${seed}|qty`, presets);
}

export interface RealisticB2bSpec {
  moq: number;
  unit: string;
  unitSingular: string;
  minOrderQuantity: string;
  benchmarkUnitPriceUsd: number;
}

// =============================================================================
// SPECIFICITY-ORDERED REAL-WORLD B2B COMMODITY & INDUSTRIAL PRICING MATCHERS
// Every regex uses strict word boundaries so "Golden Sella Basmati" never matches
// "gold", "Broccoli Florets" never matches "ore", and "Rice Cooker" never matches
// bulk grain "rice".
// =============================================================================

const TURNKEY_PLANT_REGEX =
  /\b(power\s*plant|processing\s*plant|milling\s*plant|crushing\s*plant|crusher\s*plant|refinery\s*plant|turnkey\s*line|complete\s*turnkey|production\s*line|gas\s*turbine|steam\s*turbine|wind\s*turbine|hydro\s*turbine|substation|cogeneration|chp\s*plant|\d+\s*mw\b|\d+\s*tpd\b)\b/i;

const AIRCRAFT_ENGINE_REGEX = /\b(aircraft\s*engine|jet\s*engine|turbine\s*engine)\b/i;
const SPARES_OR_PARTS_REGEX = /\b(spares?|spare\s*parts?|parts?|attachments?|buckets?|filters?|brake\s*discs?|suspension\s*kits?|components?|accessories|fittings|cartridges?|valves?|nozzles?|bearings?|seals?|gaskets?)\b/i;
const SCRAP_REGEX = /\b(scrap|waste|recycl(?:ed|ing)|offcuts?|shredded|ubc|hms\s*1|elmo|meatball|e-?waste|used\s*steel\s*rail)\b/i;

const HEAVY_EQUIPMENT_REGEX =
  /\b(excavator|bulldozer|wheel\s*loader|backhoe|motor\s*grader|tower\s*crane|mobile\s*crane|crawler\s*crane|drilling\s*rig|concrete\s*pump|dump\s*truck|cargo\s*truck|combine\s*harvester|agricultural\s*harvester|farm\s*tractor|tractor|forklift|diesel\s*generator|generator\s*set|genset|cnc\s*machin(?:e|ing|ery)|injection\s*molding|packaging\s*machine|printing\s*machine|laser\s*cutting|weaving\s*loom|industrial\s*boiler|industrial\s*chiller|elevator|escalator)\b/i;

const SOLAR_PANEL_REGEX = /\b(solar\s*panel|pv\s*panel|photovoltaic\s*module|monocrystalline\s*solar|polycrystalline\s*solar|topcon.*solar|bifacial.*solar)\b/i;
const SOLAR_INVERTER_BATTERY_REGEX = /\b(solar\s*(?:hybrid\s*)?inverter|hybrid\s*inverter|lifepo4|lithium\s*battery|server\s*rack\s*batter(?:y|ies)|energy\s*storage\s*system|ups\s*system)\b/i;
const LIGHT_MACHINERY_REGEX =
  /\b(welder|welding\s*machine|welding\s*generator|air\s*compressor|compressor|water\s*pump|submersible\s*pump|centrifugal\s*pump|transformer|switchgear|lawn\s*mower|mower|chopper|shredder|sheller|grinder|threshing\s*machine)\b/i;

const APPLIANCE_ELECTRONICS_REGEX =
  /\b(rice\s*cooker|electric\s*cooker|pressure\s*cooker|kitchen\s*cooker|blender|kettle|toaster|microwave|refrigerator|freezer|air\s*conditioner|washing\s*machine|television|smart\s*tv|laptop|notebook|tablet|smartphone|iphone|macbook|monitor|projector|printer|scanner|drone|router|audio\s*amplifier|led\s*light|led\s*bulb|street\s*light)\b/i;

const SOFTWARE_LICENSE_REGEX = /\b(software|saas|erp\s*system|crm\s*platform|antivirus|cloud\s*license|enterprise\s*license)\b/i;
const ADVISORY_SERVICE_REGEX = /\b(legal\s*&\s*trade|escrow\s*advisory|consulting\s*service|inspection\s*service|freight\s*forwarding|customs\s*brokerage)\b/i;

const GOLD_BULLION_REGEX = /\b(gold\s*(?:bar|bullion|dore|dust|nugget|ingot)|alluvial\s*(?:raw\s*)?gold|au\s*metal|physical\s*gold)\b/i;
const SILVER_PLATINUM_REGEX = /\b(silver\s*(?:bar|bullion|ingot)|platinum\s*(?:bar|bullion|ingot)|palladium\s*(?:bar|ingot))\b/i;
const GERMANIUM_WAFER_REGEX = /\bgermanium\s*wafers?\b/i;
const GERMANIUM_METAL_REGEX = /\bgermanium\b/i;
const COPPER_POWDER_REGEX = /\b(copper|bronze)\b.*\bpowder\b|\bpowder\b.*\bcopper\b/i;
const EWASTE_CPU_SCRAP_REGEX = /\b(cpu|processor|pcb|motherboard|ram\s*stick|ic\s*chip)\b.*\bscrap\b|\bgold\s*recovery\b/i;

const JET_FUEL_REGEX = /\b(jet\s*a-?1|jet\s*fuel|a1\s*jet|jp54|ts-?1|aviation\s*(?:turbine\s*)?(?:fuel|kerosene)|avgas)\b/i;
const CRUDE_OIL_REGEX = /\b(crude\s*oil|bonny\s*light|blco|espo\s*(?:blend|crude)|light\s*crude|sweet\s*crude|brent\s*crude)\b/i;
const VIRGIN_D6_REGEX = /\b(virgin\s*(?:fuel\s*)?oil\s*d6|fuel\s*oil\s*d6|\bd6\b)\b/i;
const DIESEL_PETROLEUM_REGEX =
  /\b(en\s*590|diesel\s*(?:fuel|d2|en590)|ulsd|gasoil|biodiesel|base\s*oil|marine\s*oil|fuel\s*oil|cst\s*180|cst\s*380|mazut|m100|bitumen|asphalt|lng|lpg|liquefied\s*petroleum|petcoke|gasoline|kerosene|lubricant\s*oil|hydraulic\s*oil)\b/i;

const COPPER_CATHODE_REGEX = /\b(copper\s*cathod(?:e|es)?|electrolytic\s*copper|copper\s*rod|copper\s*wire\s*rod|beryllium\s*copper)\b/i;
const COPPER_SCRAP_REGEX = /\b(millberry|copper\s*(?:wire\s*|cable\s*)?scrap|insulated\s*copper\s*cable)\b/i;
const ELECTRIC_MOTOR_SCRAP_REGEX = /\b(electric\s*motor\s*scrap|elmo\s*scrap|meatball\s*scrap)\b/i;
const ALUMINUM_REGEX = /\b(alumin(?:i)?um\s*(?:ingot|billet|sheet|coil|extrusion|ubc|tense|tabor|scrap|alloy))\b/i;
const STEEL_SCRAP_REGEX = /\b(hms\s*1|heavy\s*melting\s*steel|used\s*steel\s*rail|rail\s*scrap|steel\s*scrap|iron\s*scrap|metal\s*scrap|compressor\s*scrap|battery\s*scrap)\b/i;
const STAINLESS_STEEL_REGEX = /\bstainless\s*steel\b/i;
const CARBON_STEEL_REGEX = /\b(steel\s*(?:billet|rebar|coil|plate|beam|pipe|bar|wire|sheet)|hot\s*rolled\s*coil|cold\s*rolled\s*coil|galvanized\s*steel|pig\s*iron)\b/i;
const BASE_NONFERROUS_METAL_REGEX = /\b(zinc\s*ingot|lead\s*ingot|nickel\s*(?:cathode|briquette|ingot)|tin\s*ingot|cobalt\s*(?:cathode|hydroxide)|lithium\s*(?:carbonate|hydroxide)|silicon\s*metal|ferro\s*silicon)\b/i;

const COAL_REGEX = /\b(coking\s*coal|anthracite\s*coal|steam\s*coal|thermal\s*coal|pci\s*coal|bituminous\s*coal|\bcoal\b)\b/i;
const FERTILIZER_REGEX = /\b(urea\s*46|prilled\s*urea|granular\s*urea|\burea\b|npk\s*(?:blend|fertilizer)|dap\s*fertilizer|map\s*fertilizer|potash|mop\b|sop\b|phosphate|fertilizer)\b/i;
const CEMENT_ORE_AGGREGATE_REGEX = /\b(portland\s*cement|cement\s*clinker|\bcement\b|\bclinker\b|iron\s*ore|bauxite|limestone|gypsum|crushed\s*aggregate|aggregate\s*base|silica\s*sand|river\s*sand|quartz\s*lump|slag)\b/i;
const POLYMER_CHEMICAL_REGEX =
  /\b(hdpe|ldpe|lldpe|pvc\s*resin|pet\s*resin|polypropylene|polystyrene|caustic\s*soda|soda\s*ash|sulfuric\s*acid|sulphuric\s*acid|phosphoric\s*acid|citric\s*acid|methanol|acetone|industrial\s*solvent|solvent|resin|polymer|sulphur|sulfur|titanium\s*dioxide|glycerin)\b/i;

const PACKAGED_RETAIL_FOOD_REGEX =
  /\b(fruit\s*spread|sugar-?free\s*spread|jam|marmalade|preserve|rice\s*cake|tteokbokki|instant\s*rice\s*meal|rice\s*tea|green\s*tea\s*bag|honey\s*jar|sauce|ketchup|mayonnaise|canned\s*food|biscuit|cookie|snack|chocolate\s*bar|noodle|pasta\s*pack|bottled\s*water|energy\s*drink|soft\s*drink)\b/i;
const ASEPTIC_DRUM_PULP_REGEX = /\b(aseptic\s*drum|250\s*kg\s*drum|200\s*kg\s*drum|215\s*kg|juice\s*concentrate|mango\s*pulp|tomato\s*paste\s*drum|bulk\s*apricot\s*jam.*drum)\b/i;
const LIQUID_BEVERAGE_REGEX = /\b(alcoholic\s*concentrate|vinegar|cider|beer|ale|fruit\s*juice|beverage|milk|syrup|liquid\s*detergent|floor\s*degreaser|cleaning\s*liquid|wood\s*stain|sealant|paint|coating)\b/i;

const VANILLA_SAFFRON_REGEX = /\b(vanilla\s*bean|saffron)\b/i;
const HIGH_VALUE_SPICE_REGEX = /\b(cardamom|clove|cinnamon|black\s*pepper|white\s*pepper|nutmeg|mace|star\s*anise|turmeric|cumin|coriander|ginger\s*powder|essential\s*oil|truffle)\b/i;
const RAW_CASHEW_SHELL_REGEX = /\b(raw\s*cashew\s*nuts?\s*in\s*shell|rcn\b|cashew.*in\s*shell)\b/i;
const CASHEW_KERNEL_NUTS_REGEX = /\b(cashew\s*kernels?|cashew\s*nuts?|cashews?|almonds?|walnuts?|pistachios?|macadamia|hazelnuts?|pecans?|pine\s*nuts?)\b/i;
const COFFEE_COCOA_REGEX = /\b(coffee\s*beans?|arabica|robusta|cocoa\s*beans?|cocoa\s*butter|cocoa\s*powder)\b/i;
const SEAFOOD_REGEX = /\b(lobster|king\s*crab|snow\s*crab|salmon|shrimp|prawns?|tuna|mackerel|sardines?|squid|octopus|tilapia|pangasius|cod\s*fillet|seafood|fish\s*fillet)\b/i;
const MEAT_POULTRY_REGEX = /\b(beef\s*cuts?|frozen\s*beef|chicken\s*paws?|chicken\s*breast|poultry|lamb|mutton|pork)\b/i;

const BASMATI_RICE_REGEX = /\b(basmati|1121\s*steam|golden\s*sella|sella\s*basmati)\b/i;
const BULK_RICE_REGEX = /\b(white\s*rice|parboiled\s*rice|jasmine\s*rice|long\s*grain\s*rice|broken\s*rice|brown\s*rice|\brice\b)\b/i;
const SUGAR_BULK_REGEX = /\b(icumsa\s*45|icumsa\s*150|refined\s*(?:cane\s*|white\s*)?sugar|raw\s*(?:cane\s*)?sugar|white\s*sugar|bulk\s*sugar|\bsugar\b(?!-?free|\s*snap\s*peas?))\b/i;
const EDIBLE_OIL_REGEX = /\b(sunflower\s*oil|soybean\s*oil|palm\s*oil|canola\s*oil|rapeseed\s*oil|corn\s*oil|olive\s*oil|cooking\s*oil|vegetable\s*oil|coconut\s*oil)\b/i;
const BULK_GRAIN_PULSE_REGEX = /\b(wheat|yellow\s*corn|maize|barley|oats|sorghum|soybeans?|lentils?|chickpeas?|kidney\s*beans?|sesame\s*seeds?|peanuts?|groundnuts?|wheat\s*flour|corn\s*flour|animal\s*feed|soybean\s*meal)\b/i;
const FRESH_IQF_PRODUCE_REGEX = /\b(avocados?|mango(?:es|s)?|apples?|bananas?|oranges?|citrus|grapes?|pomegranates?|pineapples?|strawberr(?:y|ies)|broccoli|cauliflower|asparagus|baby\s*corn|edamame|sugar\s*snap\s*peas?|garlic|onions?|potato(?:es)?|tomato(?:es)?|ginger|carrots?|iqf\s*frozen|fresh\s*produce)\b/i;
const BIOMASS_BAMBOO_REGEX = /\b(rice\s*husk|briquettes?|wood\s*pellets?|biochar|charcoal|bamboo\s*sticks?|sawdust|timber|lumber|raw\s*jute|coir\s*fiber)\b/i;

const TIRES_REGEX = /\b(tires?|tyres?|tbr\s*315|radial\s*truck.*tire|otr\s*tire)\b/i;
const CONVEYOR_BELT_NEW_REGEX = /\b(conveyor\s*belts?|serpentine\s*drive\s*belts?|v-?belts?|rubber\s*belts?)\b/i;
const BRICKS_PAVERS_REGEX = /\b(clay\s*bricks?|red\s*bricks?|refractory\s*bricks?|facing\s*bricks?|\bbricks?\b|pavers?|concrete\s*blocks?)\b/i;
const TILES_STONE_FLOORING_REGEX = /\b(tiles?|marble|granite|slate|flooring|carpet|rugs?|mats?|glass\s*sheet|plywood|mdf\s*board|gypsum\s*board|wall\s*panel)\b/i;
const USED_CLOTHES_REGEX = /\b(used\s*cloth|second\s*hand\s*(?:cloth|handbag|shoe|apparel)|bales?\s*of\s*cloth|vintage\s*cloth|thrift\s*bale)\b/i;
const DISPOSABLE_PACKAGING_REGEX = /\b(bagasse|takeout\s*box|food\s*container|paper\s*cup|disposable\s*plate|plastic\s*bag|pp\s*woven\s*bag|drip\s*emitter)\b/i;
const PPE_GLOVES_REGEX = /\b(nitrile.*gloves?|latex.*gloves?|examination\s*gloves?|surgical\s*masks?|face\s*masks?)\b/i;
const COPY_PAPER_REGEX = /\b(a4\s*cop(?:y|ier)\s*paper|copy\s*paper|thermal\s*paper\s*roll)\b/i;
const STATIONERY_PEN_REGEX = /\b(ballpoint\s*pens?|gel\s*pens?|medim\s*pens?|\bpens?\b|pencils?|notebooks?|markers?|stationery)\b/i;
const COMMERCIAL_FIXTURE_REGEX = /\b(garage\s*doors?|vinyl.*windows?|replacement\s*windows?|kitchen\s*faucets?|faucets?|luggage\s*carts?|mop\s*buckets?|steam\s*table\s*pans?|dispenser\s*bottles?|office\s*chairs?|conference\s*tables?|storage\s*racks?|podiums?|dermal\s*fillers?|cosmetics?|skincare|shampoo)\b/i;
const APPAREL_LEATHER_TEXTILE_REGEX = /\b(leather\s*belts?|dress\s*belts?|casual\s*belts?|jeans\s*belts?|tool\s*belts?|scaffolding\s*belts?|bridle\s*belts?|cowhide|backpacks?|handbags?|jackets?|t-?shirts?|polo\s*shirts?|jeans|denim|garments?|apparel|hotel\s*towels?|bath\s*towels?|bedsheets?|bed\s*linen|shoes?|sneakers?|boots?|socks?|fabric\s*rolls?|yarn|curtains?)\b/i;

export function singularizeUnit(unit: string): string {
  const u = String(unit || 'Units').trim();
  const map: Record<string, string> = {
    Barrels: 'Barrel',
    Gallons: 'Gallon',
    'Metric Tons': 'MT',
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
    Meters: 'Meter',
    Liters: 'Liter',
    Licenses: 'License',
    KG: 'KG',
    Kilograms: 'KG',
    'Sq. Meters': 'Sq.m',
    'Square Meters': 'Sq.m'
  };
  return map[u] || (u.endsWith('s') && u.length > 3 ? u.slice(0, -1) : u);
}

function normalizeUnitLabel(rawUnit?: string | null): string {
  // Strip parenthetical explanations like "Boxes (100 pcs/box)" BEFORE checking slashes!
  let clean = String(rawUnit || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';

  // Handle "MTxMonths", "MTWeekly", "xftFCL" artifacts cleanly
  if (/^mt\s*x\s*months?$|^mtweekly$|^mt\/month$/i.test(clean)) return 'Metric Tons';
  if (/fcl|container/i.test(clean)) return 'Containers';
  if (/retainer/i.test(clean)) return 'Retainer';

  if (clean.includes('/')) {
    const firstPart = clean.split('/')[0].trim();
    if (firstPart) clean = firstPart;
  }

  if (/^barrels?|^bbls?$/i.test(clean)) return 'Barrels';
  if (/^gallons?|^gal$/i.test(clean)) return 'Gallons';
  if (/^(mt|metric\s*tons?|tons?|tonnes?)$/i.test(clean)) return 'Metric Tons';
  if (/^(kg|kgs|kilograms?)$/i.test(clean)) return 'KG';
  if (/^(pcs|pieces?)$/i.test(clean)) return 'Pieces';
  if (/^(units?)$/i.test(clean)) return 'Units';
  if (/^(sets?|lines?|turnkey\s*lines?)$/i.test(clean)) return 'Sets';
  if (/^(cartons?|ctns?)$/i.test(clean)) return 'Cartons';
  if (/^(boxes?|box)$/i.test(clean)) return 'Boxes';
  if (/^(bales?)$/i.test(clean)) return 'Bales';
  if (/^(bags?)$/i.test(clean)) return 'Bags';
  if (/^(drums?)$/i.test(clean)) return 'Drums';
  if (/^(pairs?)$/i.test(clean)) return 'Pairs';
  if (/^(rolls?)$/i.test(clean)) return 'Rolls';
  if (/^(meters?|metres?|m)$/i.test(clean)) return 'Meters';
  if (/^(liters?|litres?|l)$/i.test(clean)) return 'Liters';
  if (/^(licenses?)$/i.test(clean)) return 'Licenses';
  if (/^(sq\.?\s*meters?|square\s*meters?|sqm)$/i.test(clean)) return 'Sq. Meters';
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
  const titleText = `${item.productName || ''} ${item.title || ''}`.trim();
  const fullText = `${titleText} ${item.category || ''} ${item.subCategory || ''}`.trim();

  const existingQty =
    parseLeadingNumber(item.moq) ||
    parseLeadingNumber(item.targetQuantity) ||
    parseLeadingNumber(item.minOrderQuantity);

  let rawUnit = normalizeUnitLabel(item.moqUnit || item.quantityUnit || item.unit);
  if (!rawUnit && typeof item.minOrderQuantity === 'string') {
    const unitMatch = item.minOrderQuantity.replace(/^[\d,.\s]+/, '').trim();
    if (unitMatch) rawUnit = normalizeUnitLabel(unitMatch);
  }

  const rawPrice =
    parseLeadingNumber(item.fobPriceUsd) ||
    parseLeadingNumber(item.targetPriceUsd) ||
    parsePriceFromRange(item.priceRangeUsd);

  let unit = rawUnit || 'Units';
  let moq = existingQty;
  let price = rawPrice;

  const isScrap = SCRAP_REGEX.test(titleText);
  const isSpares = SPARES_OR_PARTS_REGEX.test(titleText);

  // 1. Advisory / Professional Services
  if (ADVISORY_SERVICE_REGEX.test(titleText)) {
    unit = 'Retainer';
    moq = clampOrPickQty(existingQty, 1, 5, [1, 2], seed);
    price = clampOrPickPrice(rawPrice, 4500, 28000, seed);
  }
  // 2. Software / Enterprise Licenses
  else if (SOFTWARE_LICENSE_REGEX.test(fullText) || rawUnit === 'Licenses') {
    unit = 'Licenses';
    moq = clampOrPickQty(existingQty, 25, 1000, [50, 100, 250, 500], seed);
    price = clampOrPickPrice(rawPrice, 18, 145, seed);
  }
  // 3. Complete Turnkey Plants / Production Lines / Power Plants (NOT standalone spares/scrap)
  else if (
    TURNKEY_PLANT_REGEX.test(titleText) &&
    !isScrap &&
    (!isSpares || /\b\d+\s*mw\b|\bgeneration\s*system\b|\bprocessing\s*plant\b/i.test(titleText))
  ) {
    unit = 'Sets';
    moq = clampOrPickQty(existingQty, 1, 5, [1, 2, 3], seed);
    if (/10,000\s*tpd|copper.*processing\s*plant|refinery/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 1250000, 2850000, seed);
    } else if (/power\s*plant|turbine|substation|\d+\s*mw\b/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 280000, 1450000, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 85000, 420000, seed);
    }
  }
  // 4. Aircraft Engines (complete engine vs spares)
  else if (AIRCRAFT_ENGINE_REGEX.test(titleText) && !isScrap) {
    if (isSpares) {
      unit = 'Sets';
      moq = clampOrPickQty(existingQty, 2, 40, [4, 8, 12, 20], seed);
      price = clampOrPickPrice(rawPrice, 2800, 18500, seed);
    } else {
      unit = 'Units';
      moq = clampOrPickQty(existingQty, 1, 4, [1, 2, 3], seed);
      price = clampOrPickPrice(rawPrice, 380000, 1450000, seed);
    }
  }
  // 5. E-Waste / Ceramic CPU Gold Recovery Scrap (KG, NOT Metric Tons!)
  else if (EWASTE_CPU_SCRAP_REGEX.test(titleText)) {
    unit = 'KG';
    moq = clampOrPickQty(existingQty, 200, 5000, [500, 1000, 2000, 3000], seed);
    price = clampOrPickPrice(rawPrice, 42, 165, seed);
  }
  // 6. Electric Motor Scrap (Elmo / Meatball) — Metric Tons, NOT Units!
  else if (ELECTRIC_MOTOR_SCRAP_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 25, 500, [50, 100, 200, 300], seed);
    price = clampOrPickPrice(rawPrice, 920, 1420, seed);
  }
  // 7. Gold Bullion / Dore / Dust (Strict regex — never matches "Golden Sella Basmati"!)
  else if (GOLD_BULLION_REGEX.test(titleText)) {
    unit = 'KG';
    moq = clampOrPickQty(existingQty, 5, 250, [10, 25, 50, 100], seed);
    price = clampOrPickPrice(rawPrice, 72000, 88000, seed);
  }
  // 8. Silver / Platinum Bars
  else if (SILVER_PLATINUM_REGEX.test(titleText)) {
    unit = 'KG';
    moq = clampOrPickQty(existingQty, 25, 500, [50, 100, 250], seed);
    price = /platinum|palladium/i.test(titleText)
      ? clampOrPickPrice(rawPrice, 28000, 36000, seed)
      : clampOrPickPrice(rawPrice, 880, 1120, seed);
  }
  // 9. Germanium Wafers (Pieces) vs Germanium Metal/Ingots (KG)
  else if (GERMANIUM_WAFER_REGEX.test(titleText)) {
    unit = 'Pieces';
    moq = clampOrPickQty(existingQty, 100, 3000, [250, 500, 1000, 1500], seed);
    price = clampOrPickPrice(rawPrice, 75, 240, seed);
  } else if (GERMANIUM_METAL_REGEX.test(titleText)) {
    unit = 'KG';
    moq = clampOrPickQty(existingQty, 50, 1000, [100, 250, 500], seed);
    price = clampOrPickPrice(rawPrice, 1350, 2450, seed);
  }
  // 10. High-Purity / Atomized / Nano Copper Powder (KG, NOT Metric Tons!)
  else if (COPPER_POWDER_REGEX.test(titleText)) {
    unit = 'KG';
    moq = clampOrPickQty(existingQty, 100, 3000, [250, 500, 1000, 2000], seed);
    if (/99\.999|nano|sub-?micron|ultrafine|igas/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 65, 285, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 16, 78, seed);
    }
  }
  // 11. Tires (TBR / Passenger / OTR — ALWAYS Pieces, never 2 Units!)
  else if (TIRES_REGEX.test(titleText) && !isScrap) {
    unit = 'Pieces';
    moq = clampOrPickQty(existingQty, 100, 5000, [300, 600, 1200, 2400], seed);
    if (/truck|bus|tbr|315\/80|12\.00r20|otr|heavy/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 105, 245, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 28, 88, seed);
    }
  }
  // 12. Conveyor Belts (New = Meters/Rolls, Used Scrap = Metric Tons)
  else if (CONVEYOR_BELT_NEW_REGEX.test(titleText)) {
    if (isScrap || /\bused\b/i.test(titleText)) {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 25, 600, [50, 100, 250, 500], seed);
      price = clampOrPickPrice(rawPrice, 165, 290, seed);
    } else if (/serpentine|v-?belt|drive\s*belt/i.test(titleText)) {
      unit = 'Pieces';
      moq = clampOrPickQty(existingQty, 500, 15000, [1000, 2500, 5000], seed);
      price = clampOrPickPrice(rawPrice, 4.5, 22, seed);
    } else {
      unit = 'Meters';
      moq = clampOrPickQty(existingQty, 200, 5000, [500, 1000, 2000, 3000], seed);
      price = clampOrPickPrice(rawPrice, 34, 145, seed);
    }
  }
  // 13. Heavy Earthmoving / Construction / Industrial Equipment (NOT spares/scrap)
  else if (HEAVY_EQUIPMENT_REGEX.test(titleText) && !isSpares && !isScrap) {
    unit = 'Units';
    if (/excavator|bulldozer|wheel\s*loader|crane|drilling\s*rig|concrete\s*pump|dump\s*truck|harvester/i.test(titleText)) {
      moq = clampOrPickQty(existingQty, 1, 15, [1, 2, 3, 5, 8], seed);
      price = clampOrPickPrice(rawPrice, 24000, 185000, seed);
    } else if (/diesel\s*generator|generator\s*set|genset/i.test(titleText)) {
      moq = clampOrPickQty(existingQty, 1, 15, [2, 4, 6, 10], seed);
      price = clampOrPickPrice(rawPrice, 12000, 115000, seed);
    } else {
      moq = clampOrPickQty(existingQty, 1, 25, [2, 5, 10, 15], seed);
      price = clampOrPickPrice(rawPrice, 6500, 68000, seed);
    }
  }
  // 14. Solar Panels (550W/580W Mono/Bifacial/TOPCon — realistic $68–$145/Piece!)
  else if (SOLAR_PANEL_REGEX.test(titleText)) {
    unit = 'Pieces';
    moq = clampOrPickQty(existingQty, 100, 10000, [300, 600, 1000, 2500], seed);
    price = clampOrPickPrice(rawPrice, 68, 148, seed);
  }
  // 15. Solar Inverters & Energy Storage Batteries
  else if (SOLAR_INVERTER_BATTERY_REGEX.test(titleText)) {
    unit = 'Units';
    moq = clampOrPickQty(existingQty, 10, 500, [25, 50, 100, 250], seed);
    price = clampOrPickPrice(rawPrice, 380, 1950, seed);
  }
  // 16. Light Industrial Machinery (Welders, Compressors, Pumps, Transformers)
  else if (LIGHT_MACHINERY_REGEX.test(titleText) && !isSpares && !isScrap) {
    unit = 'Units';
    moq = clampOrPickQty(existingQty, 5, 120, [10, 20, 30, 50], seed);
    if (/transformer|switchgear/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 2400, 38000, seed);
    } else if (/welding\s*generator|diesel.*welding/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 2800, 9500, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 220, 2950, seed);
    }
  }
  // 17. Power Plant / Marine / Industrial / Auto Spares & Attachments
  else if (isSpares && !isScrap) {
    if (/power\s*plant|marine|shipping\s*machinery|turbine|excavator\s*bucket|breaker/i.test(titleText)) {
      unit = /bucket|breaker/i.test(titleText) ? 'Units' : 'Sets';
      moq = clampOrPickQty(existingQty, 2, 80, [5, 10, 20, 40], seed);
      price = clampOrPickPrice(rawPrice, 480, 8500, seed);
    } else {
      unit = rawUnit === 'Sets' ? 'Sets' : 'Pieces';
      moq = clampOrPickQty(existingQty, 100, 10000, [250, 500, 1000, 2500], seed);
      price = clampOrPickPrice(rawPrice, 8, 165, seed);
    }
  }
  // 18. Consumer Appliances & Electronics (Rice Cookers, Laptops, TVs, LEDs — NEVER Metric Tons!)
  else if (APPLIANCE_ELECTRONICS_REGEX.test(titleText) && !isScrap) {
    unit = 'Units';
    moq = clampOrPickQty(existingQty, 50, 3000, [100, 250, 500, 1000], seed);
    if (/laptop|macbook|iphone|smartphone|refrigerator|air\s*conditioner|washing\s*machine|smart\s*tv|drone/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 165, 890, seed);
    } else if (/led\s*bulb|led\s*light/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 2.5, 28, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 18, 125, seed);
    }
  }
  // 19. Energy & Petroleum Fuels (Strict unit-to-price consistency!)
  else if (VIRGIN_D6_REGEX.test(titleText) && !JET_FUEL_REGEX.test(titleText)) {
    if (rawUnit === 'Metric Tons') {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 5000, 100000, [10000, 25000, 50000], seed);
      price = clampOrPickPrice(rawPrice, 410, 580, seed);
    } else {
      unit = 'Gallons';
      moq = clampOrPickQty(existingQty, 100000, 25000000, [1000000, 5000000, 10000000, 20000000], seed);
      price = clampOrPickPrice(rawPrice, 1.32, 2.15, seed);
    }
  } else if (JET_FUEL_REGEX.test(titleText)) {
    // Keep Barrels if raw unit is Barrels/BBL, or Metric Tons if MT — and strictly match price to unit!
    if (rawUnit === 'Metric Tons' && !/\bbbl\b|\bbarrels?\b/i.test(String(item.quantityUnit || item.unit || ''))) {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 5000, 100000, [10000, 25000, 50000, 100000], seed);
      price = clampOrPickPrice(rawPrice, 740, 960, seed);
    } else {
      unit = 'Barrels';
      moq = clampOrPickQty(existingQty, 50000, 1000000, [50000, 100000, 250000, 500000, 1000000], seed);
      price = clampOrPickPrice(rawPrice, 78, 112, seed);
    }
  } else if (CRUDE_OIL_REGEX.test(titleText)) {
    unit = 'Barrels';
    moq = clampOrPickQty(existingQty, 50000, 1000000, [100000, 250000, 500000, 1000000], seed);
    price = clampOrPickPrice(rawPrice, 65, 92, seed);
  } else if (DIESEL_PETROLEUM_REGEX.test(titleText)) {
    if (rawUnit === 'Barrels') {
      unit = 'Barrels';
      moq = clampOrPickQty(existingQty, 10000, 250000, [25000, 50000, 100000], seed);
      price = clampOrPickPrice(rawPrice, 76, 138, seed);
    } else if (/petcoke/i.test(titleText)) {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 5000, 100000, [10000, 25000, 50000], seed);
      price = clampOrPickPrice(rawPrice, 125, 245, seed);
    } else if (/mazut|cst\s*180|cst\s*380|bitumen|asphalt/i.test(titleText)) {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 5000, 100000, [10000, 25000, 50000], seed);
      price = clampOrPickPrice(rawPrice, 360, 540, seed);
    } else if (/lpg|lng|liquefied/i.test(titleText)) {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 5000, 100000, [10000, 25000, 50000], seed);
      price = clampOrPickPrice(rawPrice, 440, 680, seed);
    } else if (/base\s*oil/i.test(titleText)) {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 500, 25000, [1000, 2500, 5000, 10000], seed);
      price = clampOrPickPrice(rawPrice, 780, 1080, seed);
    } else {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 5000, 150000, [10000, 25000, 50000, 100000], seed);
      price = clampOrPickPrice(rawPrice, 540, 760, seed);
    }
  }
  // 20. Metals, Cathodes, Ingots & Metal Scrap
  else if (COPPER_CATHODE_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 25, 5000, [50, 100, 250, 500, 1000], seed);
    if (/beryllium/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 11500, 16500, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 8450, 9850, seed);
    }
  } else if (COPPER_SCRAP_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 25, 1000, [50, 100, 250, 500], seed);
    if (/insulated|cable|druid|jelly/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 3200, 4600, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 7400, 8650, seed);
    }
  } else if (ALUMINUM_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 25, 2500, [50, 100, 250, 500], seed);
    if (isScrap || /ubc|tense|tabor/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 1420, 2150, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 2320, 2850, seed);
    }
  } else if (STEEL_SCRAP_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    // Strictly cap scrap orders at realistic 50,000 MT max (fixes 15,000,012 MT = $4.35B bug!)
    moq = clampOrPickQty(existingQty, 100, 50000, [500, 1000, 5000, 15000, 30000], seed);
    price = clampOrPickPrice(rawPrice, 290, 445, seed);
  } else if (STAINLESS_STEEL_REGEX.test(titleText)) {
    if (/pan|bottle|tumbler|utensil|cutlery|kitchen|faucet|sink/i.test(titleText)) {
      unit = 'Pieces';
      moq = clampOrPickQty(existingQty, 500, 50000, [1000, 2500, 5000, 10000], seed);
      price = clampOrPickPrice(rawPrice, 3.5, 45, seed);
    } else {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 25, 1000, [50, 100, 250, 500], seed);
      price = clampOrPickPrice(rawPrice, 2150, 3450, seed);
    }
  } else if (CARBON_STEEL_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 50, 10000, [100, 250, 500, 1000, 2500], seed);
    price = clampOrPickPrice(rawPrice, 510, 820, seed);
  } else if (BASE_NONFERROUS_METAL_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 25, 500, [50, 100, 200], seed);
    if (/nickel|cobalt/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 15200, 22500, seed);
    } else if (/lithium/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 10200, 14800, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 1950, 3350, seed);
    }
  }
  // 21. Coal, Fertilizers, Cement, Ores & Chemicals
  else if (COAL_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 1000, 50000, [2500, 5000, 10000, 25000], seed);
    if (/coking/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 185, 275, seed);
    } else if (/anthracite/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 135, 225, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 88, 155, seed);
    }
  } else if (FERTILIZER_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 500, 50000, [1000, 5000, 10000, 25000, 50000], seed);
    if (/npk|dap|map|potash|sop|mop/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 360, 620, seed);
    } else if (/fmp|fused\s*magnesium/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 210, 285, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 315, 425, seed);
    }
  } else if (CEMENT_ORE_AGGREGATE_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 500, 50000, [1000, 2500, 5000, 10000, 25000], seed);
    if (/iron\s*ore/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 95, 138, seed);
    } else if (/aggregate|sand|limestone|gypsum|slag/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 22, 62, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 56, 102, seed);
    }
  } else if (POLYMER_CHEMICAL_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 20, 1500, [25, 50, 100, 250, 500], seed);
    if (/hdpe|ldpe|lldpe|pvc|pet\s*resin|polypropylene|polymer|resin/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 920, 1480, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 420, 1280, seed);
    }
  }
  // 22. Packaged / Retail Food, Fruit Spreads, Jams, Rice Cakes (BEFORE bulk agri!)
  else if (ASEPTIC_DRUM_PULP_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 20, 120, [20, 36, 55, 80], seed);
    price = clampOrPickPrice(rawPrice, 1120, 1850, seed);
  } else if (PACKAGED_RETAIL_FOOD_REGEX.test(titleText)) {
    unit = rawUnit === 'Boxes' || rawUnit === 'Pieces' ? rawUnit : 'Cartons';
    moq = clampOrPickQty(existingQty, 200, 5000, [500, 1000, 1500, 2500], seed);
    price = clampOrPickPrice(rawPrice, 3.2, 48, seed);
  } else if (LIQUID_BEVERAGE_REGEX.test(titleText)) {
    if (rawUnit === 'Drums' || /200\s*l\s*drum/i.test(titleText)) {
      unit = 'Drums';
      moq = clampOrPickQty(existingQty, 40, 1000, [80, 160, 400], seed);
      price = clampOrPickPrice(rawPrice, 95, 290, seed);
    } else {
      unit = 'Liters';
      moq = clampOrPickQty(existingQty, 1000, 50000, [2500, 5000, 10000, 25000], seed);
      price = clampOrPickPrice(rawPrice, 1.1, 8.5, seed);
    }
  }
  // 23. High-Value Spices, Cashews, Coffee, Cocoa & Seafood
  else if (VANILLA_SAFFRON_REGEX.test(titleText)) {
    unit = 'KG';
    if (/saffron/i.test(titleText)) {
      moq = clampOrPickQty(existingQty, 5, 100, [10, 20, 50], seed);
      price = clampOrPickPrice(rawPrice, 1150, 2400, seed);
    } else {
      moq = clampOrPickQty(existingQty, 100, 1200, [150, 250, 500, 800], seed);
      price = clampOrPickPrice(rawPrice, 120, 395, seed);
    }
  } else if (HIGH_VALUE_SPICE_REGEX.test(titleText)) {
    if (/cardamom/i.test(titleText)) {
      unit = 'KG';
      moq = clampOrPickQty(existingQty, 200, 3000, [500, 1000, 2000], seed);
      price = clampOrPickPrice(rawPrice, 16, 34, seed);
    } else if (/essential\s*oil|truffle/i.test(titleText)) {
      unit = 'KG';
      moq = clampOrPickQty(existingQty, 100, 2000, [200, 500, 1000], seed);
      price = clampOrPickPrice(rawPrice, 32, 140, seed);
    } else {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 15, 150, [20, 25, 50, 100], seed);
      price = clampOrPickPrice(rawPrice, 1850, 7400, seed);
    }
  } else if (RAW_CASHEW_SHELL_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 50, 1000, [100, 200, 300, 500], seed);
    price = clampOrPickPrice(rawPrice, 1150, 1680, seed);
  } else if (CASHEW_KERNEL_NUTS_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 16, 150, [16, 25, 40, 60], seed);
    if (/butt|split|pieces/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 4400, 5800, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 5600, 7800, seed);
    }
  } else if (COFFEE_COCOA_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 20, 250, [20, 40, 80, 120], seed);
    price = clampOrPickPrice(rawPrice, 3600, 6800, seed);
  } else if (SEAFOOD_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 20, 250, [24, 48, 80, 120], seed);
    if (/lobster|king\s*crab/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 12500, 24000, seed);
    } else if (/salmon|shrimp|prawn/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 6200, 11500, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 1850, 4400, seed);
    }
  } else if (MEAT_POULTRY_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 24, 250, [25, 50, 100], seed);
    price = /beef|lamb/i.test(titleText)
      ? clampOrPickPrice(rawPrice, 4400, 7800, seed)
      : clampOrPickPrice(rawPrice, 1450, 2850, seed);
  }
  // 24. Agricultural Bulk Commodities (Rice, Sugar, Edible Oils, Grains, Produce, Biomass)
  else if (BIOMASS_BAMBOO_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 25, 1500, [50, 100, 250, 500], seed);
    price = /bamboo/i.test(titleText)
      ? clampOrPickPrice(rawPrice, 580, 1150, seed)
      : clampOrPickPrice(rawPrice, 130, 320, seed);
  } else if (BASMATI_RICE_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 25, 1000, [25, 50, 100, 250, 500], seed);
    price = clampOrPickPrice(rawPrice, 880, 1380, seed);
  } else if (BULK_RICE_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 25, 5000, [50, 100, 250, 500, 1000], seed);
    price = clampOrPickPrice(rawPrice, 440, 820, seed);
  } else if (SUGAR_BULK_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 50, 25000, [100, 500, 1000, 5000, 12500], seed);
    price = clampOrPickPrice(rawPrice, 450, 640, seed);
  } else if (EDIBLE_OIL_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 20, 5000, [40, 100, 250, 500, 1000], seed);
    if (/olive\s*oil/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 4500, 7600, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 840, 1320, seed);
    }
  } else if (BULK_GRAIN_PULSE_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 25, 10000, [50, 100, 250, 500, 2500], seed);
    if (/wheat|corn|maize|barley|oats|feed/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 220, 390, seed);
    } else if (/soybean/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 430, 620, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 720, 1480, seed);
    }
  } else if (FRESH_IQF_PRODUCE_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 20, 200, [20, 24, 40, 60, 100], seed);
    if (/avocado/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 1750, 2650, seed);
    } else if (/mango|strawberry|strawberries|asparagus/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 1150, 2150, seed);
    } else if (/banana/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 680, 1050, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 780, 1520, seed);
    }
  }
  // 25. Building Materials, Textiles, Packaging, Medical, Stationery & Commercial Goods
  else if (BRICKS_PAVERS_REGEX.test(titleText)) {
    unit = 'Pieces';
    moq = clampOrPickQty(existingQty, 10000, 200000, [25000, 50000, 80000, 120000], seed);
    price = clampOrPickPrice(rawPrice, 0.28, 1.35, seed);
  } else if (TILES_STONE_FLOORING_REGEX.test(titleText)) {
    unit = 'Sq. Meters';
    moq = clampOrPickQty(existingQty, 300, 15000, [500, 1000, 2500, 5000], seed);
    price = clampOrPickPrice(rawPrice, 7.5, 58, seed);
  } else if (USED_CLOTHES_REGEX.test(titleText)) {
    unit = rawUnit === 'Bales' ? 'Bales' : 'Metric Tons';
    if (unit === 'Bales') {
      moq = clampOrPickQty(existingQty, 150, 1000, [250, 350, 500, 600], seed);
      price = clampOrPickPrice(rawPrice, 45, 135, seed);
    } else {
      moq = clampOrPickQty(existingQty, 20, 100, [20, 25, 48], seed);
      price = clampOrPickPrice(rawPrice, 720, 1450, seed);
    }
  } else if (DISPOSABLE_PACKAGING_REGEX.test(titleText)) {
    unit = 'Pieces';
    moq = clampOrPickQty(existingQty, 10000, 2000000, [25000, 50000, 100000, 500000], seed);
    price = clampOrPickPrice(rawPrice, 0.04, 0.45, seed);
  } else if (PPE_GLOVES_REGEX.test(titleText)) {
    unit = 'Boxes';
    moq = clampOrPickQty(existingQty, 2000, 100000, [5000, 10000, 25000, 50000], seed);
    price = clampOrPickPrice(rawPrice, 2.4, 6.2, seed);
  } else if (COPY_PAPER_REGEX.test(titleText)) {
    unit = 'Boxes';
    moq = clampOrPickQty(existingQty, 1000, 50000, [4000, 8000, 16000, 32000], seed);
    price = clampOrPickPrice(rawPrice, 9.5, 15.5, seed);
  } else if (STATIONERY_PEN_REGEX.test(titleText)) {
    unit = 'Pieces';
    moq = clampOrPickQty(existingQty, 2000, 100000, [5000, 10000, 25000, 50000], seed);
    price = clampOrPickPrice(rawPrice, 0.18, 2.8, seed);
  } else if (COMMERCIAL_FIXTURE_REGEX.test(titleText)) {
    unit = /dispenser|pan/i.test(titleText) ? 'Pieces' : /garage\s*door/i.test(titleText) ? 'Sets' : 'Units';
    moq = clampOrPickQty(existingQty, 20, 5000, [50, 120, 250, 500], seed);
    if (/garage\s*door/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 320, 880, seed);
    } else if (/window|cart|table|podium/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 85, 420, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 3.2, 85, seed);
    }
  } else if (APPAREL_LEATHER_TEXTILE_REGEX.test(titleText)) {
    unit = /fabric\s*roll/i.test(titleText) ? 'Rolls' : /shoe|sneaker|boot|sock/i.test(titleText) ? 'Pairs' : 'Pieces';
    if (unit === 'Rolls') {
      moq = clampOrPickQty(existingQty, 50, 2000, [100, 250, 500], seed);
      price = clampOrPickPrice(rawPrice, 28, 165, seed);
    } else if (/leather\s*belt|cowhide|buffalo\s*grain|bridle\s*belt/i.test(titleText)) {
      moq = clampOrPickQty(existingQty, 200, 15000, [500, 1000, 2500, 5000], seed);
      price = clampOrPickPrice(rawPrice, 4.2, 14.5, seed);
    } else {
      moq = clampOrPickQty(existingQty, 200, 25000, [500, 1000, 2500, 5000, 10000], seed);
      price = clampOrPickPrice(rawPrice, 2.8, 38, seed);
    }
  }
  // 26. Clean Unit-Bounded General Wholesale Fallback (Prevents ANY insane price!)
  else {
    if (unit === 'Metric Tons') {
      moq = clampOrPickQty(existingQty, 20, 2000, [25, 50, 100, 250], seed);
      price = clampOrPickPrice(rawPrice, 240, 2400, seed);
    } else if (unit === 'Barrels') {
      moq = clampOrPickQty(existingQty, 5000, 250000, [10000, 25000, 50000], seed);
      price = clampOrPickPrice(rawPrice, 65, 135, seed);
    } else if (unit === 'Liters') {
      moq = clampOrPickQty(existingQty, 1000, 50000, [2000, 5000, 10000], seed);
      price = clampOrPickPrice(rawPrice, 1.2, 12, seed);
    } else if (unit === 'KG') {
      moq = clampOrPickQty(existingQty, 100, 10000, [250, 500, 1000, 2500], seed);
      price = clampOrPickPrice(rawPrice, 2.5, 48, seed);
    } else if (unit === 'Sq. Meters') {
      moq = clampOrPickQty(existingQty, 200, 10000, [500, 1000, 2500], seed);
      price = clampOrPickPrice(rawPrice, 6, 65, seed);
    } else if (unit === 'Rolls') {
      moq = clampOrPickQty(existingQty, 50, 2000, [100, 250, 500], seed);
      price = clampOrPickPrice(rawPrice, 18, 180, seed);
    } else if (unit === 'Cartons' || unit === 'Boxes') {
      moq = clampOrPickQty(existingQty, 200, 10000, [500, 1000, 2500], seed);
      price = clampOrPickPrice(rawPrice, 10, 75, seed);
    } else if (unit === 'Sets') {
      moq = clampOrPickQty(existingQty, 25, 2500, [50, 100, 250, 500], seed);
      price = clampOrPickPrice(rawPrice, 18, 480, seed);
    } else if (unit === 'Units') {
      moq = clampOrPickQty(existingQty, 10, 2000, [25, 50, 100, 250], seed);
      price = clampOrPickPrice(rawPrice, 28, 850, seed);
    } else {
      unit = 'Pieces';
      moq = clampOrPickQty(existingQty, 200, 20000, [500, 1000, 2500, 5000], seed);
      price = clampOrPickPrice(rawPrice, 1.8, 65, seed);
    }
  }

  moq = Math.max(1, Math.round(moq));
  const unitSingular = singularizeUnit(unit);
  return {
    moq,
    unit,
    unitSingular,
    minOrderQuantity: `${moq.toLocaleString()} ${moq === 1 ? unitSingular : unit}`,
    benchmarkUnitPriceUsd: roundPrice(Math.max(0.04, price))
  };
}

export function sanitizeProductForB2B<T extends Partial<Product> & Record<string, any>>(product: T): T {
  if (!product || typeof product !== 'object') return product;

  const spec = resolveRealisticB2bMoq(product);
  const seed = `${product.id || ''}|${product.title || ''}`;
  const effectiveFob = spec.benchmarkUnitPriceUsd;

  const low = roundPrice(Math.max(0.04, effectiveFob * 0.92));
  const high = roundPrice(Math.max(low + (low < 1 ? 0.05 : 1), effectiveFob * 1.12));
  const priceRangeUsd = `$${low.toLocaleString()} - $${high.toLocaleString()} / ${spec.unitSingular}`;

  const priceTiers =
    Array.isArray(product.priceTiers) && product.priceTiers.length > 0
      ? product.priceTiers.map((tier: any, idx: number) => {
          const tMin = parseLeadingNumber(tier?.minQty);
          const tierPrice = roundPrice(Math.max(0.04, effectiveFob * (1 - idx * 0.04)));
          return {
            ...tier,
            minQty: Math.max(spec.moq * (idx + 1), tMin),
            priceUsd: tierPrice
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

  const cleanTitle = String(rfq.title || rfq.productName || 'Wholesale Commodity Sourcing Requirement')
    .replace(/\[?auto[-_\s]?generated\]?/gi, '')
    .replace(/\bFresh\s+Fresh\b/gi, 'Fresh')
    .replace(/\bCertified\s+Certified\b/gi, 'Certified')
    .replace(/\bBulk\s+Commercial\s+Commercial\b/gi, 'Bulk Commercial')
    .replace(/\bPremium\s+Export\s+Grade\s+Premium\b/gi, 'Premium Export Grade')
    .replace(/\s+/g, ' ')
    .trim();

  const cleanProductName = String(rfq.productName || cleanTitle)
    .replace(/\[?auto[-_\s]?generated\]?/gi, '')
    .replace(/\bFresh\s+Fresh\b/gi, 'Fresh')
    .replace(/\bCertified\s+Certified\b/gi, 'Certified')
    .replace(/\bBulk\s+Commercial\s+Commercial\b/gi, 'Bulk Commercial')
    .replace(/\bPremium\s+Export\s+Grade\s+Premium\b/gi, 'Premium Export Grade')
    .replace(/\s+/g, ' ')
    .trim();

  const seed = `${rfq.id || ''}|${cleanProductName}|${rfq.buyerCountry || ''}`;
  const spec = resolveRealisticB2bMoq({
    id: rfq.id,
    title: cleanTitle,
    productName: cleanProductName,
    category: rfq.category,
    targetQuantity: parseLeadingNumber(rfq.targetQuantity ?? rfq.quantity),
    quantityUnit: rfq.quantityUnit || rfq.unit,
    targetPriceUsd: parseLeadingNumber(rfq.targetPriceUsd ?? rfq.targetPrice)
  });

  const targetQuantity = spec.moq;
  const quantityUnit = spec.unit;
  const targetPriceUsd = spec.benchmarkUnitPriceUsd;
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
