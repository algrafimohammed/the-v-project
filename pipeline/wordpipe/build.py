"""Builds the working SQLite database and the web app's per-language downloads.

The JSONL master in data/ is the only source of truth; everything written here
can be deleted and rebuilt.
"""
from __future__ import annotations

import json
import sqlite3
from pathlib import Path

from . import LANGS
from .data import DATA, REPO, load
from .normalize import search_key
from .validate import validate

BUILD = REPO / "build"
WEB_DATA = REPO / "web" / "static" / "data"

SCHEMA_SQL = """
CREATE TABLE concepts (id TEXT PRIMARY KEY, kind TEXT NOT NULL, gloss_ar TEXT, gloss_en TEXT, gloss_it TEXT, gloss_fa TEXT, status TEXT, sources TEXT);
CREATE TABLE entries (id TEXT PRIMARY KEY, lang TEXT NOT NULL, lemma TEXT NOT NULL, homograph INTEGER, vocalized TEXT, translit TEXT, pos TEXT, kind TEXT, forms TEXT, variety TEXT);
CREATE TABLE links (entry TEXT NOT NULL REFERENCES entries(id), concept TEXT NOT NULL REFERENCES concepts(id), rank INTEGER, pos TEXT, tags TEXT, sources TEXT, status TEXT, confidence REAL, example TEXT, PRIMARY KEY (entry, concept));
CREATE TABLE search (entry TEXT NOT NULL REFERENCES entries(id), key TEXT NOT NULL, compact TEXT NOT NULL, weight INTEGER NOT NULL);
CREATE INDEX search_compact ON search(compact);
CREATE VIRTUAL TABLE search_fts USING fts5(entry UNINDEXED, key, tokenize = 'unicode61 remove_diacritics 2');
"""


def _keys(e: dict) -> list[tuple[str, int]]:
    """Search keys for an entry with a weight: 3 lemma, 2 written forms, 1 transliteration."""
    out: dict[str, int] = {}
    for text, weight in [(e["lemma"], 3), (e.get("vocalized", ""), 3), *[(f, 2) for f in e.get("forms", [])], (e.get("translit", ""), 1)]:
        k = search_key(text)
        if k and out.get(k, 0) < weight:
            out[k] = weight
    return list(out.items())


def _write_db(path: Path, concepts, entries, links) -> None:
    if path.exists():
        path.unlink()
    db = sqlite3.connect(path)
    db.executescript(SCHEMA_SQL)
    db.executemany("INSERT INTO concepts VALUES (?,?,?,?,?,?,?,?)", [
        (c["id"], c["kind"], c["gloss"]["ar"], c["gloss"]["en"], c["gloss"]["it"], c["gloss"]["fa"], c["status"], json.dumps(c["sources"], ensure_ascii=False))
        for c in concepts])
    db.executemany("INSERT INTO entries VALUES (?,?,?,?,?,?,?,?,?,?)", [
        (e["id"], e["lang"], e["lemma"], e.get("homograph"), e.get("vocalized"), e.get("translit"), e["pos"], e["kind"], json.dumps(e.get("forms", []), ensure_ascii=False), e.get("variety"))
        for e in entries])
    db.executemany("INSERT INTO links VALUES (?,?,?,?,?,?,?,?,?)", [
        (l["entry"], l["concept"], l["rank"], l["pos"], json.dumps(l.get("tags", {}), ensure_ascii=False), json.dumps(l["sources"], ensure_ascii=False), l["status"], l.get("confidence"), json.dumps(l.get("example"), ensure_ascii=False) if l.get("example") else None)
        for l in links])
    rows = [(e["id"], k, k.replace(" ", ""), w) for e in entries for k, w in _keys(e)]
    db.executemany("INSERT INTO search VALUES (?,?,?,?)", rows)
    db.executemany("INSERT INTO search_fts VALUES (?,?)", [(r[0], r[1]) for r in rows])
    db.commit()
    db.execute("VACUUM")
    db.close()


def build(data_dir: Path = DATA, out_dir: Path = BUILD, web_dir: Path = WEB_DATA, quiet: bool = False,
          site_dir: Path | None = None, langs: tuple[str, ...] = LANGS, read=None) -> dict:
    """Validate the master data, write the working database, then the app's per-language
    downloads (see publish.py)."""
    from . import publish
    ds = load(data_dir)
    errors = validate(ds)
    if errors:
        raise SystemExit("Data is not valid; run `python -m wordpipe validate` to see the problems.")
    out_dir.mkdir(parents=True, exist_ok=True)
    _write_db(out_dir / "work.sqlite", [ln.row for ln in ds.concepts], [ln.row for ln in ds.entries], [ln.row for ln in ds.links])
    return publish.build_all(data_dir, web_dir, site_dir or out_dir / "site", quiet=quiet, langs=langs,
                             read=read or publish.read_language, tmp_dir=out_dir / "snapshots")
