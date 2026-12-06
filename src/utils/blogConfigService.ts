import { B2BBlogFaq, B2BBlogPost, BlogTargetRegion } from '../data/b2bBlogDemoData';

export type BlogDataSourceMode = 'DEMO' | 'LIVE_PHP';

export const DEFAULT_BLOG_API_BASE = 'https://tradeheaven.net/api';
const STORAGE_MODE_KEY = 'th_blog_source_mode';
const STORAGE_API_KEY = 'th_blog_api_base';
export const BLOG_CONFIG_UPDATED_EVENT = 'tradeheaven_blog_config_updated';

export function getSavedBlogDataSourceMode(): BlogDataSourceMode {
  if (typeof window === 'undefined') return 'DEMO';
  try {
    const val = window.localStorage.getItem(STORAGE_MODE_KEY);
    return val === 'LIVE_PHP' ? 'LIVE_PHP' : 'DEMO';
  } catch {
    return 'DEMO';
  }
}

export function getSavedBlogApiBase(): string {
  if (typeof window === 'undefined') return DEFAULT_BLOG_API_BASE;
  try {
    const val = window.localStorage.getItem(STORAGE_API_KEY);
    return val && val.trim() ? val.trim() : DEFAULT_BLOG_API_BASE;
  } catch {
    return DEFAULT_BLOG_API_BASE;
  }
}

export function saveBlogConfig(mode: BlogDataSourceMode, apiBase: string): void {
  if (typeof window === 'undefined') return;
  const cleanBase = (apiBase || DEFAULT_BLOG_API_BASE).trim().replace(/\/+$/, '');
  try {
    window.localStorage.setItem(STORAGE_MODE_KEY, mode);
    window.localStorage.setItem(STORAGE_API_KEY, cleanBase);
    window.dispatchEvent(
      new CustomEvent(BLOG_CONFIG_UPDATED_EVENT, { detail: { mode, apiBase: cleanBase } })
    );
  } catch {}
}

export function normalizeBlogPost(raw: any, fallbackIndex: number): B2BBlogPost | null {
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

export async function fetchBlogPostsFromPhpApi(
  apiBase: string,
  slug?: string | null
): Promise<B2BBlogPost[]> {
  const cleanBase = (apiBase || DEFAULT_BLOG_API_BASE).trim().replace(/\/+$/, '');
  const endpoint = slug
    ? `${cleanBase}/get_blogs.php?slug=${encodeURIComponent(slug)}`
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
    throw new Error(payload?.error || 'Failed to load blog records from PHP API.');
  }
  const rawItems = Array.isArray(payload.posts)
    ? payload.posts
    : payload.post
      ? [payload.post]
      : Array.isArray(payload)
        ? payload
        : [];
  return rawItems
    .map((item: any, idx: number) => normalizeBlogPost(item, idx))
    .filter((item: B2BBlogPost | null): item is B2BBlogPost => Boolean(item));
}
