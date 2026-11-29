#!/usr/bin/env python3
"""Fetch yesterday's arXiv papers and store new ones in Firestore.

Only the official arXiv Atom API is used, with a delay between category requests.
No credentials are read from disk unless FIREBASE_SERVICE_ACCOUNT points at a file.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path

import yaml

from scoring.keyword_score import score_one

API = "https://export.arxiv.org/api/query"
NS = {"a": "http://www.w3.org/2005/Atom"}
ARXIV_ID = re.compile(r"(\d{4}\.\d{4,5})")


def load_config(path: Path) -> dict:
    with path.open(encoding="utf-8") as handle:
        config = yaml.safe_load(handle)
    for key in ("categories", "interests", "daily_pick_count", "request_delay_seconds", "max_results_per_category"):
        if key not in config:
            raise ValueError(f"config.yaml is missing {key}")
    return config


def previous_day() -> tuple[str, str]:
    """Two YYYYMMDDHHMM bounds for the UTC day before today."""
    yesterday = datetime.now(timezone.utc).date() - timedelta(days=1)
    return yesterday.strftime("%Y%m%d0000"), yesterday.strftime("%Y%m%d2359")


def parse_feed(payload: bytes) -> list[dict]:
    root = ET.fromstring(payload)
    papers = []
    for entry in root.findall("a:entry", NS):
        raw_id = (entry.findtext("a:id", default="", namespaces=NS) or "").strip()
        match = ARXIV_ID.search(raw_id)
        if not match:
            continue
        pdf = next(
            (link.get("href", "") for link in entry.findall("a:link", NS) if link.get("title") == "pdf"),
            raw_id.replace("/abs/", "/pdf/") + ".pdf",
        )
        papers.append(
            {
                "id": match.group(1),
                "title": " ".join((entry.findtext("a:title", default="", namespaces=NS) or "").split()),
                "authors": [
                    " ".join((author.findtext("a:name", default="", namespaces=NS) or "").split())
                    for author in entry.findall("a:author", NS)
                ],
                "abstract": " ".join((entry.findtext("a:summary", default="", namespaces=NS) or "").split()),
                "pdfUrl": pdf,
                "source": "",
                "publishedAt": (entry.findtext("a:published", default="", namespaces=NS) or "").strip(),
            }
        )
    return papers


def fetch_category(category: str, start: str, end: str, limit: int) -> list[dict]:
    query = f"cat:{category} AND submittedDate:[{start} TO {end}]"
    url = API + "?" + urllib.parse.urlencode(
        {
            "search_query": query,
            "start": 0,
            "max_results": limit,
            "sortBy": "submittedDate",
            "sortOrder": "descending",
        }
    )
    request = urllib.request.Request(url, headers={"User-Agent": "synesis-paper-feed/1.0 (personal study app)"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                payload = response.read()
            break
        except urllib.error.HTTPError as error:
            if error.code != 429 or attempt == 2:
                raise
            time.sleep(float(error.headers.get("Retry-After", 10)))
    else:
        raise RuntimeError(f"arXiv kept rejecting {category}")

    papers = parse_feed(payload)
    for paper in papers:
        paper["source"] = category
    return papers


def collect(config: dict) -> list[dict]:
    start, end = previous_day()
    papers: dict[str, dict] = {}
    delay = float(config["request_delay_seconds"])
    for index, category in enumerate(config["categories"]):
        if index:
            time.sleep(delay)
        for paper in fetch_category(category, start, end, int(config["max_results_per_category"])):
            papers.setdefault(paper["id"], paper)
    return list(papers.values())


def firestore():
    import firebase_admin
    from firebase_admin import credentials, firestore as admin_fs

    raw = os.environ.get("FIREBASE_SERVICE_ACCOUNT", "")
    if not raw:
        raise RuntimeError("FIREBASE_SERVICE_ACCOUNT is not set (JSON text or path to the key file).")
    credential = credentials.Certificate(json.loads(raw) if raw.lstrip().startswith("{") else raw)
    if not firebase_admin._apps:
        firebase_admin.initialize_app(credential)
    return admin_fs.client()


def enrich(papers: list[dict], config: dict) -> list[dict]:
    """Score every paper; only the daily picks carry a digest date."""
    interests = config["interests"]
    scored = [(paper, *score_one(interests, paper)) for paper in papers]
    scored.sort(key=lambda row: -row[1])
    digest_date = datetime.now(timezone.utc).date().isoformat()
    picks = int(config["daily_pick_count"])
    for rank, (paper, score, matched) in enumerate(scored):
        paper["score"] = score
        paper["whyRead"] = f"Matches: {', '.join(matched)}." if matched else "New in your categories."
        paper["topics"] = matched
        paper["date"] = digest_date if rank < picks else None
    return papers


def store(papers: list[dict]) -> int:
    database = firestore()
    collection = database.collection("papers")
    existing = {doc.id for doc in collection.stream()}
    fetched_at = datetime.now(timezone.utc).isoformat()
    written = 0
    for paper in papers:
        if paper["id"] in existing:
            continue
        collection.document(paper["id"]).set(
            {
                "title": paper["title"],
                "authors": paper["authors"],
                "abstract": paper["abstract"],
                "pdfUrl": paper["pdfUrl"],
                "source": paper["source"],
                "publishedAt": paper["publishedAt"],
                "score": paper.get("score", 0),
                "whyRead": paper.get("whyRead", ""),
                "topics": paper.get("topics", []),
                "fetchedAt": fetched_at,
                "date": paper.get("date"),
            }
        )
        written += 1
    return written


def push_digest(count: int) -> int:
    """One notification per device after the digest is written."""
    from firebase_admin import messaging

    database = firestore()
    tokens = [
        device.id
        for user in database.collection("users").stream()
        for device in user.reference.collection("devices").stream()
    ]
    if not tokens:
        return 0
    response = messaging.send_each_for_multicast(
        messaging.MulticastMessage(
            notification=messaging.Notification(
                title="Synesis",
                body=f"{count} new paper{'s' if count != 1 else ''} today",
            ),
            tokens=tokens,
        )
    )
    return response.success_count


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", default=str(Path(__file__).with_name("config.yaml")))
    parser.add_argument("--dry-run", action="store_true", help="print papers instead of writing to Firestore")
    args = parser.parse_args()

    config = load_config(Path(args.config))
    papers = enrich(collect(config), config)
    picks = sum(1 for paper in papers if paper["date"])
    print(f"Fetched {len(papers)} papers for {previous_day()[0][:8]}; {picks} picked as today's digest.")

    if args.dry_run:
        for paper in papers[:10]:
            print(f"  {paper['id']}  {paper['source']}  {paper['title'][:90]}")
        if len(papers) > 10:
            print(f"  ... {len(papers) - 10} more")
        return 0

    written = store(papers)
    sent = push_digest(picks) if picks else 0
    print(f"Wrote {written} new papers to Firestore; sent {sent} push notifications.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
