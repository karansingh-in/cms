"""The expected ordering for the future embedding scorer.

These tests are xfail until score_papers is implemented; they pin the intent.
"""

from pathlib import Path
import sys

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from scoring.embedding_score import score_papers  # noqa: E402

INTERESTS = [
    "retrieval augmented generation for factual grounding",
    "language model agents that use tools",
]

# Deliberately shuffled: the obvious order is RAG, tool-using agents, tool survey, then the three unrelated papers.
PAPERS = [
    {"title": "Survey of graph neural networks", "abstract": "We review message passing on molecular graphs."},
    {"title": "Tool use in large language models", "abstract": "Agents call a calculator and a search engine."},
    {"title": "Cache replacement policies", "abstract": "A new eviction rule for solid state drives."},
    {"title": "Grounding generation in retrieved documents", "abstract": "A RAG system reduces hallucination."},
    {"title": "Agents that plan with external tools", "abstract": "Language models decompose tasks and call APIs."},
    {"title": "Protein folding with diffusion models", "abstract": "We predict structures from sequence."},
]
EXPECTED = [3, 4, 1, 0, 2, 5]


@pytest.mark.xfail(raises=NotImplementedError, strict=True)
def test_embedding_relevance_order():
    scores = score_papers(INTERESTS, PAPERS)
    assert sorted(range(len(PAPERS)), key=lambda i: -scores[i]) == EXPECTED
