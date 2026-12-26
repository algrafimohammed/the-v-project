import json

from wordpipe.data import load
from wordpipe.validate import validate


def test_master_data_is_valid():
    ds = load()
    assert validate(ds) == []


def _append(path, row):
    with path.open("a", encoding="utf-8") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")


def test_catches_broken_lines(data_copy):
    links = data_copy / "en" / "links.jsonl"
    _append(links, {"entry": "en:nope", "concept": "eye_organ", "rank": 1, "pos": "noun", "sources": [{"type": "ai"}], "status": "proposed"})
    _append(links, {"entry": "en:eye", "concept": "missing_concept", "rank": 9, "pos": "noun", "sources": [{"type": "ai"}], "status": "proposed"})
    _append(links, {"entry": "en:eye", "concept": "spy", "rank": 5, "pos": "noun", "tags": {"register": ["silly"]}, "sources": [{"type": "ai"}], "status": "approved"})
    (data_copy / "fa" / "entries.jsonl").open("a", encoding="utf-8").write('{"id":"fa:كليد","lang":"fa","lemma":"كليد","pos":"noun","kind":"word"}\n{not json\n')
    errors = "\n".join(validate(load(data_copy)))
    assert "entry 'en:nope' does not exist" in errors
    assert "concept 'missing_concept' does not exist" in errors
    assert "register='silly' is not in tags.json" in errors
    assert "approved links need a review record" in errors
    assert "Persian uses ی and ک" in errors
    assert "not valid JSON" in errors
    assert "ranks for 'en:eye'" in errors
    assert "needs at least one usage tag" in errors


def test_an_approval_says_who_and_when(data_copy):
    links = data_copy / "en" / "links.jsonl"
    row = {"entry": "en:eye", "concept": "spy", "rank": 5, "pos": "noun", "sources": [{"type": "ai"}], "status": "approved"}
    for review in ({}, {"by": "Mohammed"}, {"by": "", "date": "2026-12-26"}):
        _append(links, {**row, "review": review})
    lines = links.read_text(encoding="utf-8").count("\n")
    errors = validate(load(data_copy))
    for n, missing in ((lines - 2, "'by' is a required"), (lines - 1, "'date' is a required"), (lines, "review/by")):
        assert any(f"links.jsonl:{n}: " in e and missing in e for e in errors), (n, missing)
