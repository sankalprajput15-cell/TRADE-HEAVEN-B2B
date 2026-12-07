import { B2BBlogFaq, B2BBlogPost, BlogTargetRegion, DEMO_B2B_BLOG_POSTS } from '../data/b2bBlogDemoData';

export type BlogDataSourceMode = 'DEMO' | 'LIVE_PHP';

export const DEFAULT_BLOG_API_BASE = '/api';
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

export function mergeBlogPostLists(primary: B2BBlogPost[], secondary: B2BBlogPost[]): B2BBlogPost[] {
  const bySlug = new Map<string, B2BBlogPost>();
  for (const item of [...primary, ...secondary]) {
    const key = String(item?.slug || '').trim().toLowerCase();
    if (key && !bySlug.has(key)) {
      bySlug.set(key, item);
    }
  }
  return Array.from(bySlug.values()).sort((a, b) => {
    const ta = new Date(a.published_at).getTime() || 0;
    const tb = new Date(b.published_at).getTime() || 0;
    return tb - ta;
  });
}

export async function fetchLocalPublishedBlogPosts(): Promise<B2BBlogPost[]> {
  try {
    const res = await fetch('/data/publishedBlogs.json', {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) return DEMO_B2B_BLOG_POSTS;
    const raw = await res.json();
    const list = Array.isArray(raw) ? raw : Array.isArray(raw?.blogs) ? raw.blogs : [];
    const normalized = list
      .map((item: any, idx: number) => normalizeBlogPost(item, idx))
      .filter((item: B2BBlogPost | null): item is B2BBlogPost => Boolean(item));
    return mergeBlogPostLists(normalized, DEMO_B2B_BLOG_POSTS);
  } catch {
    return DEMO_B2B_BLOG_POSTS;
  }
}

export async function fetchBlogPostsFromPhpApi(
  apiBase: string,
  slug?: string | null
): Promise<B2BBlogPost[]> {
  const cleanBase = (apiBase || DEFAULT_BLOG_API_BASE).trim().replace(/\/+$/, '');
  const buildEndpoint = (base: string) =>
    slug
      ? `${base}/get_blogs.php?slug=${encodeURIComponent(slug)}`
      : `${base}/get_blogs.php`;

  const parsePayload = (payload: any): B2BBlogPost[] => {
    const rawItems = Array.isArray(payload?.blogs)
      ? payload.blogs
      : Array.isArray(payload?.posts)
        ? payload.posts
        : payload?.blog
          ? [payload.blog]
          : payload?.post
            ? [payload.post]
            : Array.isArray(payload)
              ? payload
              : [];
    return rawItems
      .map((item: any, idx: number) => normalizeBlogPost(item, idx))
      .filter((item: B2BBlogPost | null): item is B2BBlogPost => Boolean(item));
  };

  try {
    const response = await fetch(buildEndpoint(cleanBase), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!response.ok) {
      throw new Error(`API returned HTTP ${response.status}`);
    }
    const payload = await response.json();
    if (!payload || payload.success === false) {
      throw new Error(payload?.error || 'Failed to load blog records from PHP API.');
    }
    const posts = parsePayload(payload);
    if (posts.length > 0) return posts;
  } catch (err) {
    if (cleanBase !== '/api') {
      try {
        const localRes = await fetch(buildEndpoint('/api'), {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        });
        if (localRes.ok) {
          const localPayload = await localRes.json();
          const localPosts = parsePayload(localPayload);
          if (localPosts.length > 0) return localPosts;
        }
      } catch {}
    }
    const fallbackPosts = await fetchLocalPublishedBlogPosts();
    if (fallbackPosts.length > 0) return fallbackPosts;
    throw err;
  }

  return fetchLocalPublishedBlogPosts();
}

export async function triggerAutoBloggerRun(): Promise<{
  success: boolean;
  latest?: B2BBlogPost | null;
  totalCount?: number;
  blogs?: B2BBlogPost[];
  stdout?: string;
  error?: string;
}> {
  const res = await fetch('/api/v1/admin/blog/run-auto-blogger', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  });
  const data = await res.json();
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to run auto_blogger.py');
  }
  return data;
}
