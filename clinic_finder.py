#!/usr/bin/env python3
"""
Clinic Website Finder
Continuously searches the web to find official websites for given clinic names.

Supported search backends (tried in order):
  1. DuckDuckGo (ddgs library, free, no key required)
  2. Google Custom Search JSON API (requires GOOGLE_API_KEY + GOOGLE_CSE_ID env vars)
  3. Bing Web Search API (requires BING_API_KEY env var)
  4. SerpAPI (requires SERPAPI_KEY env var)
  5. Bing HTML scraping (fallback, no key)

Set environment variables to unlock API-based backends:
  export GOOGLE_API_KEY=your_key
  export GOOGLE_CSE_ID=your_custom_search_engine_id
  export BING_API_KEY=your_azure_bing_key
  export SERPAPI_KEY=your_serpapi_key
"""

import csv
import logging
import os
import re
import time
from datetime import datetime
from pathlib import Path
from urllib.parse import quote_plus, urlparse, unquote

import requests
from bs4 import BeautifulSoup

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[
        logging.StreamHandler(),
        logging.FileHandler("clinic_finder.log"),
    ],
)
log = logging.getLogger(__name__)

OUTPUT_FILE = "clinic_results.csv"
SEARCH_INTERVAL = 10  # seconds between clinic searches

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (X11; Linux x86_64; rv:124.0) "
        "Gecko/20100101 Firefox/124.0"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.5",
}

SKIP_DOMAINS = {
    "google.com", "bing.com", "yahoo.com", "duckduckgo.com",
    "facebook.com", "twitter.com", "instagram.com", "linkedin.com",
    "youtube.com", "wikipedia.org", "yelp.com", "healthgrades.com",
    "zocdoc.com", "webmd.com", "vitals.com", "doximity.com",
    "reddit.com", "indeed.com", "glassdoor.com", "npiprofile.com",
    "wellness.com", "usnews.com",
}


# ---------------------------------------------------------------------------
# Search backends
# ---------------------------------------------------------------------------

def _search_ddgs(query: str, num_results: int = 5) -> list[dict]:
    """DuckDuckGo via the ddgs library (free, no API key)."""
    try:
        from ddgs import DDGS
    except ImportError:
        try:
            from duckduckgo_search import DDGS
        except ImportError:
            log.debug("ddgs/duckduckgo_search not installed; skipping DDG backend.")
            return []
    try:
        results = list(DDGS().text(query, max_results=num_results))
        return [{"title": r.get("title", ""), "url": r.get("href", "")} for r in results]
    except Exception as exc:
        log.debug("DDG search failed: %s", exc)
        return []


def _search_google_api(query: str, num_results: int = 5) -> list[dict]:
    """Google Custom Search JSON API (requires GOOGLE_API_KEY + GOOGLE_CSE_ID)."""
    api_key = os.getenv("GOOGLE_API_KEY")
    cse_id = os.getenv("GOOGLE_CSE_ID")
    if not api_key or not cse_id:
        return []
    try:
        url = "https://www.googleapis.com/customsearch/v1"
        params = {"key": api_key, "cx": cse_id, "q": query, "num": min(num_results, 10)}
        resp = requests.get(url, params=params, timeout=15)
        resp.raise_for_status()
        items = resp.json().get("items", [])
        return [{"title": it.get("title", ""), "url": it.get("link", "")} for it in items]
    except Exception as exc:
        log.debug("Google API search failed: %s", exc)
        return []


def _search_bing_api(query: str, num_results: int = 5) -> list[dict]:
    """Bing Web Search API (requires BING_API_KEY from Azure)."""
    api_key = os.getenv("BING_API_KEY")
    if not api_key:
        return []
    try:
        url = "https://api.bing.microsoft.com/v7.0/search"
        headers = {"Ocp-Apim-Subscription-Key": api_key}
        params = {"q": query, "count": num_results, "responseFilter": "Webpages"}
        resp = requests.get(url, headers=headers, params=params, timeout=15)
        resp.raise_for_status()
        pages = resp.json().get("webPages", {}).get("value", [])
        return [{"title": p.get("name", ""), "url": p.get("url", "")} for p in pages]
    except Exception as exc:
        log.debug("Bing API search failed: %s", exc)
        return []


def _search_serpapi(query: str, num_results: int = 5) -> list[dict]:
    """SerpAPI Google search (requires SERPAPI_KEY)."""
    api_key = os.getenv("SERPAPI_KEY")
    if not api_key:
        return []
    try:
        url = "https://serpapi.com/search"
        params = {"q": query, "api_key": api_key, "num": num_results, "engine": "google"}
        resp = requests.get(url, params=params, timeout=15)
        resp.raise_for_status()
        organic = resp.json().get("organic_results", [])
        return [{"title": r.get("title", ""), "url": r.get("link", "")} for r in organic]
    except Exception as exc:
        log.debug("SerpAPI search failed: %s", exc)
        return []


def _search_bing_html(query: str, num_results: int = 5) -> list[dict]:
    """Bing HTML scraping fallback (no API key, may be rate-limited)."""
    url = f"https://www.bing.com/search?q={quote_plus(query)}&count={num_results}"
    try:
        resp = requests.get(url, headers=HEADERS, timeout=15)
        resp.raise_for_status()
        soup = BeautifulSoup(resp.text, "html.parser")
        results = []
        for li in soup.select("li.b_algo"):
            a = li.select_one("h2 a")
            if a and a.get("href"):
                results.append({"title": a.get_text(strip=True), "url": a["href"]})
            if len(results) >= num_results:
                break
        return results
    except Exception as exc:
        log.debug("Bing HTML scraping failed: %s", exc)
        return []


def search_web(query: str, num_results: int = 5) -> list[dict]:
    """Try all available search backends in priority order."""
    backends = [
        ("DuckDuckGo", _search_ddgs),
        ("Google API", _search_google_api),
        ("Bing API", _search_bing_api),
        ("SerpAPI", _search_serpapi),
        ("Bing HTML", _search_bing_html),
    ]
    for name, fn in backends:
        results = fn(query, num_results)
        if results:
            log.debug("Backend '%s' returned %d results.", name, len(results))
            return results
        log.debug("Backend '%s' returned nothing.", name)
    return []


# ---------------------------------------------------------------------------
# Filtering & scoring
# ---------------------------------------------------------------------------

def _domain(url: str) -> str:
    try:
        return urlparse(url).netloc.lower().lstrip("www.")
    except Exception:
        return ""


def _is_directory_site(url: str) -> bool:
    return any(skip in _domain(url) for skip in SKIP_DOMAINS)


def _name_in_domain(clinic_name: str, url: str) -> bool:
    domain = _domain(url)
    words = re.findall(r"[a-z]+", clinic_name.lower())
    meaningful = [w for w in words if len(w) > 3]
    return any(w in domain for w in meaningful)


def _score(result: dict, clinic_name: str) -> int:
    """Higher is better."""
    url = result.get("url", "")
    title = result.get("title", "").lower()
    score = 0
    if _is_directory_site(url):
        return -1
    if _name_in_domain(clinic_name, url):
        score += 10
    name_words = re.findall(r"[a-z]+", clinic_name.lower())
    for w in name_words:
        if w in title:
            score += 2
    domain = _domain(url)
    for tld in [".org", ".com", ".net", ".health"]:
        if domain.endswith(tld):
            score += 1
            break
    return score


def best_result(results: list[dict], clinic_name: str) -> dict | None:
    ranked = sorted(results, key=lambda r: _score(r, clinic_name), reverse=True)
    for r in ranked:
        if _score(r, clinic_name) >= 0:
            return r
    return None


# ---------------------------------------------------------------------------
# Core logic
# ---------------------------------------------------------------------------

def find_website(clinic_name: str) -> dict:
    queries = [
        f'"{clinic_name}" official website',
        f"{clinic_name} clinic official site",
        f"{clinic_name} medical center",
    ]

    all_results: list[dict] = []
    for query in queries:
        log.info("  Query: %s", query)
        results = search_web(query)
        all_results.extend(results)
        time.sleep(1)  # be polite between queries

    pick = best_result(all_results, clinic_name)
    if pick:
        confidence = "high" if _name_in_domain(clinic_name, pick["url"]) else "low"
        return {
            "clinic_name": clinic_name,
            "website": pick["url"],
            "title": pick.get("title", ""),
            "confidence": confidence,
            "found_at": datetime.now().isoformat(),
        }
    return {
        "clinic_name": clinic_name,
        "website": None,
        "title": None,
        "confidence": "none",
        "found_at": datetime.now().isoformat(),
    }


# ---------------------------------------------------------------------------
# I/O helpers
# ---------------------------------------------------------------------------

def load_clinic_names(source: str) -> list[str]:
    """Load from a file (one per line) or a comma-separated string."""
    path = Path(source)
    if path.exists():
        lines = path.read_text(encoding="utf-8").splitlines()
        return [ln.strip() for ln in lines if ln.strip()]
    return [name.strip() for name in source.split(",") if name.strip()]


def load_existing_results(path: str) -> dict[str, dict]:
    existing: dict[str, dict] = {}
    if not Path(path).exists():
        return existing
    with open(path, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row.get("website"):
                existing[row["clinic_name"]] = row
    return existing


FIELDNAMES = ["clinic_name", "website", "title", "confidence", "found_at"]


def write_result(path: str, record: dict) -> None:
    write_header = not Path(path).exists()
    with open(path, "a", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=FIELDNAMES)
        if write_header:
            writer.writeheader()
        writer.writerow(record)


# ---------------------------------------------------------------------------
# Main loop
# ---------------------------------------------------------------------------

def run(clinic_source: str, interval: int = SEARCH_INTERVAL, loop: bool = True) -> None:
    """
    Process clinic names from `clinic_source`, write results to clinic_results.csv.

    Args:
        clinic_source: path to a text file (one name per line) or comma-separated names.
        interval:      seconds to wait between individual clinic searches.
        loop:          if True, keep re-scanning the source for new entries.
    """
    log.info("Clinic website finder started. Results -> %s", OUTPUT_FILE)
    log.info("Active API keys: Google=%s, Bing=%s, SerpAPI=%s",
             bool(os.getenv("GOOGLE_API_KEY")),
             bool(os.getenv("BING_API_KEY")),
             bool(os.getenv("SERPAPI_KEY")))

    while True:
        clinic_names = load_clinic_names(clinic_source)
        if not clinic_names:
            log.warning("No clinic names found in '%s'. Retrying in 60s.", clinic_source)
            time.sleep(60)
            continue

        existing = load_existing_results(OUTPUT_FILE)
        pending = [n for n in clinic_names if n not in existing]

        if not pending:
            if not loop:
                log.info("All clinics processed. Exiting.")
                break
            log.info("All %d clinics done. Rechecking in 60s.", len(clinic_names))
            time.sleep(60)
            continue

        log.info("%d to search, %d already done.", len(pending), len(existing))

        for clinic in pending:
            log.info("--- Searching: %s", clinic)
            result = find_website(clinic)
            write_result(OUTPUT_FILE, result)

            if result["website"]:
                log.info("  Found (%s): %s", result["confidence"], result["website"])
            else:
                log.info("  No website found.")

            time.sleep(interval)

        if not loop:
            break

        log.info("Cycle complete. Sleeping 60s before next cycle.")
        time.sleep(60)


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(
        description="Find clinic websites from a list of names.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument(
        "source",
        help="Path to a text file (one clinic per line) or comma-separated names.",
    )
    parser.add_argument(
        "--interval", type=int, default=SEARCH_INTERVAL,
        help="Seconds between searches (default: %(default)s).",
    )
    parser.add_argument(
        "--no-loop", action="store_true",
        help="Process the list once and exit.",
    )
    parser.add_argument(
        "--output", default=OUTPUT_FILE,
        help="CSV output file path (default: %(default)s).",
    )
    args = parser.parse_args()

    OUTPUT_FILE = args.output
    run(clinic_source=args.source, interval=args.interval, loop=not args.no_loop)
