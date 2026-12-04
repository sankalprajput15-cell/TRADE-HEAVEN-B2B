import React from 'react';
import { Product, Currency, RfqRequirement, ActiveView, AuthUser } from '../../types';
import { getCatalogRfqs } from '../../data/catalogLoader';
import { HeroSection } from './HeroSection';
import { useSiteContent } from '../../context/SiteContentContext';

const TradeWheelHomePageBelowFold = React.lazy(() =>
  import('./TradeWheelHomePageBelowFold').then(m => ({ default: m.TradeWheelHomePageBelowFold }))
);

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

export const TradeWheelHomePage: React.FC<Props> = (props) => {
  const {
    products,
    rfqs = [],
    selectedCurrency,
    onSelectProduct,
    onOpenStorefront,
    onOpenCreateRfq,
    onNavigate,
    onOpenLiveTool,
    onSelectRfq,
    onNavigateToCategory,
    onNavigateToSuppliers,
    onNavigateToRfqs,
    onOpenRegisterFree
  } = props;

  const { siteContent } = useSiteContent();
  const displayCfg = siteContent?.homepageDisplayConfig;
  const heroVisible = displayCfg?.sectionVisibility?.hero !== false;
  const heroOrderIndex = React.useMemo(() => {
    const order = displayCfg?.sectionOrder;
    if (!Array.isArray(order)) return 0;
    const idx = order.indexOf('hero');
    return idx >= 0 ? idx : 0;
  }, [displayCfg?.sectionOrder]);

  // Defer below-the-fold bundle download and mount until after initial paint / first interaction
  // so initial LCP, FCP, and TBT stay near-zero on mobile and desktop
  const [belowFoldReady, setBelowFoldReady] = React.useState<boolean>(false);
  React.useEffect(() => {
    let mounted = true;
    const activate = () => {
      if (!mounted) return;
      setBelowFoldReady(true);
    };
    const onInteract = () => activate();
    window.addEventListener('scroll', onInteract, { passive: true, once: true });
    window.addEventListener('pointerdown', onInteract, { passive: true, once: true });
    window.addEventListener('touchstart', onInteract, { passive: true, once: true });
    window.addEventListener('keydown', onInteract, { passive: true, once: true });
    const timer = window.setTimeout(activate, 3800);
    return () => {
      mounted = false;
      window.clearTimeout(timer);
      window.removeEventListener('scroll', onInteract);
      window.removeEventListener('pointerdown', onInteract);
      window.removeEventListener('touchstart', onInteract);
      window.removeEventListener('keydown', onInteract);
    };
  }, []);

  const rawRfqsSource = React.useMemo(
    () => (rfqs && rfqs.length > 0 ? rfqs : getCatalogRfqs()),
    [rfqs]
  );

  const handleHeroSearch = React.useCallback(
    (query: string, category: string, targetMode?: 'PRODUCTS' | 'RFQS' | 'SUPPLIERS') => {
      if (targetMode === 'SUPPLIERS' && onNavigateToSuppliers) {
        onNavigateToSuppliers(query);
      } else if (targetMode === 'RFQS' && onNavigateToRfqs) {
        onNavigateToRfqs(query);
      } else if (onNavigateToCategory) {
        onNavigateToCategory(category || 'ALL', query);
      }
    },
    [onNavigateToCategory, onNavigateToRfqs, onNavigateToSuppliers]
  );

  return (
    <div id="tradewheel-homepage-root" className="flex flex-col gap-6 sm:gap-8 pb-20 md:pb-4">
      {/* 1. TRADEWHEEL-STYLE 3-COLUMN PORTAL HERO & OMNIBAR (Immediate Above-the-Fold Paint) */}
      {heroVisible && (
        <div style={{ order: heroOrderIndex }}>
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

      {/* Below-the-fold sections lazy-loaded in a separate chunk after initial paint / first scroll */}
      {belowFoldReady && (
        <React.Suspense fallback={null}>
          <TradeWheelHomePageBelowFold {...props} />
        </React.Suspense>
      )}
    </div>
  );
};
