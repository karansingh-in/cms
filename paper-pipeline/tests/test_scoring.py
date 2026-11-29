from pathlib import Path
import sys

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from scoring.keyword_score import score_one, score_papers  # noqa: E402

INTERESTS = ["language model agents", "retrieval augmented generation", "model security"]


def paper(title: str, abstract: str) -> dict:
    return {"title": title, "abstract": abstract}


def test_title_match_beats_abstract_match():
    in_title = paper("Language model agents for planning", "A study of graphs.")
    in_abstract = paper("A study of graphs", "We evaluate language model agents for planning.")
    assert score_one(INTERESTS, in_title)[0] > score_one(INTERESTS, in_abstract)[0]


def test_no_match_scores_zero():
    assert score_one(INTERESTS, paper("Quantum chromodynamics", "Lattice results."))[0] == 0


def test_multiple_interests_accumulate():
    both = paper("Language model agents and model security", "retrieval augmented generation")
    assert score_one(INTERESTS, both)[0] == 12


def test_empty_abstract_is_safe():
    assert score_papers(INTERESTS, [paper("Model security", "")]) == [5.0]


def test_ordering():
    papers = [
        paper("Graph theory", "Nothing relevant."),
        paper("Language model agents", "retrieval augmented generation"),
        paper("Model security", "Abstract only."),
    ]
    scores = score_papers(INTERESTS, papers)
    assert scores[1] > scores[2] > scores[0]


def test_why_read_names_the_matched_interests():
    _, matched = score_one(INTERESTS, paper("Model security", "Nothing else."))
    assert matched == ["model security"]
