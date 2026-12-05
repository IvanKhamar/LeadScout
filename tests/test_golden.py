"""The golden set is well-formed, and the comparison in tools/golden_check.py counts correctly."""

import json
from pathlib import Path

from tools.golden_check import Row, summarize, table

GOLDEN = Path(__file__).resolve().parent / "golden" / "golden-set.json"


def test_golden_set_is_complete():
    golden = json.loads(GOLDEN.read_text(encoding="utf-8"))
    companies = golden["companies"]
    assert 10 <= len(companies) <= 20
    assert len({c["companyKey"] for c in companies}) == len(companies)
    for c in companies:
        assert 0 <= c["expected"] <= 100
        assert c["company"] and c["roles"] and c["context"] and c["signalCount"] >= 1
        assert len(c["context"]) <= 400  # a short paraphrase, never a copied vacancy text


def test_golden_set_covers_the_whole_scale():
    scores = [c["expected"] for c in json.loads(GOLDEN.read_text(encoding="utf-8"))["companies"]]
    assert min(scores) <= 20 and max(scores) >= 80


def test_summary_counts_tolerance_and_failed_calls():
    rows = [Row("a", 80, 90, ""), Row("b", 20, 50, ""), Row("c", 50, None, "LLM call failed")]
    s = summarize(rows, 15)
    assert s == {"total": 3, "within": 1, "failed_calls": 1, "mae": 20.0}


def test_table_marks_each_row():
    text = table([Row("a", 80, 90, ""), Row("b", 50, None, "answer is not JSON")], 15, "mock")
    assert "| a | 80 | 90 | +10 | ok |" in text
    assert "| b | 50 | — | — | answer is not JSON |" in text
    assert "1/2" in text
