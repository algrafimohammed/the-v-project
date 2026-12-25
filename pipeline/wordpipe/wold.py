"""English loanword data from WOLD, the World Loanword Database (Haspelmath and Tadmor, eds.;
lexibank's CLDF edition, CC BY 4.0), in data/sources/wold/en/.

WOLD's English vocabulary (Grant 2009) lists about 1,500 English words for core meanings, each
rated from "clearly borrowed" to "no evidence for borrowing", with the period it entered
English and, for loans, the word it was borrowed from and that word's earlier source, as the
linguists recorded them. Only what WOLD records is kept; no step is guessed.

One row per word and meaning, in the shared row shape plus:
  meaning   WOLD's meaning (Loanword Typology list)
  borrowed  WOLD's rating, e.g. "clearly borrowed"
  age       when the word entered English, as WOLD gives it
  e         the borrowing in the same step shape as data/etymology/ ("bor" for the immediate
            source, "der" for the earlier source WOLD names behind it; u = 1 where WOLD marks a
            source as uncertain); language codes are Wiktionary's where the name matches one
            in data/etymology/en/meta.json, and the WOLD name is kept as `ln`.
"""
from __future__ import annotations

import csv
import json
import tempfile
import urllib.request
from pathlib import Path

from . import sources
from .data import DATA

COMMIT = "1df62b9bdc7292b35982aea49b4d5bd1951f6f3e"
BASE = f"https://raw.githubusercontent.com/lexibank/wold/{COMMIT}/cldf/"
EXTRA_CODES = {"French (Anglo-Norman)": "xno", "Late Latin": "LL.", "Vulgar Latin": "VL.", "Greek": "grc",
               "Germanic": "gem", "Proto-Germanic": "gem-pro", "Celtic": "cel", "Tupí": "tpw",
               "Algonquian (Powhatan)": "pim", "Medieval Latin": "ML."}


def _get(name: str, dest: Path) -> Path:
    p = dest / name
    if not p.exists():
        with urllib.request.urlopen(BASE + name, timeout=300) as r, p.open("wb") as f:
            f.write(r.read())
    return p


def language_codes() -> dict[str, str]:
    codes = {}
    meta = DATA / "etymology" / "en" / "meta.json"
    if meta.exists():
        for code, name in json.loads(meta.read_text(encoding="utf-8")).get("names", {}).items():
            codes.setdefault(name, code)
    codes.update(EXTRA_CODES)
    return codes


def _node(b: dict, codes: dict[str, str]) -> dict:
    n: dict = {"t": b["Source_word"].strip()}
    code = codes.get(b["Source_languoid"])
    if code:
        n["l"] = code
    n["ln"] = b["Source_languoid"]
    if b.get("Source_meaning"):
        n["g"] = b["Source_meaning"].strip()
    if b.get("Source_certain") == "no":
        n["u"] = 1
    return n


def trim(source_dir: Path | None = None) -> dict:
    with tempfile.TemporaryDirectory(prefix="wold-") as tmp:
        base = Path(source_dir) if source_dir else Path(tmp)
        params = {p["ID"]: p for p in csv.DictReader(_get("parameters.csv", base).open(encoding="utf-8"))}
        loans: dict[str, list[dict]] = {}
        for b in csv.DictReader(_get("borrowings.csv", base).open(encoding="utf-8")):
            loans.setdefault(b["Target_Form_ID"], []).append(b)
        forms = [f for f in csv.DictReader(_get("forms.csv", base).open(encoding="utf-8")) if f["Language_ID"] == "English"]
    codes = language_codes()
    rows = []
    for f in forms:
        word = f["Value"].strip()
        if not word:
            continue
        row: dict = {"w": word, "pos": None, "src": "wold", "meaning": params.get(f["Parameter_ID"], {}).get("Name", ""),
                     "borrowed": f["Borrowed"].split(". ", 1)[-1]}
        if f.get("Age"):
            row["age"] = f["Age"]
        bs = loans.get(f["ID"], [])
        now = [b for b in bs if b["Source_relation"] == "immediate" and b["Source_word"].strip()]
        before = [b for b in bs if b["Source_relation"] == "earlier" and b["Source_word"].strip()]
        if now:
            nodes = [_node(b, codes) for b in now]
            if before:
                nodes[0]["e"] = [{"k": ["der"], "n": [_node(b, codes) for b in before]}]
            row["e"] = [{"k": ["bor"], "n": nodes}]
        rows.append(row)
    meta = {"url": BASE, "words": len({r["w"] for r in rows}), "borrowed": sum(1 for r in rows if "e" in r),
            "unmapped_languages": sorted({n["ln"] for r in rows for s in r.get("e", []) for n in s["n"] if "l" not in n})}
    return sources.write(rows, "wold", "en", meta)
