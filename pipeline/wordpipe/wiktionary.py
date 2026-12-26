"""Trim a kaikki.org Wiktionary dump to what the app uses, and keep it in the repo as sharded JSONL.

The raw dumps are large (English is over 3 GB), so they are read as a stream and never
stored. For each language this writes data/wiktionary/<lang>/<lang>-NNN.jsonl, sorted by
word, each file kept well under GitHub's 100 MB limit, plus meta.json with the source,
license and counts.

One line per Wiktionary entry (a word, part of speech and etymology):
  w     the word, normalized like the master data (Arabic and Persian letters folded)
  pos   part of speech
  v     the written form with vowel marks, when it differs from w
  tr    romanization
  ipa   first IPA transcription
  root  Arabic root letters, e.g. "ع ي ن"
  ety   etymology text (cut at 600 characters)
  forms other written forms (inflections, plurals), unique, at most 40
  s     senses: {g: gloss, tags: [...], topics: [...]}
  t     translations into the other three app languages: [{s: sense, l: lang, w: word, i}],
        where i is the place in s of the meaning the table sits under (missing when unknown)
Entries that are only an inflected form of another word are kept short, as {w, pos, of: [lemmas]},
so search can lead from a form to its word.

Which entries are kept: every Arabic, Italian and Persian entry (Persian only in Arabic
script), and English entries that have a translation into Arabic, Italian or Persian or
are already in the master data. Example sentences are left out for now.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import IO, Iterable, Iterator

from .data import DATA, load
from .normalize import clean_arabic, clean_persian, search_key

LICENSE = "CC BY-SA 4.0 and GFDL (Wiktionary), extracted with wiktextract (MIT) by kaikki.org"
NAMES = {"ar": "Arabic", "en": "English", "it": "Italian", "fa": "Persian"}
URL = "https://kaikki.org/dictionary/{name}/kaikki.org-dictionary-{name}.jsonl"
SHARD_BYTES = 45_000_000  # GitHub warns above 50 MB and refuses above 100 MB
MAX_FORMS = 40
SKIP_FORM_TAGS = {"table-tags", "inflection-template", "romanization", "class", "canonical"}
ARABIC_SCRIPT = re.compile(r"[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]")
OUT = DATA / "wiktionary"
MARKS = re.compile(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]")  # vowel marks, tatweel
OF_LEMMA = re.compile(r"\n#[^\n]*? of ([^\s(,;]+)")


def _fix(lang: str):
    return clean_persian if lang == "fa" else clean_arabic if lang == "ar" else (lambda s: s)


def _stream(src: IO[str]) -> Iterator[dict]:
    for raw in src:
        if raw.strip():
            try:
                yield json.loads(raw)
            except json.JSONDecodeError:
                continue


def _root(row: dict) -> str | None:
    for t in row.get("etymology_templates") or []:
        if t.get("name") in ("ar-root", "ar-rootbox"):
            r = (t.get("args") or {}).get("1")
            if r:
                return r
    return None


MAIN_ACCENTS = {"Received-Pronunciation", "General-American", "UK", "US", "Standard", "Modern-Standard-Arabic", "Iran", "Tehrani"}


def _ipa(row: dict) -> str | None:
    """The first IPA in a main accent (or with no accent named); else the first one there is."""
    sounds = [s for s in row.get("sounds") or [] if s.get("ipa")]
    main = next((s["ipa"] for s in sounds if not s.get("tags") or MAIN_ACCENTS & set(s["tags"])), None)
    return main or (sounds[0]["ipa"] if sounds else None)


def trim_row(row: dict, lang: str, keep_en: set[str] | None = None) -> dict | None:
    """One kaikki row -> one compact line, or None when the app has no use for it."""
    if row.get("lang_code") != lang:
        return None
    fix = _fix(lang)
    raw_word = row.get("word") or ""
    word = fix(raw_word)
    if not word:
        return None
    if lang == "fa" and not ARABIC_SCRIPT.search(word):
        return None
    senses = row.get("senses") or []
    pos = row.get("pos")
    # Entries that only point at another word: keep the pointer, nothing else.
    lemmas = [fix(f.get("word", "")) for s in senses for f in (s.get("form_of") or [])]
    # Arabic verb-form pages often carry no glosses at all; the head line still names the verb.
    if not any(s.get("glosses") or s.get("raw_glosses") for s in senses):
        lemmas += [fix(f.get("word", "")) for f in row.get("form_of") or []]
        for t in row.get("head_templates") or []:
            lemmas += [fix(m) for m in OF_LEMMA.findall(t.get("expansion") or "")]
        if lang != "en":
            of = sorted({MARKS.sub("", x) for x in lemmas if x} - {word, ""})
            return {"w": word, "pos": pos, "of": of} if of else None
    if senses and all(s.get("form_of") or "form-of" in (s.get("tags") or []) for s in senses):
        if lang == "en":
            return None
        of = sorted({MARKS.sub("", x) for x in lemmas if x} - {word, ""})
        return {"w": word, "pos": pos, "of": of} if of else None

    # Translations sit on the entry when wiktextract could not tell which sense a table belongs
    # to, and on the sense when it could. A table on a sense keeps that sense's place in `s` as
    # `i`, so linking can tie the translation to that one meaning and no other.
    kept_index: dict[int, int] = {}
    for n, s in enumerate(senses):
        if s.get("glosses") or s.get("raw_glosses"):
            kept_index[n] = len(kept_index)
    pairs = [(t, "", None) for t in row.get("translations") or []]
    for n, s in enumerate(senses):
        g = "; ".join(s.get("glosses") or [])
        pairs += [(t, g, kept_index.get(n)) for t in s.get("translations") or []]
    trans, seen_t = [], set()
    for t, g, i in pairs:
        code = t.get("code") or t.get("lang_code")
        if code in NAMES and code != lang and t.get("word"):
            item = {"s": (t.get("sense") or g)[:160], "l": code, "w": _fix(code)(t["word"])}
            if i is not None:
                item["i"] = i
            key = (item["s"], code, item["w"], i)
            if key not in seen_t:
                seen_t.add(key)
                trans.append(item)
    if lang == "en" and not trans and (keep_en is None or word not in keep_en):
        return None

    out: dict = {"w": word, "pos": pos}
    forms = row.get("forms") or []
    canon = next((f["form"] for f in forms if "canonical" in (f.get("tags") or []) and f.get("form")), None)
    if canon and canon != word:
        out["v"] = canon
    elif raw_word != word:
        out["v"] = raw_word
    roman = next((f["form"] for f in forms if "romanization" in (f.get("tags") or []) and f.get("form")), None)
    if roman:
        out["tr"] = roman
    ipa = _ipa(row)
    if ipa:
        out["ipa"] = ipa
    root = _root(row)
    if root:
        out["root"] = root
    ety = (row.get("etymology_text") or "").strip()
    if ety:
        out["ety"] = ety[:600]
    # One written form per search key: case endings and other vowel marks don't make a new form.
    seen = {search_key(x) for x in (word, canon, raw_word) if x}
    other: list[str] = []
    for f in forms:
        form = f.get("form")
        tags = set(f.get("tags") or [])
        if not form or tags & SKIP_FORM_TAGS or form in ("-", "—"):
            continue
        key = search_key(form)
        if not key or key in seen:
            continue
        seen.add(key)
        other.append(form)
        if len(other) >= MAX_FORMS:
            break
    if other:
        out["forms"] = other
    ss = []
    for s in senses:
        gloss = "; ".join(s.get("glosses") or s.get("raw_glosses") or [])
        if not gloss:
            continue
        item: dict = {"g": gloss[:400]}
        tags = [t for t in s.get("tags") or [] if t not in ("form-of", "alt-of")]
        if tags:
            item["tags"] = tags
        if s.get("topics"):
            item["topics"] = s["topics"]
        alt = [fix(a.get("word", "")) for a in s.get("alt_of") or [] if a.get("word")]
        if alt:
            item["alt"] = alt
        ss.append(item)
    if not ss:
        return None
    out["s"] = ss
    if trans:
        out["t"] = trans
    return out


def _sort_key(r: dict):
    return (r["w"], r.get("pos") or "", "of" in r)


def write_shards(rows: list[dict], lang: str, out_dir: Path = OUT) -> list[tuple[str, int]]:
    d = out_dir / lang
    d.mkdir(parents=True, exist_ok=True)
    for old in d.glob(f"{lang}-*.jsonl"):
        old.unlink()
    rows.sort(key=_sort_key)
    files: list[tuple[str, int]] = []
    n, size, f = 0, 0, None
    for r in rows:
        line = json.dumps(r, ensure_ascii=False, separators=(",", ":")) + "\n"
        b = len(line.encode("utf-8"))
        if f is None or size + b > SHARD_BYTES:
            if f:
                f.close()
                files.append((f.name, size))
            n += 1
            f = (d / f"{lang}-{n:03d}.jsonl").open("w", encoding="utf-8", newline="\n")
            size = 0
        f.write(line)
        size += b
    if f:
        f.close()
        files.append((f.name, size))
    return files


def trim(src: IO[str], lang: str, source: str = "", out_dir: Path = OUT) -> dict:
    keep_en = {ln.row["lemma"] for ln in load().entries if ln.row["lang"] == "en"} if lang == "en" else None
    rows: list[dict] = []
    read = 0
    for row in _stream(src):
        read += 1
        r = trim_row(row, lang, keep_en)
        if r:
            rows.append(r)
        if read % 100_000 == 0:
            print(f"  {lang}: read {read:,}, kept {len(rows):,}", file=sys.stderr, flush=True)
    files = write_shards(rows, lang, out_dir)
    meta = {
        "lang": lang,
        "source": source or URL.format(name=NAMES[lang]),
        "license": LICENSE,
        "entries_read": read,
        "entries_kept": len(rows),
        "words": len({r["w"] for r in rows if "of" not in r}),
        "form_pointers": sum(1 for r in rows if "of" in r),
        "files": [{"name": Path(n).name, "bytes": b} for n, b in files],
    }
    (out_dir / lang / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return meta


def read_lang(lang: str, out_dir: Path = OUT) -> Iterable[dict]:
    for p in sorted((out_dir / lang).glob(f"{lang}-*.jsonl")):
        with p.open(encoding="utf-8") as f:
            for raw in f:
                if raw.strip():
                    yield json.loads(raw)


# --- Filling word cards from the trimmed data -------------------------------------------------

POS = {"adjective": "adj", "adverb": "adv", "interjection": "intj"}
MAX_CARD_FORMS = 8
MAX_ETY = 320


PROSE_START = ("From", "Borrowed", "Inherited", "Learned", "Compound", "Back-formation", "Clipping", "Probably", "Possibly", "Uncertain", "Unknown", "Perhaps", "Derived", "Ultimately", "Calque", "Semi-learned", "Coined", "Of ")


def _prose(line: str) -> bool:
    return line.startswith(PROSE_START) or len(line.split()) > 5


def clean_ety(text: str) -> str:
    """The first plain sentence or two of an etymology, without kaikki's 'Etymology tree' lines."""
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    # Before the prose there may be a "PIE word" note and an "Etymology tree": runs of short lines.
    i = 0
    while i < len(lines) and not _prose(lines[i]):
        i += 1
    lines = [ln.replace("[script needed] ", "") for ln in (lines[i:] or lines) if ln not in ("Cognates", "Etymology tree", "PIE word")]
    if not lines:
        return ""
    out = lines[0]
    if len(out) > MAX_ETY:
        cut = out.rfind(". ", 0, MAX_ETY)
        out = out[: cut + 1] if cut > 80 else out[:MAX_ETY].rstrip() + "…"
    return out


def _word_of(raw: str) -> str | None:
    """The w field of a line, read without parsing the whole line."""
    if not raw.startswith('{"w":"'):
        return None
    end = raw.find('"', 6)
    return raw[6:end] if end > 0 else None


def card_facts(entries: list[dict], out_dir: Path = OUT) -> dict[str, dict]:
    """IPA, root, etymology and other forms from Wiktionary for master entries that lack them.

    Returns {entry id: {field: value, ..., "dict": ["wiktionary"]}}; only fields the entry has
    no value for are filled. Matching is by the normalized word, then the part of speech."""
    by_lang: dict[str, dict[str, list[dict]]] = {}
    for e in entries:
        fix = _fix(e["lang"])
        by_lang.setdefault(e["lang"], {}).setdefault(fix(e["lemma"]), []).append(e)
    facts: dict[str, dict] = {}
    for lang, words in by_lang.items():
        rows: dict[str, list[dict]] = {}
        for p in sorted((out_dir / lang).glob(f"{lang}-*.jsonl")):
            with p.open(encoding="utf-8") as f:
                for raw in f:
                    w = _word_of(raw)
                    if w in words:
                        r = json.loads(raw)
                        if "s" in r:
                            rows.setdefault(w, []).append(r)
        for w, es in words.items():
            cands = rows.get(w) or []
            for e in es:
                same = [r for r in cands if r.get("pos") == POS.get(e["pos"], e["pos"])] or cands
                if e.get("vocalized"):
                    same.sort(key=lambda r: r.get("v") != e["vocalized"])
                if not same:
                    continue
                got: dict = {}
                # The pronunciation must be the best match's own: another entry may be another word.
                ipa = same[0].get("ipa")
                # A page's pronunciation can be copied onto every word on it; then it says nothing.
                if ipa and len({r.get("tr") or r.get("v") for r in cands if r.get("ipa") == ipa}) > 1:
                    ipa = None
                if ipa and not e.get("ipa"):
                    got["ipa"] = ipa
                root = next((r["root"] for r in same if r.get("root")), None)
                if root and not e.get("root"):
                    got["root"] = root
                ety = next((clean_ety(r["ety"]) for r in same if r.get("ety") and clean_ety(r["ety"])), None)
                if ety and not e.get("etymology"):
                    got["etymology"] = ety
                if not e.get("forms"):
                    forms = [x for r in same for x in r.get("forms") or []]
                    forms = list(dict.fromkeys(forms))[:MAX_CARD_FORMS]
                    if forms:
                        got["forms"] = forms
                if got:
                    got["dict"] = ["wiktionary"]
                    facts[e["id"]] = got
    _fill_from_sources(entries, facts)
    return facts


def _fill_from_sources(entries: list[dict], facts: dict[str, dict]) -> None:
    """Pronunciation and other forms from the extra dictionaries (data/sources/) where neither
    the entry nor Wiktionary has them. Etymology is left to the English Wiktionary, the one
    source that writes it in English."""
    from .sources import SOURCES, read
    for code in SOURCES:
        for lang in SOURCES[code]["langs"]:
            want = {}
            for e in entries:
                if e["lang"] != lang:
                    continue
                got = facts.get(e["id"], {})
                if (e.get("ipa") or got.get("ipa")) and (e.get("forms") or got.get("forms")):
                    continue
                want.setdefault(_fix(lang)(e["lemma"]), []).append(e)
            if not want:
                continue
            for r in read(code, lang):
                for e in want.get(r["w"], []):
                    if r.get("pos") != POS.get(e["pos"], e["pos"]):
                        continue
                    got = facts.setdefault(e["id"], {})
                    added = False
                    if r.get("ipa") and not e.get("ipa") and not got.get("ipa"):
                        got["ipa"], added = r["ipa"], True
                    if r.get("forms") and not e.get("forms") and not got.get("forms"):
                        got["forms"], added = r["forms"][:MAX_CARD_FORMS], True
                    if added:
                        got.setdefault("dict", []).append(code)
                    if not got:
                        del facts[e["id"]]


def fill_counts(langs=("ar", "en", "it", "fa")) -> dict:
    """How many Wiktionary words lack pronunciation or forms that an extra dictionary supplies,
    and how many words only the extra dictionaries have."""
    from .sources import read_all
    out = {}
    for lang in langs:
        rows = [r for r in read_lang(lang) if "s" in r]
        have_ipa = {(r["w"], r.get("pos")) for r in rows if r.get("ipa")}
        have_forms = {(r["w"], r.get("pos")) for r in rows if r.get("forms")}
        keys = {(r["w"], r.get("pos")) for r in rows}
        ipa, forms, new, ex = set(), set(), set(), 0
        for r in read_all(lang):
            k = (r["w"], r.get("pos"))
            if k in keys:
                if r.get("ipa") and k not in have_ipa:
                    ipa.add(k)
                if r.get("forms") and k not in have_forms:
                    forms.add(k)
            elif r.get("s"):
                new.add(k)
        out[lang] = {"words": len(keys), "ipa_filled": len(ipa), "forms_filled": len(forms), "new_words": len(new)}
    return out
