#!/usr/bin/env python3
"""
Trade Heaven (tradeheaven.net) — Automated B2B SEO Blog Publisher
Picks 1 unpublished topic from blog_bot/topics.json by checking live published slugs,
generates a 1,200-1,500 word executive B2B guide via Google GenAI (gemini-2.5-flash),
builds Article + FAQPage JSON-LD schema, and publishes via ingest_blog.php.
"""

from __future__ import annotations

import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import requests
from google import genai
from google.genai import types

# ---------------------------------------------------------------------------
# 1. BUILT-IN ENVIRONMENT SECRET CHECK (NEVER PRINT SECRET VALUES)
# ---------------------------------------------------------------------------
GEMINI_API_KEY = (os.environ.get("GEMINI_API_KEY") or "").strip()
PHP_API_KEY = (os.environ.get("PHP_API_KEY") or "").strip()

print("=== Trade Heaven Automated B2B SEO Blogger: Startup Key Check ===", flush=True)
print(f"GEMINI_API_KEY loaded: {'YES' if GEMINI_API_KEY else 'NO'}", flush=True)
print(f"PHP_API_KEY loaded:    {'YES' if PHP_API_KEY else 'NO'}", flush=True)

if not GEMINI_API_KEY or not PHP_API_KEY:
    missing = []
    if not GEMINI_API_KEY:
        missing.append("GEMINI_API_KEY")
    if not PHP_API_KEY:
        missing.append("PHP_API_KEY")
    print(
        f"ERROR: Missing required GitHub Repository Secret(s): {', '.join(missing)}. "
        "Aborting cleanly.",
        file=sys.stderr,
        flush=True,
    )
    sys.exit(1)

# ---------------------------------------------------------------------------
# 2. CONFIGURATION & ENDPOINTS
# ---------------------------------------------------------------------------
BASE_DIR = Path(__file__).resolve().parent
TOPICS_FILE = BASE_DIR / "topics.json"
GET_SLUGS_URL = "https://tradeheaven.net/api/get_blog_slugs.php"
INGEST_BLOG_URL = "https://tradeheaven.net/api/ingest_blog.php"
OPEN_ORDERS_URL = "https://tradeheaven.net/open-orders"
GEMINI_MODEL = "gemini-2.5-flash"
REQUEST_TIMEOUT_SECONDS = 30

BLOG_RESPONSE_SCHEMA = types.Schema(
    type=types.Type.OBJECT,
    properties={
        "title": types.Schema(
            type=types.Type.STRING,
            description="Compelling B2B SEO title strictly under 60 characters.",
        ),
        "meta_description": types.Schema(
            type=types.Type.STRING,
            description="Actionable SEO meta description strictly under 155 characters.",
        ),
        "content_html": types.Schema(
            type=types.Type.STRING,
            description=(
                "1,200 to 1,500 word executive B2B trade sourcing & compliance guide formatted in clean semantic HTML "
                "(<h2>, <h3>, <p>, <ul>, <li>, <strong>, <table> with <thead>/<tbody>, and a natural CTA anchor "
                "linking to https://tradeheaven.net/open-orders). Do not include <h1>, <script>, or markdown fences."
            ),
        ),
        "faq_json": types.Schema(
            type=types.Type.ARRAY,
            description="Exactly 4 high-intent B2B importer questions and concise authoritative answers.",
            items=types.Schema(
                type=types.Type.OBJECT,
                properties={
                    "question": types.Schema(type=types.Type.STRING),
                    "answer": types.Schema(type=types.Type.STRING),
                },
                required=["question", "answer"],
            ),
        ),
    },
    required=["title", "meta_description", "content_html", "faq_json"],
)


def load_topics() -> list[dict[str, str]]:
    if not TOPICS_FILE.exists():
        print(f"ERROR: Topics file not found at {TOPICS_FILE}", file=sys.stderr, flush=True)
        sys.exit(1)
    with TOPICS_FILE.open("r", encoding="utf-8") as f:
        data = json.load(f)
    if not isinstance(data, list):
        print("ERROR: topics.json must contain a JSON array.", file=sys.stderr, flush=True)
        sys.exit(1)
    return [item for item in data if isinstance(item, dict) and item.get("slug")]


def fetch_published_slugs() -> set[str]:
    print(f"Checking existing published slugs at {GET_SLUGS_URL} ...", flush=True)
    try:
        resp = requests.get(
            GET_SLUGS_URL,
            headers={"Accept": "application/json", "User-Agent": "TradeHeaven-AutoBlogger/1.0"},
            timeout=REQUEST_TIMEOUT_SECONDS,
        )
        print(f"GET {GET_SLUGS_URL} -> HTTP {resp.status_code}", flush=True)
        if resp.status_code != 200:
            print(
                f"WARNING: Received HTTP {resp.status_code} when checking slugs; proceeding cautiously with empty set.",
                flush=True,
            )
            return set()
        payload = resp.json()
        if isinstance(payload, list):
            return {str(s).strip().lower() for s in payload if s}
        if isinstance(payload, dict) and isinstance(payload.get("slugs"), list):
            return {str(s).strip().lower() for s in payload["slugs"] if s}
        return set()
    except requests.RequestException as exc:
        print(f"WARNING: Could not reach get_blog_slugs.php ({exc}); proceeding with empty slug list.", flush=True)
        return set()


def truncate_cleanly(text: str, max_len: int) -> str:
    cleaned = re.sub(r"\s+", " ", (text or "").strip())
    if len(cleaned) <= max_len:
        return cleaned
    clipped = cleaned[: max_len - 1].rsplit(" ", 1)[0].rstrip(",;:-")
    return clipped if clipped else cleaned[:max_len]


def strip_markdown_fences(raw_html: str) -> str:
    cleaned = (raw_html or "").strip()
    cleaned = re.sub(r"^```(?:html)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


def ensure_cta_link(content_html: str, target_region: str) -> str:
    if OPEN_ORDERS_URL in content_html:
        return content_html
    cta_block = (
        f'<h2>Source Verified Wholesale Demand in {target_region}</h2>'
        f'<p>Ready to connect directly with pre-screened corporate buyers and eliminate broker chains? '
        f'<a href="{OPEN_ORDERS_URL}">Browse Verified Live Buy Orders on Trade Heaven</a> '
        f'to submit direct CIF, FOB, or CFR commercial quotes.</p>'
    )
    return f"{content_html}\n{cta_block}"


def build_schema_json_ld(
    slug: str,
    title: str,
    meta_description: str,
    primary_keyword: str,
    target_region: str,
    faq_list: list[dict[str, str]],
) -> str:
    published_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    article_url = f"https://tradeheaven.net/blog/{slug}"

    article_node: dict[str, Any] = {
        "@type": "Article",
        "@id": f"{article_url}#article",
        "mainEntityOfPage": {"@type": "WebPage", "@id": article_url},
        "headline": title,
        "description": meta_description,
        "keywords": primary_keyword,
        "articleSection": f"{target_region} B2B Trade Intelligence",
        "inLanguage": "en",
        "datePublished": published_iso,
        "dateModified": published_iso,
        "author": {
            "@type": "Organization",
            "name": "Trade Heaven Trade Intelligence Desk",
            "url": "https://tradeheaven.net",
        },
        "publisher": {
            "@type": "Organization",
            "name": "Trade Heaven",
            "url": "https://tradeheaven.net",
            "logo": {
                "@type": "ImageObject",
                "url": "https://tradeheaven.net/logo.png",
            },
        },
    }

    faq_entities = [
        {
            "@type": "Question",
            "name": item["question"],
            "acceptedAnswer": {
                "@type": "Answer",
                "text": item["answer"],
            },
        }
        for item in faq_list
        if item.get("question") and item.get("answer")
    ]

    graph: list[dict[str, Any]] = [article_node]
    if faq_entities:
        graph.append(
            {
                "@type": "FAQPage",
                "@id": f"{article_url}#faq",
                "mainEntity": faq_entities,
            }
        )

    schema_doc = {
        "@context": "https://schema.org",
        "@graph": graph,
    }
    return json.dumps(schema_doc, ensure_ascii=False)


def generate_article(client: genai.Client, topic_item: dict[str, str]) -> dict[str, Any]:
    slug = topic_item["slug"]
    topic = topic_item["topic"]
    target_region = topic_item.get("target_region", "Global")
    primary_keyword = topic_item.get("primary_keyword", topic)

    system_instruction = (
        "You are a Senior International B2B Trade Compliance & Commodity Procurement Editor writing for "
        "wholesale buyers, corporate importers, and trade finance officers in the USA, Canada, and Europe "
        "on Trade Heaven (tradeheaven.net). Write authoritative, deeply practical, non-generic executive guides. "
        "Never include fictional statistics, markdown code blocks, <h1> tags, <script> tags, or inline styles."
    )

    prompt = (
        f"Write a comprehensive 1,200 to 1,500 word B2B trade intelligence guide on the following topic:\n\n"
        f"Topic: {topic}\n"
        f"Target Region: {target_region}\n"
        f"Primary SEO Keyword: {primary_keyword}\n"
        f"Target URL Slug: {slug}\n\n"
        "Strict Requirements:\n"
        "1. `title`: Compelling executive SEO title strictly UNDER 60 characters (max 59 chars), naturally incorporating key intent.\n"
        "2. `meta_description`: Persuasive summary strictly UNDER 155 characters (max 154 chars).\n"
        "3. `content_html`: 1,200–1,500 words in clean semantic HTML using ONLY <h2>, <h3>, <p>, <ul>, <ol>, <li>, "
        "<strong>, <em>, <blockquote>, <table>, <thead>, <tbody>, <tr>, <th>, <td>, and <a> tags.\n"
        "   - Include at least ONE well-structured comparison <table> (with <thead> and <tbody>) comparing ports, "
        "regulatory thresholds, Incoterms, or payment instruments relevant to this topic.\n"
        "   - Include actionable step-by-step checklists and real customs/compliance terminology specific to "
        f"{target_region}.\n"
        f'   - Include a natural editorial CTA paragraph near the end linking to `<a href="{OPEN_ORDERS_URL}">Browse Verified Live Buy Orders on Trade Heaven</a>`.\n'
        "4. `faq_json`: Exactly 4 practical B2B procurement FAQs with concise, concrete 2-3 sentence answers.\n"
        "Return strict JSON matching the schema."
    )

    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=system_instruction,
            response_mime_type="application/json",
            response_schema=BLOG_RESPONSE_SCHEMA,
        ),
    )

    raw_text = (response.text or "").strip()
    if not raw_text:
        raise RuntimeError("Empty JSON response returned by Gemini API.")

    parsed = json.loads(raw_text)
    title = truncate_cleanly(str(parsed.get("title") or topic), 59)
    meta_description = truncate_cleanly(str(parsed.get("meta_description") or topic), 154)
    content_html = strip_markdown_fences(str(parsed.get("content_html") or ""))
    content_html = ensure_cta_link(content_html, target_region)

    faq_raw = parsed.get("faq_json") or []
    faq_clean: list[dict[str, str]] = []
    if isinstance(faq_raw, list):
        for entry in faq_raw[:4]:
            if isinstance(entry, dict) and entry.get("question") and entry.get("answer"):
                faq_clean.append(
                    {
                        "question": re.sub(r"\s+", " ", str(entry["question"]).strip()),
                        "answer": re.sub(r"\s+", " ", str(entry["answer"]).strip()),
                    }
                )

    word_count = len(re.sub(r"<[^>]+>", " ", content_html).split())
    has_table = "<table" in content_html.lower()
    print(
        f"Generated guide: '{title}' | words={word_count} | has_table={has_table} | faqs={len(faq_clean)}",
        flush=True,
    )

    schema_json_ld = build_schema_json_ld(
        slug=slug,
        title=title,
        meta_description=meta_description,
        primary_keyword=primary_keyword,
        target_region=target_region,
        faq_list=faq_clean,
    )

    return {
        "slug": slug,
        "title": title,
        "meta_description": meta_description,
        "target_region": target_region,
        "primary_keyword": primary_keyword,
        "content_html": content_html,
        "faq_json": faq_clean,
        "schema_json_ld": schema_json_ld,
        "status": "published",
    }


def main() -> int:
    topics = load_topics()
    published_slugs = fetch_published_slugs()

    next_topic = next(
        (t for t in topics if str(t.get("slug", "")).strip().lower() not in published_slugs),
        None,
    )
    if next_topic is None:
        print(
            "All topics in blog_bot/topics.json are already published. Add fresh topics to continue.",
            flush=True,
        )
        return 0

    print(
        f"Selected unpublished topic -> slug='{next_topic['slug']}' | region='{next_topic.get('target_region')}'",
        flush=True,
    )

    client = genai.Client(api_key=GEMINI_API_KEY)
    payload = generate_article(client, next_topic)

    print(f"Publishing article to {INGEST_BLOG_URL} ...", flush=True)
    resp = requests.post(
        INGEST_BLOG_URL,
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
            "X-API-Key": PHP_API_KEY,
            "User-Agent": "TradeHeaven-AutoBlogger/1.0",
        },
        json=payload,
        timeout=REQUEST_TIMEOUT_SECONDS,
    )

    print(f"POST {INGEST_BLOG_URL} -> HTTP {resp.status_code}", flush=True)
    if resp.status_code == 401:
        print(
            "ERROR: HTTP 401 Unauthorized — PHP_API_KEY in GitHub Secrets does not match backend/api/config.php.",
            file=sys.stderr,
            flush=True,
        )
        return 1

    if resp.status_code != 200:
        print(
            f"ERROR: Unexpected HTTP {resp.status_code} response: {resp.text[:400]}",
            file=sys.stderr,
            flush=True,
        )
        return 1

    print(f"SUCCESS: Published guide '{payload['slug']}'. Response: {resp.text[:300]}", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
