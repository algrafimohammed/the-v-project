"""The study board's sentences: what the checks refuse, and what the app gets."""
import copy
import json
import re

import pytest

from conftest import ROOT, write_jsonl
from wordpipe.publish import write_sentences
from wordpipe.validate import validate_sentences

FOLDER = ROOT / "data" / "sentences"
ROWS = [json.loads(x) for x in (FOLDER / "sentences-001.jsonl").read_text(encoding="utf-8").splitlines()]
NOTES = [json.loads(x) for x in (FOLDER / "notes.jsonl").read_text(encoding="utf-8").splitlines()]


def check(tmp_path, rows, notes=NOTES):
    write_jsonl(tmp_path / "sentences-001.jsonl", rows)
    write_jsonl(tmp_path / "notes.jsonl", notes)
    return "\n".join(validate_sentences(tmp_path)[0])


def test_the_sentences_are_valid():
    errors, n = validate_sentences(FOLDER)
    assert errors == [] and n == len(ROWS)


def test_every_sentence_is_in_all_four_languages():
    for s in ROWS:
        assert {s["lang"], *s["to"]} == {"ar", "en", "it", "fa"}, s["id"]


def test_words_in_a_note_are_marked_with_their_language():
    for n in NOTES:
        for kind in ("text", "change", "where", "uses"):
            for lang, text in n.get(kind, {}).items():
                assert not re.search(r"\[(?!(?:ar|en|it|fa):[^\]]+\])", text), (n["id"], lang)
                if lang in ("en", "it"):
                    assert not re.search("[\u0600-\u06ff]", re.sub(r"\[[^\]]+\]", "", text)), (n["id"], lang)


@pytest.mark.parametrize("change, said", [
    (lambda w: w["notes"].clear(), "is on one side only"),
    (lambda w: w["orders"][0]["o"].pop(), "does not say every part once"),
    (lambda w: w["orders"][0].update(n="nowhere"), "no order note 'nowhere'"),
    (lambda w: w["orders"][0].pop("usual"), "no order is marked usual"),
    (lambda w: w.pop("tatoeba"), "needs its number"),
    (lambda w: w.update(grammar=["right"]), "no grammar note 'right'"),
])
def test_catches(tmp_path, change, said):
    rows = copy.deepcopy(ROWS)
    change(rows[0]["to"]["ar"][0])
    assert said in check(tmp_path, rows)


def test_a_note_needs_a_source_we_may_use(tmp_path):
    notes = copy.deepcopy(NOTES)
    del notes[0]["source"]
    notes[1]["source"]["license"] = "CC BY-NC 4.0"
    errors = check(tmp_path, ROWS, notes)
    assert "'source' is a required property" in errors and "CC BY-NC 4.0" in errors


def test_the_app_gets_the_sentences_and_the_notes_of_each_language(tmp_path):
    (tmp_path / "web").mkdir()
    m = write_sentences(ROOT / "data", tmp_path / "web")
    out = tmp_path / "web" / "sentences" / m["version"]
    assert m["count"] == len(ROWS) and json.loads((out / "list.json").read_text(encoding="utf-8")) == ROWS
    for lang in ("ar", "en", "it", "fa"):
        said = json.loads((out / f"notes-{lang}.json").read_text(encoding="utf-8"))
        assert set(said) == {n["id"] for n in NOTES}
        assert all(x["source"]["url"].startswith("https://") for x in said.values())
    assert write_sentences(tmp_path, tmp_path / "web") is None
