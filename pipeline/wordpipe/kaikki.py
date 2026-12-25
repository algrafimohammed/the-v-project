"""Ingest a Wiktionary extract from kaikki.org (wiktextract JSONL) into the working database.

This only stages dictionary data next to the master data, with its source and
license on every row. Nothing here writes to data/; aligning a Wiktionary sense
with a concept stays a reviewed step.

Download the per-language files from https://kaikki.org (for example the
English, Arabic, Italian and Persian dictionaries) and keep them under raw/,
which git ignores.
"""
from __future__ import annotations

import gzip
import json
import sqlite3
from pathlib import Path
from typing import Iterator

from .data import REPO, load
from .normalize import clean_arabic, clean_persian

LICENSE = "CC BY-SA 4.0 and GFDL (Wiktionary), extracted with wiktextract (MIT)"
CODES = {"ar": "ar", "en": "en", "it": "it", "fa": "fa"}

# wiktextract sense tags -> our tag categories. Anything not listed is kept raw in the staging table.
TAG_MAP = {
    "archaic": ("period", "archaic"), "obsolete": ("period", "obsolete"), "dated": ("period", "dated"),
    "Classical": ("period", "classical"), "formal": ("register", "formal"), "literary": ("register", "literary"),
    "poetic": ("register", "poetic"), "informal": ("register", "informal"), "colloquial": ("register", "colloquial"),
    "slang": ("register", "slang"), "vulgar": ("register", "vulgar"), "UK": ("region", "uk"), "US": ("region", "us"),
}
TOPIC_MAP = {
    "religion": "religious", "Islam": "religious", "Christianity": "religious", "sports": "sport", "football": "sport",
    "music": "music", "computing": "computing", "games": "games", "card-games": "games", "chess": "chess",
    "botany": "botany", "astronomy": "astronomy", "meteorology": "meteorology", "geography": "geography",
    "grammar": "grammar", "linguistics": "linguistics", "electricity": "electricity", "optics": "optics",
    "chemistry": "chemistry", "medicine": "medicine", "cooking": "cooking", "finance": "finance", "law": "law",
    "politics": "politics",
}

STAGING_SQL = """
CREATE TABLE IF NOT EXISTS kaikki_senses (word TEXT, lang TEXT, pos TEXT, sense INTEGER, gloss TEXT, tags TEXT, mapped_tags TEXT, examples TEXT, source TEXT, license TEXT);
CREATE TABLE IF NOT EXISTS kaikki_forms (word TEXT, lang TEXT, form TEXT, tags TEXT, source TEXT, license TEXT);
CREATE TABLE IF NOT EXISTS kaikki_translations (word TEXT, lang TEXT, sense TEXT, target_lang TEXT, target_word TEXT, source TEXT, license TEXT);
"""


def _read(path: Path) -> Iterator[dict]:
    opener = gzip.open if path.suffix == ".gz" else open
    with opener(path, "rt", encoding="utf-8") as f:
        for raw in f:
            if raw.strip():
                yield json.loads(raw)


def map_tags(tags: list[str], topics: list[str]) -> dict[str, list[str]]:
    out: dict[str, list[str]] = {}
    for t in tags:
        if t in TAG_MAP:
            cat, val = TAG_MAP[t]
            out.setdefault(cat, []).append(val)
    for t in topics:
        if t in TOPIC_MAP:
            out.setdefault("domain", []).append(TOPIC_MAP[t])
    return {k: sorted(set(v)) for k, v in out.items()}


def ingest(path: Path, lang: str, db_path: Path = REPO / "build" / "work.sqlite", only_known: bool = True) -> dict:
    """Stage senses, forms and translations. With only_known, keep only words already in the master data."""
    fix = clean_persian if lang == "fa" else clean_arabic if lang == "ar" else (lambda s: s)
    known = {ln.row["lemma"] for ln in load().entries if ln.row["lang"] == lang} if only_known else None
    db_path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(db_path)
    db.executescript(STAGING_SQL)
    db.execute("DELETE FROM kaikki_senses WHERE lang = ?", (lang,))
    db.execute("DELETE FROM kaikki_forms WHERE lang = ?", (lang,))
    db.execute("DELETE FROM kaikki_translations WHERE lang = ?", (lang,))
    counts = {"words": 0, "senses": 0, "forms": 0, "translations": 0}
    src = f"kaikki.org:{path.name}"
    for row in _read(path):
        if row.get("lang_code") != CODES[lang]:
            continue
        word = fix(row.get("word", ""))
        if not word or (known is not None and word not in known):
            continue
        counts["words"] += 1
        for i, s in enumerate(row.get("senses", []), 1):
            tags, topics = s.get("tags", []), s.get("topics", [])
            db.execute("INSERT INTO kaikki_senses VALUES (?,?,?,?,?,?,?,?,?,?)", (
                word, lang, row.get("pos"), i, "; ".join(s.get("glosses", [])), json.dumps(tags + topics, ensure_ascii=False),
                json.dumps(map_tags(tags, topics), ensure_ascii=False), json.dumps([e.get("text") for e in s.get("examples", [])], ensure_ascii=False),
                src, LICENSE))
            counts["senses"] += 1
        for f in row.get("forms", []):
            if f.get("form"):
                db.execute("INSERT INTO kaikki_forms VALUES (?,?,?,?,?,?)", (word, lang, fix(f["form"]), json.dumps(f.get("tags", [])), src, LICENSE))
                counts["forms"] += 1
        for t in row.get("translations", []):
            code = t.get("code") or t.get("lang_code")
            if code in CODES.values() and t.get("word"):
                target = clean_persian(t["word"]) if code == "fa" else clean_arabic(t["word"]) if code == "ar" else t["word"]
                db.execute("INSERT INTO kaikki_translations VALUES (?,?,?,?,?,?,?)", (word, lang, t.get("sense"), code, target, src, LICENSE))
                counts["translations"] += 1
    db.commit()
    db.close()
    return counts
