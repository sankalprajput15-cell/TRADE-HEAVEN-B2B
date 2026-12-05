import React, { useEffect, useMemo, useState } from 'react';
import { Product, Currency, RfqRequirement, ActiveView, AuthUser } from '../../types';
import { CURRENCY_RATES } from '../../data/mockData';
import { getCatalogCompanies, getCatalogRfqs } from '../../data/catalogLoader';
import { useSiteContent } from '../../context/SiteContentContext';
import { sanitizeProductForB2B, sanitizeRfqForB2B } from '../../utils/b2bTradeSanitizer';
import { sortRfqsRealFirst } from '../../services/rfqMarketDemandService';
import { getFreshRfqDate } from '../../utils/rfqDateUtils';
import { PlatformAnnouncementBanner } from './PlatformAnnouncementBanner';
import { FeaturedProductsCarousel } from './FeaturedProductsCarousel';
import { SlidingCompanyAdsSection, GlidingTradeEventsSection } from './GlidingAdsAndEvents';
import { Go4WorldBuyOrdersShowcase } from './Go4WorldBuyOrdersShowcase';
import { SuppliersByRegionBar } from './SuppliersByRegionBar';
import { CustomerReviews } from './CustomerReviews';
import { CountryFlag } from '../common/CountryFlag';
import { OFFICIAL_WHATSAPP_DATA } from '../common/TradeHeavenSocialBar';
import {
  ArrowRight,
  Award,
  Building2,
  CheckCircle2,
  Clock,
  FileText,
  Globe2,
  Lock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  TrendingUp
} from 'lucide-react';

export interface TradeWheelHomePageBelowFoldProps {
  products: Product[];
  rfqs?: RfqRequirement[];
  selectedCurrency: Currency;
  onSelectProduct: (product: Product) => void;
  onOpenStorefront: (companyId: string) => void;
  onContactSupplier: (product: Product) => void;
  onOpenCreateRfq: () => void;
  onNavigate: (view: ActiveView) => void;
  onOpenLiveTool: (tool: 'incoterms' | 'rfq_checker' | 'api_sandbox') => void;
  onSelectRfq?: (rfq: RfqRequirement) => void;
  onNavigateToCategory?: (catName: string, subcategory?: string) => void;
  onNavigateToSuppliers?: (sectorName?: string) => void;
  onNavigateToRfqs?: (categoryName?: string) => void;
  isLoadingProducts?: boolean;
  currentUser?: AuthUser | null;
  onOpenRegisterFree?: () => void;
  onSelectCountry?: (countryId: string) => void;
}

export const TradeWheelHomePageBelowFold: React.FC<TradeWheelHomePageBelowFoldProps> = ({
  products,
  rfqs = [],
  selectedCurrency,
  onSelectProduct,
  onOpenStorefront,
  onContactSupplier,
  onOpenCreateRfq,
  onNavigate,
  onSelectRfq,
  onNavigateToCategory,
  onNavigateToSuppliers,
  onNavigateToRfqs,
  isLoadingProducts = false,
  onOpenRegisterFree,
  onSelectCountry
}) => {
  const { siteContent } = useSiteContent();
  const displayCfg = siteContent.homepageDisplayConfig;
  const vis = displayCfg?.sectionVisibility;
  const [liveFeedRfqs, setLiveFeedRfqs] = useState<RfqRequirement[]>([]);

  useEffect(() => {
    let active = true;
    fetch('/api/v1/rfqs/live-feed?limit=8', { headers: { Accept: 'application/json' } })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (!active || !data || !Array.isArray(data.rfqs)) return;
        setLiveFeedRfqs(data.rfqs.map((r: any) => sanitizeRfqForB2B(r)));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const curr = useMemo(
    () => (CURRENCY_RATES || []).find(c => c.code === selectedCurrency) || { code: 'USD', symbol: '$', rateToUSD: 1 },
    [selectedCurrency]
  );

  const formatPrice = React.useCallback(
    (usd: number) => {
      const safeVal = Math.max(1, Number(usd || 0) || 1);
      const converted = safeVal * (curr.rateToUSD || 1);
      return `${curr.symbol}${converted.toLocaleString(undefined, {
        minimumFractionDigits: converted < 100 ? 2 : 0,
        maximumFractionDigits: converted < 100 ? 2 : 0
      })}`;
    },
    [curr]
  );

  const sanitizedProducts = useMemo(() => {
    const hidden = new Set(displayCfg?.hiddenProductIds || []);
    return (products || [])
      .filter(p => p && p.id && !hidden.has(p.id))
      .map(p => sanitizeProductForB2B(p));
  }, [products, displayCfg?.hiddenProductIds]);

  const sanitizedRfqs = useMemo(() => {
    const base = rfqs && rfqs.length > 0 ? rfqs : getCatalogRfqs();
    const hidden = new Set(displayCfg?.hiddenRfqIds || []);
    const mergedMap = new Map<string, RfqRequirement>();
    [...liveFeedRfqs, ...base].forEach(item => {
      if (item && item.id && !hidden.has(item.id) && !mergedMap.has(item.id)) {
        mergedMap.set(item.id, sanitizeRfqForB2B(item));
      }
    });
    return sortRfqsRealFirst(Array.from(mergedMap.values())).slice(0, 8);
  }, [rfqs, liveFeedRfqs, displayCfg?.hiddenRfqIds]);

  const verifiedSuppliers = useMemo(() => {
    const hidden = new Set(displayCfg?.hiddenSupplierIds || []);
    return getCatalogCompanies()
      .filter(c => c && c.id && !hidden.has(c.id))
      .slice(0, 6);
  }, [displayCfg?.hiddenSupplierIds]);

  const getOrder = (sectionId: string, fallback: number): number => {
    const list = displayCfg?.sectionOrder || [];
    const idx = list.indexOf(sectionId);
    return idx >= 0 ? idx : fallback;
  };

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      {/* Platform Announcement Banner */}
      {vis?.announcementBanner !== false && (
        <div style={{ order: getOrder('announcementBanner', 1) }}>
          <PlatformAnnouncementBanner onNavigate={onNavigate} variant="hero-banner" />
        </div>
      )}

      {/* Live Verified Buyer RFQs (Alibaba Sourcing + Go4WorldBusiness + Direct Buyers) */}
      {vis?.recentRfqs !== false && sanitizedRfqs.length > 0 && (
        <section
          style={{ order: getOrder('recentRfqs', 2) }}
          className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-7 shadow-xs space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Live Verified Global Buyer RFQs</span>
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight">
                Active International Purchase Requirements
              </h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenCreateRfq}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors cursor-pointer"
              >
                Post Buying Requirement
              </button>
              <button
                type="button"
                onClick={() => (onNavigateToRfqs ? onNavigateToRfqs('') : onNavigate('BUY_LEADS'))}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <span>All RFQs</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {sanitizedRfqs.map(rfq => {
              const safeQty = Math.max(1, Number(rfq.targetQuantity || 20));
              const safeBids = Math.max(1, Number(rfq.quotesCount || 2));
              const safePrice = Number(rfq.targetPriceUsd || 0) > 0 ? Number(rfq.targetPriceUsd) : 120;
              return (
                <article
                  key={rfq.id}
                  onClick={() => (onSelectRfq ? onSelectRfq(rfq) : onNavigate('BUY_LEADS'))}
                  className="bg-slate-50/70 hover:bg-white border border-slate-200 hover:border-blue-400 rounded-2xl p-4 flex flex-col justify-between gap-3 transition-all hover:shadow-md cursor-pointer group"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full truncate">
                        <Globe2 className="w-3 h-3 shrink-0" />
                        <span className="truncate">{rfq.category || 'Verified Buyer RFQ'}</span>
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 shrink-0">
                        {safeBids} Bids
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-blue-700 line-clamp-2 leading-snug">
                      {rfq.productName || rfq.title}
                    </h3>

                    <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                      <div className="bg-white rounded-lg p-2 border border-slate-200/80">
                        <span className="block text-[10px] text-slate-500">Order Volume</span>
                        <strong className="font-mono text-slate-900 block truncate">
                          {safeQty.toLocaleString()} {rfq.quantityUnit}
                        </strong>
                      </div>
                      <div className="bg-white rounded-lg p-2 border border-slate-200/80">
                        <span className="block text-[10px] text-slate-500">Target Rate</span>
                        <strong className="font-mono text-emerald-700 block truncate">
                          {formatPrice(safePrice)}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-slate-200/80 flex items-center justify-between gap-2 text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1 min-w-0 truncate font-medium">
                      <CountryFlag country={rfq.buyerCountry} size="xs" />
                      <span className="truncate">{rfq.buyerCountry}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] text-slate-500 shrink-0">
                      <Clock className="w-3 h-3" />
                      <span>{rfq.postedLabel || getFreshRfqDate(rfq)}</span>
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Featured Wholesale Products Carousel */}
      {vis?.featuredProducts !== false && (
        <div style={{ order: getOrder('featuredProducts', 3) }}>
          <FeaturedProductsCarousel
            products={sanitizedProducts}
            selectedCategory={null}
            onSelectProduct={onSelectProduct}
            onContactSupplier={onContactSupplier}
            onViewAllProducts={() =>
              onNavigateToCategory ? onNavigateToCategory('ALL') : onNavigate('PRODUCT_DIRECTORY')
            }
            formatPrice={formatPrice}
            isLoading={isLoadingProducts}
            layoutMode={displayCfg?.sectionLayouts?.featuredProducts?.layoutMode || 'CAROUSEL'}
            desktopColumns={displayCfg?.sectionLayouts?.featuredProducts?.columns || 5}
            rows={displayCfg?.sectionLayouts?.featuredProducts?.rows || 2}
          />
        </div>
      )}

      {/* Featured Exporter Banners */}
      {vis?.companyAds !== false && (
        <div style={{ order: getOrder('companyAds', 4) }}>
          <SlidingCompanyAdsSection
            onOpenStorefront={onOpenStorefront}
            onOpenCreateRfq={onOpenCreateRfq}
            onNavigate={onNavigate}
          />
        </div>
      )}

      {/* Global Buy Orders by Country Flag (Alibaba Sourcing + Go4WorldBusiness) */}
      {vis?.categoryShowcase !== false && (
        <div style={{ order: getOrder('categoryShowcase', 5) }}>
          <Go4WorldBuyOrdersShowcase
            onSelectRfq={onSelectRfq}
            onNavigate={onNavigate}
            onSelectCountryPortal={onSelectCountry}
            compact
          />
        </div>
      )}

      {/* Verified Global Suppliers */}
      {vis?.verifiedSuppliers !== false && verifiedSuppliers.length > 0 && (
        <section
          style={{ order: getOrder('verifiedSuppliers', 6) }}
          className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-7 shadow-xs space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>KYC Audited Manufacturers &amp; Exporters</span>
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight">
                Verified Global Suppliers
              </h2>
            </div>
            <button
              type="button"
              onClick={() => (onNavigateToSuppliers ? onNavigateToSuppliers('') : onNavigate('SUPPLIERS_DIRECTORY'))}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-blue-600 text-white font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer self-start sm:self-auto"
            >
              <span>Browse All Suppliers</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {verifiedSuppliers.map(comp => (
              <div
                key={comp.id}
                onClick={() => onOpenStorefront(comp.id)}
                className="p-4 rounded-2xl border border-slate-200 hover:border-blue-400 hover:shadow-md bg-slate-50/50 hover:bg-white transition-all cursor-pointer flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                      <CountryFlag country={comp.country} size="xs" />
                      <span>{comp.country}</span>
                    </span>
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                      {comp.tier} VERIFIED
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 line-clamp-1 flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="truncate">{comp.companyName}</span>
                  </h3>
                  <p className="text-xs text-slate-600 line-clamp-2">{comp.description}</p>
                </div>

                <div className="pt-2.5 border-t border-slate-200/70 flex items-center justify-between text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Trust {Math.max(85, Number(comp.trustScore || 95))}%</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <MapPin className="w-3 h-3" />
                    <span className="truncate max-w-[130px]">{comp.city || comp.country}</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* International Trade Events */}
      {vis?.tradeEvents !== false && (
        <div style={{ order: getOrder('tradeEvents', 7) }}>
          <GlidingTradeEventsSection onNavigate={onNavigate} onOpenCreateRfq={onOpenCreateRfq} />
        </div>
      )}

      {/* Why Enterprise Importers Choose Trade Heaven (3-Pillar Showcase + Direct WhatsApp Trade Desk) */}
      {vis?.whyChooseSection !== false && (
        <section
          id="homepage-why-choose-section"
          style={{ order: getOrder('whyChooseSection', 8) }}
          className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-7 shadow-xs space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Trade Assurance &amp; Direct Export Desk</span>
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight">
                Why Enterprise Importers Choose Trade Heaven
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('TRUST_SAFETY')}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer self-start sm:self-auto"
            >
              <span>Trust &amp; Safety Center</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-2">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
                <Award className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">KYC &amp; Factory Audited Suppliers</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Verified manufacturing credentials, corporate registries, and SGS/ISO export inspection reports before dispatch.
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-2">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Protected FOB / CIF Trade Settlement</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Milestone-verified Trade Assurance, Irrevocable L/C, and T/T oversight backed by Bill of Lading verification.
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-2">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <Globe2 className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Dedicated Export Manager Support</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Direct human-to-human coordination for bulk container quotes, customs documentation, and port clearance.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-emerald-950 text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-emerald-800">
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                Direct Trade Desk · 24/7 Sourcing Assistance
              </div>
              <p className="text-xs sm:text-sm text-emerald-100">
                Need immediate supplier verification, procedure updates, or bulk quotation support? Connect directly with our Export Desk on WhatsApp.
              </p>
            </div>
            <a
              href={siteContent?.brand?.whatsappUrl || OFFICIAL_WHATSAPP_DATA.url}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs inline-flex items-center justify-center gap-2 transition-colors shrink-0"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp Trade Desk</span>
            </a>
          </div>
        </section>
      )}

      {/* Verified Customer Reviews */}
      {vis?.faqSection !== false && (
        <div style={{ order: getOrder('faqSection', 9) }}>
          <CustomerReviews />
        </div>
      )}

      {/* Onboarding CTA */}
      {vis?.onboardingBanner !== false && (
        <section
          style={{ order: getOrder('onboardingBanner', 10) }}
          className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
        >
          <div className="space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-black tracking-tight">
              Ready to Connect With Direct Global Buyers &amp; Refineries?
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
              List your factory catalog, respond to live verified global buyer leads, and transact securely under verified FOB/CIF LC &amp; TT procedures.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onOpenRegisterFree && (
              <button
                type="button"
                onClick={onOpenRegisterFree}
                className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer transition-colors"
              >
                Join Free Today
              </button>
            )}
            <button
              type="button"
              onClick={onOpenCreateRfq}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Submit Buyer RFQ</span>
            </button>
          </div>
        </section>
      )}

      {/* Suppliers by Region Bar */}
      {vis?.regionBar !== false && (
        <div style={{ order: getOrder('regionBar', 11) }}>
          <SuppliersByRegionBar
            onSelectCountry={countryId => {
              if (onSelectCountry) onSelectCountry(countryId);
              else onNavigate('COUNTRY_HUB');
            }}
            onKeywordClick={kw => {
              if (onNavigateToCategory) onNavigateToCategory('ALL', kw);
              else onNavigate('PRODUCT_DIRECTORY');
            }}
          />
        </div>
      )}
    </div>
  );
};
