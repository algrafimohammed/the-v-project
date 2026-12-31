"""Checks every JSONL line against the schema and the cross-file rules.

Run before every build and in CI, so a bad AI or user entry cannot break the data that ships.
"""
from __future__ import annotations

import json
from collections import Counter, defaultdict
from pathlib import Path

from jsonschema import Draft202012Validator

from . import LANGS, schema
from .data import DATA, Dataset, load
from .normalize import wrong_script_letters

_V = {
    "concept": Draft202012Validator(schema.CONCEPT),
    "entry": Draft202012Validator(schema.ENTRY),
    "link": Draft202012Validator(schema.LINK),
}


def _where(line) -> str:
    return f"{line.path.parent.name}/{line.path.name}:{line.number}" if line.path.parent.name in LANGS else f"{line.path.name}:{line.number}"


def validate(ds: Dataset) -> list[str]:
    errors = list(ds.errors)

    def check(kind, lines):
        ok = []
        for ln in lines:
            errs = sorted(_V[kind].iter_errors(ln.row), key=lambda e: list(e.path))
            for e in errs:
                at = "/".join(str(p) for p in e.path) or "(line)"
                errors.append(f"{_where(ln)}: {at}: {e.message}")
            if not errs:
                ok.append(ln)
        return ok

    concepts = check("concept", ds.concepts)
    entries = check("entry", ds.entries)
    links = check("link", ds.links)

    # Unique ids.
    for label, lines, key in (("concept", concepts, "id"), ("entry", entries, "id")):
        counts = Counter(ln.row[key] for ln in lines)
        for ln in lines:
            if counts[ln.row[key]] > 1:
                errors.append(f"{_where(ln)}: {label} id {ln.row[key]!r} is used more than once")
                counts[ln.row[key]] = 0

    concept_ids = {ln.row["id"] for ln in concepts}
    entry_by_id = {ln.row["id"]: ln.row for ln in entries}

    # Entries: file language, id shape, script letters.
    for ln in entries:
        e = ln.row
        if ln.path.parent.name != e["lang"]:
            errors.append(f"{_where(ln)}: entry language {e['lang']!r} is in the {ln.path.parent.name!r} folder")
        expected = f"{e['lang']}:{e['lemma']}"
        if e["id"] != expected:
            errors.append(f"{_where(ln)}: id should be {expected!r}")
        for text in [e["lemma"], e.get("vocalized", ""), *e.get("forms", [])]:
            bad = wrong_script_letters(text, e["lang"])
            if bad:
                errors.append(f"{_where(ln)}: {text!r} uses {' '.join(bad)}; {'Persian uses ی and ک' if e['lang'] == 'fa' else 'Arabic uses ي and ك'}")

    # Words written alike share one entry; each link says which reading its meaning belongs to.
    by_lemma = defaultdict(list)
    for ln in entries:
        by_lemma[(ln.row["lang"], ln.row["lemma"])].append(ln)
    for (lang, lemma), group in by_lemma.items():
        if len(group) > 1:
            errors.append(f"{lang}/entries.jsonl: {lemma!r} appears {len(group)} times; words written alike share one entry")

    for ln in concepts:
        for lang in ("ar", "fa"):
            bad = wrong_script_letters(ln.row["gloss"][lang], lang)
            if bad:
                errors.append(f"{_where(ln)}: gloss.{lang} uses {' '.join(bad)}")

    # Links: references, ranks, tags.
    tag_values = {cat: set(spec["values"]) for cat, spec in ds.tags.items()}
    seen = set()
    ranks = defaultdict(list)
    for ln in links:
        l = ln.row
        if l["entry"] not in entry_by_id:
            errors.append(f"{_where(ln)}: entry {l['entry']!r} does not exist")
        elif entry_by_id[l["entry"]]["lang"] != ln.path.parent.name:
            errors.append(f"{_where(ln)}: link for {l['entry']!r} is in the {ln.path.parent.name!r} folder")
        if l["concept"] not in concept_ids:
            errors.append(f"{_where(ln)}: concept {l['concept']!r} does not exist")
        pair = (l["entry"], l["concept"])
        if pair in seen:
            errors.append(f"{_where(ln)}: {l['entry']!r} is linked to {l['concept']!r} twice")
        seen.add(pair)
        ranks[l["entry"]].append((l["rank"], ln))
        if not l.get("tags", {}).get("usage"):
            errors.append(f"{_where(ln)}: every meaning needs at least one usage tag (how and where it is used)")
        for cat, values in l.get("tags", {}).items():
            for v in values:
                if v not in tag_values.get(cat, ()):
                    errors.append(f"{_where(ln)}: tag {cat}={v!r} is not in tags.json")
        if l["status"] == "approved" and "review" not in l:
            errors.append(f"{_where(ln)}: approved links need a review record (who and when)")

    for eid, items in ranks.items():
        nums = sorted(r for r, _ in items)
        if nums != list(range(1, len(nums) + 1)):
            errors.append(f"{items[0][1].path.parent.name}/links.jsonl: ranks for {eid!r} should be 1..{len(nums)}, found {nums}")

    linked = {ln.row["entry"] for ln in links}
    for ln in entries:
        if ln.row["id"] not in linked:
            errors.append(f"{_where(ln)}: entry {ln.row['id']!r} has no meanings")
    return errors


LINKED_V = {
    "concepts": Draft202012Validator(schema.LINKED_CONCEPT),
    "links": Draft202012Validator(schema.LINKED_LINK),
    "queue": Draft202012Validator(schema.QUEUE_ITEM),
}
MAX_FILE_BYTES = 50_000_000  # GitHub warns above 50 MB and refuses above 100 MB
MAX_ERRORS = 200


def validate_linked(linked_dir: Path) -> tuple[list[str], dict]:
    """Check the dictionary layer: shapes, references, one link per sense and concept,
    nothing both linked and queued, script letters, and file sizes."""
    from .linking import CONFIDENCE

    errors: list[str] = []
    counts: Counter = Counter()

    def rows(kind: str, d: Path):
        for p in sorted(d.glob(f"{kind}-*.jsonl")):
            if p.stat().st_size > MAX_FILE_BYTES:
                errors.append(f"{p.relative_to(linked_dir)}: {p.stat().st_size:,} bytes; keep files under {MAX_FILE_BYTES:,}")
            with p.open(encoding="utf-8") as f:
                for n, raw in enumerate(f, 1):
                    if not raw.strip():
                        continue
                    where = f"linked/{p.relative_to(linked_dir)}:{n}"
                    try:
                        row = json.loads(raw)
                    except json.JSONDecodeError as exc:
                        errors.append(f"{where}: not valid JSON ({exc.msg})")
                        continue
                    errs = list(LINKED_V[kind].iter_errors(row))
                    for e in errs[:3]:
                        errors.append(f"{where}: {'/'.join(str(x) for x in e.path) or '(line)'}: {e.message}")
                    if not errs:
                        yield where, row

    concept_ids: set[str] = set()
    for where, c in rows("concepts", linked_dir):
        if c["id"] in concept_ids:
            errors.append(f"{where}: concept id {c['id']!r} is used more than once")
        concept_ids.add(c["id"])
        counts["concepts"] += 1
    for lang in LANGS:
        d = linked_dir / lang
        linked: set[str] = set()
        pairs: set[tuple[str, str]] = set()
        for where, l in rows("links", d):
            counts[f"{lang}:links"] += 1
            if not l["sense"].startswith(lang + ":"):
                errors.append(f"{where}: sense {l['sense']!r} is in the {lang!r} folder")
            if l["concept"] not in concept_ids:
                errors.append(f"{where}: concept {l['concept']!r} does not exist")
            pair = (l["sense"], l["concept"])
            if pair in pairs:
                errors.append(f"{where}: {l['sense']!r} is linked to {l['concept']!r} twice")
            pairs.add(pair)
            linked.add(l["sense"])
            if l["method"] not in CONFIDENCE:
                errors.append(f"{where}: unknown method {l['method']!r}")
            bad = wrong_script_letters(l["word"], lang)
            if bad:
                errors.append(f"{where}: {l['word']!r} uses {' '.join(bad)}")
        queued: set[str] = set()
        for where, q in rows("queue", d):
            counts[f"{lang}:queue"] += 1
            if not q["sense"].startswith(lang + ":"):
                errors.append(f"{where}: sense {q['sense']!r} is in the {lang!r} folder")
            if q["sense"] in linked:
                errors.append(f"{where}: {q['sense']!r} is linked and also waiting in the queue")
            if q["sense"] in queued:
                errors.append(f"{where}: {q['sense']!r} is in the queue twice")
            queued.add(q["sense"])
            for cid in q.get("candidates", []):
                if cid not in concept_ids:
                    errors.append(f"{where}: candidate concept {cid!r} does not exist")
        if len(errors) > MAX_ERRORS:
            break
    return errors[:MAX_ERRORS], dict(counts)


def validate_wordnet(wn_dir: Path) -> tuple[list[str], int]:
    """Check the trimmed wordnets: row shapes, unique synset ids, script letters, file sizes."""
    v = Draft202012Validator(schema.WORDNET_SYNSET)
    errors: list[str] = []
    seen: set[str] = set()
    for p in sorted(wn_dir.glob("synsets-*.jsonl")):
        if p.stat().st_size > MAX_FILE_BYTES:
            errors.append(f"wordnet/{p.name}: {p.stat().st_size:,} bytes; keep files under {MAX_FILE_BYTES:,}")
        with p.open(encoding="utf-8") as f:
            for n, raw in enumerate(f, 1):
                if not raw.strip():
                    continue
                where = f"wordnet/{p.name}:{n}"
                try:
                    row = json.loads(raw)
                except json.JSONDecodeError as exc:
                    errors.append(f"{where}: not valid JSON ({exc.msg})")
                    continue
                errs = list(v.iter_errors(row))
                for e in errs[:3]:
                    errors.append(f"{where}: {'/'.join(str(x) for x in e.path) or '(line)'}: {e.message}")
                sid = row.get("id") if isinstance(row, dict) else None
                if isinstance(sid, str):
                    if sid in seen:
                        errors.append(f"{where}: synset {sid!r} appears twice")
                    seen.add(sid)
                for lang in ("ar", "fa") if not errs else ():      # a row of another shape can't be read further
                    for x in row.get(lang, []):
                        bad = wrong_script_letters(x["w"], lang)
                        if bad:
                            errors.append(f"{where}: {x['w']!r} uses {' '.join(bad)}")
                if len(errors) > MAX_ERRORS:
                    return errors[:MAX_ERRORS], len(seen)
    return errors, len(seen)


def validate_rows(paths, validator, label: str) -> tuple[list[str], int]:
    """Shape and size checks for one folder of JSONL rows (extra sources, examples)."""
    errors: list[str] = []
    n_rows = 0
    for p in paths:
        if p.stat().st_size > MAX_FILE_BYTES:
            errors.append(f"{label}/{p.name}: {p.stat().st_size:,} bytes; keep files under {MAX_FILE_BYTES:,}")
        with p.open(encoding="utf-8") as f:
            for n, raw in enumerate(f, 1):
                if not raw.strip():
                    continue
                n_rows += 1
                try:
                    row = json.loads(raw)
                except json.JSONDecodeError as exc:
                    errors.append(f"{label}/{p.name}:{n}: not valid JSON ({exc.msg})")
                    continue
                for e in list(validator.iter_errors(row))[:2]:
                    errors.append(f"{label}/{p.name}:{n}: {'/'.join(str(x) for x in e.path) or '(line)'}: {e.message}")
                if len(errors) > MAX_ERRORS:
                    return errors[:MAX_ERRORS], n_rows
    return errors, n_rows


def validate_sentences(folder: Path) -> tuple[list[str], int]:
    """The sentences for the study board and their notes: shapes, and that every order says every part once,
    every note named is there, and a part on one side only has a note or is listed among the gaps."""
    rows, notes = sorted(folder.glob("sentences-*.jsonl")), [folder / "notes.jsonl"]
    errors, n = validate_rows(rows, Draft202012Validator(schema.SENTENCE), "sentences")
    more, _ = validate_rows([p for p in notes if p.exists()], Draft202012Validator(schema.SENTENCE_NOTE), "sentences")
    errors += more
    if errors:
        return errors, n
    kinds: dict[str, str] = {}
    for raw in _lines(notes):
        if raw["id"] in kinds:
            errors.append(f"sentences/notes.jsonl: note {raw['id']!r} is there twice")
        kinds[raw["id"]] = raw["kind"]
    used, ids = set(), set()
    for s in _lines(rows):
        if s["id"] in ids:
            errors.append(f"sentences: {s['id']!r} is there twice")
        ids.add(s["id"])
        if s["lang"] in s["to"]:
            errors.append(f"sentences: {s['id']!r} is translated into its own language")
        mine = {e for w in s["words"] for e in w["e"]}
        for lang, ways in s["to"].items():
            for i, way in enumerate(ways):
                at = f"sentences: {s['id']} {lang}[{i}]"
                theirs = {e for w in way["words"] for e in w["e"]}
                notes_of, gaps = way.get("notes", {}), set(way.get("gaps", []))
                for e in sorted(mine ^ theirs):
                    if (e in notes_of) == (e in gaps):
                        errors.append(f"{at}: {e!r} is on one side only; give it a note or list it in gaps, not both")
                for e in sorted((notes_of.keys() | gaps) - (mine | theirs)):
                    errors.append(f"{at}: {e!r} is not in the sentence")
                if way["by"] == "tatoeba" and "tatoeba" not in way:
                    errors.append(f"{at}: a Tatoeba translation needs its number")
                if not any(o.get("usual") for o in way["orders"]):
                    errors.append(f"{at}: no order is marked usual")
                for o in way["orders"]:
                    if sorted(x if isinstance(x, int) else x[0] for x in o["o"]) != list(range(len(way["words"]))):
                        errors.append(f"{at}: order {o['o']} does not say every part once")
                for note, kind in [*((x, "grammar") for x in [*way.get("grammar", []), *notes_of.values()]), *((o["n"], "order") for o in way["orders"] if "n" in o)]:
                    used.add(note)
                    if kinds.get(note) != kind:
                        errors.append(f"{at}: no {kind} note {note!r}")
    errors += [f"sentences/notes.jsonl: note {x!r} is used by no sentence" for x in sorted(kinds.keys() - used)]
    return errors[:MAX_ERRORS], n


def _lines(paths):
    """The rows of JSONL files that have passed the shape checks."""
    for p in paths:
        if p.exists():
            with p.open(encoding="utf-8") as f:
                yield from (json.loads(raw) for raw in f if raw.strip())


def _concepts_in(path: Path, key: str):
    """(line number, meaning's id) of each row that has one. The rows that don't are named by the shape checks."""
    with path.open(encoding="utf-8") as f:
        for n, raw in enumerate(f, 1):
            try:
                row = json.loads(raw)
            except json.JSONDecodeError:
                continue
            if isinstance(row, dict) and isinstance(row.get(key), str):
                yield n, row[key]


def validate_ai(ai_dir: Path, linked_dir: Path) -> tuple[list[str], int]:
    """Check the AI review's votes, human decisions, approved and rejected links: shapes, sizes, and that
    approved links point to concepts that exist in data/linked."""
    errors: list[str] = []
    n = 0
    groups = [
        (sorted((ai_dir / "votes").glob("*/*-*.jsonl")), schema.AI_VOTE),
        (sorted(ai_dir.glob("human.jsonl")), schema.AI_HUMAN),
        (sorted((ai_dir / "links").glob("*-*.jsonl")), schema.AI_LINK),
        (sorted((ai_dir / "rejected").glob("*-*.jsonl")), schema.AI_REJECTED),
        (sorted((ai_dir / "translations").glob("*-*.jsonl")), schema.AI_TRANSLATION),
        (sorted((ai_dir / "translations" / "checks").glob("*-*.jsonl")), schema.AI_TRANSLATION_CHECK),
        (sorted((ai_dir / "translations" / "checks").glob("held.jsonl")), schema.AI_TRANSLATION_HELD),
        (sorted((ai_dir / "translations").glob("judged.jsonl")), schema.AI_TRANSLATION_JUDGED),
        (sorted((ai_dir / "translations").glob("misses.jsonl")), schema.AI_TRANSLATION_MISS),
        (sorted((ai_dir / "translations").glob("signatures.jsonl")), schema.AI_TRANSLATION_SIGNATURE),
        (sorted((ai_dir / "roots").glob("*/ar-*.jsonl")), schema.AI_ROOT),
        (sorted((ai_dir / "roots").glob("held.jsonl")), schema.AI_ROOT_HELD),
        (sorted((ai_dir / "roots").glob("judged.jsonl")), schema.AI_ROOT_JUDGED),
        (sorted((ai_dir / "roots").glob("signatures.jsonl")), schema.AI_TRANSLATION_SIGNATURE),
        (sorted((ai_dir / "meanings").glob("ar-*.jsonl")), schema.AI_MEANING),
        (sorted((ai_dir / "meanings" / "checks").glob("ar-*.jsonl")), schema.AI_MEANING_CHECK),
        (sorted((ai_dir / "meanings").glob("held.jsonl")), schema.AI_MEANING_HELD),
        (sorted((ai_dir / "meanings").glob("judged.jsonl")), schema.AI_MEANING_JUDGED),
        (sorted((ai_dir / "meanings").glob("signatures.jsonl")), schema.AI_TRANSLATION_SIGNATURE),
    ]
    for paths, sch in groups:
        more, rows = validate_rows(paths, Draft202012Validator(sch), "ai")
        errors += more
        n += rows
    link_paths = sorted((ai_dir / "links").glob("*-*.jsonl"))
    if link_paths and linked_dir.is_dir():
        concepts = {c for p in sorted(linked_dir.glob("concepts-*.jsonl")) for _, c in _concepts_in(p, "id")}
        for p in link_paths:
            for i, c in _concepts_in(p, "concept"):
                if c not in concepts:
                    errors.append(f"ai/links/{p.name}:{i}: its concept is not in data/linked (run ai-decide again)")
                    if len(errors) > MAX_ERRORS:
                        return errors, n
    return errors, n


def run(data_dir: Path = DATA) -> int:
    ds = load(data_dir)
    errors = validate(ds)
    linked_counts: dict = {}
    if (data_dir / "linked").is_dir():
        more, linked_counts = validate_linked(data_dir / "linked")
        errors += more
    synsets = 0
    if (data_dir / "wordnet").is_dir():
        more, synsets = validate_wordnet(data_dir / "wordnet")
        errors += more
    extra_rows = example_rows = 0
    if (data_dir / "sources").is_dir():
        more, extra_rows = validate_rows(sorted((data_dir / "sources").glob("*/*/*-*.jsonl")), Draft202012Validator(schema.SOURCE_ROW), "sources")
        errors += more
    if (data_dir / "examples").is_dir():
        more, example_rows = validate_rows(sorted((data_dir / "examples").glob("*/examples-*.jsonl")), Draft202012Validator(schema.EXAMPLE_ROW), "examples")
        errors += more
    sentences = 0
    if (data_dir / "sentences").is_dir():
        more, sentences = validate_sentences(data_dir / "sentences")
        errors += more
    ai_rows = 0
    if (data_dir / "ai").is_dir():
        more, ai_rows = validate_ai(data_dir / "ai", data_dir / "linked")
        errors += more
    if errors:
        print(f"{len(errors)} problem(s) found:")
        for e in errors:
            print("  -", e)
        return 1
    print(f"Data is valid: {len(ds.concepts)} concepts, {len(ds.entries)} entries, {len(ds.links)} links.")
    if linked_counts:
        links = sum(v for k, v in linked_counts.items() if k.endswith(":links"))
        queue = sum(v for k, v in linked_counts.items() if k.endswith(":queue"))
        print(f"Dictionary layer is valid: {linked_counts.get('concepts', 0):,} concepts, {links:,} links, {queue:,} meanings in the review queue.")
    if synsets:
        print(f"Wordnets are valid: {synsets:,} synsets.")
    if extra_rows:
        print(f"Extra dictionaries are valid: {extra_rows:,} entries.")
    if example_rows:
        print(f"Examples are valid: {example_rows:,} words with example sentences.")
    if sentences:
        print(f"Sentences are valid: {sentences:,}, with every part linked, explained or listed as unexplained.")
    if ai_rows:
        print(f"AI review files are valid: {ai_rows:,} rows.")
    return 0
