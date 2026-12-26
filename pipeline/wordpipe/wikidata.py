"""Trim Wikidata's lexicographical data (lexemes) into data/sources/wikidata/<lang>/.

Wikidata lexemes are CC0. For Arabic, English, Italian and Persian they add:
  - words the Wiktionary extracts lack,
  - other forms (Arabic verbs and nouns carry full inflection tables),
  - meanings with short glosses (Persian lexemes often have English glosses),
  - for many meanings, the Wikidata item the meaning stands for (P5137 "item for this sense"):
    two words in different languages whose meanings point at the same item mean the same
    thing, which the linker uses to tie them to one concept,
  - translations between meanings (P5972) and pronunciation (P898 IPA) where given.

The dump (https://dumps.wikimedia.org/wikidatawiki/entities/latest-lexemes.json.gz, about
680 MB) is streamed and never stored in the repo.
"""
from __future__ import annotations

import gzip
import json
import sys
from pathlib import Path
from typing import IO, Iterator

from . import sources
from .normalize import clean_arabic, clean_persian, search_key
from .wiktionary import MARKS

URL = "https://dumps.wikimedia.org/wikidatawiki/entities/latest-lexemes.json.gz"
LANG = {"Q1860": "en", "Q652": "it", "Q13955": "ar", "Q9168": "fa"}
POS = {
    "Q1084": "noun", "Q24905": "verb", "Q34698": "adj", "Q380057": "adv", "Q147276": "name",
    "Q36224": "pron", "Q4833830": "prep", "Q36484": "conj", "Q83034": "intj", "Q63116": "num",
    "Q187931": "phrase", "Q184511": "phrase", "Q576271": "det", "Q184943": "particle",
    "Q103184": "article", "Q1401131": "phrase", "Q102047": "suffix", "Q134830": "prefix",
}
FIX = {"ar": clean_arabic, "fa": clean_persian, "en": lambda s: s, "it": lambda s: s}
MAX_FORMS = 40
GLOSS_ORDER = {"en": ("en",), "it": ("en", "it"), "ar": ("en", "ar"), "fa": ("en", "fa")}


def _claim_values(claims: dict, prop: str) -> list:
    out = []
    for c in claims.get(prop, []) or []:
        v = (((c.get("mainsnak") or {}).get("datavalue") or {}).get("value"))
        if isinstance(v, dict) and "id" in v:
            out.append(v["id"])
        elif isinstance(v, str):
            out.append(v)
    return out


def _lemma(e: dict, lang: str) -> str:
    lemmas = e.get("lemmas") or {}
    for code in (lang, f"{lang}-arab", f"{lang}-latn"):
        if code in lemmas:
            return lemmas[code]["value"]
    if lemmas:
        return next(iter(lemmas.values()))["value"]
    return ""


def trim_entity(e: dict) -> dict | None:
    lang = LANG.get(e.get("language"))
    pos = POS.get(e.get("lexicalCategory"))
    if not lang or not pos:
        return None
    fix = FIX[lang]
    word = fix(_lemma(e, lang).strip())
    if not word or len(word) > 80:
        return None
    bare = MARKS.sub("", word) if lang in ("ar", "fa") else word
    out: dict = {"w": bare, "pos": pos, "id": e["id"], "src": "wikidata"}
    if bare != word:
        out["v"] = word
    seen = {search_key(word)}
    forms, ipa = [], None
    ipa = next(iter(_claim_values(e.get("claims") or {}, "P898")), None)
    for f in e.get("forms") or []:
        reps = f.get("representations") or {}
        rep = next((r["value"] for k, r in reps.items() if k.split("-")[0] == lang), None)
        if not rep:
            continue
        rep = fix(rep.strip())
        if not ipa and search_key(rep) == search_key(word):
            ipa = next(iter(_claim_values(f.get("claims") or {}, "P898")), None)
        k = search_key(rep)
        if k and k not in seen and len(forms) < MAX_FORMS:
            seen.add(k)
            forms.append(rep)
    if ipa:
        out["ipa"] = ipa
    if forms:
        out["forms"] = forms
    ss = []
    for s in e.get("senses") or []:
        glosses = s.get("glosses") or {}
        gl = next((g for g in GLOSS_ORDER[lang] if g in glosses), None)
        if not gl:
            continue
        g = " ".join(glosses[gl]["value"].split())
        if not g:
            continue
        item: dict = {"g": g[:400], "gl": gl, "id": s["id"]}
        claims = s.get("claims") or {}
        q = _claim_values(claims, "P5137")
        if q:
            item["item"] = q[0]
        tr = _claim_values(claims, "P5972")
        if tr:
            item["tr"] = tr[:20]
        ss.append(item)
    if ss:
        out["s"] = ss
    if "s" not in out and "forms" not in out:
        return None
    return out


def _stream(src: IO[str]) -> Iterator[dict]:
    for line in src:
        line = line.strip().rstrip(",")
        if not line.startswith("{"):
            continue
        if not any(q in line for q in LANG):  # cheap filter before parsing
            continue
        try:
            yield json.loads(line)
        except json.JSONDecodeError:
            continue


def trim(src: IO[str], source: str = URL) -> dict:
    rows: dict[str, list[dict]] = {lang: [] for lang in sources.SOURCES["wikidata"]["langs"]}
    read = 0
    for e in _stream(src):
        read += 1
        r = trim_entity(e)
        if r:
            rows[LANG[e["language"]]].append(r)
        if read % 100_000 == 0:
            print(f"  wikidata: read {read:,}", file=sys.stderr, flush=True)
    metas = {}
    for lang, rs in rows.items():
        meta = {"url": source, "words": len({r["w"] for r in rs}),
                "senses": sum(len(r.get("s", [])) for r in rs),
                "senses_with_item": sum(1 for r in rs for s in r.get("s", []) if "item" in s),
                "with_forms": sum(1 for r in rs if "forms" in r), "with_ipa": sum(1 for r in rs if "ipa" in r)}
        metas[lang] = sources.write(rs, "wikidata", lang, meta)
    return metas


def trim_path(path: str) -> dict:
    if path == "-":
        import io
        return trim(io.TextIOWrapper(sys.stdin.buffer, encoding="utf-8"))
    p = Path(path)
    opener = gzip.open if p.suffix == ".gz" else open
    with opener(p, "rt", encoding="utf-8") as f:
        return trim(f)
