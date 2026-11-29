import React, { useState, useEffect } from 'react';
import { CompanyProfile, Currency, AuthUser } from '../../types';
import { CURRENCY_RATES, MOCK_COMPANIES } from '../../data/mockData';
import { ALL_COUNTRY_ITEMS } from '../../data/countriesData';
import { api } from '../../services/apiService';
import { securityService } from '../../services/securityService';
import { SafeImage } from '../common/SafeImage';
import { OFFICIAL_WHATSAPP_DATA } from '../common/TradeHeavenSocialBar';
import { TradeHeavenDataLoader } from '../common/TradeHeavenDataLoader';
import { PaginationControls } from '../common/PaginationControls';
import { SearchRegistrationGate } from '../common/SearchAutoSuggestDropdown';
import { useSiteContent } from '../../context/SiteContentContext';
import { DEFAULT_SITE_SECTION_LAYOUTS } from '../../data/defaultSiteContent';
import { mergeHomepageDisplayConfig, getResponsiveGridColsClass } from '../../utils/gridLayoutUtils';
import regeneratedSupplierCoalImg from '../../assets/images/regenerated_image_1794231796775.jpg';
import { 
  Search, 
  ShieldCheck, 
  Award, 
  ArrowRight,
  MessageCircle,
  Lock,
  Share2,
  Bookmark
} from 'lucide-react';

interface Props {
  selectedCurrency: Currency;
  onOpenStorefront: (companyId: string) => void;
  currentUser?: AuthUser | null;
  onOpenUpgradeModal?: () => void;
  initialSearch?: string;
}

const SAVED_SUPPLIERS_KEY = 'tradeheaven_saved_suppliers_v1';

const COUNTRY_FLAG_FALLBACKS: Record<string, string> = {
  'united states': '🇺🇸',
  'usa': '🇺🇸',
  'u.s.a.': '🇺🇸',
  'united kingdom': '🇬🇧',
  'uk': '🇬🇧',
  'united arab emirates': '🇦🇪',
  'uae': '🇦🇪',
  'nigeria': '🇳🇬',
  'turkey': '🇹🇷',
  'republic of türkiye': '🇹🇷',
  'türkiye': '🇹🇷',
  'south korea': '🇰🇷',
  'korea': '🇰🇷',
  'russia': '🇷🇺',
  'kazakhstan': '🇰🇿',
  'qatar': '🇶🇦',
  'oman': '🇴🇲',
  'kuwait': '🇰🇼',
  'spain': '🇪🇸',
  'belgium': '🇧🇪',
  'switzerland': '🇨🇭',
  'mexico': '🇲🇽',
  'chile': '🇨🇱',
  'peru': '🇵🇪',
  'colombia': '🇨🇴',
  'argentina': '🇦🇷',
  'kenya': '🇰🇪',
  'ghana': '🇬🇭',
  'tanzania': '🇹🇿',
  'morocco': '🇲🇦'
};

const getCountryFlag = (countryName?: string): string => {
  if (!countryName) return '🌐';
  const normalized = countryName.trim().toLowerCase();
  if (COUNTRY_FLAG_FALLBACKS[normalized]) {
    return COUNTRY_FLAG_FALLBACKS[normalized];
  }
  const found = ALL_COUNTRY_ITEMS.find(
    c =>
      c.name.toLowerCase() === normalized ||
      c.id.toLowerCase() === normalized ||
      normalized.includes(c.name.toLowerCase())
  );
  return found ? found.flag : '🌐';
};

export const SuppliersDirectoryView: React.FC<Props> = ({
  selectedCurrency,
  onOpenStorefront,
  currentUser = null,
  onOpenUpgradeModal,
  initialSearch = ''
}) => {
  const { siteContent } = useSiteContent();
  const suppliersDirLayout = React.useMemo(
    () =>
      mergeHomepageDisplayConfig(siteContent?.homepageDisplayConfig).sectionLayouts
        ?.suppliersDirectory || DEFAULT_SITE_SECTION_LAYOUTS.suppliersDirectory,
    [siteContent?.homepageDisplayConfig]
  );
  const [searchTerm, setSearchTerm] = useState(initialSearch || '');
  const [selectedTier, setSelectedTier] = useState('ALL');
  const [companies, setCompanies] = useState<CompanyProfile[]>(() => MOCK_COMPANIES || []);
  const [isLoading, setIsLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(() => Math.max(10, suppliersDirLayout.itemCount || 50));
  const prevConfiguredCountRef = React.useRef<number>(suppliersDirLayout.itemCount || 50);

  useEffect(() => {
    const nextRaw = suppliersDirLayout.itemCount || 50;
    if (prevConfiguredCountRef.current !== nextRaw) {
      prevConfiguredCountRef.current = nextRaw;
      setItemsPerPage(Math.max(10, nextRaw));
      setCurrentPage(1);
    }
  }, [suppliersDirLayout.itemCount]);

  const supplierItemsPerPageOptions = React.useMemo(() => {
    const base = [10, 25, 50, 75, 100, Math.max(10, suppliersDirLayout.itemCount || 50)];
    return Array.from(new Set(base.filter(n => n >= 5))).sort((a, b) => a - b);
  }, [suppliersDirLayout.itemCount]);
  const [savedSupplierIds, setSavedSupplierIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_SUPPLIERS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (initialSearch !== undefined) {
      setSearchTerm(initialSearch);
    }
  }, [initialSearch]);

  const curr = (CURRENCY_RATES || []).find(c => c && c.code === selectedCurrency) || CURRENCY_RATES?.[0] || { code: 'USD', symbol: '$', rateToUSD: 1 };

  useEffect(() => {
    let isMounted = true;
    api.getSuppliers(currentUser)
      .then(data => {
        if (isMounted && Array.isArray(data) && data.length > 0) {
          setCompanies(data);
        }
      })
      .catch(err => {
        console.warn('[SuppliersDirectoryView] Error fetching suppliers:', err);
      });
    return () => { isMounted = false; };
  }, [currentUser]);

  const handleToggleBookmarkSupplier = (companyId: string) => {
    setSavedSupplierIds(prev => {
      const next = prev.includes(companyId)
        ? prev.filter(id => id !== companyId)
        : [...prev, companyId];
      try {
        localStorage.setItem(SAVED_SUPPLIERS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const filtered = companies.filter(c => {
    const q = searchTerm.trim().toLowerCase();
    let matchesSearch = q === '';
    if (!matchesSearch) {
      const haystack = [
        c.companyName,
        c.country,
        c.city,
        c.address,
        c.businessType,
        c.description,
        c.contactPerson,
        c.contactEmail
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      const tokens = q.split(/\s+/).filter(Boolean);
      matchesSearch = tokens.every(tok => {
        if (tok.length <= 3) {
          const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          return new RegExp(`(?:^|\\b)${escaped}(?:s|es)?(?:$|\\b)`).test(haystack);
        }
        return haystack.includes(tok);
      });
    }
    const matchesTier = selectedTier === 'ALL' || c.tier === selectedTier;
    return matchesSearch && matchesTier;
  });

  // Reset to page 1 on filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedTier]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedCompanies = filtered.slice((safeCurrentPage - 1) * itemsPerPage, safeCurrentPage * itemsPerPage);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const isUserPremium = securityService.isAllowedToViewContacts(currentUser);

  const formatTradeLimit = (limitUsd?: number) => {
    const baseUsd = limitUsd && limitUsd > 0 ? limitUsd : 150000;
    const converted = baseUsd * (curr.rateToUSD || 1);
    return `${curr.symbol}${(converted / 1000).toFixed(0)}k`;
  };

  return (
    <div id="suppliers-directory-root" className="scroll-mt-28 space-y-6">
      {/* Top Header */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-sm">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
            <Award className="w-3.5 h-3.5" />
            <span>Audited Global Manufacturers &amp; Tier-1 Exporters (ISO / CE / SGS)</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
            Audited Exporter &amp; Factory Directory
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 max-w-2xl font-normal leading-relaxed">
            Inspect on-site factory audit certificates, production capacity, machine lines, and verified export supply desks across global manufacturing hubs.
          </p>
        </div>
      </div>

      {/* Calm Business Verification Notice */}
      <div className="p-4 rounded-2xl border text-xs flex items-center justify-between gap-4 flex-wrap bg-blue-50/80 border-blue-200 text-blue-950">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
          <span className="font-semibold">
            {isUserPremium
              ? 'Verified Trade Clearance Active: Direct factory street addresses, executive emails, telephone desks, and banking coordinates are enabled.'
              : 'Verified Supplier Directory: Browse audited factory capabilities, trade limits, and certifications. Open any supplier desk to request quotes or inspect full audit files.'}
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by supplier name, company, fuel, email, or country..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto w-full md:w-auto pb-1.5 md:pb-0 no-scrollbar">
          {['ALL', 'SILVER', 'GOLD', 'VERIFIED', 'PLATINUM'].map(tier => (
            <button
              key={tier}
              onClick={() => setSelectedTier(tier)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                selectedTier === tier
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tier === 'ALL' ? 'All' : tier === 'SILVER' ? 'Basic Plan' : tier === 'GOLD' ? 'Gold Tier' : tier === 'VERIFIED' ? 'Verified' : 'Platinum'}
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-500 font-mono shrink-0">
          <strong>{filtered.length}</strong> Verified Exporters
        </div>
      </div>

      {/* Factories Grid */}
      {isLoading ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm">
          <TradeHeavenDataLoader 
            message="Fetching audited factory suppliers..." 
            subMessage="Connecting to global manufacturer records and inspection databases..."
            size="lg"
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center shadow-sm">
          <p className="text-base font-bold text-slate-800 mb-1">No Exporters Found</p>
          <p className="text-xs text-slate-500">No factory profiles match your search criteria. Try clearing filters.</p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className={`grid ${getResponsiveGridColsClass(suppliersDirLayout.columns)} gap-5 items-stretch`}>
            {paginatedCompanies.map((company, index) => {
              const isMelissaCompany = company.id === 'comp-melissa-mpcommodity' || (company.companyName || '').toLowerCase().includes('mp commodity');
              const isReverseEnergy =
                company.id === 'user-supplier-emmanuel-reverse-energy' ||
                company.id === 'comp-reverse-energy-sa' ||
                (company.companyName || '').toLowerCase().includes('reverse energy');
              const countryDisplay = isMelissaCompany ? 'Australia' : (company.country || 'Global');
              const cityDisplay = isMelissaCompany ? 'Sydney' : (company.city || countryDisplay);
              const flagEmoji = getCountryFlag(countryDisplay);
              const isBookmarked = savedSupplierIds.includes(company.id);
              const categoryLabel = isMelissaCompany
                ? 'Fuel & Petroleum'
                : (company.businessType || 'Verified Exporter');

              // Generate a 100% unique, custom-colored Corporate Emblem SVG per supplier card so no two suppliers ever look identical
              const SUPPLIER_PALETTES: Array<[string, string, string]> = [
                ['#064E3B', '#047857', '#6EE7B7'],
                ['#7F1D1D', '#B91C1C', '#FCA5A5'],
                ['#1E3A8A', '#1D4ED8', '#93C5FD'],
                ['#4C1D95', '#6D28D9', '#C4B5FD'],
                ['#78350F', '#B45309', '#FCD34D'],
                ['#134E4A', '#0F766E', '#5EEAD4'],
                ['#831843', '#BE185D', '#F9A8D4'],
                ['#365314', '#4D7C0F', '#BEF264'],
                ['#312E81', '#4338CA', '#A5B4FC'],
                ['#7C2D12', '#C2410C', '#FDBA74'],
                ['#0C4A6E', '#0369A1', '#7DD3FC'],
                ['#581C87', '#7E22CE', '#D8B4FE'],
                ['#14532D', '#15803D', '#86EFAC'],
                ['#881337', '#E11D48', '#FDA4AF'],
                ['#1E293B', '#334155', '#38BDF8'],
                ['#451A03', '#92400E', '#FDE047']
              ];
              let idHash = 0;
              const seedText = `${company.id || ''}-${company.companyName || ''}`;
              for (let cIdx = 0; cIdx < seedText.length; cIdx++) {
                idHash = (idHash * 31 + seedText.charCodeAt(cIdx)) >>> 0;
              }
              const palIdx = ((currentPage - 1) * itemsPerPage + index + (idHash % 5)) % SUPPLIER_PALETTES.length;
              const [bgStart, bgEnd, accentColor] = SUPPLIER_PALETTES[palIdx];
              const words = (company.companyName || 'Supplier')
                .replace(/[^a-zA-Z0-9\s]/g, ' ')
                .split(/\s+/)
                .filter(Boolean);
              const monogram = (
                words.length >= 2
                  ? `${words[0][0]}${words[1][0]}`
                  : (words[0] || 'TH').slice(0, 2)
              ).toUpperCase();
              const iso3 = countryDisplay.replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || 'GLB';
              const shapeIdx = (index + idHash) % 3;
              const innerShape =
                shapeIdx === 0
                  ? `<circle cx="120" cy="106" r="68" fill="none" stroke="${accentColor}" stroke-width="5" opacity="0.55"/>`
                  : shapeIdx === 1
                    ? `<rect x="44" y="34" width="152" height="144" rx="28" fill="none" stroke="${accentColor}" stroke-width="5" opacity="0.55"/>`
                    : `<polygon points="120,28 196,72 196,152 120,192 44,152 44,72" fill="none" stroke="${accentColor}" stroke-width="5" opacity="0.55"/>`;
              const uniqueCrestSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><defs><linearGradient id="g${index}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bgStart}"/><stop offset="100%" stop-color="${bgEnd}"/></linearGradient></defs><rect width="240" height="240" rx="42" fill="url(#g${index})"/>${innerShape}<text x="120" y="130" text-anchor="middle" font-family="Arial, sans-serif" font-size="76" font-weight="900" fill="#FFFFFF" letter-spacing="2">${monogram}</text><rect x="48" y="176" width="144" height="38" rx="12" fill="#090D16" fill-opacity="0.55" stroke="${accentColor}" stroke-width="2"/><text x="120" y="201" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="bold" fill="${accentColor}" letter-spacing="2">${iso3}</text></svg>`;
              const uniqueCrestUri = `data:image/svg+xml;utf8,${encodeURIComponent(uniqueCrestSvg)}`;

              const rawLogo = (company.logoUrl || company.bannerUrl || '').trim();
              const hasDedicatedOwnPhoto =
                rawLogo.startsWith('/assets/') &&
                !rawLogo.includes('leather_belt_') &&
                !rawLogo.includes('verified-belt-') &&
                (!rawLogo.includes('image00') || (company.companyName || '').toLowerCase().includes('atlantic'));
              const resolvedSupplierSrc = isReverseEnergy
                ? regeneratedSupplierCoalImg
                : hasDedicatedOwnPhoto
                  ? rawLogo
                  : uniqueCrestUri;

              return (
                <div
                  key={company.id}
                  className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-2xl p-5 transition-all flex flex-col justify-between h-full shadow-2xs hover:shadow-md group"
                >
                  <div className="space-y-4 flex-1 flex flex-col">
                    {/* Unboxed Editorial Kicker: Category · Est. Year on left, Orders / Response on right */}
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <div className="flex items-center gap-1.5 min-w-0 truncate">
                        <span className="font-semibold text-blue-600 truncate">
                          {categoryLabel}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-slate-400 font-mono text-[11px] shrink-0">
                          Est. {company.establishedYear || 2016}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 text-[11px]">
                        {company.isVerifiedKYC && (
                          <>
                            <span className="font-semibold text-emerald-600">ISO / SGS</span>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                          </>
                        )}
                        <span className="font-mono font-medium text-slate-600 tabular-nums">
                          {company.completedOrdersCount || 20} shipments
                        </span>
                      </div>
                    </div>

                    {/* Supplier Thumbnail & Title + Country Flag */}
                    <div
                      onClick={() => onOpenStorefront(company.id)}
                      className="flex items-start gap-3.5 cursor-pointer"
                    >
                      <SafeImage
                        src={resolvedSupplierSrc}
                        fallbackSrc={uniqueCrestUri}
                        alt={company.companyName}
                        supplierName={company.companyName}
                        productId={company.id}
                        productTitle={`${company.companyName} ${company.description || ''}`}
                        category={isMelissaCompany ? 'CHEMICALS' : company.businessType}
                        type="logo"
                        isThumbnail
                        className="w-12 h-12 rounded-xl border border-slate-200/80 shrink-0 bg-slate-100"
                        imgClassName="group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-bold text-[15px] text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-1 leading-snug">
                            {company.companyName}
                          </h3>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5 truncate">
                          <span className="text-sm leading-none" title={countryDisplay}>{flagEmoji}</span>
                          <span className="font-medium text-slate-700 truncate">
                            {cityDisplay !== countryDisplay ? `${cityDisplay}, ${countryDisplay}` : countryDisplay}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="text-slate-400 font-mono truncate">
                            Ref: {company.legalRegistrationNumber || company.id}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Structured 3-Column Procurement Metric Strip */}
                    <div className="grid grid-cols-3 gap-2 py-3 border-y border-slate-100 text-xs">
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-400">Capacity</div>
                        <div className="font-mono font-semibold text-slate-900 tabular-nums truncate mt-0.5">
                          {isMelissaCompany
                            ? 'Bulk Tanker'
                            : company.factorySizeSqM && company.factorySizeSqM > 0
                              ? `${company.factorySizeSqM.toLocaleString()} m²`
                              : (company.totalEmployees ? `${company.totalEmployees} Staff` : 'Export Desk')}
                        </div>
                      </div>
                      <div className="min-w-0 border-l border-slate-100 pl-2.5">
                        <div className="text-[11px] text-slate-400">Trade Limit</div>
                        <div className="font-mono font-semibold text-emerald-700 tabular-nums truncate mt-0.5">
                          {formatTradeLimit(company.tradeAssuranceLimitUsd)} <span className="text-[10px] font-normal text-slate-400">/FOB·CIF</span>
                        </div>
                      </div>
                      <div className="min-w-0 border-l border-slate-100 pl-2.5">
                        <div className="text-[11px] text-slate-400">Origin Hub</div>
                        <div className="font-medium text-slate-800 truncate mt-0.5 flex items-center gap-1" title={`${cityDisplay}, ${countryDisplay}`}>
                          <span>{flagEmoji}</span>
                          <span className="truncate">{countryDisplay}</span>
                        </div>
                      </div>
                    </div>

                    {/* Readable Specifications & Capabilities Summary (No Blur Shield) */}
                    <div className="space-y-2 flex-1 flex flex-col justify-between">
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {company.description || 'Audited global manufacturer and bulk export supplier offering ISO-certified quality control, SGS pre-shipment inspection, and flexible L/C or T/T settlement.'}
                      </p>

                      {(company.certifications && company.certifications.length > 0) && (
                        <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                          {company.certifications.slice(0, 3).map((cert, idx) => (
                            <span
                              key={`${company.id}-${cert}-${idx}`}
                              className="text-[10px] text-slate-500 bg-slate-50 border border-slate-200/70 px-2 py-0.5 rounded-md font-medium"
                            >
                              {cert}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Subtle Supplier Liaison Row — No Heavy Lock Banner */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
                          {(company.companyName || 'S').charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] text-slate-500 flex items-center gap-1.5 truncate">
                            <span>{flagEmoji} {countryDisplay}</span>
                            <span aria-hidden="true">·</span>
                            {isUserPremium ? (
                              <span className="text-emerald-700 font-medium truncate">
                                {isMelissaCompany ? 'melissa@mpcommoditybrokers.com' : (company.contactEmail || 'Direct Desk Active')}
                              </span>
                            ) : (
                              <span className="text-slate-500 truncate">
                                {company.responseRate || '98%'} Response ({company.avgResponseTime || '< 2h'})
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenStorefront(company.id)}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200/80 transition-colors cursor-pointer shrink-0"
                        title="Open supplier company dossier and export desk"
                      >
                        Supplier Desk
                      </button>
                    </div>
                  </div>

                  {/* Streamlined Action Bar: Send Quote, WhatsApp, Share, Bookmark */}
                  <div className="pt-3.5 mt-3.5 border-t border-slate-100 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenStorefront(company.id)}
                      className="flex-1 py-2 px-3.5 rounded-xl bg-slate-900 hover:bg-blue-600 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span>Send Quote</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    <a
                      href={`${OFFICIAL_WHATSAPP_DATA.url}&text=${encodeURIComponent(`Hello TradeHeaven, I would like to connect with ${company.companyName} (${countryDisplay}) regarding bulk export supply and pricing.`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2 px-3 rounded-xl border border-slate-200 hover:border-emerald-300 bg-white hover:bg-emerald-50/60 text-slate-700 hover:text-emerald-800 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors shrink-0"
                      title="Inquire via WhatsApp Trade Desk"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                      <span>WhatsApp</span>
                    </a>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        window.dispatchEvent(
                          new CustomEvent('tradeheaven_open_share', {
                            detail: {
                              type: 'SUPPLIER',
                              id: company.id,
                              title: company.companyName,
                              subtitle: `${flagEmoji} ${countryDisplay} • ${company.tier} Exporter`
                            }
                          })
                        );
                      }}
                      className="p-2 rounded-xl bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-900 border border-slate-200 transition-colors cursor-pointer shrink-0"
                      title={`Share direct link to ${company.companyName}`}
                      aria-label="Share supplier storefront"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleBookmarkSupplier(company.id);
                      }}
                      className={`p-2 rounded-xl border transition-all cursor-pointer shrink-0 flex items-center justify-center ${
                        isBookmarked
                          ? 'bg-amber-50 border-amber-300 text-amber-600 hover:bg-amber-100'
                          : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                      title={isBookmarked ? 'Bookmarked Supplier' : 'Bookmark Supplier'}
                      aria-label={isBookmarked ? 'Remove bookmarked supplier' : 'Bookmark supplier'}
                    >
                      <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-amber-500 text-amber-600' : ''}`} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Bar */}
          <PaginationControls
            currentPage={safeCurrentPage}
            totalPages={totalPages}
            totalItems={filtered.length}
            itemsPerPage={itemsPerPage}
            onPageChange={setCurrentPage}
            onItemsPerPageChange={setItemsPerPage}
            itemsPerPageOptions={supplierItemsPerPageOptions}
            itemLabel="suppliers"
            scrollTargetId="suppliers-directory-root"
          />
        </div>
      )}
    </div>
  );
};
