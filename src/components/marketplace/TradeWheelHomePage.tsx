import React from 'react';
import { Product, Currency, RfqRequirement, ActiveView, AuthUser } from '../../types';
import { CURRENCY_RATES, MOCK_COMPANIES, MOCK_RFQS, MOCK_PRODUCTS, CATEGORIES_TREE } from '../../data/mockData';
import { useLanguage } from '../../context/LanguageContext';
import { SafeImage } from '../common/SafeImage';
import { EditableText } from '../EditableText';
import { EditableImage } from '../EditableImage';
import { HeroSection } from './HeroSection';
import { CategoryMegaMenu } from './CategoryMegaMenu';
import { DynamicFaqSection } from '../common/DynamicFaqSection';
import { OFFICIAL_WHATSAPP_DATA } from '../common/TradeHeavenSocialBar';
import { SuppliersByRegionBar } from './SuppliersByRegionBar';
import { CountryFlag } from '../common/CountryFlag';
import { FeaturedProductsCarousel, sortTopRatedProducts } from './FeaturedProductsCarousel';
import { SlidingCompanyAdsSection, GlidingTradeEventsSection } from './GlidingAdsAndEvents';
import { PlatformAnnouncementBanner } from './PlatformAnnouncementBanner';
import heroLogisticsBanner from '../../assets/images/b2b_global_logistics_hero_1795156803921.jpg';
import {
  ShieldCheck,
  Award,
  Building2,
  ArrowRight,
  PlusCircle,
  FileText,
  Clock,
  MessageCircle,
  ExternalLink,
  Lock,
  Headphones,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  EyeOff,
  Sliders,
  Search,
  Pin,
  PinOff,
  Eye,
  X,
  Plus,
  Minus
} from 'lucide-react';
import { getFreshRfqDate } from '../../utils/rfqDateUtils';
import { securityService } from '../../services/securityService';
import { isPaidMemberUser } from '../../services/freeLeadService';
import { productImageManagerService } from '../../services/productImageManagerService';
import { fixSingleCatalogImage } from '../../services/visualProductImageService';
import { AdminQuickImageInspectorModal } from '../admin/AdminQuickImageInspectorModal';
import { useSiteContent } from '../../context/SiteContentContext';
import {
  DEFAULT_SITE_SECTION_LAYOUTS,
  DEFAULT_HOMEPAGE_SECTION_ORDER,
  DEFAULT_SECTOR_SHOWCASES
} from '../../data/defaultSiteContent';
import {
  mergeHomepageDisplayConfig,
  getResponsiveGridColsClass,
  normalizeSectionOrder
} from '../../utils/gridLayoutUtils';
import { resolveSupplierProductMedia } from '../../utils/supplierProductImage';
import { api, getAllSuppliersWithUsers } from '../../services/apiService';
import { resolveWorldCountryMeta } from '../../data/countriesData';

interface Props {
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

export const TradeWheelHomePage: React.FC<Props> = ({
  products,
  rfqs = [],
  selectedCurrency,
  onSelectProduct,
  onOpenStorefront,
  onContactSupplier,
  onOpenCreateRfq,
  onNavigate,
  onOpenLiveTool,
  onSelectRfq,
  onNavigateToCategory,
  onNavigateToSuppliers,
  onNavigateToRfqs,
  isLoadingProducts = false,
  currentUser = null,
  onOpenRegisterFree,
  onSelectCountry
}) => {
  const { t, tText } = useLanguage();
  const { siteContent, isLiveEditMode, updateSection } = useSiteContent();
  const displayConfig = React.useMemo(
    () => mergeHomepageDisplayConfig(siteContent?.homepageDisplayConfig),
    [siteContent?.homepageDisplayConfig]
  );
  const sectionVisibility = displayConfig.sectionVisibility;
  const sectionLayouts = displayConfig.sectionLayouts || DEFAULT_SITE_SECTION_LAYOUTS;
  const featuredProductsLayout = sectionLayouts.featuredProducts;
  const recentRfqsLayout = sectionLayouts.recentRfqs;
  const verifiedSuppliersLayout = sectionLayouts.verifiedSuppliers;
  const sectorShowcasesLayout = sectionLayouts.sectorShowcases || DEFAULT_SITE_SECTION_LAYOUTS.sectorShowcases!;
  const newlyRegisteredLayout =
    sectionLayouts.newlyRegisteredCompanies || DEFAULT_SITE_SECTION_LAYOUTS.newlyRegisteredCompanies!;
  const orderedSectionIds = React.useMemo(
    () =>
      normalizeSectionOrder(
        displayConfig.sectionOrder || DEFAULT_HOMEPAGE_SECTION_ORDER,
        displayConfig.customBlocks || []
      ),
    [displayConfig.sectionOrder, displayConfig.customBlocks]
  );

  const getSectionOrderIndex = React.useCallback(
    (sectionId: string) => {
      const idx = orderedSectionIds.indexOf(sectionId);
      return idx >= 0 ? idx : 999;
    },
    [orderedSectionIds]
  );

  const handleMoveSectionInLiveEdit = React.useCallback(
    (sectionId: string, delta: -1 | 1) => {
      const idx = orderedSectionIds.indexOf(sectionId);
      if (idx < 0) return;
      const targetIdx = idx + delta;
      if (targetIdx < 0 || targetIdx >= orderedSectionIds.length) return;
      const nextOrder = [...orderedSectionIds];
      const [moved] = nextOrder.splice(idx, 1);
      nextOrder.splice(targetIdx, 0, moved);
      void updateSection('homepageDisplayConfig', {
        ...displayConfig,
        sectionOrder: nextOrder
      });
    },
    [orderedSectionIds, displayConfig, updateSection]
  );

  const handleHideSectionInLiveEdit = React.useCallback(
    (sectionId: string) => {
      void updateSection('homepageDisplayConfig', {
        ...displayConfig,
        sectionVisibility: {
          ...displayConfig.sectionVisibility,
          [sectionId]: false
        }
      });
    },
    [displayConfig, updateSection]
  );

  const handleUpdateSectionLayoutInLiveEdit = React.useCallback(
    (
      layoutKey: 'featuredProducts' | 'recentRfqs' | 'verifiedSuppliers' | 'sectorShowcases' | 'newlyRegisteredCompanies',
      patch: Record<string, any>
    ) => {
      const current = (displayConfig.sectionLayouts as any)?.[layoutKey] || {};
      void updateSection('homepageDisplayConfig', {
        ...displayConfig,
        sectionLayouts: {
          ...displayConfig.sectionLayouts,
          [layoutKey]: {
            ...current,
            ...patch
          }
        }
      });
    },
    [displayConfig, updateSection]
  );

  const [activeLivePickerSectionId, setActiveLivePickerSectionId] = React.useState<string | null>(null);
  const [livePickerQuery, setLivePickerQuery] = React.useState<string>('');
  const [activeSectorPicker, setActiveSectorPicker] = React.useState<{
    sectorId: string;
    mode: 'SUPPLIERS' | 'PRODUCTS';
  } | null>(null);
  const [sectorPickerQuery, setSectorPickerQuery] = React.useState<string>('');

  const handleUpdateSectorShowcaseItem = React.useCallback(
    (
      sectorId: string,
      target: 'SUPPLIERS' | 'PRODUCTS',
      action: 'PIN' | 'HIDE',
      itemId: string
    ) => {
      const allSectors = displayConfig.sectorShowcasesConfig || {};
      const cur = allSectors[sectorId] || {};
      const pinKey = target === 'SUPPLIERS' ? 'pinnedSupplierIds' : 'pinnedProductIds';
      const hideKey = target === 'SUPPLIERS' ? 'hiddenSupplierIds' : 'hiddenProductIds';
      const countKey = target === 'SUPPLIERS' ? 'supplierCount' : 'productCount';
      const maxCap = target === 'SUPPLIERS' ? 12 : 24;
      const curPinned = Array.isArray(cur[pinKey]) ? cur[pinKey]! : [];
      const curHidden = Array.isArray(cur[hideKey]) ? cur[hideKey]! : [];

      let nextPinned = curPinned;
      let nextHidden = curHidden;
      const nextPatch: Record<string, any> = {};

      if (action === 'PIN') {
        const isPinned = curPinned.includes(itemId);
        nextPinned = isPinned ? curPinned.filter(id => id !== itemId) : [itemId, ...curPinned];
        nextHidden = isPinned ? curHidden : curHidden.filter(id => id !== itemId);
        if (!isPinned && typeof cur[countKey] === 'number' && cur[countKey]! < nextPinned.length) {
          nextPatch[countKey] = Math.min(maxCap, nextPinned.length);
        }
      } else {
        const isHidden = curHidden.includes(itemId);
        nextHidden = isHidden ? curHidden.filter(id => id !== itemId) : [...curHidden, itemId];
        nextPinned = isHidden ? curPinned : curPinned.filter(id => id !== itemId);
      }

      void updateSection('homepageDisplayConfig', {
        ...displayConfig,
        sectorShowcasesConfig: {
          ...allSectors,
          [sectorId]: {
            ...cur,
            ...nextPatch,
            [pinKey]: nextPinned,
            [hideKey]: nextHidden
          }
        }
      });
    },
    [displayConfig, updateSection]
  );

  const handleUpdateSectorDisplayCount = React.useCallback(
    (sectorId: string, target: 'SUPPLIERS' | 'PRODUCTS', nextCount: number) => {
      const allSectors = displayConfig.sectorShowcasesConfig || {};
      const cur = allSectors[sectorId] || {};
      const maxCap = target === 'SUPPLIERS' ? 12 : 24;
      const clamped = Math.max(0, Math.min(maxCap, Math.round(nextCount)));
      const countKey = target === 'SUPPLIERS' ? 'supplierCount' : 'productCount';
      void updateSection('homepageDisplayConfig', {
        ...displayConfig,
        sectorShowcasesConfig: {
          ...allSectors,
          [sectorId]: {
            ...cur,
            [countKey]: clamped
          }
        }
      });
    },
    [displayConfig, updateSection]
  );

  const getPickerMetaForSection = (sectionId: string) => {
    if (sectionId === 'featuredProducts') {
      return {
        label: 'Products',
        pinnedKey: 'pinnedProductIds' as const,
        hiddenKey: 'hiddenProductIds' as const
      };
    }
    if (sectionId === 'recentRfqs') {
      return {
        label: 'Buy Leads / RFQs',
        pinnedKey: 'pinnedRfqIds' as const,
        hiddenKey: 'hiddenRfqIds' as const
      };
    }
    if (sectionId === 'verifiedSuppliers' || sectionId === 'newlyRegistered') {
      return {
        label: 'Suppliers',
        pinnedKey: 'pinnedSupplierIds' as const,
        hiddenKey: 'hiddenSupplierIds' as const
      };
    }
    if (sectionId === 'categoryShowcase') {
      return {
        label: 'Categories',
        pinnedKey: 'pinnedCategoryIds' as const,
        hiddenKey: 'hiddenCategoryIds' as const
      };
    }
    return null;
  };

  const handleToggleLivePinItem = (
    pinnedKey: 'pinnedProductIds' | 'pinnedRfqIds' | 'pinnedSupplierIds' | 'pinnedCategoryIds',
    hiddenKey: 'hiddenProductIds' | 'hiddenRfqIds' | 'hiddenSupplierIds' | 'hiddenCategoryIds',
    itemId: string
  ) => {
    const currentPinned = (displayConfig[pinnedKey] as string[] | undefined) || [];
    const currentHidden = (displayConfig[hiddenKey] as string[] | undefined) || [];
    const isPinned = currentPinned.includes(itemId);
    const nextPinned = isPinned
      ? currentPinned.filter(id => id !== itemId)
      : [itemId, ...currentPinned];
    const nextHidden = isPinned ? currentHidden : currentHidden.filter(id => id !== itemId);
    const modePatch: Partial<typeof displayConfig> = {};
    if (!isPinned && pinnedKey === 'pinnedProductIds' && displayConfig.featuredProductsMode === 'AUTO_LATEST') {
      modePatch.featuredProductsMode = 'PINNED_FIRST';
    }
    if (!isPinned && pinnedKey === 'pinnedRfqIds' && displayConfig.featuredRfqsMode === 'AUTO_LATEST') {
      modePatch.featuredRfqsMode = 'PINNED_FIRST';
    }
    void updateSection('homepageDisplayConfig', {
      ...displayConfig,
      ...modePatch,
      [pinnedKey]: nextPinned,
      [hiddenKey]: nextHidden
    });
  };

  const handleToggleLiveHideItem = (
    pinnedKey: 'pinnedProductIds' | 'pinnedRfqIds' | 'pinnedSupplierIds' | 'pinnedCategoryIds',
    hiddenKey: 'hiddenProductIds' | 'hiddenRfqIds' | 'hiddenSupplierIds' | 'hiddenCategoryIds',
    itemId: string
  ) => {
    const currentPinned = (displayConfig[pinnedKey] as string[] | undefined) || [];
    const currentHidden = (displayConfig[hiddenKey] as string[] | undefined) || [];
    const isHidden = currentHidden.includes(itemId);
    const nextHidden = isHidden
      ? currentHidden.filter(id => id !== itemId)
      : [...currentHidden, itemId];
    const nextPinned = isHidden ? currentPinned : currentPinned.filter(id => id !== itemId);
    void updateSection('homepageDisplayConfig', {
      ...displayConfig,
      [pinnedKey]: nextPinned,
      [hiddenKey]: nextHidden
    });
  };

  const renderLiveEditSectionBar = (
    sectionId: string,
    label: string,
    layoutKey?: 'featuredProducts' | 'recentRfqs' | 'verifiedSuppliers' | 'sectorShowcases' | 'newlyRegisteredCompanies'
  ) => {
    if (!isLiveEditMode) return null;
    const idx = orderedSectionIds.indexOf(sectionId);
    const layoutObj = layoutKey ? (sectionLayouts as any)?.[layoutKey] : null;
    const pickerMeta = getPickerMetaForSection(sectionId);
    const isPickerOpen = Boolean(pickerMeta && activeLivePickerSectionId === sectionId);

    const pinnedIdsForSection = pickerMeta
      ? ((displayConfig[pickerMeta.pinnedKey] as string[] | undefined) || [])
      : [];
    const hiddenIdsForSection = pickerMeta
      ? ((displayConfig[pickerMeta.hiddenKey] as string[] | undefined) || [])
      : [];

    const pickerItems = (() => {
      if (!isPickerOpen || !pickerMeta) return [];
      const q = livePickerQuery.trim().toLowerCase();
      let pool: Array<{ id: string; title: string; subtitle: string }> = [];

      if (sectionId === 'featuredProducts') {
        const source = products && products.length > 0 ? products : MOCK_PRODUCTS;
        pool = source
          .filter(Boolean)
          .map(p => ({
            id: p.id,
            title: p.title,
            subtitle: `${p.category || 'Wholesale'} · ${p.supplierName || p.supplierCountry || ''}`
          }));
      } else if (sectionId === 'recentRfqs') {
        const source = rfqs && rfqs.length > 0 ? rfqs : MOCK_RFQS;
        pool = source
          .filter(Boolean)
          .map(r => ({
            id: r.id,
            title: r.productName,
            subtitle: `${r.buyerCountry || 'Global'} · ${r.category || 'RFQ'}`
          }));
      } else if (sectionId === 'verifiedSuppliers' || sectionId === 'newlyRegistered') {
        pool = (liveCompanies || [])
          .filter(Boolean)
          .map(c => ({
            id: c.id,
            title: c.companyName,
            subtitle: `${c.country || 'Global'} · ${c.tier || 'Member'}`
          }));
      } else if (sectionId === 'categoryShowcase') {
        const cats =
          siteContent?.homepage?.categoriesList && siteContent.homepage.categoriesList.length > 0
            ? siteContent.homepage.categoriesList
            : CATEGORIES_TREE || [];
        pool = cats.filter(Boolean).map((c: any) => ({
          id: c.id,
          title: c.name,
          subtitle: c.productCount || c.description || 'Category'
        }));
      }

      const matched = q
        ? pool.filter(
            item =>
              item.title.toLowerCase().includes(q) ||
              item.subtitle.toLowerCase().includes(q) ||
              item.id.toLowerCase().includes(q)
          )
        : pool;

      return matched.slice(0, 40);
    })();

    return (
      <div className="mb-2 px-3 py-2 rounded-xl bg-slate-900/95 text-white border border-amber-400/50 shadow-md space-y-2 text-[11px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-black uppercase tracking-wider text-[10px]">
              Section #{idx >= 0 ? idx + 1 : '-'}
            </span>
            <span className="font-bold text-white">{label}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {pickerMeta && (
              <button
                type="button"
                onClick={() => {
                  if (isPickerOpen) {
                    setActiveLivePickerSectionId(null);
                  } else {
                    setActiveLivePickerSectionId(sectionId);
                    setLivePickerQuery('');
                  }
                }}
                className={`px-2.5 py-1 rounded-lg font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer border ${
                  isPickerOpen
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-blue-600 hover:bg-blue-500 text-white border-blue-400'
                }`}
                title={`Search ${pickerMeta.label} to put here or remove from this section`}
              >
                <Search className="w-3 h-3 shrink-0" />
                <span>Search &amp; Pin / Remove {pickerMeta.label}</span>
                {(pinnedIdsForSection.length > 0 || hiddenIdsForSection.length > 0) && (
                  <span className="px-1.5 py-0.2 rounded bg-slate-950/25 text-[10px] tabular-nums">
                    {pinnedIdsForSection.length}P · {hiddenIdsForSection.length}H
                  </span>
                )}
              </button>
            )}

            {layoutKey && layoutObj && (
              <div className="flex items-center gap-1.5 bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-700">
                <Sliders className="w-3 h-3 text-amber-400" />
                <label className="text-[10px] text-slate-300 font-semibold">Cols:</label>
                <select
                  value={layoutObj.columns || 4}
                  onChange={e =>
                    handleUpdateSectionLayoutInLiveEdit(layoutKey, {
                      columns: Number(e.target.value)
                    })
                  }
                  className="bg-slate-900 text-amber-300 font-bold text-[11px] rounded px-1 py-0.5 border border-slate-700 cursor-pointer"
                >
                  {[1, 2, 3, 4, 5, 6].map(n => (
                    <option key={n} value={n}>
                      {n} Col
                    </option>
                  ))}
                </select>

                <label className="text-[10px] text-slate-300 font-semibold ml-1">Rows:</label>
                <select
                  value={layoutObj.rows || 2}
                  onChange={e => {
                    const rows = Number(e.target.value);
                    const cols = Number(layoutObj.columns) || 4;
                    handleUpdateSectionLayoutInLiveEdit(layoutKey, {
                      rows,
                      itemCount: Math.max(cols * rows, Number(layoutObj.itemCount) || cols * rows)
                    });
                  }}
                  className="bg-slate-900 text-amber-300 font-bold text-[11px] rounded px-1 py-0.5 border border-slate-700 cursor-pointer"
                >
                  {[1, 2, 3, 4, 5, 6, 8, 10].map(n => (
                    <option key={n} value={n}>
                      {n} Row
                    </option>
                  ))}
                </select>

                <label className="text-[10px] text-slate-300 font-semibold ml-1">Total:</label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={layoutObj.itemCount || 12}
                  onChange={e =>
                    handleUpdateSectionLayoutInLiveEdit(layoutKey, {
                      itemCount: Math.max(1, Math.min(60, Number(e.target.value) || 4))
                    })
                  }
                  className="w-12 bg-slate-900 text-emerald-300 font-bold text-[11px] rounded px-1.5 py-0.5 border border-slate-700 text-center"
                />
              </div>
            )}

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={idx <= 0}
                onClick={() => handleMoveSectionInLiveEdit(sectionId, -1)}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                title="Move Section Up"
              >
                <ArrowUp className="w-3 h-3" />
                <span>Up</span>
              </button>
              <button
                type="button"
                disabled={idx < 0 || idx >= orderedSectionIds.length - 1}
                onClick={() => handleMoveSectionInLiveEdit(sectionId, 1)}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                title="Move Section Down"
              >
                <ArrowDown className="w-3 h-3" />
                <span>Down</span>
              </button>
              <button
                type="button"
                onClick={() => handleHideSectionInLiveEdit(sectionId)}
                className="px-2 py-1 rounded bg-rose-900/70 hover:bg-rose-800 text-rose-200 font-bold inline-flex items-center gap-1 cursor-pointer"
                title="Hide Section"
              >
                <EyeOff className="w-3 h-3" />
                <span>Hide</span>
              </button>
            </div>
          </div>
        </div>

        {isPickerOpen && pickerMeta && (
          <div className="pt-2 border-t border-slate-700/80 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={livePickerQuery}
                  onChange={e => setLivePickerQuery(e.target.value)}
                  placeholder={`Search ${pickerMeta.label.toLowerCase()} by title, ID, category, or country...`}
                  className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-slate-800 border border-slate-600 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
                />
                {livePickerQuery && (
                  <button
                    type="button"
                    onClick={() => setLivePickerQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <span className="text-[10px] text-slate-300 tabular-nums">
                {pinnedIdsForSection.length} Pinned · {hiddenIdsForSection.length} Removed
              </span>
              <button
                type="button"
                onClick={() => setActiveLivePickerSectionId(null)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer inline-flex items-center gap-1"
              >
                <X className="w-3 h-3" />
                <span>Close</span>
              </button>
            </div>

            <div className="max-h-60 overflow-y-auto divide-y divide-slate-800 rounded-lg border border-slate-700 bg-slate-950/70">
              {pickerItems.length === 0 ? (
                <div className="p-3 text-center text-slate-400">
                  No matching items found. Try another keyword or ID.
                </div>
              ) : (
                pickerItems.map(item => {
                  const isPinned = pinnedIdsForSection.includes(item.id);
                  const isHidden = hiddenIdsForSection.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-slate-800/70"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-white truncate">{item.title}</div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {item.subtitle} · ID: {item.id}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleLivePinItem(
                              pickerMeta.pinnedKey,
                              pickerMeta.hiddenKey,
                              item.id
                            )
                          }
                          className={`px-2 py-1 rounded font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            isPinned
                              ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                              : 'bg-slate-800 text-slate-200 hover:bg-blue-600'
                          }`}
                        >
                          {isPinned ? (
                            <>
                              <PinOff className="w-3 h-3" />
                              <span>Pinned</span>
                            </>
                          ) : (
                            <>
                              <Pin className="w-3 h-3" />
                              <span>Put Here</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleLiveHideItem(
                              pickerMeta.pinnedKey,
                              pickerMeta.hiddenKey,
                              item.id
                            )
                          }
                          className={`px-2 py-1 rounded font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            isHidden
                              ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                              : 'bg-rose-900/80 text-rose-200 hover:bg-rose-700'
                          }`}
                        >
                          {isHidden ? (
                            <>
                              <Eye className="w-3 h-3" />
                              <span>Restore</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3 h-3" />
                              <span>Remove</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    );
  };
  const [selectedCategory, setSelectedCategory] = React.useState<string | null>(null);
  const [showAllSuppliers, setShowAllSuppliers] = React.useState(false);
  const [imageSyncVersion, setImageSyncVersion] = React.useState(0);
  const [fixingProductIds, setFixingProductIds] = React.useState<Record<string, boolean>>({});
  const [uploadingProductIds, setUploadingProductIds] = React.useState<Record<string, boolean>>({});
  const [inspectingProduct, setInspectingProduct] = React.useState<{
    product: Product;
    imageUrl: string;
  } | null>(null);
  const [adminImageNotice, setAdminImageNotice] = React.useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const quickUploadInputRef = React.useRef<HTMLInputElement | null>(null);
  const quickUploadTargetRef = React.useRef<{ product: Product; currentUrl: string } | null>(null);

  const isAdminUser = React.useMemo(() => {
    if (currentUser?.role === 'ADMIN') return true;
    if (typeof window === 'undefined') return false;
    try {
      const raw = window.localStorage.getItem('th_verified_otp_session_v5_strict_admin');
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      return Boolean(
        parsed &&
          parsed.role === 'ADMIN' &&
          parsed.isVerifiedAdmin === true &&
          parsed.otpVerified === true &&
          typeof parsed.token === 'string' &&
          parsed.token.trim().length >= 8
      );
    } catch {
      return false;
    }
  }, [currentUser]);

  const broadcastHomeImageChange = React.useCallback(
    async (
      prodId: string,
      newUrl: string,
      prevUrl: string,
      updatedAt?: string,
      imageUpdatedAt?: number,
      replacedOldUrls?: string[],
      deletedOldUrls?: string[]
    ) => {
      const activityMs = imageUpdatedAt || Date.now();
      productImageManagerService.recordProductActivityTimestamp(prodId, activityMs, false);
      productImageManagerService.applyServerOverrideSnapshot([
        {
          id: prodId,
          url: newUrl,
          updatedAt: updatedAt || new Date(activityMs).toISOString(),
          updatedBy: 'admin-manual',
          locked: true,
          serverVerified: true,
          replacedOldUrls: replacedOldUrls || (prevUrl ? [prevUrl] : undefined),
          deletedOldUrls
        }
      ]);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('tradeheaven_product_images_updated'));
      }
      setImageSyncVersion(v => v + 1);
    },
    []
  );

  const handleDirectAdminFix = React.useCallback(
    async (e: React.MouseEvent, prod: Product, currentUrl: string) => {
      e.preventDefault();
      e.stopPropagation();
      const pid = prod.id;
      setFixingProductIds(prev => ({ ...prev, [pid]: true }));
      setAdminImageNotice(null);
      try {
        const res = await fixSingleCatalogImage({
          recordId: pid,
          recordType: 'PRODUCT',
          title: prod.title,
          category: prod.category,
          previousImageUrl: currentUrl
        });
        await broadcastHomeImageChange(
          pid,
          res.new_image_url,
          currentUrl,
          res.updatedAt,
          res.imageUpdatedAt,
          res.replacedOldUrls,
          res.deletedOldUrls
        );
        setAdminImageNotice({
          type: 'success',
          text: `Fixed image for "${prod.title}" (${res.new_image_url}).`
        });
      } catch (err: any) {
        setAdminImageNotice({
          type: 'error',
          text: err?.message || `Auto-fix failed for "${prod.title}". Click Inspect or Upload to pick a photo.`
        });
      } finally {
        setFixingProductIds(prev => ({ ...prev, [pid]: false }));
      }
    },
    [broadcastHomeImageChange]
  );

  const handleDirectAdminInspect = React.useCallback(
    (e: React.MouseEvent, prod: Product, currentUrl: string) => {
      e.preventDefault();
      e.stopPropagation();
      const resolvedUrl = productImageManagerService.resolveImageSrc({
        src: currentUrl,
        productId: prod.id,
        productTitle: prod.title,
        category: prod.category
      });
      setInspectingProduct({ product: prod, imageUrl: resolvedUrl || currentUrl });
    },
    []
  );

  const handleDirectAdminUploadClick = React.useCallback(
    (e: React.MouseEvent, prod: Product, currentUrl: string) => {
      e.preventDefault();
      e.stopPropagation();
      quickUploadTargetRef.current = { product: prod, currentUrl };
      if (quickUploadInputRef.current) {
        quickUploadInputRef.current.value = '';
        quickUploadInputRef.current.click();
      }
    },
    []
  );

  const handleQuickCardFileChange = React.useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      const target = quickUploadTargetRef.current;
      if (!file || !target) return;
      const { product: prod, currentUrl } = target;
      const pid = prod.id;
      setUploadingProductIds(prev => ({ ...prev, [pid]: true }));
      setAdminImageNotice(null);
      try {
        const uploaded = await productImageManagerService.uploadAndAssignImageFile(file, {
          productId: pid,
          productName: prod.title,
          category: prod.category,
          targetFormat: 'webp',
          autoWebpLossless: true,
          oldUrlToReplace: undefined
        });
        if (!uploaded?.url || uploaded.url.startsWith('data:')) {
          throw new Error('Uploaded file could not be persisted to server storage.');
        }
        const cleanUrl = uploaded.url.split('?')[0];
        const res = await fixSingleCatalogImage({
          recordId: pid,
          recordType: 'PRODUCT',
          title: prod.title,
          category: prod.category,
          customImageUrl: cleanUrl,
          previousImageUrl: currentUrl
        });
        await broadcastHomeImageChange(
          pid,
          res.new_image_url,
          currentUrl,
          res.updatedAt,
          res.imageUpdatedAt,
          res.replacedOldUrls,
          res.deletedOldUrls
        );
        setAdminImageNotice({
          type: 'success',
          text: `Uploaded & saved SEO image for "${prod.title}" (${cleanUrl}) — old image deleted from server.`
        });
      } catch (err: any) {
        setAdminImageNotice({
          type: 'error',
          text: err?.message || `Upload failed for "${prod.title}".`
        });
      } finally {
        setUploadingProductIds(prev => ({ ...prev, [pid]: false }));
        if (quickUploadInputRef.current) quickUploadInputRef.current.value = '';
      }
    },
    [broadcastHomeImageChange]
  );

  React.useEffect(() => {
    const handleImageUpdate = () => setImageSyncVersion(v => v + 1);
    window.addEventListener('tradeheaven_product_image_saved', handleImageUpdate);
    window.addEventListener('tradeheaven_product_images_updated', handleImageUpdate);
    window.addEventListener('tradeheaven_products_updated', handleImageUpdate);
    window.addEventListener('tradeheaven_auth_changed', handleImageUpdate);
    if (!productImageManagerService.isHydrated()) {
      productImageManagerService.ensureHydrated().then(() => {
        setImageSyncVersion(v => v + 1);
      }).catch(() => {});
    }
    return () => {
      window.removeEventListener('tradeheaven_product_image_saved', handleImageUpdate);
      window.removeEventListener('tradeheaven_product_images_updated', handleImageUpdate);
      window.removeEventListener('tradeheaven_products_updated', handleImageUpdate);
      window.removeEventListener('tradeheaven_auth_changed', handleImageUpdate);
    };
  }, []);

  const isUserPaidMember = isPaidMemberUser(currentUser);

  const rawRfqsSource = React.useMemo(() => (rfqs && rfqs.length > 0 ? rfqs : MOCK_RFQS), [rfqs]);

  const activeRfqsPool = React.useMemo(() => {
    const hiddenSet = new Set(displayConfig.hiddenRfqIds || []);
    const pinnedSet = new Set(displayConfig.pinnedRfqIds || []);
    const overrides = productImageManagerService.getState().overrides || {};
    const candidates: RfqRequirement[] = [];

    for (let i = 0; i < rawRfqsSource.length; i++) {
      const r = rawRfqsSource[i];
      if (!r || !r.id || hiddenSet.has(r.id)) continue;
      const isBaselineHead = i < 50;
      const isLiveOrPinned =
        pinnedSet.has(r.id) ||
        !String(r.id).startsWith('rfq-mock') ||
        Boolean((r as any).imageUpdatedAt) ||
        Boolean((r as any).updatedAt) ||
        Boolean(overrides[r.id]) ||
        Boolean(r.productName && overrides[r.productName]);
      if (isBaselineHead || isLiveOrPinned) {
        candidates.push(r);
      }
    }

    const enriched = candidates.map(rawRfq => {
      const r = securityService.gateRfqRequirement(rawRfq, currentUser);
      const rawPhoto = (r as any).image_url || (r as any).image || (r as any).images?.[0];
      const resolvedPhoto = productImageManagerService.resolveImageSrc({
        src: rawPhoto,
        productId: r.id,
        productTitle: r.productName,
        category: r.category
      });
      const rank = productImageManagerService.getLatestUploadedRank({
        id: r.id,
        title: r.productName,
        updatedAt: (r as any).updatedAt,
        imageUpdatedAt: (r as any).imageUpdatedAt
      });
      return {
        ...r,
        rawPhotoUrl: rawPhoto,
        resolvedPhotoUrl: resolvedPhoto || rawPhoto || '',
        recentActivityTs: rank.timestampMs
      };
    });

    enriched.sort((a, b) => {
      const aPinned = pinnedSet.has(a.id) ? 1 : 0;
      const bPinned = pinnedSet.has(b.id) ? 1 : 0;
      if (aPinned !== bPinned) return bPinned - aPinned;
      if (a.recentActivityTs !== b.recentActivityTs) {
        return b.recentActivityTs - a.recentActivityTs;
      }
      return 0;
    });

    return enriched.slice(0, Math.max(40, pinnedSet.size));
  }, [rawRfqsSource, currentUser, imageSyncVersion, displayConfig.hiddenRfqIds, displayConfig.pinnedRfqIds]);

  const configuredRfqCount = Math.max(2, Number(recentRfqsLayout.itemCount) || 20);
  const configuredRfqCols = Math.max(1, Math.min(6, Number(recentRfqsLayout.columns) || 2));
  const configuredRfqRows = Math.max(1, Math.min(20, Number(recentRfqsLayout.rows) || 5));

  const displayedRfqs = React.useMemo(() => {
    const rfqLimit = configuredRfqCount;
    const pinnedIds = displayConfig.pinnedRfqIds || [];
    const mode = displayConfig.featuredRfqsMode || 'PINNED_FIRST';
    if (mode !== 'AUTO_LATEST' && pinnedIds.length > 0) {
      const byId = new Map(activeRfqsPool.map(r => [r.id, r]));
      const pinned = pinnedIds.map(id => byId.get(id)).filter(Boolean) as typeof activeRfqsPool;
      if (mode === 'PINNED_ONLY' && pinned.length > 0) {
        return pinned.slice(0, rfqLimit);
      }
      const pinnedSet = new Set(pinned.map(r => r.id));
      const rest = activeRfqsPool.filter(r => !pinnedSet.has(r.id));
      return [...pinned, ...rest].slice(0, rfqLimit);
    }
    return activeRfqsPool.slice(0, rfqLimit);
  }, [activeRfqsPool, displayConfig.pinnedRfqIds, displayConfig.featuredRfqsMode, configuredRfqCount]);

  const rfqViewMode: 'slide' | 'grid' = recentRfqsLayout.layoutMode === 'GRID' ? 'grid' : 'slide';

  const [rfqSlideIndex, setRfqSlideIndex] = React.useState(0);
  const [rfqSlidePaused, setRfqSlidePaused] = React.useState(false);

  const rfqSlides = React.useMemo(() => {
    const chunkSize = Math.max(2, configuredRfqCols * Math.min(5, configuredRfqRows));
    const pages: Array<typeof displayedRfqs> = [];
    for (let i = 0; i < displayedRfqs.length; i += chunkSize) {
      pages.push(displayedRfqs.slice(i, i + chunkSize));
    }
    return pages.length > 0 ? pages : [[]];
  }, [displayedRfqs, configuredRfqCols, configuredRfqRows]);

  React.useEffect(() => {
    if (rfqSlideIndex >= rfqSlides.length) {
      setRfqSlideIndex(0);
    }
  }, [rfqSlides.length, rfqSlideIndex]);

  React.useEffect(() => {
    if (
      rfqViewMode !== 'slide' ||
      recentRfqsLayout.autoSlide === false ||
      rfqSlidePaused ||
      rfqSlides.length <= 1
    ) {
      return;
    }
    const intervalMs = Math.max(2500, Number(recentRfqsLayout.autoSlideIntervalMs) || 5200);
    const timer = window.setInterval(() => {
      setRfqSlideIndex(prev => (prev + 1) % rfqSlides.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [
    rfqViewMode,
    rfqSlidePaused,
    rfqSlides.length,
    recentRfqsLayout.autoSlide,
    recentRfqsLayout.autoSlideIntervalMs
  ]);

  const [liveCompanies, setLiveCompanies] = React.useState(() => {
    try {
      const initial = getAllSuppliersWithUsers();
      return initial.length > 0 ? initial : MOCK_COMPANIES;
    } catch {
      return MOCK_COMPANIES;
    }
  });

  React.useEffect(() => {
    let isMounted = true;
    const loadLiveCompanies = async () => {
      try {
        const fetched = await api.getSuppliers(currentUser);
        if (isMounted && Array.isArray(fetched) && fetched.length > 0) {
          setLiveCompanies(fetched);
        }
      } catch {
        // Keep existing list on transient error
      }
    };
    loadLiveCompanies();

    const handleRefresh = () => {
      loadLiveCompanies();
    };
    window.addEventListener('th-registered-companies-updated', handleRefresh);
    window.addEventListener('tradeheaven_auth_changed', handleRefresh);
    window.addEventListener('tradeheaven_users_updated', handleRefresh);
    return () => {
      isMounted = false;
      window.removeEventListener('th-registered-companies-updated', handleRefresh);
      window.removeEventListener('tradeheaven_auth_changed', handleRefresh);
      window.removeEventListener('tradeheaven_users_updated', handleRefresh);
    };
  }, [currentUser]);

  const newlyRegisteredCompanies = React.useMemo(() => {
    const mockIds = new Set(MOCK_COMPANIES.map(c => c.id));
    const hiddenSet = new Set(displayConfig.hiddenSupplierIds || []);
    const pinnedIds = displayConfig.pinnedSupplierIds || [];
    const pinnedSet = new Set(pinnedIds);
    const limit = Math.max(1, Number(newlyRegisteredLayout.itemCount) || 8);
    const visibleAll = liveCompanies.filter(c => c && !hiddenSet.has(c.id));
    const byId = new Map(visibleAll.map(c => [c.id, c]));
    const pinned = pinnedIds.map(id => byId.get(id)).filter(Boolean) as typeof visibleAll;
    const rest = visibleAll.filter(c => {
      if (pinnedSet.has(c.id)) return false;
      const isCustom = !mockIds.has(c.id);
      const isFree =
        String(c.tier || '').toUpperCase() === 'FREE' ||
        (Array.isArray(c.certifications) &&
          c.certifications.some(cert => String(cert).toLowerCase().includes('newly registered')));
      return isCustom || isFree;
    });
    return [...pinned, ...rest]
      .slice(0, limit)
      .map(c => securityService.gateCompanyProfile(c, currentUser));
  }, [
    liveCompanies,
    currentUser,
    displayConfig.hiddenSupplierIds,
    displayConfig.pinnedSupplierIds,
    newlyRegisteredLayout.itemCount
  ]);

  // Deduplicate featuredProducts by resolved primary image URL on the first pass so two adjacent cards never repeat the same photo
  const deduplicateProductsByImage = React.useCallback((list: Product[], limit: number): Product[] => {
    const seenImg = new Set<string>();
    const uniqueImgList: Product[] = [];
    const deferredDuplicates: Product[] = [];
    for (const p of list) {
      if (!p) continue;
      const resolved = productImageManagerService
        .resolveImageSrc({
          src: p.images?.[0],
          productId: p.id,
          productTitle: p.title,
          category: p.category,
          imageIndex: 0
        })
        .split('?')[0]
        .trim();
      if (resolved && !seenImg.has(resolved)) {
        seenImg.add(resolved);
        uniqueImgList.push(p);
      } else {
        deferredDuplicates.push(p);
      }
      if (uniqueImgList.length >= limit) break;
    }
    return [...uniqueImgList, ...deferredDuplicates].slice(0, limit);
  }, []);

  const featuredProducts = React.useMemo(() => {
    const prodLimit = Math.max(1, featuredProductsLayout.itemCount || 12);
    const hasLiveProducts = Boolean(products && products.length > 0);
    const source = hasLiveProducts ? products : MOCK_PRODUCTS;
    const synced = productImageManagerService.sortProductsLatestUploadedFirst(
      productImageManagerService.applyOverridesToProductList(source)
    );
    const hiddenSet = new Set(displayConfig.hiddenProductIds || []);
    const visibleSynced = synced.filter(p => p && !hiddenSet.has(p.id));
    const filtered = selectedCategory
      ? visibleSynced.filter(
          p => p && (p.category || '').toLowerCase().includes(selectedCategory.toLowerCase())
        )
      : visibleSynced;
    const pool = filtered.length > 0 ? filtered : visibleSynced;
    const topRatedPool = sortTopRatedProducts(pool);

    const pinnedIds = displayConfig.pinnedProductIds || [];
    const mode = displayConfig.featuredProductsMode || 'PINNED_FIRST';
    if (!selectedCategory && mode !== 'AUTO_LATEST' && pinnedIds.length > 0) {
      const byId = new Map(topRatedPool.map(p => [p.id, p]));
      const pinned = pinnedIds.map(id => byId.get(id)).filter(Boolean) as Product[];
      if (mode === 'PINNED_ONLY' && pinned.length > 0) {
        return deduplicateProductsByImage(pinned, prodLimit);
      }
      const pinnedSet = new Set(pinned.map(p => p.id));
      const rest = topRatedPool.filter(p => !pinnedSet.has(p.id));
      return deduplicateProductsByImage([...pinned, ...rest], prodLimit);
    }
    return deduplicateProductsByImage(topRatedPool, prodLimit);
  }, [
    products,
    selectedCategory,
    imageSyncVersion,
    displayConfig.pinnedProductIds,
    displayConfig.hiddenProductIds,
    displayConfig.featuredProductsMode,
    featuredProductsLayout.itemCount,
    deduplicateProductsByImage
  ]);

  const displayedCompanies = React.useMemo(() => {
    const supplierLimit = Math.max(1, verifiedSuppliersLayout.itemCount || 6);
    const hiddenSet = new Set(displayConfig.hiddenSupplierIds || []);
    const visible = liveCompanies.filter(c => c && !hiddenSet.has(c.id));
    const pinnedIds = displayConfig.pinnedSupplierIds || [];
    let ordered = visible;
    if (pinnedIds.length > 0) {
      const byId = new Map(visible.map(c => [c.id, c]));
      const pinned = pinnedIds.map(id => byId.get(id)).filter(Boolean) as typeof visible;
      const pinnedSet = new Set(pinned.map(c => c.id));
      ordered = [...pinned, ...visible.filter(c => !pinnedSet.has(c.id))];
    }
    return (showAllSuppliers ? ordered : ordered.slice(0, supplierLimit)).map(c =>
      securityService.gateCompanyProfile(c, currentUser)
    );
  }, [
    liveCompanies,
    currentUser,
    showAllSuppliers,
    displayConfig.pinnedSupplierIds,
    displayConfig.hiddenSupplierIds,
    verifiedSuppliersLayout.itemCount
  ]);

  const curr =
    (CURRENCY_RATES || []).find(c => c && c.code === selectedCurrency) ||
    CURRENCY_RATES?.[0] || { code: 'USD', symbol: '$', rateToUSD: 1 };

  const formatPrice = (usd: number) => {
    const safeUsd = Number(usd);
    const converted = (Number.isFinite(safeUsd) ? safeUsd : 0) * (curr?.rateToUSD || 1);
    return `${curr?.symbol || '$'}${converted.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;
  };

  const handleHeroSearch = (
    query: string,
    category: string,
    targetMode?: 'PRODUCTS' | 'RFQS' | 'SUPPLIERS'
  ) => {
    if (category) {
      setSelectedCategory(category);
    }
    if (targetMode === 'SUPPLIERS' && onNavigateToSuppliers) {
      onNavigateToSuppliers(query);
    } else if (targetMode === 'RFQS' && onNavigateToRfqs) {
      onNavigateToRfqs(query);
    } else if (onNavigateToCategory) {
      onNavigateToCategory(category || 'ALL', query);
    }
  };

  const handleSelectCategoryFromMenu = (catName: string) => {
    setSelectedCategory(catName || null);
    if (catName) {
      const catalogEl = document.getElementById('featured-products-section');
      if (catalogEl) {
        catalogEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  return (
    <div id="tradewheel-homepage-root" className="flex flex-col gap-6 sm:gap-8 pb-20 md:pb-4">
      {/* 1. TRADEWHEEL-STYLE 3-COLUMN PORTAL HERO & OMNIBAR */}
      {sectionVisibility.hero !== false && (
        <div style={{ order: getSectionOrderIndex('hero') }}>
          {renderLiveEditSectionBar('hero', '3-Column Portal Hero & Omnibar')}
          <HeroSection
            onSearch={handleHeroSearch}
            onOpenCreateRfq={onOpenCreateRfq}
            onOpenLiveTool={onOpenLiveTool}
            products={products}
            rfqs={rawRfqsSource}
            selectedCurrency={selectedCurrency}
            onSelectProduct={onSelectProduct}
            onOpenStorefront={onOpenStorefront}
            onNavigate={onNavigate}
            onSelectRfq={onSelectRfq}
            onOpenRegisterFree={onOpenRegisterFree}
          />
        </div>
      )}

      {/* 1.5 ADMIN-PUBLISHED STOREFRONT BANNERS & ANNOUNCEMENTS */}
      {sectionVisibility.announcementBanner && (
        <div style={{ order: getSectionOrderIndex('announcementBanner') }}>
          {renderLiveEditSectionBar('announcementBanner', 'Storefront Announcement Banner')}
          <PlatformAnnouncementBanner variant="hero-banner" onNavigate={onNavigate} />
        </div>
      )}

      {/* 2. TRADEWHEEL-STYLE LATEST BUY OFFERS — DOUBLE COLUMN & SMOOTH SLIDING SO ALL FITS ON SCREEN */}
      {sectionVisibility.recentRfqs && (
      <div style={{ order: getSectionOrderIndex('recentRfqs') }}>
      {renderLiveEditSectionBar('recentRfqs', 'Latest Buy Offers (RFQs)', 'recentRfqs')}
      <section
        id="recent-rfqs-section"
        className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-3.5 shadow-2xs"
        onMouseEnter={() => setRfqSlidePaused(true)}
        onMouseLeave={() => setRfqSlidePaused(false)}
        onTouchStart={() => setRfqSlidePaused(true)}
        onTouchEnd={() => setRfqSlidePaused(false)}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200">
          <div>
            <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#EA580C]">
              Live Global Demand · Verified Importer Inquiries
            </div>
            <h2 className="text-base sm:text-xl font-black text-[#0F294D] mt-0.5 flex items-center gap-2 flex-wrap">
              <span>Latest Buy Offers</span>
              <button
                type="button"
                onClick={() => onNavigate('BUY_LEADS')}
                className="text-xs sm:text-sm font-bold text-[#EA580C] hover:underline cursor-pointer"
              >
                (Show All)
              </button>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenCreateRfq}
              className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white font-bold text-[11px] sm:text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <PlusCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Post Buy Offer</span>
            </button>
          </div>
        </div>

        {displayedRfqs && displayedRfqs.length > 0 ? (
          <div className="space-y-3">
            {rfqViewMode === 'slide' ? (
              <div className="space-y-2.5">
                {/* Smooth Horizontal Auto-Sliding 2-Column Track (10 RFQs per screen-fitted slide) */}
                <div className="overflow-hidden rounded-xl">
                  <div
                    className="flex transition-transform duration-500 ease-out will-change-transform"
                    style={{ transform: `translateX(-${rfqSlideIndex * 100}%)` }}
                  >
                    {rfqSlides.map((slideItems, slideIdx) => (
                      <div
                        key={`rfq-slide-${slideIdx}`}
                        className={`w-full shrink-0 grid ${getResponsiveGridColsClass(configuredRfqCols, false, true)} gap-1.5 sm:gap-2.5`}
                      >
                        {slideItems.map((rfq: any) => (
                          <article
                            key={rfq.id}
                            onClick={() => (onSelectRfq ? onSelectRfq(rfq) : onNavigate('BUY_LEADS'))}
                            className="p-2 sm:p-2.5 rounded-lg bg-slate-50/70 hover:bg-blue-50/60 border border-slate-200/80 hover:border-[#0F294D]/40 transition-colors cursor-pointer flex flex-col justify-between gap-1 group min-w-0"
                          >
                            <div className="flex items-start gap-1.5 min-w-0">
                              <CountryFlag country={rfq.buyerCountry} size="xs" flagClassName="shrink-0 mt-0.5" />
                              <h3 className="text-[11px] sm:text-xs font-bold text-slate-800 group-hover:text-[#0F294D] leading-tight line-clamp-2 min-w-0 flex-1">
                                {rfq.productName}
                              </h3>
                            </div>
                            <div className="flex items-center justify-between gap-1 pt-0.5 text-[10px] text-slate-500 min-w-0">
                              <span className="truncate font-medium text-slate-700">
                                {Number(rfq?.targetQuantity || 0).toLocaleString()} {rfq?.quantityUnit || 'Units'} · {rfq.buyerCountry}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-orange-50 group-hover:bg-[#EA580C] text-[#EA580C] group-hover:text-white text-[9px] sm:text-[10px] font-bold transition-colors whitespace-nowrap shrink-0">
                                Quote
                              </span>
                            </div>
                          </article>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Slide Pagination Controls + Read More */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Previous RFQs slide"
                      onClick={() =>
                        setRfqSlideIndex(prev => (prev - 1 + rfqSlides.length) % rfqSlides.length)
                      }
                      className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <div className="flex items-center gap-1 px-1">
                      {rfqSlides.map((_, idx) => (
                        <button
                          key={`rfq-dot-${idx}`}
                          type="button"
                          onClick={() => setRfqSlideIndex(idx)}
                          aria-label={`Slide ${idx + 1}`}
                          className={`h-2 rounded-full transition-all cursor-pointer ${
                            idx === rfqSlideIndex
                              ? 'w-6 bg-[#0F294D]'
                              : 'w-2 bg-slate-300 hover:bg-slate-400'
                          }`}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      aria-label="Next RFQs slide"
                      onClick={() => setRfqSlideIndex(prev => (prev + 1) % rfqSlides.length)}
                      className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <span className="text-[11px] font-semibold text-slate-500 tabular-nums ml-1">
                      Slide {rfqSlideIndex + 1}/{rfqSlides.length}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Compact Responsive Grid honoring recentRfqsLayout.columns */}
                <div className={`grid ${getResponsiveGridColsClass(configuredRfqCols, false, true)} gap-1.5 sm:gap-2.5`}>
                  {displayedRfqs.map((rfq: any) => (
                    <article
                      key={rfq.id}
                      onClick={() => (onSelectRfq ? onSelectRfq(rfq) : onNavigate('BUY_LEADS'))}
                      className="p-2 sm:p-2.5 rounded-lg bg-slate-50/70 hover:bg-blue-50/60 border border-slate-200/80 hover:border-[#0F294D]/40 transition-colors cursor-pointer flex flex-col justify-between gap-1 group min-w-0"
                    >
                      <div className="flex items-start gap-1.5 min-w-0">
                        <CountryFlag country={rfq.buyerCountry} size="xs" flagClassName="shrink-0 mt-0.5" />
                        <h3 className="text-[11px] sm:text-xs font-bold text-slate-800 group-hover:text-[#0F294D] leading-tight line-clamp-2 min-w-0 flex-1">
                          {rfq.productName}
                        </h3>
                      </div>
                      <div className="flex items-center justify-between gap-1 pt-0.5 text-[10px] text-slate-500 min-w-0">
                        <span className="truncate font-medium text-slate-700">
                          {Number(rfq?.targetQuantity || 0).toLocaleString()} {rfq?.quantityUnit || 'Units'} · {rfq.buyerCountry}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-orange-50 group-hover:bg-[#EA580C] text-[#EA580C] group-hover:text-white text-[9px] sm:text-[10px] font-bold transition-colors whitespace-nowrap shrink-0">
                          Quote
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {/* Tell Us Your Buying Requirement Bottom Strip */}
            <div className="p-3.5 rounded-xl bg-[#0F294D] text-white flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-center sm:text-left">
                <div className="text-xs sm:text-sm font-bold text-white">
                  Cannot find the exact specification? Broadcast a custom Buying Request to 12,500+ factories.
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5 tabular-nums">
                  Showing {displayedRfqs.length} latest buy offers of {activeRfqsPool.length} active international requests
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={onOpenCreateRfq}
                  className="px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Post Buying Request
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('BUY_LEADS')}
                  className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <span>Full RFQ Directory</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-8 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-center space-y-3">
            <div className="text-sm font-bold text-slate-800">No active buying requirements posted yet</div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Post the first request for quotation (RFQ) and start receiving direct quotes from verified global manufacturers.
            </p>
            <button
              type="button"
              onClick={onOpenCreateRfq}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F294D] hover:bg-blue-900 text-white font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Post New RFQ Now</span>
            </button>
          </div>
        )}
      </section>
      </div>
      )}

      {/* 3. FEATURED TOP-RATED PRODUCTS AUTO-SLIDING CAROUSEL */}
      {sectionVisibility.featuredProducts && (
        <div style={{ order: getSectionOrderIndex('featuredProducts') }}>
          {renderLiveEditSectionBar('featuredProducts', 'Latest & Featured Wholesale Products', 'featuredProducts')}
          <FeaturedProductsCarousel
            products={featuredProducts}
            selectedCategory={selectedCategory}
            onClearCategory={() => setSelectedCategory(null)}
            onSelectProduct={onSelectProduct}
            onContactSupplier={onContactSupplier}
            onViewAllProducts={() => onNavigate('PRODUCT_DIRECTORY')}
            formatPrice={formatPrice}
            isLoading={isLoadingProducts}
            layoutMode={featuredProductsLayout.layoutMode || 'CAROUSEL'}
            desktopColumns={featuredProductsLayout.columns}
            rows={featuredProductsLayout.rows}
            autoSlide={featuredProductsLayout.autoSlide !== false}
            autoSlideIntervalMs={featuredProductsLayout.autoSlideIntervalMs || 4500}
            customHeading={displayConfig.sectionStyles?.featuredProducts?.customHeading}
            customEyebrow={displayConfig.sectionStyles?.featuredProducts?.customEyebrow}
            customSubheading={displayConfig.sectionStyles?.featuredProducts?.customSubheading}
            isAdminUser={isAdminUser}
            fixingProductIds={fixingProductIds}
            uploadingProductIds={uploadingProductIds}
            isAdminInspecting={Boolean(inspectingProduct)}
            adminImageNotice={adminImageNotice}
            onDismissAdminNotice={() => setAdminImageNotice(null)}
            onAdminFix={(e, prod, currentUrl) => void handleDirectAdminFix(e, prod, currentUrl)}
            onAdminInspect={handleDirectAdminInspect}
            onAdminUploadClick={handleDirectAdminUploadClick}
            quickUploadInputRef={quickUploadInputRef}
            onQuickCardFileChange={e => void handleQuickCardFileChange(e)}
          />

          {isAdminUser && inspectingProduct && (
            <AdminQuickImageInspectorModal
              product={inspectingProduct.product}
              currentImageUrl={inspectingProduct.imageUrl}
              onClose={() => setInspectingProduct(null)}
              onImageUpdated={(_productId, newUrl) => {
                setImageSyncVersion(v => v + 1);
                setAdminImageNotice({
                  type: 'success',
                  text: `Updated image for "${inspectingProduct.product.title}" (${newUrl}).`
                });
              }}
            />
          )}
        </div>
      )}

      {/* 3.2 AUTO-SLIDING COMPANY ADVERTISEMENTS SHOWCASE */}
      {sectionVisibility.companyAds !== false && (
        <div style={{ order: getSectionOrderIndex('companyAds') }}>
          {renderLiveEditSectionBar('companyAds', 'Auto-Sliding Company Advertisements')}
          <SlidingCompanyAdsSection
            onOpenStorefront={onOpenStorefront}
            onOpenCreateRfq={onOpenCreateRfq}
            onNavigate={onNavigate}
          />
        </div>
      )}

      {/* 3.4 CONTINUOUSLY GLIDING GLOBAL TRADE EVENTS & EXPOS */}
      {sectionVisibility.tradeEvents !== false && (
        <div style={{ order: getSectionOrderIndex('tradeEvents') }}>
          {renderLiveEditSectionBar('tradeEvents', 'Global Trade Events & Expos')}
          <GlidingTradeEventsSection
            onNavigate={onNavigate}
            onOpenCreateRfq={onOpenCreateRfq}
          />
        </div>
      )}

      {/* 3.5 TRADEWHEEL-STYLE INDUSTRY SECTOR SHOWCASES (FEATURED SUPPLIERS + FEATURED PRODUCTS WITH G / GA / VIP BADGES & ZERO DUPLICATE IMAGES) */}
      {sectionVisibility.sectorShowcases !== false && (
      <div style={{ order: getSectionOrderIndex('sectorShowcases') }}>
      {renderLiveEditSectionBar('sectorShowcases', 'Industry Sector Showcases (6 Sectors)', 'sectorShowcases')}
      <section className="space-y-6">
        {(() => {
          const allCatalog = productImageManagerService.applyOverridesToProductList(
            products && products.length > 0 ? products : MOCK_PRODUCTS
          );
          const allSuppliersPool =
            liveCompanies && liveCompanies.length > 0 ? liveCompanies : MOCK_COMPANIES;

          // Seed used product IDs and image URLs with top visible featuredProducts so Sector Showcases never repeat the same photo as Latest Products
          const usedSectorProductIds = new Set<string>();
          const usedSectorImageUrls = new Set<string>();
          for (const fp of featuredProducts.slice(0, 6)) {
            if (!fp) continue;
            usedSectorProductIds.add(fp.id);
            const fpImg = productImageManagerService
              .resolveImageSrc({
                src: fp.images?.[0],
                productId: fp.id,
                productTitle: fp.title,
                category: fp.category,
                imageIndex: 0
              })
              .split('?')[0]
              .trim();
            if (fpImg) usedSectorImageUrls.add(fpImg);
          }

          const usedSectorSupplierIds = new Set<string>();
          const usedSectorSupplierImages = new Set<string>();
          const sectorCols = Math.max(1, Math.min(6, Number(sectorShowcasesLayout.columns) || 4));
          const defaultProductsPerSector = Math.max(
            0,
            Math.min(
              24,
              Number(sectorShowcasesLayout.itemCount) ||
                sectorCols * Math.max(1, Number(sectorShowcasesLayout.rows) || 1) ||
                4
            )
          );
          const sectorGridClass = getResponsiveGridColsClass(sectorCols, false, true);

          const sectorDefinitions = DEFAULT_SECTOR_SHOWCASES;

          const globalHiddenProdSet = new Set(displayConfig.hiddenProductIds || []);
          const globalHiddenSuppSet = new Set(displayConfig.hiddenSupplierIds || []);
          const sectorConfigsMap = displayConfig.sectorShowcasesConfig || {};

          return sectorDefinitions.map((sector, sectorIdx) => {
            const sectorCfg = sectorConfigsMap[sector.id] || {};
            const sectorPinnedProdIds = Array.isArray(sectorCfg.pinnedProductIds) ? sectorCfg.pinnedProductIds : [];
            const sectorHiddenProdSet = new Set([
              ...globalHiddenProdSet,
              ...(Array.isArray(sectorCfg.hiddenProductIds) ? sectorCfg.hiddenProductIds : [])
            ]);
            const sectorPinnedSuppIds = Array.isArray(sectorCfg.pinnedSupplierIds) ? sectorCfg.pinnedSupplierIds : [];
            const sectorHiddenSuppSet = new Set([
              ...globalHiddenSuppSet,
              ...(Array.isArray(sectorCfg.hiddenSupplierIds) ? sectorCfg.hiddenSupplierIds : [])
            ]);

            const targetProductSlots =
              typeof sectorCfg.productCount === 'number'
                ? Math.max(0, Math.min(24, sectorCfg.productCount))
                : defaultProductsPerSector;
            const targetSupplierSlots =
              typeof sectorCfg.supplierCount === 'number'
                ? Math.max(0, Math.min(12, sectorCfg.supplierCount))
                : Math.max(2, Math.min(12, sectorPinnedSuppIds.length || 2));

            // 1. Pick distinct products for this sector (respecting per-sector pinned, hidden, and count)
            const sectorProducts: Product[] = [];
            const resolveProdImg = (p: Product) =>
              productImageManagerService
                .resolveImageSrc({
                  src: p.images?.[0],
                  productId: p.id,
                  productTitle: p.title,
                  category: p.category,
                  imageIndex: 0
                })
                .split('?')[0]
                .trim();

            const prodById = new Map(allCatalog.filter(Boolean).map(p => [p.id, p]));
            if (targetProductSlots > 0) {
              for (const pinnedPid of sectorPinnedProdIds) {
                const p = prodById.get(pinnedPid);
                if (!p || sectorHiddenProdSet.has(p.id) || sectorProducts.some(x => x.id === p.id)) continue;
                const img = resolveProdImg(p);
                usedSectorProductIds.add(p.id);
                if (img) usedSectorImageUrls.add(img);
                sectorProducts.push(p);
                if (sectorProducts.length >= targetProductSlots) break;
              }
            }

            if (sectorProducts.length < targetProductSlots) {
              for (const p of allCatalog) {
                if (!p || usedSectorProductIds.has(p.id) || sectorHiddenProdSet.has(p.id)) continue;
                const hay = `${p.title || ''} ${p.category || ''} ${p.subCategory || ''}`.toLowerCase();
                if (!sector.keywords.some(kw => hay.includes(kw))) continue;
                const img = resolveProdImg(p);
                if (img && usedSectorImageUrls.has(img)) continue;
                usedSectorProductIds.add(p.id);
                if (img) usedSectorImageUrls.add(img);
                sectorProducts.push(p);
                if (sectorProducts.length >= targetProductSlots) break;
              }
            }

            // Second pass if sector needed more cards: allow any unused product with an unused image URL
            if (sectorProducts.length < targetProductSlots) {
              for (const p of allCatalog) {
                if (!p || usedSectorProductIds.has(p.id) || sectorHiddenProdSet.has(p.id)) continue;
                const img = resolveProdImg(p);
                if (img && usedSectorImageUrls.has(img)) continue;
                usedSectorProductIds.add(p.id);
                if (img) usedSectorImageUrls.add(img);
                sectorProducts.push(p);
                if (sectorProducts.length >= targetProductSlots) break;
              }
            }

            // 2. Pick distinct suppliers for this sector (respecting per-sector pinned, hidden, and count)
            const sectorSuppliers: typeof allSuppliersPool = [];
            const suppById = new Map(allSuppliersPool.filter(Boolean).map(s => [s.id, s]));

            if (targetSupplierSlots > 0) {
              for (const pinnedSid of sectorPinnedSuppIds) {
                const supp = suppById.get(pinnedSid);
                if (!supp || sectorHiddenSuppSet.has(supp.id) || sectorSuppliers.some(s => s.id === supp.id)) continue;
                usedSectorSupplierIds.add(supp.id);
                sectorSuppliers.push(securityService.gateCompanyProfile(supp, currentUser));
                if (sectorSuppliers.length >= targetSupplierSlots) break;
              }
            }

            if (sectorSuppliers.length < targetSupplierSlots) {
              for (const supp of allSuppliersPool) {
                if (!supp || usedSectorSupplierIds.has(supp.id) || sectorHiddenSuppSet.has(supp.id)) continue;
                const hay = `${supp.companyName || ''} ${supp.businessType || ''} ${supp.description || ''}`.toLowerCase();
                if (sector.keywords.some(kw => hay.includes(kw))) {
                  usedSectorSupplierIds.add(supp.id);
                  sectorSuppliers.push(securityService.gateCompanyProfile(supp, currentUser));
                  if (sectorSuppliers.length >= targetSupplierSlots) break;
                }
              }
            }
            if (sectorSuppliers.length < targetSupplierSlots) {
              const startOffset = (sectorIdx * 2) % Math.max(1, allSuppliersPool.length);
              for (let i = 0; i < allSuppliersPool.length && sectorSuppliers.length < targetSupplierSlots; i++) {
                const candidate = allSuppliersPool[(startOffset + i) % allSuppliersPool.length];
                if (candidate && !usedSectorSupplierIds.has(candidate.id) && !sectorHiddenSuppSet.has(candidate.id)) {
                  usedSectorSupplierIds.add(candidate.id);
                  sectorSuppliers.push(securityService.gateCompanyProfile(candidate, currentUser));
                }
              }
            }

            const isSupplierPickerOpen =
              isLiveEditMode &&
              activeSectorPicker?.sectorId === sector.id &&
              activeSectorPicker?.mode === 'SUPPLIERS';
            const isProductPickerOpen =
              isLiveEditMode &&
              activeSectorPicker?.sectorId === sector.id &&
              activeSectorPicker?.mode === 'PRODUCTS';

            const renderSectorInlinePicker = (mode: 'SUPPLIERS' | 'PRODUCTS') => {
              const q = sectorPickerQuery.trim().toLowerCase();
              const pinnedList = mode === 'SUPPLIERS' ? sectorPinnedSuppIds : sectorPinnedProdIds;
              const hiddenList = mode === 'SUPPLIERS'
                ? (Array.isArray(sectorCfg.hiddenSupplierIds) ? sectorCfg.hiddenSupplierIds : [])
                : (Array.isArray(sectorCfg.hiddenProductIds) ? sectorCfg.hiddenProductIds : []);

              const pool =
                mode === 'SUPPLIERS'
                  ? allSuppliersPool.filter(Boolean).map(c => ({
                      id: c.id,
                      title: c.companyName,
                      subtitle: `${c.country || 'Global'} · ${c.tier || 'Member'}`
                    }))
                  : allCatalog.filter(Boolean).map(p => ({
                      id: p.id,
                      title: p.title,
                      subtitle: `${p.category || 'Wholesale'} · ${p.supplierName || p.supplierCountry || ''}`
                    }));

              const filteredList = (q
                ? pool.filter(
                    item =>
                      item.title.toLowerCase().includes(q) ||
                      item.subtitle.toLowerCase().includes(q) ||
                      item.id.toLowerCase().includes(q)
                  )
                : pool
              ).slice(0, 35);

              return (
                <div className="p-3 rounded-xl bg-slate-900 text-white border border-amber-400/50 space-y-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={sectorPickerQuery}
                        onChange={e => setSectorPickerQuery(e.target.value)}
                        placeholder={`Search ${mode === 'SUPPLIERS' ? 'suppliers' : 'products'} to add or remove in ${sector.title}...`}
                        className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-slate-800 border border-slate-600 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
                      />
                      {sectorPickerQuery && (
                        <button
                          type="button"
                          onClick={() => setSectorPickerQuery('')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                          aria-label="Clear search"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-300 tabular-nums">
                      {pinnedList.length} Added · {hiddenList.length} Removed
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveSectorPicker(null)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <X className="w-3 h-3" />
                      <span>Close</span>
                    </button>
                  </div>
                  <div className="max-h-52 overflow-y-auto divide-y divide-slate-800 rounded-lg border border-slate-700 bg-slate-950/70">
                    {filteredList.length === 0 ? (
                      <div className="p-3 text-center text-slate-400">No matching items found.</div>
                    ) : (
                      filteredList.map(item => {
                        const isPinned = pinnedList.includes(item.id);
                        const isHidden = hiddenList.includes(item.id);
                        return (
                          <div
                            key={item.id}
                            className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-slate-800/70"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="font-bold text-white truncate">{item.title}</div>
                              <div className="text-[10px] text-slate-400 truncate">
                                {item.subtitle} · ID: {item.id}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleUpdateSectorShowcaseItem(sector.id, mode, 'PIN', item.id)}
                                className={`px-2 py-1 rounded font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                  isPinned
                                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                                    : 'bg-slate-800 text-slate-200 hover:bg-blue-600'
                                }`}
                              >
                                {isPinned ? (
                                  <>
                                    <PinOff className="w-3 h-3" />
                                    <span>Added</span>
                                  </>
                                ) : (
                                  <>
                                    <Pin className="w-3 h-3" />
                                    <span>Add Here</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateSectorShowcaseItem(sector.id, mode, 'HIDE', item.id)}
                                className={`px-2 py-1 rounded font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                  isHidden
                                    ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                                    : 'bg-rose-900/80 text-rose-200 hover:bg-rose-700'
                                }`}
                              >
                                {isHidden ? (
                                  <>
                                    <Eye className="w-3 h-3" />
                                    <span>Restore</span>
                                  </>
                                ) : (
                                  <>
                                    <EyeOff className="w-3 h-3" />
                                    <span>Remove</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            };

            return (
              <div
                key={sector.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xs"
              >
                {/* Sector Title Header */}
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#EA580C]/10 border border-[#EA580C]/30 text-[#EA580C] flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <h3 className="text-base sm:text-lg font-black text-[#0F294D] tracking-tight truncate">
                      {sector.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (onNavigateToCategory) {
                        onNavigateToCategory('ALL', sector.keywords[0]);
                      } else {
                        onNavigate('PRODUCT_DIRECTORY');
                      }
                    }}
                    className="text-xs font-bold text-[#EA580C] hover:underline flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <span>View All</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Featured Suppliers Row (Sector-Matched & Deduplicated Product-of-Supply Thumbnails) */}
                {(sectorSuppliers.length > 0 || isLiveEditMode) && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-700">Featured Suppliers</div>
                    {isLiveEditMode && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <div className="inline-flex items-center gap-1 bg-slate-900 text-white px-2 py-1 rounded-lg border border-slate-700 text-[11px] font-bold">
                          <span className="text-slate-300">Show:</span>
                          <button
                            type="button"
                            disabled={targetSupplierSlots <= 0}
                            onClick={() => handleUpdateSectorDisplayCount(sector.id, 'SUPPLIERS', targetSupplierSlots - 1)}
                            className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                            title="Decrease suppliers displayed"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="min-w-[1.25rem] text-center text-amber-300 tabular-nums">
                            {targetSupplierSlots}
                          </span>
                          <button
                            type="button"
                            disabled={targetSupplierSlots >= 12}
                            onClick={() => handleUpdateSectorDisplayCount(sector.id, 'SUPPLIERS', targetSupplierSlots + 1)}
                            className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                            title="Increase suppliers displayed"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (isSupplierPickerOpen) {
                              setActiveSectorPicker(null);
                            } else {
                              setActiveSectorPicker({ sectorId: sector.id, mode: 'SUPPLIERS' });
                              setSectorPickerQuery('');
                            }
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer border ${
                            isSupplierPickerOpen
                              ? 'bg-amber-400 text-slate-950 border-amber-300'
                              : 'bg-blue-600 hover:bg-blue-500 text-white border-blue-500'
                          }`}
                        >
                          <Search className="w-3 h-3" />
                          <span>Add / Remove Suppliers</span>
                        </button>
                      </div>
                    )}
                  </div>
                  {isSupplierPickerOpen && renderSectorInlinePicker('SUPPLIERS')}
                  {sectorSuppliers.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {sectorSuppliers.map((supp, sIdx) => {
                      const suppMedia = resolveSupplierProductMedia(
                        supp,
                        allCatalog,
                        usedSectorSupplierImages
                      );
                      return (
                        <div key={`${sector.id}-supp-${supp.id || sIdx}`} className="relative group/supp">
                          <button
                            type="button"
                            onClick={() => onOpenStorefront(supp.id)}
                            className="w-full p-3 rounded-xl bg-[#F8FAFC] hover:bg-blue-50/50 border border-slate-200 hover:border-[#0F294D] transition-all cursor-pointer flex items-center gap-3 text-left group"
                          >
                            <SafeImage
                              src={suppMedia.productOfSupplyImage}
                              fallbackSrc={suppMedia.productOfSupplyImage}
                              alt={`${supp.companyName} — ${suppMedia.productOfSupplyTitle}`}
                              supplierName={supp.companyName}
                              productId={suppMedia.productOfSupplyId}
                              productTitle={suppMedia.productOfSupplyTitle}
                              category={suppMedia.productOfSupplyCategory}
                              type="product"
                              isThumbnail={true}
                              className="w-10 h-10 rounded-lg border border-slate-200 bg-slate-100 shrink-0 shadow-2xs"
                              imgClassName="group-hover:scale-105 transition-transform duration-300"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-slate-900 group-hover:text-[#0F294D] truncate">
                                {supp.companyName}
                              </div>
                              <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5 truncate">
                                <CountryFlag country={supp.country} size="xs" />
                                <span className="truncate">{supp.country}</span>
                              </div>
                            </div>
                          </button>
                          {isLiveEditMode && (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                handleUpdateSectorShowcaseItem(sector.id, 'SUPPLIERS', 'HIDE', supp.id);
                              }}
                              title={`Remove ${supp.companyName} from ${sector.title}`}
                              className="absolute -top-2 -right-2 z-20 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-md cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  ) : isLiveEditMode ? (
                    <div className="px-3 py-2 rounded-lg bg-slate-50 border border-dashed border-slate-300 text-[11px] text-slate-500">
                      Featured Suppliers display is set to 0 for {sector.title}. Click + above to show suppliers again.
                    </div>
                  ) : null}
                </div>
                )}

                {/* Featured Products Grid with Top-Right Tier Corner Badges (G / GA / VIP) */}
                {(sectorProducts.length > 0 || isLiveEditMode) && (
                <div className="space-y-2 pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-700">Featured Products</div>
                    {isLiveEditMode && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <div className="inline-flex items-center gap-1 bg-slate-900 text-white px-2 py-1 rounded-lg border border-slate-700 text-[11px] font-bold">
                          <span className="text-slate-300">Show:</span>
                          <button
                            type="button"
                            disabled={targetProductSlots <= 0}
                            onClick={() => handleUpdateSectorDisplayCount(sector.id, 'PRODUCTS', targetProductSlots - 1)}
                            className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                            title="Decrease products displayed"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="min-w-[1.25rem] text-center text-emerald-300 tabular-nums">
                            {targetProductSlots}
                          </span>
                          <button
                            type="button"
                            disabled={targetProductSlots >= 24}
                            onClick={() => handleUpdateSectorDisplayCount(sector.id, 'PRODUCTS', targetProductSlots + 1)}
                            className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                            title="Increase products displayed"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (isProductPickerOpen) {
                              setActiveSectorPicker(null);
                            } else {
                              setActiveSectorPicker({ sectorId: sector.id, mode: 'PRODUCTS' });
                              setSectorPickerQuery('');
                            }
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer border ${
                            isProductPickerOpen
                              ? 'bg-amber-400 text-slate-950 border-amber-300'
                              : 'bg-blue-600 hover:bg-blue-500 text-white border-blue-500'
                          }`}
                        >
                          <Search className="w-3 h-3" />
                          <span>Add / Remove Products</span>
                        </button>
                      </div>
                    )}
                  </div>
                  {isProductPickerOpen && renderSectorInlinePicker('PRODUCTS')}
                  {sectorProducts.length > 0 ? (
                  <div className={`grid ${sectorGridClass} gap-3.5`}>
                    {sectorProducts.map((prod, pIdx) => {
                      const imgUrl = prod.images && prod.images[0] ? prod.images[0] : '';
                      const badgeLabel =
                        prod.supplierTier === 'VIP'
                          ? 'VIP'
                          : prod.supplierTier === 'PLATINUM' || pIdx % 2 === 1
                          ? 'GA'
                          : 'G';
                      return (
                        <article
                          key={`${sector.id}-prod-${prod.id || pIdx}`}
                          onClick={() => onSelectProduct(prod)}
                          className="relative bg-white rounded-xl border border-slate-200 hover:border-[#0F294D] hover:shadow-md transition-all cursor-pointer flex flex-col justify-between overflow-hidden group"
                        >
                          {isLiveEditMode && (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                handleUpdateSectorShowcaseItem(sector.id, 'PRODUCTS', 'HIDE', prod.id);
                              }}
                              title={`Remove ${prod.title} from ${sector.title}`}
                              className="absolute top-2 left-2 z-20 w-6 h-6 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-md cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <div className="relative aspect-square bg-slate-50 border-b border-slate-100 overflow-hidden">
                            <SafeImage
                              src={imgUrl}
                              alt={prod.title}
                              productId={prod.id}
                              productTitle={prod.title}
                              category={prod.category}
                              type="product"
                              isThumbnail={true}
                              loading="eager"
                              decoding="async"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            <div
                              className={`absolute top-2 right-2 z-10 px-1.5 py-0.5 rounded text-[10px] font-black tracking-tight shadow-2xs border ${
                                badgeLabel === 'VIP'
                                  ? 'bg-[#0F294D] text-amber-300 border-amber-400/50'
                                  : badgeLabel === 'GA'
                                  ? 'bg-[#EA580C] text-white border-orange-300/50'
                                  : 'bg-amber-400 text-slate-950 border-amber-500/60'
                              }`}
                            >
                              {badgeLabel}
                            </div>
                          </div>
                          <div className="p-3">
                            <h4 className="text-xs font-bold text-slate-800 group-hover:text-[#0F294D] line-clamp-2 leading-snug min-h-[2rem]">
                              {prod.title}
                            </h4>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                  ) : isLiveEditMode ? (
                    <div className="px-3 py-2 rounded-lg bg-slate-50 border border-dashed border-slate-300 text-[11px] text-slate-500">
                      Featured Products display is set to 0 for {sector.title}. Click + above to show products again.
                    </div>
                  ) : null}
                </div>
                )}
              </div>
            );
          });
        })()}
      </section>
      </div>
      )}

      {/* 3.8 TRADEWHEEL-STYLE INLINE "LET THE RIGHT SUPPLIER FIND YOU WITH RFQ" CARD */}
      {sectionVisibility.inlineRfqForm !== false && (
      <div style={{ order: getSectionOrderIndex('inlineRfqForm') }}>
      {renderLiveEditSectionBar('inlineRfqForm', 'Inline RFQ Requirement Form')}
      <section className="bg-white border-2 border-[#0F294D]/15 rounded-2xl p-5 sm:p-7 shadow-xs">
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="text-center sm:text-left">
            <h2 className="text-lg sm:text-xl font-black tracking-tight uppercase">
              <span className="text-[#EA580C]">LET THE RIGHT SUPPLIER</span>{' '}
              <span className="text-[#0F294D]">FIND YOU WITH RFQ</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Submit your buying requirement once and receive direct price quotes from verified global suppliers.
            </p>
          </div>

          <form
            onSubmit={e => {
              e.preventDefault();
              onOpenCreateRfq();
            }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <input
              type="text"
              placeholder="Full Name"
              defaultValue={currentUser?.name || ''}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0F294D] text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            <input
              type="email"
              placeholder="Email"
              defaultValue={currentUser?.email || ''}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0F294D] text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            <input
              type="tel"
              placeholder="Phone Number"
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0F294D] text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            <input
              type="text"
              placeholder="Quantity (e.g. 500 Units / 20 MT)"
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0F294D] text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            <input
              type="text"
              placeholder="What are you looking for?"
              className="sm:col-span-2 w-full px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0F294D] text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            <div className="sm:col-span-2 flex justify-center sm:justify-start pt-1">
              <button
                type="submit"
                className="px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm transition-colors cursor-pointer shadow-xs"
              >
                Post RFQ
              </button>
            </div>
          </form>
        </div>
      </section>
      </div>
      )}

      {/* 4. VERIFIED B2B INDUSTRIES & CATEGORY SHOWCASE */}
      {sectionVisibility.categoryShowcase && (
      <div style={{ order: getSectionOrderIndex('categoryShowcase') }}>
      {renderLiveEditSectionBar('categoryShowcase', 'Verified B2B Industries & Category Showcase')}
      <CategoryMegaMenu
        selectedCategory={selectedCategory}
        onSelectCategory={handleSelectCategoryFromMenu}
        onNavigateToCategory={
          onNavigateToCategory ||
          (cat => {
            setSelectedCategory(cat);
            onNavigate('PRODUCT_DIRECTORY');
          })
        }
        onNavigateToSuppliers={onNavigateToSuppliers || (() => onNavigate('SUPPLIERS_DIRECTORY'))}
        onNavigateToRfqs={onNavigateToRfqs || (() => onNavigate('BUY_LEADS'))}
        onNavigate={onNavigate}
        onOpenCreateRfq={onOpenCreateRfq}
      />
      </div>
      )}

      {/* 4.9 NEWLY REGISTERED GLOBAL COMPANIES — INSTANT RECOGNITION & UPGRADE INSPIRATION */}
      {sectionVisibility.newlyRegistered !== false && newlyRegisteredCompanies.length > 0 && (
        <div style={{ order: getSectionOrderIndex('newlyRegistered') }}>
        {renderLiveEditSectionBar('newlyRegistered', 'Latest Registered Companies', 'newlyRegisteredCompanies')}
        <section className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-emerald-700 inline-flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#EA580C]" />
                <span>Live New Member Recognition · Homepage &amp; Country Directory</span>
              </div>
              <h2 className="text-base sm:text-xl font-black text-[#0F294D] mt-0.5">
                Latest Registered Companies
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Newly joined companies appear automatically on the Homepage and their Country Trade Portal. Upgrade to Gold or VIP for verified badge priority.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {onOpenRegisterFree && (
                <button
                  type="button"
                  onClick={onOpenRegisterFree}
                  className="px-3.5 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Register Your Company Free
                </button>
              )}
            </div>
          </div>

          <div className={`grid ${getResponsiveGridColsClass(newlyRegisteredLayout.columns || 4, false, true)} gap-3`}>
            {(() => {
              const usedNewRegImages = new Set<string>();
              return newlyRegisteredCompanies.map((company, idx) => {
                const compMedia = resolveSupplierProductMedia(
                  company,
                  products && products.length > 0 ? products : MOCK_PRODUCTS,
                  usedNewRegImages
                );
                const countryMeta = resolveWorldCountryMeta(company.country || 'global');
                return (
                <article
                  key={`newly-reg-${company.id || idx}`}
                  onClick={() => onOpenStorefront(company.id)}
                  className="bg-[#F8FAFC] hover:bg-white border border-slate-200 hover:border-[#0F294D] rounded-xl p-3 sm:p-3.5 transition-all cursor-pointer flex flex-col justify-between gap-2.5 group"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <SafeImage
                      src={compMedia.productOfSupplyImage}
                      fallbackSrc={compMedia.productOfSupplyImage}
                      alt={`${company.companyName} — ${compMedia.productOfSupplyTitle}`}
                      supplierName={company.companyName}
                      productId={compMedia.productOfSupplyId}
                      productTitle={compMedia.productOfSupplyTitle}
                      category={compMedia.productOfSupplyCategory}
                      type="product"
                      isThumbnail={true}
                      className="w-10 h-10 rounded-lg border border-slate-200 bg-white shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-xs font-extrabold text-slate-900 group-hover:text-[#0F294D] truncate">
                        {company.companyName}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1 mt-1">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold">
                          New
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-200/80 text-[10px]">
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        if (onSelectCountry) {
                          onSelectCountry(countryMeta.id);
                        } else {
                          onNavigate('COUNTRY_HUB');
                        }
                      }}
                      className="inline-flex items-center gap-1 text-slate-600 hover:text-blue-700 font-semibold truncate cursor-pointer"
                      title={`View ${company.country} Country Trade Portal`}
                    >
                      <CountryFlag country={company.country} size="xs" />
                      <span className="truncate">{company.country}</span>
                    </button>
                  </div>
                </article>
                );
              });
            })()}
          </div>
        </section>
        </div>
      )}

      {/* 5. AUDITED GLOBAL MANUFACTURERS & SUPPLIERS SHOWCASE */}
      {sectionVisibility.verifiedSuppliers && (
      <div style={{ order: getSectionOrderIndex('verifiedSuppliers') }}>
      {renderLiveEditSectionBar('verifiedSuppliers', 'Audited Global Manufacturers & Suppliers', 'verifiedSuppliers')}
      <section className="cv-auto bg-[#F8FAFC] text-slate-900 rounded-2xl p-5 sm:p-8 space-y-6 border border-slate-200 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700 inline-flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-[#EA580C]" />
              <span>ISO 9001 · CE · TÜV Verified &amp; Registered Exporters</span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-[#0F294D] mt-0.5">
              {t('auditedSuppliersHeading')}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 max-w-2xl">
              Inspect on-site factory audit credentials, newly registered exporters, production capacity, and verified trade protection coverage.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('SUPPLIERS_DIRECTORY')}
            className="px-4 py-2.5 rounded-lg bg-[#0F294D] hover:bg-blue-900 text-white text-xs font-bold flex items-center gap-2 transition-colors shrink-0 cursor-pointer whitespace-nowrap"
          >
            <span>{t('exploreAllSuppliers')}</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>

        <div className={`grid ${getResponsiveGridColsClass(verifiedSuppliersLayout.columns)} gap-4`}>
          {(() => {
            const usedAuditedSupplierImages = new Set<string>();
            return displayedCompanies.map((company, index) => {
              const compMedia = resolveSupplierProductMedia(
                company,
                products && products.length > 0 ? products : MOCK_PRODUCTS,
                usedAuditedSupplierImages
              );
              const isFreeCompany = String(company.tier || '').toUpperCase() === 'FREE';
              const countryMeta = resolveWorldCountryMeta(company.country || 'global');
              return (
            <article
              key={company.id || index}
              onClick={() => onOpenStorefront(company.id)}
              className="bg-white border border-slate-200 hover:border-[#0F294D] rounded-xl p-5 transition-all cursor-pointer group flex flex-col justify-between shadow-2xs hover:shadow-md"
            >
              <div className="space-y-3">
                <div className="flex items-start gap-3 min-w-0">
                  <SafeImage
                    src={compMedia.productOfSupplyImage}
                    fallbackSrc={compMedia.productOfSupplyImage}
                    alt={`${company.companyName} — ${compMedia.productOfSupplyTitle}`}
                    supplierName={company.companyName}
                    productId={compMedia.productOfSupplyId}
                    productTitle={compMedia.productOfSupplyTitle}
                    category={compMedia.productOfSupplyCategory}
                    type="product"
                    isThumbnail={true}
                    className="w-12 h-12 rounded-xl border border-slate-200 bg-slate-100 shrink-0"
                    imgClassName="group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-sm text-slate-900 group-hover:text-[#0F294D] transition-colors truncate">
                      {company.companyName}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 mt-1">
                      {isFreeCompany ? (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 text-slate-700 font-black uppercase text-[9px] tracking-wide">
                          Free Member
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-300 text-[#0F294D] font-black uppercase text-[9px] tracking-wide">
                          {company.tier}
                        </span>
                      )}
                      <span className="text-slate-300">·</span>
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          if (onSelectCountry) onSelectCountry(countryMeta.id);
                          else onNavigate('COUNTRY_HUB');
                        }}
                        className="inline-flex items-center gap-1 truncate hover:text-blue-700 cursor-pointer"
                      >
                        <CountryFlag country={company.country} size="xs" />
                        <span className="truncate">{tText(company.country)}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                  {company.description}
                </p>

                <div className="grid grid-cols-1 gap-3 pt-3 border-t border-slate-100 text-xs tabular-nums">
                  <div>
                    <div className="text-[10px] text-slate-500">{t('factorySize')}</div>
                    <div className="font-bold text-slate-800">
                      {Number(company?.factorySizeSqM || 0) > 0
                        ? `${Number(company.factorySizeSqM).toLocaleString()} m²`
                        : isFreeCompany
                        ? 'Registered Firm'
                        : 'Trading Desk'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                {isFreeCompany ? (
                  <span className="text-[11px] text-slate-500 truncate pr-2">
                    Registered Supplier Profile
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-500 truncate pr-2">
                    {isUserPaidMember
                      ? company.contactPerson
                        ? `Liaison: ${company.contactPerson}`
                        : 'Direct Factory Contact'
                      : 'Verified Factory Profile'}
                  </span>
                )}
                <span className="text-[#EA580C] font-bold inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
                  <span>{t('viewFactoryAudit')}</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </div>
            </article>
              );
            });
          })()}
        </div>

        <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <span className="text-slate-500 tabular-nums">
            Showing <strong className="text-slate-900">{displayedCompanies.length}</strong> of{' '}
            <strong className="text-slate-900">{liveCompanies.length}</strong> global supplier profiles
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowAllSuppliers(!showAllSuppliers)}
              className="px-4 py-2 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              {showAllSuppliers
                ? `Show Top ${verifiedSuppliersLayout.itemCount} Suppliers`
                : `Show All ${liveCompanies.length} Suppliers`}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('SUPPLIERS_DIRECTORY')}
              className="px-4 py-2 rounded-lg bg-[#0F294D] hover:bg-blue-900 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>{t('fullSupplierDirectory')}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>
      </section>
      </div>
      )}

      {/* 6. PARTNER ONBOARDING BANNER */}
      {sectionVisibility.onboardingBanner && (
      <div style={{ order: getSectionOrderIndex('onboardingBanner') }}>
      {renderLiveEditSectionBar('onboardingBanner', 'Partner Onboarding Banner')}
      <section className="cv-auto bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-2xs">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 max-w-2xl text-center sm:text-left">
            <div className="w-24 h-24 rounded-xl overflow-hidden shrink-0 border border-slate-200 bg-slate-100">
              <EditableImage
                contentKey="homepage.onboardingBannerImage"
                defaultSrc={heroLogisticsBanner}
                alt="Trade Heaven Verified Global Partner Network"
                targetWidth={320}
                className="w-full h-full"
                imgClassName="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Free Registration · Verified Partner Network</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-[#0F294D] leading-tight">
                <EditableText
                  contentKey="homepage.onboardingBannerTitle"
                  defaultText="Ready to Board with Us? Connect with"
                />{' '}
                <span className="text-[#EA580C]">
                  <EditableText
                    contentKey="homepage.onboardingBannerHighlight"
                    defaultText="Audited Factories & Verified Buyers"
                  />
                </span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                <EditableText
                  contentKey="homepage.onboardingBannerDesc"
                  defaultText="Register as an international importer or audited factory to access global buyer RFQs, Trade Assurance protection, and direct wholesale pricing."
                />
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 shrink-0 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => onNavigate('ONBOARD_WITH_US')}
              className="w-full sm:w-auto px-5 py-3 rounded-lg bg-[#0F294D] hover:bg-blue-900 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                <EditableText contentKey="homepage.btnOnboard" defaultText="Onboard / Work With Us" />
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('POST_BUY_REQUIREMENT')}
              className="w-full sm:w-auto px-5 py-3 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>
                <EditableText contentKey="homepage.btnPostRfq" defaultText="Post Free Buy RFQ" />
              </span>
            </button>
          </div>
        </div>
      </section>
      </div>
      )}

      {/* 7. DYNAMIC FAQS ACCORDION */}
      {sectionVisibility.faqSection && (
        <div style={{ order: getSectionOrderIndex('faqSection') }}>
          {renderLiveEditSectionBar('faqSection', 'Dynamic FAQs Accordion')}
          <DynamicFaqSection onOpenContactModal={onOpenCreateRfq} />
        </div>
      )}

      {/* 8. WHY CHOOSE TRADE HEAVEN & DIRECT DESK */}
      {sectionVisibility.whyChooseSection && (
      <div style={{ order: getSectionOrderIndex('whyChooseSection') }}>
      {renderLiveEditSectionBar('whyChooseSection', 'Why Choose Trade Heaven & Direct Desk')}
      <section className="cv-auto bg-white text-slate-900 rounded-2xl p-6 sm:p-9 space-y-7 border border-slate-200 shadow-2xs">
        <div className="max-w-3xl space-y-2">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Trade Assurance &amp; Compliance Standard</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-[#0F294D]">
            Why Enterprise Importers &amp; Factories Choose Trade Heaven
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Reducing cross-border procurement risk with verified supplier KYC checks, pre-shipment inspections, and transparent Incoterms reconciliation.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="p-5 bg-[#F8FAFC] rounded-xl border border-slate-200 space-y-2.5">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-[#0F294D]">Trade Assurance Protection</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Structured payment milestones aligned with verified Bills of Lading (B/L) and third-party SGS pre-shipment inspections.
            </p>
          </div>

          <div className="p-5 bg-[#F8FAFC] rounded-xl border border-slate-200 space-y-2.5">
            <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-200 text-[#0F294D] flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-[#0F294D]">Factory On-Site Audits</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Gold and VIP exporters undergo legal business verification, ISO compliance checks, and production capacity reviews.
            </p>
          </div>

          <div className="p-5 bg-[#F8FAFC] rounded-xl border border-slate-200 space-y-2.5">
            <div className="w-10 h-10 rounded-lg bg-orange-50 border border-orange-200 text-[#EA580C] flex items-center justify-center">
              <Headphones className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-[#0F294D]">Dedicated Trade Specialists</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Procurement specialists support Incoterms 2020 structuring, container freight coordination, and buyer-supplier mediation.
            </p>
          </div>
        </div>

        <div className="p-4 sm:p-5 bg-[#F8FAFC] rounded-xl border border-emerald-200 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#25D366] text-white flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm text-slate-900">
                Need Urgent Sourcing or Factory Matchmaking?
              </div>
              <div className="text-xs text-emerald-700 font-semibold mt-0.5 tabular-nums">
                Connect directly with our senior trade desk on WhatsApp: +91 8532934479
              </div>
            </div>
          </div>

          <a
            href={OFFICIAL_WHATSAPP_DATA.url}
            target="_blank"
            rel="noopener noreferrer"
            className="px-5 py-2.5 rounded-lg bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-xs flex items-center gap-2 transition-colors shrink-0 whitespace-nowrap"
          >
            <span>Chat on WhatsApp</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </section>
      </div>
      )}

      {/* 9. GLOBAL BUYERS & SUPPLIERS BY REGION BAR */}
      {sectionVisibility.regionBar && (
      <div style={{ order: getSectionOrderIndex('regionBar') }}>
      {renderLiveEditSectionBar('regionBar', 'Global Buyers & Suppliers by Region Bar')}
      <SuppliersByRegionBar
        onSelectCountry={(countryId) => {
          if (onSelectCountry) {
            onSelectCountry(countryId);
          } else {
            onNavigate('COUNTRY_HUB');
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onKeywordClick={(keyword) => {
          if (onNavigateToCategory) {
            onNavigateToCategory('ALL', keyword);
          } else {
            onNavigate('PRODUCT_DIRECTORY');
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
      </div>
      )}

      {/* 10. CUSTOM PROMO BLOCKS CREATED VIA DRAG & DROP PAGE BUILDER */}
      {(displayConfig.customBlocks || [])
        .filter(block => block && sectionVisibility[block.id] !== false)
        .map(block => {
          const themeClasses =
            block.surface === 'navy'
              ? 'bg-[#0F294D] text-white border-[#0F294D]'
              : block.surface === 'amber'
              ? 'bg-gradient-to-r from-[#EA580C] to-amber-600 text-white border-orange-500'
              : block.surface === 'slate'
              ? 'bg-slate-900 text-white border-slate-800'
              : 'bg-white text-slate-900 border-slate-200';
          return (
            <div key={block.id} style={{ order: getSectionOrderIndex(block.id) }}>
              {renderLiveEditSectionBar(block.id, `Custom Block: ${block.title}`)}
              <section className={`rounded-2xl p-6 sm:p-8 border shadow-2xs ${themeClasses}`}>
                <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                  <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 max-w-2xl text-center sm:text-left">
                    {block.imageUrl && (
                      <div className="w-24 h-24 rounded-xl overflow-hidden shrink-0 border border-white/20 bg-slate-100">
                        <SafeImage
                          src={block.imageUrl}
                          alt={block.title}
                          type="product"
                          className="w-full h-full"
                          imgClassName="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="space-y-1.5">
                      {(block.eyebrow || block.subtitle) && (
                        <div className="text-[11px] font-bold uppercase tracking-wider opacity-85">
                          {block.eyebrow || block.subtitle}
                        </div>
                      )}
                      <h2 className="text-xl sm:text-2xl font-black leading-tight">{block.title}</h2>
                      {block.body && (
                        <p className="text-xs sm:text-sm opacity-90 leading-relaxed">{block.body}</p>
                      )}
                    </div>
                  </div>
                  {block.ctaLabel && (
                    <button
                      type="button"
                      onClick={() => {
                        if (block.ctaView === 'POST_BUY_REQUIREMENT') onOpenCreateRfq();
                        else if (block.ctaView) onNavigate(block.ctaView as ActiveView);
                        else onNavigate('PRODUCT_DIRECTORY');
                      }}
                      className={`px-5 py-3 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0 ${
                        block.surface === 'white'
                          ? 'bg-[#0F294D] hover:bg-blue-900 text-white'
                          : 'bg-white hover:bg-slate-100 text-slate-900'
                      }`}
                    >
                      <span>{block.ctaLabel}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </section>
            </div>
          );
        })}
    </div>
  );
};
