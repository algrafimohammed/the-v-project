"""Trim open wordnets into data/wordnet/ so linking can use them as a second dictionary.

A wordnet groups words that share one meaning into a synset. The Open Multilingual Wordnet
(OMW) keys the Arabic and Italian wordnets to Princeton WordNet 3.0 synsets, so one synset id
ties English, Arabic and Italian words to the same meaning. That is exactly the kind of
cross-language link the app needs, made by lexicographers rather than guessed.

Sources (all allow redistribution and adaptation, also commercially; see data/wordnet/README.md):
  pwn  Princeton WordNet 3.0: English words and glosses     WordNet 3.0 license (keep the notice)
  awn  Arabic WordNet v2 (as packaged by OMW)                CC BY-SA 3.0
  mwn  MultiWordNet 1.5 Italian (as packaged by OMW)         CC BY 3.0
  iwn  ItalWordNet (as packaged by OMW)                      ODC-BY 1.0
  fwn  Persian WordNet (Montazery, as packaged by OMW)       no formal licence: the author's note says it is
                                                             free to use anywhere (kept separable: --skip fwn)

Downloads are read into a temporary folder and deleted afterwards. Only synsets that have at
least one Arabic, Italian or Persian word are kept: an English-only synset adds no link across languages.

One line per synset in data/wordnet/synsets-NNN.jsonl:
  id    Princeton WordNet 3.0 synset id, e.g. "05311054-n" (satellite adjectives use -a)
  pos   noun, verb, adj or adv
  gloss the English definition (examples left out)
  en    English words, in WordNet's order
  ar/it/fa [{"w": word, "by": [source codes]}]
  def   {"it": Italian definition}, when ItalWordNet or MultiWordNet has one
"""
from __future__ import annotations

import json
import re
import tempfile
import urllib.request
import zipfile
from collections import Counter, defaultdict
from pathlib import Path
from typing import Iterable, Iterator

from .data import DATA
from .normalize import clean_arabic, clean_persian

OUT = DATA / "wordnet"
SHARD_BYTES = 45_000_000

OMW_COMMIT = "406bf83b3c507a3d1f26e88252d5d66893fd36bf"
NLTK_COMMIT = "550b6625bcef1f2abff2ff770a5a0d272c9c6b2a"
OMW_RAW = f"https://raw.githubusercontent.com/omwn/omw-data/{OMW_COMMIT}/wns/"
PWN_URL = f"https://raw.githubusercontent.com/nltk/nltk_data/{NLTK_COMMIT}/packages/corpora/wordnet.zip"

# Open English Wordnet (CC BY 4.0, a continued and corrected Princeton WordNet). Its synset ids
# are its own; the Collaborative Interlingual Index (CILI, CC BY 4.0) maps them to Princeton 3.0,
# whose ids the Arabic, Italian and Persian wordnets use.
OEWN_COMMIT = "31eff7383c1e4e23e795047ee6ffa5299cc21155"  # 2026-edition
OEWN_RAW = f"https://raw.githubusercontent.com/globalwordnet/english-wordnet/{OEWN_COMMIT}/src/yaml/"
CILI_URL = "https://raw.githubusercontent.com/globalwordnet/cili/a895d7ecb18019dda3443f98901e59d81ce8722b/ili-map-pwn30.tab"
OEWN_FILES = [f"{p}.{n}" for p, ns in {
    "adj": ("all", "pert", "ppl"),
    "noun": ("Tops", "act", "animal", "artifact", "attribute", "body", "cognition", "communication", "event", "feeling",
             "food", "group", "location", "motive", "object", "person", "phenomenon", "plant", "possession", "process",
             "quantity", "relation", "shape", "state", "substance", "time"),
    "verb": ("body", "change", "cognition", "communication", "competition", "consumption", "contact", "creation",
             "emotion", "motion", "perception", "possession", "social", "stative", "weather"),
}.items() for n in ns]  # adverbs are not in the 2026 source folder; they keep Princeton 3.0's words

SOURCES = {
    "pwn": {"name": "Princeton WordNet 3.0", "license": "WordNet 3.0 license", "url": PWN_URL,
            "home": "https://wordnet.princeton.edu/"},
    "oewn": {"name": "Open English Wordnet 2026", "license": "CC BY 4.0 (and the WordNet license for what it keeps from Princeton)",
             "url": OEWN_RAW, "home": "https://en-word.net/", "ili_map": CILI_URL},
    "awn": {"name": "Arabic WordNet", "license": "CC BY-SA 3.0", "url": OMW_RAW + "arb/wn-data-arb.tab",
            "home": "http://globalwordnet.org/resources/arabic-wordnet/", "lang": "ar"},
    "mwn": {"name": "MultiWordNet", "license": "CC BY 3.0", "url": OMW_RAW + "ita/wn-data-ita.tab",
            "home": "https://multiwordnet.fbk.eu/", "lang": "it"},
    "iwn": {"name": "ItalWordNet", "license": "ODC-BY 1.0", "url": OMW_RAW + "iwn/wn-data-ita.tab",
            "home": "http://www.ilc.cnr.it/en/content/italwordnet", "lang": "it"},
    # No formal licence: the author's note (wns/fas/LICENSE in omw-data) says it is free to use
    # anywhere. Added on Mohammed's decision (2026-12-18). To take it out, run
    # `trim-wordnet --skip fwn` and then `link-wiktionary`.
    "fwn": {"name": "Persian WordNet", "license": "no formal licence (author: free to use anywhere)",
            "url": OMW_RAW + "fas/wn-data-fas.tab", "home": "http://www.pwn.ir", "lang": "fa"},
}
WORDNET_LANGS = ("ar", "it", "fa")
POS = {"n": "noun", "v": "verb", "a": "adj", "s": "adj", "r": "adv"}
LETTERS = {"ar": re.compile(r"[\u0621-\u064A]"), "fa": re.compile(r"[\u0621-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC]"),
           "it": re.compile(r"[A-Za-zÀ-ÿ]")}
JUNK = re.compile(r"[0-9=()\[\]{}<>/|\\@#*+]")


def _download(url: str, dest: Path) -> Path:
    dest.parent.mkdir(parents=True, exist_ok=True)
    part = dest.with_name(dest.name + ".part")      # its own name only once it is whole: a file that is there is used as it is
    with urllib.request.urlopen(url, timeout=300) as r, part.open("wb") as f:
        while chunk := r.read(1 << 20):
            f.write(chunk)
    part.replace(dest)
    return dest


def synset_id(offset: str, pos: str) -> str:
    """'05311054', 's' -> '05311054-a' (OMW writes satellite adjectives as plain adjectives)."""
    return f"{int(offset):08d}-{'a' if pos == 's' else pos}"


def read_pwn(zip_path: Path) -> dict[str, dict]:
    """Princeton WordNet 3.0 data.* files -> {synset id: {pos, gloss, en}}."""
    out: dict[str, dict] = {}
    with zipfile.ZipFile(zip_path) as z:
        for part in ("noun", "verb", "adj", "adv"):
            text = z.read(f"wordnet/data.{part}").decode("utf-8", errors="replace")
            for line in text.splitlines():
                if not line or line.startswith(" "):
                    continue  # the license header lines start with two spaces
                head, _, gloss = line.partition(" | ")
                f = head.split()
                offset, ss_type, n = f[0], f[2], int(f[3], 16)
                words = [f[4 + 2 * k] for k in range(n)]
                en = []
                for w in words:
                    w = re.sub(r"\([a-z]+\)$", "", w).replace("_", " ")  # drop adjective markers like (a)
                    if w not in en:
                        en.append(w)
                out[synset_id(offset, ss_type)] = {"pos": POS[ss_type], "gloss": definition(gloss), "en": en}
    return out


def read_oewn(folder: Path, ili_map: Path) -> dict[str, dict]:
    """Open English Wordnet synsets keyed by their Princeton 3.0 id: {pwn id: {en, gloss}}."""
    to_pwn = {}
    for line in ili_map.read_text(encoding="utf-8").splitlines():
        parts = line.split("\t")
        if len(parts) == 2:
            to_pwn[parts[0]] = parts[1].strip().replace("-s", "-a")
    out: dict[str, dict] = {}
    head = re.compile(r"^(\d{8}-[a-z]):\s*$")
    for name in OEWN_FILES:
        path = folder / f"{name}.yaml"
        if not path.exists():
            continue
        cur, field = None, None
        with path.open(encoding="utf-8") as f:
            for raw in f:
                m = head.match(raw)
                if m:
                    cur = {"en": [], "defs": [], "ili": ""}
                    out_key = m.group(1)
                    out[out_key] = cur
                    field = None
                    continue
                if cur is None:
                    continue
                if raw.startswith("  ") and not raw.startswith("  -") and not raw.startswith("   "):
                    key, _, val = raw.strip().partition(":")
                    field = key
                    if key == "ili":
                        cur["ili"] = val.strip()
                    continue
                if raw.startswith("  - ") and field in ("members", "definition"):
                    (cur["en"] if field == "members" else cur["defs"]).append(raw[4:].strip())
                elif raw.startswith("    ") and field in ("members", "definition"):
                    lst = cur["en"] if field == "members" else cur["defs"]
                    if lst:
                        lst[-1] += " " + raw.strip()  # a long value folded onto the next line
    def unquote(v: str) -> str:
        if len(v) >= 2 and v[0] == v[-1] and v[0] in "'\"":
            v = v[1:-1].replace("''", "'") if v[0] == "'" else v[1:-1]
        return v

    by_pwn = {}
    for sid, x in out.items():
        x["en"] = [unquote(v) for v in x["en"]]
        x["defs"] = [unquote(v) for v in x["defs"]]
        pwn = to_pwn.get(x["ili"])
        if pwn and x["en"]:
            by_pwn[pwn] = {"en": list(dict.fromkeys(x["en"])), "gloss": x["defs"][0][:300] if x["defs"] else ""}
    return by_pwn


def definition(gloss: str) -> str:
    """The definition part of a WordNet gloss, without its quoted examples."""
    g = gloss.strip()
    m = re.search(r';\s*"', g)
    if m:
        g = g[: m.start()]
    return g.strip().rstrip(";").strip()[:300]


def read_omw(path: Path, lang: str) -> Iterator[tuple[str, str, str]]:
    """OMW .tab rows -> (synset id, kind, text) with kind 'lemma' or 'def'."""
    with path.open(encoding="utf-8") as f:
        for raw in f:
            if raw.startswith("#") or not raw.strip():
                continue
            parts = raw.rstrip("\n").split("\t")
            if len(parts) < 3:
                continue
            sid, kind = parts[0], parts[1]
            sid = sid[:-1] + "a" if sid.endswith("-s") else sid
            if kind == "lemma" or kind.endswith(":lemma"):
                yield sid, "lemma", parts[2]
            elif kind.endswith(":def") and len(parts) >= 4:
                yield sid, "def", parts[3]


# MultiWordNet writes these where Italian has no word for a meaning, or only a phrase that explains it.
NO_WORD = {"GAP!", "PSEUDOGAP!"}


def clean_lemma(text: str, lang: str) -> str:
    w = " ".join(text.replace("_", " ").split())
    if lang == "ar":
        w = clean_arabic(w)
    elif lang == "fa":
        w = clean_persian(w)
    if len(w) < 2 or len(w) > 60 or JUNK.search(w) or not LETTERS[lang].search(w) or w in NO_WORD:
        return ""
    if lang == "ar" and "?" in w:               # a letter lost in the source (تعدّ?)
        return ""
    if lang in ("ar", "fa") and re.search(r"[A-Za-z]", w):
        return ""
    return w


def merge(pwn: dict[str, dict], omw: Iterable[tuple[str, str, Iterable[tuple[str, str, str]]]]) -> tuple[list[dict], Counter]:
    """Synset rows that have an Arabic, Italian or Persian word, sorted by id, and counts."""
    words: dict[str, dict[str, dict[str, list[str]]]] = defaultdict(lambda: defaultdict(dict))
    defs: dict[str, str] = {}
    stats: Counter = Counter()
    for code, lang, rows in omw:
        for sid, kind, text in rows:
            if sid not in pwn:
                stats[f"{code}:unknown-synset"] += 1
                continue
            if kind == "def":
                d = " ".join(text.split())
                if d and "wikipedia.org" not in d and sid not in defs:
                    defs[sid] = d[:300]
                continue
            w = clean_lemma(text, lang)
            if not w:
                stats[f"{code}:skipped-lemma"] += 1
                continue
            by = words[sid][lang].setdefault(w, [])
            if code not in by:
                by.append(code)
                stats[f"{code}:lemmas"] += 1
    rows = []
    for sid in sorted(words):
        row = {"id": sid, **pwn[sid]}
        for lang in WORDNET_LANGS:
            if words[sid].get(lang):
                row[lang] = [{"w": w, "by": sorted(by)} for w, by in words[sid][lang].items()]
        if sid in defs and "it" in row:
            row["def"] = {"it": defs[sid]}
        rows.append(row)
    stats["synsets"] = len(rows)
    for lang in WORDNET_LANGS:
        stats[f"synsets:{lang}"] = sum(1 for r in rows if lang in r)
        stats[f"words:{lang}"] = len({x["w"] for r in rows for x in r.get(lang, [])})
    return rows, stats


def write(rows: list[dict], stats: Counter, out_dir: Path = OUT, used: Iterable[str] = tuple(SOURCES)) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    for old in out_dir.glob("synsets-*.jsonl"):
        old.unlink()
    files, n, size, f, count = [], 0, 0, None, 0
    for r in rows:
        line = json.dumps(r, ensure_ascii=False, separators=(",", ":")) + "\n"
        b = len(line.encode("utf-8"))
        if f is None or size + b > SHARD_BYTES:
            if f:
                f.close()
                files.append({"name": Path(f.name).name, "bytes": size, "rows": count})
            n += 1
            f = (out_dir / f"synsets-{n:03d}.jsonl").open("w", encoding="utf-8", newline="\n")
            size, count = 0, 0
        f.write(line)
        size += b
        count += 1
    if f:
        f.close()
        files.append({"name": Path(f.name).name, "bytes": size, "rows": count})
    meta = {"sources": {k: v for k, v in SOURCES.items() if k in set(used)}, "counts": dict(sorted(stats.items())), "files": files}
    (out_dir / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    return meta


def trim(source_dir: Path | None = None, out_dir: Path = OUT, skip: Iterable[str] = ()) -> dict:
    """Download (or read from source_dir) the wordnets, merge and write data/wordnet/.
    skip leaves out sources by code (pwn can't be skipped: it is the pivot)."""
    skip = set(skip) - {"pwn"}  # oewn can be skipped: then English stays Princeton 3.0
    used = [c for c in SOURCES if c not in skip]
    with tempfile.TemporaryDirectory(prefix="wordnet-") as tmp:
        base = Path(source_dir) if source_dir else Path(tmp)
        files = {}
        for code, src in SOURCES.items():
            if code in skip or code == "oewn":
                continue
            name = src["url"].rsplit("/wns/", 1)[-1] if "/wns/" in src["url"] else "wordnet.zip"
            p = base / name
            if not p.exists():
                _download(src["url"], p)
            files[code] = p
        pwn = read_pwn(files["pwn"])
        oewn_stats = {}
        if "oewn" not in skip:
            folder = base / "oewn"
            folder.mkdir(exist_ok=True)
            for name in OEWN_FILES:
                p = folder / f"{name}.yaml"
                if not p.exists():
                    try:
                        _download(OEWN_RAW + f"{name}.yaml", p)
                    except OSError:
                        pass
            ili = base / "oewn" / "ili-map-pwn30.tab"
            if not ili.exists():
                _download(CILI_URL, ili)
            newer = read_oewn(folder, ili)
            for sid, x in newer.items():
                if sid in pwn:
                    changed = x["en"] != pwn[sid]["en"] or (x["gloss"] and x["gloss"] != pwn[sid]["gloss"])
                    pwn[sid] = {**pwn[sid], "en": x["en"], "gloss": x["gloss"] or pwn[sid]["gloss"]}
                    oewn_stats["oewn:updated" if changed else "oewn:same"] = oewn_stats.get("oewn:updated" if changed else "oewn:same", 0) + 1
        omw = [(code, SOURCES[code]["lang"], read_omw(files[code], SOURCES[code]["lang"])) for code in used if code not in ("pwn", "oewn")]
        rows, stats = merge(pwn, omw)
        stats.update(oewn_stats)
        return write(rows, stats, out_dir, [c for c in used if c != "oewn" or oewn_stats])


def read(wn_dir: Path = OUT) -> list[dict]:
    rows = []
    for p in sorted(wn_dir.glob("synsets-*.jsonl")):
        with p.open(encoding="utf-8") as f:
            rows.extend(json.loads(x) for x in f if x.strip())
    return rows
