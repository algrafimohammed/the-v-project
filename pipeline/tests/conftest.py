import json
import shutil
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "pipeline"))


@pytest.fixture
def data_copy(tmp_path):
    """A writable copy of the master data."""
    dst = tmp_path / "data"
    shutil.copytree(ROOT / "data", dst)
    return dst


def _hash(text: str, n: int) -> str:
    from wordpipe.linking import _hash as h
    return h(text, n)


ROWS = {
    "en": [
        {"w": "eye", "pos": "noun", "ipa": "/aɪ/", "forms": ["eyes"], "s": [{"g": "organ of sight"}, {"g": "a hole in a needle", "tags": ["archaic", "figuratively"]}, {"g": "A look.; A meaningful stare."}]},
        {"w": "eyeball", "pos": "noun", "s": [{"g": "the ball of the eye"}]},
        {"w": "eyen", "pos": "noun", "of": ["eye"]},
    ],
    "ar": [{"w": "عين", "pos": "noun", "v": "عَيْن", "forms": ["عُيُون"], "s": [{"g": "eye (organ)"}, {"g": "spring (of water)", "tags": ["literary", "obsolete"]}]}],
    "it": [{"w": "occhio", "pos": "noun", "forms": ["occhi"], "s": [{"g": "eye (organ)"}]}],
    "fa": [{"w": "چشم", "pos": "noun", "s": [{"g": "eye (organ)"}]}],
}


def sid(lang, word, gloss, pos="noun"):
    return f"{lang}:{word}|{pos}|{_hash(gloss, 8)}"


def write_jsonl(path, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8")


@pytest.fixture
def small_data(tmp_path):
    """The master data, plus a tiny dictionary layer: one shared 'organ' meaning in four languages."""
    d = tmp_path / "data"
    d.mkdir()
    for name in ("concepts.jsonl", "tags.json", "wordlist.json"):
        shutil.copy(ROOT / "data" / name, d / name)
    for lang in ("ar", "en", "it", "fa"):
        shutil.copytree(ROOT / "data" / lang, d / lang)
    write_jsonl(d / "linked" / "concepts-001.jsonl", [
        {"id": "wk_eye", "kind": "meaning", "gloss": {"en": "organ"}, "definition": "An organ through which animals see.", "status": "proposed"},
        {"id": "wk_ball", "kind": "meaning", "gloss": {"en": "eyeball"}, "status": "proposed"},
    ])
    link = lambda concept, s, word, **kw: {"concept": concept, "sense": s, "word": word, "pos": "noun", "confidence": 0.9, "method": "table+gloss", "source": "dictionary", "status": "proposed", **kw}
    write_jsonl(d / "linked" / "en" / "links-001.jsonl", [link("wk_eye", sid("en", "eye", "organ of sight"), "eye"), link("wk_ball", sid("en", "eyeball", "the ball of the eye"), "eyeball")])
    write_jsonl(d / "linked" / "ar" / "links-001.jsonl", [link("wk_eye", sid("ar", "عين", "eye (organ)"), "عين")])
    write_jsonl(d / "linked" / "it" / "links-001.jsonl", [
        link("wk_eye", sid("it", "occhio", "eye (organ)"), "occhio"),
        link("wk_eye", "it:pupilla|noun|word", "pupilla", method="table-word-only", dictionaries=["Italian Wiktionary"]),
    ])
    write_jsonl(d / "linked" / "fa" / "links-001.jsonl", [link("wk_eye", sid("fa", "چشم", "eye (organ)"), "چشم"), link("wk_ball", "fa:تخم چشم|noun|word", "تخم چشم", method="table-word-only")])
    write_jsonl(d / "ai" / "links" / "ar-001.jsonl", [{"concept": "wk_ball", "sense": sid("ar", "عين", "spring (of water)"), "confidence": 0.75, "method": "ai-agree"}])
    write_jsonl(d / "ai" / "rejected" / "fa-001.jsonl", [{"concept": "wk_ball", "sense": "fa:تخم چشم|noun|word"}])
    write_jsonl(d / "examples" / "en" / "examples-001.jsonl", [{"w": "eye", "ex": [{"id": 1, "t": "Close your eyes.", "tr": {"it": {"id": 2, "t": "Chiudi gli occhi."}}}]}])
    return d


