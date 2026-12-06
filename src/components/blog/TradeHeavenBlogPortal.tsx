import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Database,
  Globe,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import {
  B2BBlogFaq,
  B2BBlogPost,
  BlogTargetRegion,
  DEMO_B2B_BLOG_POSTS,
} from '../../data/b2bBlogDemoData';

interface TradeHeavenBlogPortalProps {
  initialSlug?: string | null;
  onSlugChange?: (slug: string | null) => void;
  onOpenBuyOrders?: () => void;
}

type RegionFilter = 'All' | BlogTargetRegion;
type DataSourceMode = 'DEMO' | 'LIVE_PHP';

const REGION_TABS: RegionFilter[] = ['All', 'USA', 'Canada', 'Europe', 'Global'];
const DEFAULT_API_BASE = 'https://tradeheaven.net/api';

function formatPublishedDate(rawDate: string): string {
  try {
    const d = new Date(rawDate);
    if (Number.isNaN(d.getTime())) return rawDate.slice(0, 10);
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return rawDate;
  }
}

function normalizeBlogPost(raw: any, fallbackIndex: number): B2BBlogPost | null {
  if (!raw || typeof raw !== 'object') return null;
  const slug = String(raw.slug || '').trim();
  const title = String(raw.title || '').trim();
  if (!slug || !title) return null;

  const regionCandidate = String(raw.target_region || 'Global').trim();
  const validRegions: BlogTargetRegion[] = ['USA', 'Canada', 'Europe', 'Global'];
  const target_region: BlogTargetRegion = validRegions.includes(regionCandidate as BlogTargetRegion)
    ? (regionCandidate as BlogTargetRegion)
    : 'Global';

  let parsedFaqs: B2BBlogFaq[] = [];
  try {
    const rawFaq = typeof raw.faq_json === 'string' ? JSON.parse(raw.faq_json) : raw.faq_json;
    if (Array.isArray(rawFaq)) {
      parsedFaqs = rawFaq
        .filter((item) => item && typeof item.question === 'string' && typeof item.answer === 'string')
        .map((item) => ({
          question: item.question.trim(),
          answer: item.answer.trim(),
        }));
    }
  } catch {
    parsedFaqs = [];
  }

  return {
    id: Number(raw.id) || 1000 + fallbackIndex,
    slug,
    title,
    meta_description: String(raw.meta_description || '').trim(),
    target_region,
    primary_keyword: String(raw.primary_keyword || 'Global Wholesale Sourcing').trim(),
    content_html: String(raw.content_html || ''),
    faq_json: parsedFaqs,
    schema_json_ld: typeof raw.schema_json_ld === 'string' ? raw.schema_json_ld : '',
    status: raw.status === 'draft' ? 'draft' : 'published',
    published_at: String(raw.published_at || new Date().toISOString()),
  };
}

function sanitizeHref(rawHref: string | null): string | null {
  if (!rawHref) return null;
  const trimmed = rawHref.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function buildFallbackJsonLd(post: B2BBlogPost): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: post.title,
        description: post.meta_description,
        keywords: post.primary_keyword,
        datePublished: post.published_at,
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': `https://tradeheaven.net/blog/${post.slug}`,
        },
        author: {
          '@type': 'Organization',
          name: 'Trade Heaven',
          url: 'https://tradeheaven.net',
        },
        publisher: {
          '@type': 'Organization',
          name: 'Trade Heaven',
          url: 'https://tradeheaven.net',
        },
      },
      ...(post.faq_json.length > 0
        ? [
            {
              '@type': 'FAQPage',
              mainEntity: post.faq_json.map((faq) => ({
                '@type': 'Question',
                name: faq.question,
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: faq.answer,
                },
              })),
            },
          ]
        : []),
    ],
  };
}

export const TradeHeavenBlogPortal: React.FC<TradeHeavenBlogPortalProps> = ({
  initialSlug = null,
  onSlugChange,
  onOpenBuyOrders,
}) => {
  // All useState hooks declared first at the top of the component
  const [dataSourceMode, setDataSourceMode] = useState<DataSourceMode>('DEMO');
  const [apiBaseUrl, setApiBaseUrl] = useState<string>(DEFAULT_API_BASE);
  const [showApiConfig, setShowApiConfig] = useState<boolean>(false);
  const [livePosts, setLivePosts] = useState<B2BBlogPost[]>([]);
  const [isLoadingLive, setIsLoadingLive] = useState<boolean>(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [activeRegion, setActiveRegion] = useState<RegionFilter>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSlug, setSelectedSlug] = useState<string | null>(initialSlug || null);
  const [openFaqIndices, setOpenFaqIndices] = useState<number[]>([0]);

  // Sync external initialSlug prop changes
  useEffect(() => {
    setSelectedSlug(initialSlug || null);
  }, [initialSlug]);

  // Derived active dataset
  const allPosts = useMemo(() => {
    const source = dataSourceMode === 'LIVE_PHP' ? livePosts : DEMO_B2B_BLOG_POSTS;
    return source.filter((p) => p.status === 'published');
  }, [dataSourceMode, livePosts]);

  // Active single post when viewing /blog/:slug
  const activeArticle = useMemo(() => {
    if (!selectedSlug) return null;
    return allPosts.find((post) => post.slug === selectedSlug) || null;
  }, [allPosts, selectedSlug]);

  // Filtered listing grid
  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPosts.filter((post) => {
      const matchesRegion = activeRegion === 'All' || post.target_region === activeRegion;
      if (!matchesRegion) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.meta_description.toLowerCase().includes(q) ||
        post.primary_keyword.toLowerCase().includes(q) ||
        post.target_region.toLowerCase().includes(q)
      );
    });
  }, [allPosts, activeRegion, searchQuery]);

  // Region count breakdown
  const regionCounts = useMemo(() => {
    const counts: Record<RegionFilter, number> = {
      All: allPosts.length,
      USA: 0,
      Canada: 0,
      Europe: 0,
      Global: 0,
    };
    allPosts.forEach((p) => {
      counts[p.target_region] = (counts[p.target_region] || 0) + 1;
    });
    return counts;
  }, [allPosts]);

  // Fetch live posts from PHP API when LIVE_PHP mode is active
  const fetchLiveBlogPosts = async (baseOverride?: string) => {
    const cleanBase = (baseOverride || apiBaseUrl || DEFAULT_API_BASE).trim().replace(/\/+$/, '');
    setIsLoadingLive(true);
    setLiveError(null);
    try {
      const endpoint = selectedSlug
        ? `${cleanBase}/get_blogs.php?slug=${encodeURIComponent(selectedSlug)}`
        : `${cleanBase}/get_blogs.php`;
      const response = await fetch(endpoint, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        throw new Error(`API returned HTTP ${response.status}`);
      }
      const payload = await response.json();
      if (!payload || payload.success === false) {
        throw new Error(payload?.error || 'Failed to load articles from PHP API.');
      }
      const rawItems = Array.isArray(payload.posts)
        ? payload.posts
        : payload.post
          ? [payload.post]
          : Array.isArray(payload)
            ? payload
            : [];
      const normalized = rawItems
        .map((item: any, idx: number) => normalizeBlogPost(item, idx))
        .filter((item: B2BBlogPost | null): item is B2BBlogPost => Boolean(item));
      setLivePosts(normalized);
    } catch (err: any) {
      setLiveError(
        err?.message ||
          'Unable to reach the live PHP API endpoint from this origin. Verify CORS headers and get_blogs.php deployment.'
      );
    } finally {
      setIsLoadingLive(false);
    }
  };

  useEffect(() => {
    if (dataSourceMode === 'LIVE_PHP') {
      void fetchLiveBlogPosts();
    }
  }, [dataSourceMode]);

  // Reset first FAQ item open whenever article changes
  useEffect(() => {
    setOpenFaqIndices([0]);
  }, [selectedSlug]);

  // Dynamically inject Article + FAQPage JSON-LD & update document title/meta for single article view
  useEffect(() => {
    const scriptId = 'tradeheaven-blog-article-jsonld';
    const existingScript = document.getElementById(scriptId);

    if (!activeArticle) {
      if (existingScript) {
        existingScript.remove();
      }
      return;
    }

    document.title = `${activeArticle.title} | Trade Heaven`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && activeArticle.meta_description) {
      metaDesc.setAttribute('content', activeArticle.meta_description);
    }

    let safeJsonLdObject: unknown = null;
    if (activeArticle.schema_json_ld) {
      try {
        safeJsonLdObject = JSON.parse(activeArticle.schema_json_ld);
      } catch {
        safeJsonLdObject = null;
      }
    }
    if (!safeJsonLdObject || typeof safeJsonLdObject !== 'object') {
      safeJsonLdObject = buildFallbackJsonLd(activeArticle);
    }

    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(safeJsonLdObject).replace(/</g, '\\u003c');

    return () => {
      const cleanupEl = document.getElementById(scriptId);
      if (cleanupEl) cleanupEl.remove();
    };
  }, [activeArticle]);

  const handleOpenArticle = (slug: string) => {
    setSelectedSlug(slug);
    onSlugChange?.(slug);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToListing = () => {
    setSelectedSlug(null);
    onSlugChange?.(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleFaq = (idx: number) => {
    setOpenFaqIndices((prev) =>
      prev.includes(idx) ? prev.filter((item) => item !== idx) : [...prev, idx]
    );
  };

  const handleOpenOrdersClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (onOpenBuyOrders) {
      e.preventDefault();
      onOpenBuyOrders();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Safe DOMParser-based React element renderer (zero dangerouslySetInnerHTML)
  const renderedArticleContent = useMemo(() => {
    if (!activeArticle?.content_html || typeof window === 'undefined') return null;

    const parser = new DOMParser();
    const doc = parser.parseFromString(`<div>${activeArticle.content_html}</div>`, 'text/html');
    const container = doc.body.firstElementChild;
    if (!container) return null;

    const renderNode = (node: ChildNode, key: string): React.ReactNode => {
      if (node.nodeType === Node.TEXT_NODE) {
        return node.textContent;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) {
        return null;
      }

      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();
      const children = Array.from(el.childNodes).map((child, idx) =>
        renderNode(child, `${key}-${idx}`)
      );

      switch (tag) {
        case 'h2':
          return (
            <h2
              key={key}
              className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight mt-9 mb-3 pt-2 border-t border-slate-100 first:mt-0 first:pt-0 first:border-t-0"
            >
              {children}
            </h2>
          );
        case 'h3':
          return (
            <h3 key={key} className="text-lg sm:text-xl font-bold text-slate-900 mt-7 mb-2.5">
              {children}
            </h3>
          );
        case 'h4':
          return (
            <h4 key={key} className="text-base font-bold text-slate-800 mt-5 mb-2">
              {children}
            </h4>
          );
        case 'p':
          return (
            <p key={key} className="text-slate-700 leading-relaxed text-[15px] sm:text-base mb-4">
              {children}
            </p>
          );
        case 'strong':
        case 'b':
          return (
            <strong key={key} className="font-semibold text-slate-900">
              {children}
            </strong>
          );
        case 'em':
        case 'i':
          return (
            <em key={key} className="italic text-slate-700">
              {children}
            </em>
          );
        case 'blockquote':
          return (
            <blockquote
              key={key}
              className="border-l-4 border-[#1D4ED8] bg-[#F8FAFC] px-4 py-3 my-5 text-slate-700 text-sm sm:text-base"
            >
              {children}
            </blockquote>
          );
        case 'ul':
          return (
            <ul
              key={key}
              className="list-disc pl-6 space-y-2.5 mb-5 text-slate-700 text-[15px] sm:text-base marker:text-[#2563EB]"
            >
              {children}
            </ul>
          );
        case 'ol':
          return (
            <ol
              key={key}
              className="list-decimal pl-6 space-y-2.5 mb-5 text-slate-700 text-[15px] sm:text-base marker:font-semibold marker:text-[#1D4ED8]"
            >
              {children}
            </ol>
          );
        case 'li':
          return (
            <li key={key} className="leading-relaxed">
              {children}
            </li>
          );
        case 'table':
          return (
            <div
              key={key}
              className="my-6 w-full overflow-x-auto border border-slate-200 rounded-lg bg-white"
            >
              <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                {children}
              </table>
            </div>
          );
        case 'thead':
          return (
            <thead key={key} className="bg-[#F8FAFC] border-b border-slate-200 text-slate-900">
              {children}
            </thead>
          );
        case 'tbody':
          return (
            <tbody key={key} className="divide-y divide-slate-200 bg-white">
              {children}
            </tbody>
          );
        case 'tr':
          return (
            <tr key={key} className="hover:bg-slate-50/80 transition-colors">
              {children}
            </tr>
          );
        case 'th':
          return (
            <th
              key={key}
              className="px-4 py-3 font-semibold text-xs uppercase tracking-wider text-slate-700"
            >
              {children}
            </th>
          );
        case 'td':
          return (
            <td key={key} className="px-4 py-3 text-slate-700 align-top">
              {children}
            </td>
          );
        case 'a': {
          const safeHref = sanitizeHref(el.getAttribute('href'));
          if (!safeHref) return <React.Fragment key={key}>{children}</React.Fragment>;
          const isOpenOrdersLink =
            safeHref.includes('/open-orders') || safeHref.includes('/open-buy-orders');
          return (
            <a
              key={key}
              href={safeHref}
              onClick={isOpenOrdersLink ? handleOpenOrdersClick : undefined}
              target={isOpenOrdersLink || safeHref.startsWith('/') ? undefined : '_blank'}
              rel={isOpenOrdersLink || safeHref.startsWith('/') ? undefined : 'noopener noreferrer'}
              className="font-semibold text-[#1D4ED8] hover:text-[#2563EB] underline underline-offset-4 decoration-[#2563EB]/50 hover:decoration-[#1D4ED8]"
            >
              {children}
            </a>
          );
        }
        case 'br':
          return <br key={key} />;
        default:
          return <React.Fragment key={key}>{children}</React.Fragment>;
      }
    };

    return Array.from(container.childNodes).map((child, idx) => renderNode(child, `node-${idx}`));
  }, [activeArticle]);

  return (
    <div id="tradeheaven-seo-blog-portal" className="min-h-screen bg-white text-slate-900">
      {/* Top Enterprise Controls Bar */}
      <div className="bg-[#F8FAFC] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-700">
            <Globe className="w-4 h-4 text-[#1D4ED8] shrink-0" />
            <span>Trade Heaven Global Trade Intelligence</span>
            <span className="text-slate-300">|</span>
            <span className="text-slate-500 font-normal">
              USA • Canada • Europe Import Guides
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex border border-slate-200 rounded-md bg-white overflow-hidden">
              <button
                type="button"
                onClick={() => setDataSourceMode('DEMO')}
                className={`px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  dataSourceMode === 'DEMO'
                    ? 'bg-[#1D4ED8] text-white'
                    : 'bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                Demo Guides
              </button>
              <button
                type="button"
                onClick={() => setDataSourceMode('LIVE_PHP')}
                className={`px-3 py-1.5 text-xs font-semibold border-l border-slate-200 transition-colors cursor-pointer flex items-center gap-1.5 ${
                  dataSourceMode === 'LIVE_PHP'
                    ? 'bg-[#1D4ED8] text-white'
                    : 'bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                Live PHP API
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowApiConfig((prev) => !prev)}
              className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5 text-slate-500" />
              API Config
            </button>
          </div>
        </div>

        {showApiConfig && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-3 pt-1">
            <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center gap-2.5">
              <label
                htmlFor="th-blog-api-url"
                className="text-xs font-semibold text-slate-700 shrink-0"
              >
                PHP API Base URL:
              </label>
              <input
                id="th-blog-api-url"
                type="url"
                value={apiBaseUrl}
                onChange={(e) => setApiBaseUrl(e.target.value)}
                placeholder="https://tradeheaven.net/api"
                className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:border-[#2563EB]"
              />
              <button
                type="button"
                onClick={() => {
                  setDataSourceMode('LIVE_PHP');
                  void fetchLiveBlogPosts(apiBaseUrl);
                }}
                className="px-3.5 py-1.5 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingLive ? 'animate-spin' : ''}`} />
                Fetch get_blogs.php
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Live API status banner if loading or error */}
      {dataSourceMode === 'LIVE_PHP' && liveError && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div className="bg-[#F8FAFC] border border-amber-300 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs sm:text-sm text-slate-700">
              <strong className="text-slate-900">Live PHP API Notice:</strong> {liveError}
            </div>
            <button
              type="button"
              onClick={() => setDataSourceMode('DEMO')}
              className="px-3 py-1.5 rounded-md bg-[#1D4ED8] hover:bg-[#2563EB] text-white text-xs font-semibold shrink-0 cursor-pointer"
            >
              Switch to Demo Guides
            </button>
          </div>
        </div>
      )}

      {/* SINGLE ARTICLE READER VIEW (/blog/:slug) */}
      {selectedSlug ? (
        <article className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleBackToListing}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#1D4ED8] hover:text-[#2563EB] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to All Trade Guides
            </button>

            <a
              href="https://tradeheaven.net/open-orders"
              onClick={handleOpenOrdersClick}
              className="text-xs font-semibold text-[#1D4ED8] hover:underline"
            >
              Open Buy Orders →
            </a>
          </div>

          {!activeArticle ? (
            <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-8 text-center">
              <h1 className="text-xl font-bold text-slate-900 mb-2">
                {isLoadingLive ? 'Loading B2B Trade Guide...' : 'Guide Not Found'}
              </h1>
              <p className="text-sm text-slate-600 mb-5">
                {isLoadingLive
                  ? 'Fetching verified sourcing guide content from Trade Heaven.'
                  : `No published guide matched slug "${selectedSlug}".`}
              </p>
              <button
                type="button"
                onClick={handleBackToListing}
                className="px-4 py-2 rounded-md bg-[#1D4ED8] hover:bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
              >
                Return to Trade Intelligence Index
              </button>
            </div>
          ) : (
            <>
              {/* Article Header */}
              <header className="border-b border-slate-200 pb-6 mb-8">
                <div className="flex flex-wrap items-center gap-3 mb-4 text-xs">
                  <span className="px-2.5 py-1 rounded bg-blue-50 border border-blue-200 text-[#1D4ED8] font-bold uppercase tracking-wider">
                    {activeArticle.target_region}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-500 font-medium">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    Published {formatPublishedDate(activeArticle.published_at)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                    <Tag className="w-3.5 h-3.5 text-[#2563EB]" />
                    {activeArticle.primary_keyword}
                  </span>
                </div>

                <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight mb-4">
                  {activeArticle.title}
                </h1>

                <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
                  {activeArticle.meta_description}
                </p>
              </header>

              {/* Semantic Article Content */}
              <div className="bg-white">{renderedArticleContent}</div>

              {/* Interactive FAQ Accordion */}
              {activeArticle.faq_json && activeArticle.faq_json.length > 0 && (
                <section
                  aria-label="Frequently Asked Questions"
                  className="mt-12 pt-8 border-t border-slate-200"
                >
                  <div className="mb-5">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                      Importer Compliance &amp; Procurement FAQ
                    </span>
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
                      Frequently Asked Questions
                    </h2>
                  </div>

                  <div className="space-y-3">
                    {activeArticle.faq_json.map((faq, idx) => {
                      const isOpen = openFaqIndices.includes(idx);
                      return (
                        <div
                          key={`${activeArticle.slug}-faq-${idx}`}
                          className="border border-slate-200 rounded-lg bg-[#F8FAFC] overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => handleToggleFaq(idx)}
                            aria-expanded={isOpen}
                            className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-100/70 transition-colors cursor-pointer"
                          >
                            <span className="font-semibold text-sm sm:text-base text-slate-900">
                              {faq.question}
                            </span>
                            <ChevronDown
                              className={`w-4 h-4 text-[#1D4ED8] shrink-0 transition-transform ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                          {isOpen && (
                            <div className="px-5 pb-4 pt-1 text-sm text-slate-700 leading-relaxed border-t border-slate-200/80 bg-white">
                              {faq.answer}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Bottom CTA Banner */}
              <section className="mt-12 bg-[#F8FAFC] border border-blue-200 rounded-lg p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-2 max-w-xl">
                  <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                    <ShieldCheck className="w-4 h-4" />
                    Verified Wholesale Demand Network
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                    Browse Verified Live Buy Orders on Trade Heaven
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Connect with audited international buyers and exporters across the USA, Canada,
                    and Europe with transparent tonnage, destination ports, and Incoterms 2020.
                  </p>
                </div>

                <a
                  href="https://tradeheaven.net/open-orders"
                  onClick={handleOpenOrdersClick}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-[#1D4ED8] hover:bg-[#2563EB] text-white text-sm font-bold transition-colors shrink-0"
                >
                  Browse Verified Live Buy Orders on Trade Heaven
                  <ArrowRight className="w-4 h-4" />
                </a>
              </section>
            </>
          )}
        </article>
      ) : (
        /* PUBLIC BLOG LISTING PAGE (/blog) */
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          {/* Hero Header */}
          <header className="border-b border-slate-200 pb-8 mb-8">
            <div className="max-w-4xl">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1D4ED8] mb-3">
                <BookOpen className="w-4 h-4" />
                B2B Import &amp; Sourcing Intelligence
              </div>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight mb-3">
                Trade Heaven Global Trade Intelligence — Verified B2B Sourcing Guides for USA,
                Canada &amp; Europe
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Actionable customs compliance, tariff engineering, Incoterms 2020 cost modeling, and
                supplier vetting playbooks engineered for wholesale importers and procurement
                directors.
              </p>
            </div>
          </header>

          {/* Filter Bar: Region Tabs + Keyword Search */}
          <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-4 mb-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div
              role="tablist"
              aria-label="Filter trade guides by region"
              className="flex flex-wrap items-center gap-1.5"
            >
              {REGION_TABS.map((region) => {
                const isActive = activeRegion === region;
                return (
                  <button
                    key={region}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveRegion(region)}
                    className={`px-3.5 py-2 rounded-md text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-[#2563EB] hover:text-[#1D4ED8]'
                    }`}
                  >
                    {region}{' '}
                    <span
                      className={`ml-1 text-[11px] ${
                        isActive ? 'text-blue-100' : 'text-slate-400'
                      }`}
                    >
                      ({regionCounts[region] ?? 0})
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search FDA, CARM, CBAM, HTS, FOB..."
                aria-label="Search sourcing guides by keyword"
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          {/* Responsive Card Grid */}
          {isLoadingLive ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-6 h-64 animate-pulse"
                />
              ))}
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-10 text-center">
              <h2 className="text-lg font-bold text-slate-900 mb-2">
                No Matching Sourcing Guides Found
              </h2>
              <p className="text-sm text-slate-600 mb-5">
                Clear the keyword filter or switch back to All regions to inspect all published B2B
                guides.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveRegion('All');
                  setSearchQuery('');
                }}
                className="px-4 py-2 rounded-md bg-[#1D4ED8] hover:bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredPosts.map((post) => (
                <article
                  key={post.slug}
                  className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-6 flex flex-col justify-between hover:border-[#2563EB] transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="px-2 py-0.5 rounded bg-white border border-blue-200 text-[#1D4ED8] text-[11px] font-bold uppercase tracking-wider">
                        {post.target_region}
                      </span>
                      <span className="text-xs text-slate-500 font-medium">
                        {formatPublishedDate(post.published_at)}
                      </span>
                    </div>

                    <h2 className="text-lg font-bold text-slate-900 leading-snug mb-2.5">
                      <a
                        href={`/blog/${post.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          handleOpenArticle(post.slug);
                        }}
                        className="hover:text-[#1D4ED8] transition-colors"
                      >
                        {post.title}
                      </a>
                    </h2>

                    <p className="text-sm text-slate-600 leading-relaxed mb-4">
                      {post.meta_description}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded px-2 py-1 truncate max-w-[62%]">
                      <Tag className="w-3 h-3 text-[#2563EB] shrink-0" />
                      <span className="truncate">{post.primary_keyword}</span>
                    </span>

                    <button
                      type="button"
                      onClick={() => handleOpenArticle(post.slug)}
                      className="text-xs sm:text-sm font-bold text-[#1D4ED8] hover:text-[#2563EB] whitespace-nowrap cursor-pointer"
                    >
                      Read Guide →
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Bottom Wholesale Orders Callout */}
          <section className="mt-12 bg-white border border-slate-200 rounded-lg p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-[#1D4ED8] uppercase tracking-wider">
                <CheckCircle2 className="w-4 h-4" />
                Live Supplier &amp; Buyer Matching
              </div>
              <h2 className="text-xl font-bold text-slate-900">
                Ready to quote active wholesale demand across North America &amp; Europe?
              </h2>
              <p className="text-sm text-slate-600">
                Inspect verified live buy orders with destination ports, Incoterms, and metric
                tonnage requirements updated daily on Trade Heaven.
              </p>
            </div>
            <a
              href="https://tradeheaven.net/open-orders"
              onClick={handleOpenOrdersClick}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-[#1D4ED8] hover:bg-[#2563EB] text-white text-sm font-bold transition-colors shrink-0"
            >
              Browse Verified Live Buy Orders on Trade Heaven
              <ArrowRight className="w-4 h-4" />
            </a>
          </section>
        </div>
      )}
    </div>
  );
};

export default TradeHeavenBlogPortal;
