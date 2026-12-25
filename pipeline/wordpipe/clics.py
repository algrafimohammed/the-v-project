"""Colexifications from CLICS⁴ (Tjuka, Forkel, Rzymski and List 2026, CC BY 4.0), in data/clics/.

A colexification is one word carrying two meanings, as Arabic عين carries both "eye" and
"spring of water". CLICS⁴ counts, for 1,730 Concepticon meanings, how many languages and
language families use one word for a pair of meanings, from 95 datasets in 3,447 varieties.
A pair shared across many unrelated families is a common way languages divide meaning, which
helps the review judge whether two meanings a word links are plausibly one word's meanings.

Kept: every pair seen in at least two language families (MIN_FAMILIES), with its counts, and,
when one of our four languages shows it in CLICS's own data, which (`ours`). `concepts.jsonl`
maps CLICS concept names to Concepticon ids, the ids NorthEuraLex meanings carry in
data/linked/ (field `concepticon`). The CLDF tables come from the clics4 repository (pinned
commit) into a temporary folder.
"""
from __future__ import annotations

import csv
import io
import json
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path

from .data import DATA

OUT = DATA / "clics"
COMMIT = "1ddece619d026d7fc11a4dcab3fa71ecd059efe7"
BASE = f"https://raw.githubusercontent.com/clics/clics4/{COMMIT}/cldf/"
LICENSE = "CC BY 4.0 (CLICS⁴, Tjuka, Forkel, Rzymski and List 2026, https://doi.org/10.5281/zenodo.16900179)"
MIN_FAMILIES = 2
OURS = {"stan1318": "ar", "stan1293": "en", "ital1282": "it", "west2369": "fa", "iran1290": "fa"}


def _rows(zip_path: Path):
    csv.field_size_limit(sys.maxsize)
    with zipfile.ZipFile(zip_path) as z:
        name = z.namelist()[0]
        yield from csv.DictReader(io.TextIOWrapper(z.open(name), encoding="utf-8"))


def _get(name: str, dest: Path) -> Path:
    p = dest / name
    if not p.exists():
        with urllib.request.urlopen(BASE + name, timeout=300) as r, p.open("wb") as f:
            f.write(r.read())
    return p


def build(source_dir: Path | None = None, out_dir: Path = OUT) -> dict:
    with tempfile.TemporaryDirectory(prefix="clics-") as tmp:
        base = Path(source_dir) if source_dir else Path(tmp)
        concepts = [{"id": c["ID"], "gloss": c["Concepticon_Gloss"], "concepticon": c["Concepticon_ID"],
                     "families": int(c["Family_Count"] or 0)}
                    for c in _rows(_get("concepts.csv.zip", base))]
        pairs = []
        for r in _rows(_get("colexifications.csv.zip", base)):
            fam = int(r["Family_Count"] or 0)
            if fam < MIN_FAMILIES:
                continue
            row = {"a": r["Source_Concept"], "b": r["Target_Concept"], "families": fam,
                   "languages": int(r["Language_Count"] or 0), "varieties": int(r["Variety_Count"] or 0)}
            ours = sorted({OURS[g] for g in (r.get("Languages") or "").split() if g in OURS})
            if ours:
                row["ours"] = ours
            pairs.append(row)
    pairs.sort(key=lambda p: (-p["families"], p["a"], p["b"]))
    out_dir.mkdir(parents=True, exist_ok=True)
    for name, rows in (("concepts.jsonl", sorted(concepts, key=lambda c: c["gloss"])), ("colexifications.jsonl", pairs)):
        with (out_dir / name).open("w", encoding="utf-8", newline="\n") as f:
            for r in rows:
                f.write(json.dumps(r, ensure_ascii=False, separators=(",", ":")) + "\n")
    meta = {"source": "CLICS⁴ v1.0", "license": LICENSE, "url": BASE, "min_families": MIN_FAMILIES,
            "concepts": len(concepts), "colexifications": len(pairs),
            "in_our_languages": {lang: sum(1 for p in pairs if lang in p.get("ours", [])) for lang in ("ar", "en", "it", "fa")}}
    (out_dir / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    return meta
