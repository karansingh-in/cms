"""Transparent keyword scoring: no model, no API call, no hidden weights."""

from __future__ import annotations


def score_one(interest_texts: list[str], paper: dict) -> tuple[float, list[str]]:
    title = " ".join(str(paper.get("title", "")).lower().split())
    abstract = " ".join(str(paper.get("abstract", "")).lower().split())
    score = 0.0
    matched: list[str] = []

    for raw in interest_texts:
        term = " ".join(str(raw).lower().split())
        if not term:
            continue
        words = [word for word in term.split() if len(word) > 3]
        hit = term in title or (words and all(word in title for word in words))
        abstract_hit = term in abstract or (words and all(word in abstract for word in words))
        if hit:
            score += 5
            matched.append(raw)
        elif abstract_hit:
            score += 2
            matched.append(raw)

    return score, matched[:3]


def score_papers(interest_texts: list[str], papers: list[dict]) -> list[float]:
    return [score_one(interest_texts, paper)[0] for paper in papers]
