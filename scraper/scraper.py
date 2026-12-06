#!/usr/bin/env python3
"""
Trade Heaven (tradeheaven.net) — Zero-Login Public Telegram Channel Lead Scraper
Scrapes public Telegram web previews (https://t.me/s/<username>), translates and
filters genuine B2B buy inquiries/RFQs/tenders via Google GenAI (gemini-2.5-flash),
and pushes qualified leads (lead_score >= 6) to https://tradeheaven.net/api/ingest_lead.php.
"""

from __future__ import annotations

import json
import os
import re
import sys
import time
from typing import Any

import requests
from bs4 import BeautifulSoup
from google import genai
from google.genai import types

# ---------------------------------------------------------------------------
# 1. BUILT-IN ENVIRONMENT SECRET VALIDATION (NEVER LOG SECRET VALUES)
# ---------------------------------------------------------------------------
GEMINI_API_KEY = (os.environ.get("GEMINI_API_KEY") or "").strip()
PHP_API_KEY = (os.environ.get("PHP_API_KEY") or "").strip()

print("=== Trade Heaven Telegram Lead Scraper: Startup Key Check ===", flush=True)
print(f"GEMINI_API_KEY loaded: {'YES' if GEMINI_API_KEY else 'NO'}", flush=True)
print(f"PHP_API_KEY loaded:    {'YES' if PHP_API_KEY else 'NO'}", flush=True)

if not GEMINI_API_KEY or not PHP_API_KEY:
    missing = []
    if not GEMINI_API_KEY:
        missing.append("GEMINI_API_KEY")
    if not PHP_API_KEY:
        missing.append("PHP_API_KEY")
    print(
        f"ERROR: Missing required environment secret(s): {', '.join(missing)}. "
        "Configure them in GitHub Repository Secrets before running.",
        file=sys.stderr,
        flush=True,
    )
    sys.exit(1)

# ---------------------------------------------------------------------------
# 2. TARGET CHANNELS & CONFIGURATION (100% ZERO-LOGIN)
# ---------------------------------------------------------------------------
TARGET_CHANNELS: list[str] = [
    "busin",
    "dieselandureasourcing",
    "APKpt",
    "b2bmarketplace",
    "Import_Export_B2B",
    "BagiriMetals",
    "TehranTahator",
    "Petroniyan",
    "niazenterprise",
    "oziq_ovqat",
    "textilemachineryturkey",
    "afghantenders",
    "TendersinSyriaandTurkey",
    "constructiontenders",
    "Nationaltenders",
]

INGEST_ENDPOINT = "https://tradeheaven.net/api/ingest_lead.php"
GEMINI_MODEL = "gemini-2.5-flash"
MIN_MESSAGE_LENGTH = 40
MIN_LEAD_SCORE = 6
CHANNEL_DELAY_SECONDS = 2
GEMINI_DELAY_SECONDS = 1.0
REQUEST_TIMEOUT_SECONDS = 25

BROWSER_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
}

FREE_EMAIL_DOMAINS = {
    "gmail.com",
    "yahoo.com",
    "yahoo.co.in",
    "yahoo.co.uk",
    "outlook.com",
    "hotmail.com",
    "live.com",
    "msn.com",
    "rediffmail.com",
    "aol.com",
    "icloud.com",
    "me.com",
    "mail.ru",
    "yandex.ru",
    "yandex.com",
    "proton.me",
    "protonmail.com",
    "gmx.com",
    "zoho.com",
}

BROKER_PATTERNS = [
    r"\bmy\s+buyer\s+needs\b",
    r"\bbuyer['’]?s\s+mandate\b",
    r"\bncnda\b",
    r"\bimfpa\b",
    r"\bcommission\s+split\b",
    r"\bjokers\s+stay\s+away\b",
    r"\btime\s*wasters\s+stay\s+away\b",
    r"\bno\s+jokers\b",
    r"\bpaymaster\b",
    r"\bintermediary\s+chain\b",
]

SYSTEM_INSTRUCTION = """You are a strict Senior B2B Trade Intelligence & Procurement Analyst for Trade Heaven (tradeheaven.net).

Analyze the provided public Telegram channel message and decide whether it is a genuine, actionable B2B BUY inquiry, RFQ, or official procurement TENDER.

MANDATORY RULES:
1. TRANSLATION: Translate any non-English post (Russian, Persian/Farsi, Uzbek, Arabic, Turkish, Chinese, etc.) into clean, professional English across all fields and the summary.
2. STRICTLY REJECT ALL SELL OFFERS: Reject supplier ads, factory promotions, stock-for-sale listings, price lists, or logistics ads. Keep ONLY genuine BUY inquiries, RFQs, and tenders.
3. STRICTLY REJECT BROKER CHAINS: Reject any post containing broker-chain language ("my buyer needs", "buyer's mandate", "NCNDA", "IMFPA", "commission split", "jokers stay away", "paymaster").
4. STRICTLY REJECT FREE-EMAIL-ONLY UNVERIFIED LEADS: If the ONLY contact is a free personal email (@gmail.com, @yahoo.com, @outlook.com, @hotmail.com, @rediffmail.com, etc.) with no verifiable buyer company or official tender reference, REJECT it.
5. SCORING (lead_score 0-10):
   - 8-10: Clear product, specific quantity/MT, destination/incoterms or tender ref, corporate/official buyer and contact.
   - 6-7: Genuine buy inquiry/tender with clear product and verifiable buyer or tender context.
   - 0-5: Vague, incomplete, suspected broker, or rejected post.

Return ONLY strict JSON matching this schema:
{
  "is_valid_lead": true or false,
  "rejection_reason": string or null,
  "red_flags": ["list of strings"],
  "lead_data": {
    "product_name": string or null,
    "trade_type": "BUY" | "RFQ" | "TENDER" | "SELL" | "UNKNOWN",
    "buyer_company": string or null,
    "quantity_mt": number or string or null,
    "target_price": string or null,
    "incoterms": string or null,
    "destination_port": string or null,
    "payment_terms": string or null,
    "buyer_contact": string or null,
    "is_corporate_email": true or false,
    "lead_score": integer 0-10,
    "summary": string
  }
}"""


def create_http_session() -> requests.Session:
    session = requests.Session()
    session.headers.update(BROWSER_HEADERS)
    return session


def scrape_public_channel(
    session: requests.Session, channel_username: str
) -> list[dict[str, str]]:
    """Scrape public channel preview HTML at https://t.me/s/<channel_username>."""
    url = f"https://t.me/s/{channel_username}"
    try:
        response = session.get(url, timeout=REQUEST_TIMEOUT_SECONDS)
    except requests.RequestException as exc:
        print(f"  [WARN] Network error fetching @{channel_username}: {exc}", flush=True)
        return []

    if response.status_code == 404:
        print(f"  [SKIP] @{channel_username} returned HTTP 404 (not found or private).", flush=True)
        return []
    if response.status_code == 429:
        retry_after = response.headers.get("Retry-After", "unknown")
        print(
            f"  [WARN] @{channel_username} returned HTTP 429 (rate limited; Retry-After={retry_after}). Skipping.",
            flush=True,
        )
        return []
    if response.status_code != 200:
        print(f"  [WARN] @{channel_username} returned HTTP {response.status_code}. Skipping.", flush=True)
        return []

    soup = BeautifulSoup(response.text, "html.parser")
    message_nodes = soup.select("div.tgme_widget_message_wrap")

    extracted: list[dict[str, str]] = []
    for node in message_nodes:
        text_el = node.select_one("div.tgme_widget_message_text")
        if not text_el:
            continue

        raw_text = re.sub(r"\n{3,}", "\n\n", text_el.get_text(separator="\n", strip=True)).strip()
        if len(raw_text) < MIN_MESSAGE_LENGTH:
            continue

        date_link = node.select_one("a.tgme_widget_message_date")
        message_url = ""
        posted_at = ""
        if date_link:
            message_url = (date_link.get("href") or "").strip()
            time_el = date_link.select_one("time")
            if time_el and time_el.get("datetime"):
                posted_at = str(time_el.get("datetime")).strip()

        if not message_url:
            continue

        extracted.append(
            {
                "source_channel": channel_username,
                "message_url": message_url,
                "posted_at": posted_at,
                "raw_message": raw_text,
            }
        )

    return extracted


def has_broker_red_flags(text: str) -> list[str]:
    flags: list[str] = []
    for pattern in BROKER_PATTERNS:
        match = re.search(pattern, text, flags=re.IGNORECASE)
        if match:
            flags.append(f"Broker keyword detected: {match.group(0)}")
    return flags


def inspect_email_domains(text: str) -> tuple[bool, bool]:
    """Return (has_corporate_email, has_only_free_email)."""
    emails = re.findall(r"[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})", text)
    if not emails:
        return False, False
    domains = {d.lower() for d in emails}
    if any(d not in FREE_EMAIL_DOMAINS for d in domains):
        return True, False
    return False, True


def analyze_message_with_gemini(
    client: genai.Client, message: dict[str, str]
) -> dict[str, Any] | None:
    """Translate, classify, and score a Telegram message using Gemini 2.5 Flash."""
    user_prompt = (
        f"Source Telegram Channel: @{message['source_channel']}\n"
        f"Message URL: {message['message_url']}\n"
        f"Posted Timestamp: {message['posted_at'] or 'Unknown'}\n\n"
        f"Raw Message:\n{message['raw_message']}"
    )

    for attempt in range(1, 4):
        try:
            response = client.models.generate_content(
                model=GEMINI_MODEL,
                contents=user_prompt,
                config=types.GenerateContentConfig(
                    system_instruction=SYSTEM_INSTRUCTION,
                    response_mime_type="application/json",
                    temperature=0.1,
                ),
            )
            raw_json = (response.text or "").strip()
            if not raw_json:
                return None
            parsed = json.loads(raw_json)
            return parsed if isinstance(parsed, dict) else None
        except json.JSONDecodeError as exc:
            print(f"  [WARN] Invalid JSON from Gemini for {message['message_url']}: {exc}", flush=True)
            return None
        except Exception as exc:  # noqa: BLE001
            err_text = str(exc)
            if any(tok in err_text for tok in ("429", "RESOURCE_EXHAUSTED", "500", "503", "timeout")) and attempt < 3:
                backoff = 2 ** attempt
                print(f"  [WARN] Gemini transient error (attempt {attempt}/3), retrying in {backoff}s...", flush=True)
                time.sleep(backoff)
                continue
            print(f"  [ERROR] Gemini API failed for {message['message_url']}: {exc}", flush=True)
            return None

    return None


def normalize_and_validate_result(
    raw_message: str, ai_result: dict[str, Any]
) -> tuple[bool, int, dict[str, Any]]:
    """Enforce deterministic rejection guardrails on top of Gemini JSON."""
    is_valid = bool(ai_result.get("is_valid_lead", False))
    rejection_reason = ai_result.get("rejection_reason")
    red_flags = ai_result.get("red_flags") if isinstance(ai_result.get("red_flags"), list) else []
    lead_data = ai_result.get("lead_data") if isinstance(ai_result.get("lead_data"), dict) else {}

    try:
        lead_score = max(0, min(10, int(round(float(lead_data.get("lead_score", 0))))))
    except (TypeError, ValueError):
        lead_score = 0

    normalized: dict[str, Any] = {
        "product_name": lead_data.get("product_name"),
        "trade_type": str(lead_data.get("trade_type") or "UNKNOWN").upper(),
        "buyer_company": lead_data.get("buyer_company"),
        "quantity_mt": lead_data.get("quantity_mt"),
        "target_price": lead_data.get("target_price"),
        "incoterms": lead_data.get("incoterms"),
        "destination_port": lead_data.get("destination_port"),
        "payment_terms": lead_data.get("payment_terms"),
        "buyer_contact": lead_data.get("buyer_contact"),
        "is_corporate_email": bool(lead_data.get("is_corporate_email", False)),
        "lead_score": lead_score,
        "summary": lead_data.get("summary") or "",
    }

    if normalized["trade_type"] == "SELL":
        is_valid = False
        rejection_reason = rejection_reason or "Rejected: SELL offer / supplier advertisement."

    broker_flags = has_broker_red_flags(raw_message)
    if broker_flags:
        red_flags.extend(broker_flags)
        is_valid = False
        rejection_reason = rejection_reason or "Rejected: Broker chain keywords detected."

    contact_blob = f"{raw_message}\n{normalized.get('buyer_contact') or ''}"
    has_corp_email, only_free_email = inspect_email_domains(contact_blob)
    if has_corp_email:
        normalized["is_corporate_email"] = True
    elif only_free_email:
        normalized["is_corporate_email"] = False
        buyer_company = str(normalized.get("buyer_company") or "").strip()
        if not buyer_company and normalized["trade_type"] != "TENDER":
            red_flags.append("Free personal email only without verifiable company or tender")
            is_valid = False
            rejection_reason = rejection_reason or "Rejected: Free personal email with no verifiable company/tender."

    if not is_valid:
        normalized["lead_score"] = min(lead_score, 5)
        lead_score = normalized["lead_score"]

    return is_valid, lead_score, {
        "is_valid_lead": is_valid,
        "rejection_reason": rejection_reason,
        "red_flags": red_flags,
        "lead_data": normalized,
    }


def push_lead_to_tradeheaven(
    session: requests.Session,
    message: dict[str, str],
    lead_data: dict[str, Any],
    red_flags: list[str],
) -> bool:
    """POST a qualified buy lead to https://tradeheaven.net/api/ingest_lead.php."""
    payload = {
        "source_channel": message["source_channel"],
        "message_url": message["message_url"],
        "posted_at": message["posted_at"],
        "raw_message": message["raw_message"],
        "red_flags": red_flags,
        "lead_data": lead_data,
    }
    headers = {
        "X-API-Key": PHP_API_KEY,
        "Content-Type": "application/json",
        "Accept": "application/json",
    }

    try:
        res = session.post(INGEST_ENDPOINT, headers=headers, json=payload, timeout=REQUEST_TIMEOUT_SECONDS)
    except requests.RequestException as exc:
        print(f"  [PUSH ERROR] Network failure posting {message['message_url']}: {exc}", flush=True)
        return False

    status = res.status_code
    snippet = (res.text or "").strip().replace("\n", " ")[:200]
    if status == 200:
        print(
            f"  [PUSH OK] HTTP {status} | {message['message_url']} | "
            f"Product: {lead_data.get('product_name')} | Score: {lead_data.get('lead_score')}",
            flush=True,
        )
        return True
    if status == 401:
        print(
            f"  [PUSH FAILED] HTTP 401 (PHP_API_KEY mismatch) | {message['message_url']} | {snippet}",
            file=sys.stderr,
            flush=True,
        )
        return False

    print(
        f"  [PUSH FAILED] HTTP {status} | {message['message_url']} | {snippet}",
        file=sys.stderr,
        flush=True,
    )
    return False


def main() -> None:
    http_session = create_http_session()
    genai_client = genai.Client(api_key=GEMINI_API_KEY)

    seen_urls: set[str] = set()
    total_scraped = 0
    total_evaluated = 0
    total_qualified = 0
    total_pushed = 0
    total_rejected = 0

    print(f"\nStarting zero-login scrape across {len(TARGET_CHANNELS)} public Telegram channels...\n", flush=True)

    for idx, channel in enumerate(TARGET_CHANNELS, start=1):
        print(f"[{idx}/{len(TARGET_CHANNELS)}] Scraping @{channel} ...", flush=True)
        messages = scrape_public_channel(http_session, channel)
        print(f"  Found {len(messages)} candidate message(s) (>= {MIN_MESSAGE_LENGTH} chars).", flush=True)
        total_scraped += len(messages)

        for msg in messages:
            msg_url = msg["message_url"]
            if msg_url in seen_urls:
                continue
            seen_urls.add(msg_url)

            pre_flags = has_broker_red_flags(msg["raw_message"])
            if pre_flags:
                total_rejected += 1
                print(f"  [REJECTED - PREFILTER] {msg_url} | {pre_flags[0]}", flush=True)
                continue

            total_evaluated += 1
            ai_result = analyze_message_with_gemini(genai_client, msg)
            time.sleep(GEMINI_DELAY_SECONDS)

            if not ai_result:
                continue

            is_valid, lead_score, verified = normalize_and_validate_result(msg["raw_message"], ai_result)
            lead_data = verified["lead_data"]

            if is_valid and lead_score >= MIN_LEAD_SCORE:
                total_qualified += 1
                print(
                    f"  [QUALIFIED] {msg_url} | Type: {lead_data.get('trade_type')} | "
                    f"Product: {lead_data.get('product_name')} | Score: {lead_score}/10",
                    flush=True,
                )
                if push_lead_to_tradeheaven(http_session, msg, lead_data, verified["red_flags"]):
                    total_pushed += 1
            else:
                total_rejected += 1
                reason = verified.get("rejection_reason") or f"Score below threshold ({lead_score}/{MIN_LEAD_SCORE})"
                print(f"  [REJECTED] {msg_url} | {reason}", flush=True)

        if idx < len(TARGET_CHANNELS):
            time.sleep(CHANNEL_DELAY_SECONDS)

    print("\n=== Scrape Run Summary ===", flush=True)
    print(f"Channels scanned:   {len(TARGET_CHANNELS)}", flush=True)
    print(f"Messages scraped:   {total_scraped}", flush=True)
    print(f"Analyzed by Gemini: {total_evaluated}", flush=True)
    print(f"Qualified leads:    {total_qualified}", flush=True)
    print(f"Pushed (HTTP 200):  {total_pushed}", flush=True)
    print(f"Rejected messages:  {total_rejected}", flush=True)


if __name__ == "__main__":
    main()
