import React from 'react';
import { CATEGORIES_TREE, GLOBAL_B2B_TRADE_METRICS } from '../../data/mockData';
import { useSiteContent } from '../../context/SiteContentContext';
import { useLanguage } from '../../context/LanguageContext';
import { SafeImage } from '../common/SafeImage';
import { ActiveView } from '../../types';
import { DEFAULT_SITE_SECTION_LAYOUTS } from '../../data/defaultSiteContent';
import { mergeHomepageDisplayConfig, getResponsiveGridColsClass } from '../../utils/gridLayoutUtils';
import { 
  Cpu, 
  Radio, 
  FlaskConical, 
  Scissors, 
  Wheat, 
  Stethoscope, 
  Sun, 
  Box, 
  Car,
  ChevronRight,
  Layers,
  ArrowRight,
  Edit3,
  Package,
  Building2,
  FileText,
  ShieldCheck,
  CheckCircle2,
  ArrowUpDown,
  Armchair,
  Heart,
  Wind,
  Home,
  Trees,
  Laptop,
  Zap,
  Wrench,
  Sprout,
  UtensilsCrossed,
  Beef,
  Fish,
  Wine,
  GlassWater,
  Flower2,
  Printer,
  Cog,
  Anchor,
  Shield,
  Pickaxe,
  Fuel,
  Snowflake,
  CircleDot,
  Hammer,
  Plane,
  Coins,
  Music,
  Dumbbell,
  Gem,
  Gift,
  Briefcase,
  Dog,
  Camera,
  Shirt
} from 'lucide-react';

interface Props {
  selectedCategory: string | null;
  onSelectCategory: (catName: string) => void;
  onNavigateToCategory?: (catName: string, subcategory?: string) => void;
  onNavigateToSuppliers?: (sectorName?: string) => void;
  onNavigateToRfqs?: (categoryName?: string) => void;
  onNavigate?: (view: ActiveView) => void;
  onOpenCreateRfq?: () => void;
}

export const CategoryMegaMenu: React.FC<Props> = ({ 
  selectedCategory, 
  onSelectCategory,
  onNavigateToCategory,
  onNavigateToSuppliers,
  onNavigateToRfqs,
  onNavigate,
  onOpenCreateRfq
}) => {
  const { siteContent, isLiveEditMode, openQuickEdit, currentUser, isUserAuthorized } = useSiteContent();
  const { t, tText } = useLanguage();
  const auth = isUserAuthorized(currentUser);
  const isAdmin = auth.isAuthorized;

  const getCategoryIcon = (iconName: string) => {
    switch (iconName) {
      case 'Cpu': return <Cpu className="w-4 h-4 text-blue-600" />;
      case 'Car': return <Car className="w-4 h-4 text-rose-600" />;
      case 'Radio': return <Radio className="w-4 h-4 text-emerald-600" />;
      case 'FlaskConical': return <FlaskConical className="w-4 h-4 text-amber-600" />;
      case 'Scissors': return <Scissors className="w-4 h-4 text-purple-600" />;
      case 'Wheat': return <Wheat className="w-4 h-4 text-yellow-600" />;
      case 'Stethoscope': return <Stethoscope className="w-4 h-4 text-teal-600" />;
      case 'Sun': return <Sun className="w-4 h-4 text-amber-500" />;
      case 'Box': return <Box className="w-4 h-4 text-indigo-600" />;
      case 'Building2': return <Building2 className="w-4 h-4 text-amber-700" />;
      case 'Layers': return <Layers className="w-4 h-4 text-cyan-600" />;
      case 'ArrowUpDown': return <ArrowUpDown className="w-4 h-4 text-sky-600" />;
      case 'Armchair': return <Armchair className="w-4 h-4 text-rose-700" />;
      case 'Heart': return <Heart className="w-4 h-4 text-rose-600" />;
      case 'Wind': return <Wind className="w-4 h-4 text-blue-500" />;
      case 'Home': return <Home className="w-4 h-4 text-teal-700" />;
      case 'Package': return <Package className="w-4 h-4 text-amber-800" />;
      case 'Trees': return <Trees className="w-4 h-4 text-emerald-700" />;
      case 'Laptop': return <Laptop className="w-4 h-4 text-slate-700" />;
      case 'Zap': return <Zap className="w-4 h-4 text-yellow-500" />;
      case 'Wrench': return <Wrench className="w-4 h-4 text-stone-600" />;
      case 'Sprout': return <Sprout className="w-4 h-4 text-lime-600" />;
      case 'UtensilsCrossed': return <UtensilsCrossed className="w-4 h-4 text-orange-600" />;
      case 'Beef': return <Beef className="w-4 h-4 text-red-600" />;
      case 'Fish': return <Fish className="w-4 h-4 text-cyan-500" />;
      case 'Wine': return <Wine className="w-4 h-4 text-red-700" />;
      case 'GlassWater': return <GlassWater className="w-4 h-4 text-blue-400" />;
      case 'Flower2': return <Flower2 className="w-4 h-4 text-pink-600" />;
      case 'Printer': return <Printer className="w-4 h-4 text-indigo-600" />;
      case 'Cog': return <Cog className="w-4 h-4 text-slate-600" />;
      case 'Anchor': return <Anchor className="w-4 h-4 text-cyan-700" />;
      case 'Shield': return <Shield className="w-4 h-4 text-blue-700" />;
      case 'Pickaxe': return <Pickaxe className="w-4 h-4 text-amber-700" />;
      case 'Fuel': return <Fuel className="w-4 h-4 text-orange-600" />;
      case 'Snowflake': return <Snowflake className="w-4 h-4 text-sky-500" />;
      case 'CircleDot': return <CircleDot className="w-4 h-4 text-rose-600" />;
      case 'Hammer': return <Hammer className="w-4 h-4 text-amber-800" />;
      case 'Plane': return <Plane className="w-4 h-4 text-blue-600" />;
      case 'Coins': return <Coins className="w-4 h-4 text-amber-600" />;
      case 'Music': return <Music className="w-4 h-4 text-indigo-600" />;
      case 'Dumbbell': return <Dumbbell className="w-4 h-4 text-emerald-600" />;
      case 'Gem': return <Gem className="w-4 h-4 text-rose-500" />;
      case 'Gift': return <Gift className="w-4 h-4 text-pink-600" />;
      case 'Briefcase': return <Briefcase className="w-4 h-4 text-amber-800" />;
      case 'Dog': return <Dog className="w-4 h-4 text-orange-600" />;
      case 'Camera': return <Camera className="w-4 h-4 text-cyan-600" />;
      case 'Shirt': return <Shirt className="w-4 h-4 text-violet-600" />;
      default: return <Box className="w-4 h-4 text-blue-600" />;
    }
  };

  const hp = siteContent?.homepage;
  const displayConfig = React.useMemo(
    () => mergeHomepageDisplayConfig(siteContent?.homepageDisplayConfig),
    [siteContent?.homepageDisplayConfig]
  );
  const categoryLayout = displayConfig.sectionLayouts?.categoryShowcase || DEFAULT_SITE_SECTION_LAYOUTS.categoryShowcase;
  const [showAllCategories, setShowAllCategories] = React.useState(false);

  const allCategoriesPool = (hp?.categoriesList && hp.categoriesList.length > 0) 
    ? hp.categoriesList 
    : (CATEGORIES_TREE || []).map(c => ({
        id: c.id,
        name: c.name,
        description: (c.subcategories || []).join(', '),
        subcategories: c.subcategories || [],
        iconName: c.icon,
        image: (c as any).image || '/assets/uploads/trade-heaven-boton-publicly-listed-ultra-high-str-0737e8c37acc.webp',
        badge: 'Verified',
        productCount: c.count || '25,000+ Items'
      }));

  const visibleCategoriesPool = React.useMemo(() => {
    const hiddenSet = new Set(displayConfig.hiddenCategoryIds || []);
    const visible = allCategoriesPool.filter(c => !hiddenSet.has(c.id));
    const pinnedIds = displayConfig.pinnedCategoryIds || [];
    if (pinnedIds.length > 0) {
      const byId = new Map(visible.map(c => [c.id, c]));
      const pinned = pinnedIds.map(id => byId.get(id)).filter(Boolean) as typeof visible;
      const pinnedSet = new Set(pinned.map(c => c.id));
      return [...pinned, ...visible.filter(c => !pinnedSet.has(c.id))];
    }
    return visible;
  }, [allCategoriesPool, displayConfig.hiddenCategoryIds, displayConfig.pinnedCategoryIds]);

  const maxCategoriesCount = Math.max(1, categoryLayout.itemCount || 12);
  const categoriesToRender = showAllCategories
    ? visibleCategoriesPool
    : visibleCategoriesPool.slice(0, maxCategoriesCount);

  const handleCategoryClick = (catName: string) => {
    if (onNavigateToCategory) {
      onNavigateToCategory(catName);
    } else {
      onSelectCategory(catName);
      if (onNavigate) {
        onNavigate('PRODUCT_DIRECTORY');
      }
    }
  };

  const handleSubcategoryClick = (catName: string, subcategory: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (onNavigateToCategory) {
      onNavigateToCategory(catName, subcategory);
    } else if (onNavigate) {
      onNavigate('PRODUCT_DIRECTORY');
    }
  };

  const handleSuppliersClick = (catName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (onNavigateToSuppliers) {
      onNavigateToSuppliers(catName);
    } else if (onNavigate) {
      onNavigate('SUPPLIERS_DIRECTORY');
    }
  };

  const handleRfqsClick = (catName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (onNavigateToRfqs) {
      onNavigateToRfqs(catName);
    } else if (onOpenCreateRfq) {
      onOpenCreateRfq();
    } else if (onNavigate) {
      onNavigate('BUY_LEADS');
    }
  };

  return (
    <div id="category-mega-menu" className="relative bg-white border border-slate-200 rounded-3xl p-5 sm:p-7 shadow-sm group">
      
      {/* Live Visual Edit Trigger (Strictly Admin / Creator Only) */}
      {isAdmin && isLiveEditMode && (
        <button
          id="btn-edit-categories"
          type="button"
          onClick={() => openQuickEdit('CATEGORIES')}
          className="absolute top-4 right-4 z-20 px-3.5 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-md hover:bg-amber-300 transition-all cursor-pointer"
        >
          <Edit3 className="w-3.5 h-3.5" />
          <span>Edit Categories</span>
        </button>
      )}

      {/* Section Header with Direct Navigation Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 mb-5">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 text-[11px] font-bold border border-blue-200 mb-1.5">
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            <span>{t('categoriesHeading')}</span>
          </div>
          <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
            {hp.featuredCategoriesHeading ? tText(hp.featuredCategoriesHeading) : t('categoriesSubheading')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
            {hp.featuredCategoriesSubheading ? tText(hp.featuredCategoriesSubheading) : 'Browse audited manufacturing suppliers by specialized industry vertical, explore verified catalog items, or source factory quotations.'}
          </p>
        </div>

        {/* Quick Top Links */}
        <div className="flex items-center flex-wrap gap-2 shrink-0">
          {selectedCategory && (
            <button
              id="btn-clear-category-filter"
              onClick={() => onSelectCategory('')}
              className="text-xs text-blue-600 hover:text-blue-800 font-bold transition-colors bg-blue-50 px-3 py-1.5 rounded-xl border border-blue-200 shrink-0 cursor-pointer flex items-center gap-1"
            >
              <span>{t('allCategories')} ({tText(selectedCategory)})</span>
              <span className="text-blue-400">×</span>
            </button>
          )}

          <button
            id="btn-nav-all-products"
            onClick={() => onNavigate ? onNavigate('PRODUCT_DIRECTORY') : handleCategoryClick('')}
            className="text-xs font-bold text-slate-700 hover:text-blue-600 bg-slate-50 hover:bg-blue-50 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-blue-200 transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Package className="w-3.5 h-3.5 text-blue-600" />
            <span>{t('viewAllProducts')}</span>
            <ArrowRight className="w-3 h-3 text-slate-400" />
          </button>

          <button
            id="btn-nav-all-suppliers"
            onClick={() => onNavigate ? onNavigate('SUPPLIERS_DIRECTORY') : onNavigateToSuppliers?.()}
            className="text-xs font-bold text-slate-700 hover:text-emerald-600 bg-slate-50 hover:bg-emerald-50 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-emerald-200 transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Building2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>{t('fullSupplierDirectory')}</span>
            <ArrowRight className="w-3 h-3 text-slate-400" />
          </button>
        </div>
      </div>

      {/* Main Categories Grid */}
      <div className={`grid ${getResponsiveGridColsClass(categoryLayout.columns)} gap-4`}>
        {categoriesToRender.map(cat => {
          const isSelected = selectedCategory === cat.name;
          const catImage = cat.image || '';
          
          // Parse subcategories into array
          const rawSubcats = (cat as any).subcategories && Array.isArray((cat as any).subcategories) && (cat as any).subcategories.length > 0
            ? (cat as any).subcategories
            : (cat.description || '').split(',').map((s: string) => s.trim()).filter(Boolean);

          const subcategoriesList: string[] = rawSubcats.slice(0, 4);

          return (
            <div
              key={cat.id}
              id={`category-card-${cat.id}`}
              onClick={() => handleCategoryClick(cat.name)}
              className={`relative overflow-hidden rounded-2xl border transition-all duration-200 flex flex-col justify-between p-4 cursor-pointer group hover:-translate-y-0.5 ${
                isSelected
                  ? 'bg-blue-50/90 border-blue-500 shadow-md ring-2 ring-blue-500/20'
                  : 'bg-white border-slate-200/90 hover:border-blue-400 hover:shadow-lg'
              }`}
            >
              <div>
                {/* Header Row: Clean Unobstructed Thumbnail + Title & Count */}
                <div className="flex items-start gap-3.5">
                  <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-slate-100 border border-slate-200 relative">
                    <SafeImage 
                      src={catImage} 
                      alt={tText(cat.name)} 
                      productTitle={cat.name}
                      category={cat.name}
                      productId={cat.id}
                      type="category"
                      isThumbnail={true}
                      className="w-full h-full"
                      imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>

                  {/* Category Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200/70">
                        <span className="shrink-0">{getCategoryIcon(cat.iconName || 'Box')}</span>
                        <span>{cat.productCount}</span>
                      </span>
                      {cat.badge && (
                        <span className="text-[9px] font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200/60 flex items-center gap-0.5">
                          <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                          <span>{tText(cat.badge)}</span>
                        </span>
                      )}
                    </div>
                    
                    <h3 className="font-black text-sm text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-1">
                      {tText(cat.name)}
                    </h3>
                    
                    <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                      {tText(cat.description)}
                    </p>
                  </div>
                </div>

                {/* Clickable Subcategory Tags / Links */}
                {subcategoriesList.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-slate-100">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                      <span>Top Subcategories:</span>
                      <span className="text-[9px] text-emerald-600 font-bold lowercase">verified metrics</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {subcategoriesList.map((sub, idx) => {
                        const m = (GLOBAL_B2B_TRADE_METRICS || []).find(
                          item => item.subcategory.toLowerCase() === sub.toLowerCase() || item.main_category.toLowerCase() === cat.name.toLowerCase()
                        );
                        return (
                          <button
                            key={idx}
                            id={`subcat-btn-${cat.id}-${idx}`}
                            type="button"
                            onClick={(e) => handleSubcategoryClick(cat.name, sub, e)}
                            className="px-2 py-0.5 rounded-lg bg-slate-50 hover:bg-blue-100 hover:text-blue-800 text-[10px] font-medium text-slate-700 border border-slate-200/70 hover:border-blue-300 transition-all cursor-pointer flex items-center gap-1 max-w-full truncate"
                            title={m ? `${m.total_verified_suppliers} Verified Suppliers | ${m.total_buying_leads_rfqs} Live RFQs | ${m.growth_trend}` : `Search ${sub} products`}
                          >
                            <span className="truncate">{sub}</span>
                            {m && (
                              <span className="text-[9px] font-mono text-emerald-700 font-bold bg-emerald-50 px-1 py-0.2 rounded shrink-0">
                                {m.total_verified_suppliers}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Action Bar at Bottom of Card (Explicit, Functional Links) */}
              <div className="mt-3.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-1 text-[11px]">
                <button
                  id={`cat-products-link-${cat.id}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCategoryClick(cat.name);
                  }}
                  className="text-[11px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <Package className="w-3 h-3" />
                  <span>View Products</span>
                  <ChevronRight className="w-3 h-3 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
                </button>

                <div className="flex items-center gap-2">
                  <button
                    id={`cat-suppliers-link-${cat.id}`}
                    type="button"
                    onClick={(e) => handleSuppliersClick(cat.name, e)}
                    className="text-[10px] font-semibold text-slate-600 hover:text-emerald-700 bg-slate-50 hover:bg-emerald-50 px-2 py-0.5 rounded-md border border-slate-200 hover:border-emerald-200 transition-colors flex items-center gap-1 cursor-pointer"
                    title={`View verified manufacturers for ${cat.name}`}
                  >
                    <Building2 className="w-3 h-3 text-emerald-600" />
                    <span>Factories</span>
                  </button>

                  <button
                    id={`cat-rfqs-link-${cat.id}`}
                    type="button"
                    onClick={(e) => handleRfqsClick(cat.name, e)}
                    className="text-[10px] font-semibold text-slate-600 hover:text-amber-700 bg-slate-50 hover:bg-amber-50 px-2 py-0.5 rounded-md border border-slate-200 hover:border-amber-200 transition-colors flex items-center gap-1 cursor-pointer"
                    title={`View live buy leads or post RFQ for ${cat.name}`}
                  >
                    <FileText className="w-3 h-3 text-amber-600" />
                    <span>RFQs</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {visibleCategoriesPool.length > maxCategoriesCount && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={() => setShowAllCategories(prev => !prev)}
            className="px-4 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
          >
            {showAllCategories
              ? `Show Top ${maxCategoriesCount} Categories`
              : `Show All ${visibleCategoriesPool.length} Categories`}
          </button>
        </div>
      )}

      {/* Sourcing Bottom Banner with Direct Action Links */}
      <div className="mt-6 p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-md">
        <div className="flex items-center gap-3 text-left w-full sm:w-auto">
          <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center shrink-0 text-blue-400">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
              <span>Looking for custom OEM/ODM production across these industrial sectors?</span>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Submit your detailed specification once to receive direct factory quotations, MOQ terms, and trade protection-backed lead times.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto shrink-0 sm:justify-end">
          <button
            id="category-menu-post-rfq-btn"
            type="button"
            onClick={() => onOpenCreateRfq ? onOpenCreateRfq() : (onNavigate ? onNavigate('RFQ_HUB') : null)}
            className="w-full sm:w-auto justify-center px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black transition-all shadow-sm flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Post Free Sourcing RFQ</span>
          </button>
          <button
            id="category-menu-view-suppliers-btn"
            type="button"
            onClick={() => onNavigate ? onNavigate('SUPPLIERS_DIRECTORY') : null}
            className="w-full sm:w-auto justify-center px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all border border-white/20 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Verified Factories</span>
          </button>
        </div>
      </div>

    </div>
  );
};
