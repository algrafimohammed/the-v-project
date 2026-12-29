"""Command line: python -m wordpipe <command>."""
from __future__ import annotations

import argparse
import io
import json
import sys
from pathlib import Path

from . import LANGS


def _utf8_output() -> None:
    """Print Arabic and Persian safely on Windows terminals that default to a legacy code page."""
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, ValueError):
            pass


def _pianigiani(a) -> int:
    import gzip
    from . import pianigiani, pianigiani_scan
    from .publish import prepare
    if a.step == "scan":
        n = pianigiani_scan.read_scans(a.scans, a.readings)
        print(f"Read {n:,} pages into {a.readings}.")
        return 0
    if a.step == "words":
        a.words.mkdir(parents=True, exist_ok=True)
        for path in a.paths:
            code = next((c for c, name in pianigiani.WORD_LISTS.items() if path.name.startswith(f"kaikki.org-dictionary-{name.replace(' ', '')}.jsonl")), None)
            if code is None:
                print(f"{path.name}: not one of the languages checked against a word list", file=sys.stderr)
                return 1
            with (gzip.open if path.suffix == ".gz" else open)(path, "rt", encoding="utf-8") as src:
                rows = pianigiani.word_list((json.loads(l) for l in src), code)
                (a.words / f"{code}.tsv").write_text("".join(f"{w}\t{rom}\t{rank}\n" for w, rom, rank in rows), encoding="utf-8")
        return 0
    italian = [w.lemma for w in prepare(langs=("it",), quiet=True)[2]["it"].words.values()]
    rows, count, log = pianigiani.read(a.readings, pianigiani.Verifier(a.words, italian), pianigiani.Newer())
    meta = pianigiani.write(rows, count)
    if a.log:
        a.log.write_text("".join(json.dumps(x, ensure_ascii=False) + "\n" for x in log), encoding="utf-8")
    print(f"{meta['etymologies']:,} old etymologies for {meta['words']:,} words.")
    for why, n in count.most_common():
        print(f"  {n:6,} {why}")
    return 0


def _trim_etymology(a) -> int:
    import gzip
    from .etymology import trim
    from .wiktionary import read_lang
    # English keeps only the words the app keeps from the English Wiktionary.
    keep = {r["w"] for r in read_lang("en")} if a.lang == "en" else None
    if a.path == "-":
        src = io.TextIOWrapper(sys.stdin.buffer, encoding="utf-8")
    elif a.path.endswith(".gz"):
        src = gzip.open(a.path, "rt", encoding="utf-8")
    else:
        src = open(a.path, encoding="utf-8")
    with src:
        meta = trim(src, a.lang, a.source, keep=keep)
    mb = sum(f["bytes"] for f in meta["files"]) / 1e6
    print(f"Kept {meta['entries_kept']:,} trees for {meta['words']:,} words of {meta['entries_read']:,} entries, {mb:.1f} MB.")
    return 0


def main(argv: list[str] | None = None) -> int:
    _utf8_output()
    p = argparse.ArgumentParser(prog="wordpipe", description="Word data pipeline")
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("validate", help="check the JSONL master data")
    sub.add_parser("build", help="validate, then build build/ and web/static/data/")
    sub.add_parser("review", help="write build/review.md, the queue of proposed links")
    for name in ("approve", "reject"):
        s = sub.add_parser(name, help=f"{name} one entry-concept link")
        s.add_argument("entry", help="entry id, e.g. ar:عين")
        s.add_argument("concept", help="concept id, e.g. water_spring")
        s.add_argument("--by", required=True, help="who reviewed it")
        s.add_argument("--note")
    k = sub.add_parser("ingest-kaikki", help="stage a kaikki.org Wiktionary extract in build/work.sqlite")
    k.add_argument("path", type=Path)
    k.add_argument("--lang", required=True, choices=LANGS)
    k.add_argument("--all", action="store_true", help="keep every word, not only words in the master data")
    w = sub.add_parser("trim-kaikki", help="trim a kaikki.org dump (a file, or - for stdin) into data/wiktionary/<lang>/")
    w.add_argument("path", help="the downloaded .jsonl, or - to read it as a stream, e.g. curl -sL URL | ... -")
    w.add_argument("--lang", required=True, choices=LANGS)
    w.add_argument("--source", default="", help="where the dump came from, recorded in meta.json")
    y = sub.add_parser("trim-etymology", help="trim the etymology trees of a kaikki.org dump (.jsonl, .jsonl.gz or - for stdin) into data/etymology/<lang>/")
    y.add_argument("path")
    y.add_argument("--lang", required=True, choices=LANGS)
    y.add_argument("--source", default="", help="where the dump came from, recorded in meta.json")
    o = sub.add_parser("older-etymology", help="meanings and earlier steps of the older forms in data/etymology/ from kaikki.org per-language extracts, into data/etymology/older/")
    o.add_argument("paths", nargs="+", help="kaikki.org-dictionary-<Language>.jsonl files (e.g. OldFrench, Latin, ProtoGermanic)")
    pg = sub.add_parser("pianigiani", help="Italian etymologies from the scans of Pianigiani's 1907 dictionary into data/etymology/pianigiani/ (see the README there)")
    pg.add_argument("step", choices=("scan", "words", "build"), help="scan: read the page scans; words: make word lists from kaikki.org files; build: write the data")
    pg.add_argument("paths", nargs="*", type=Path, help="words: kaikki.org-dictionary-<Language>.jsonl(.gz) files")
    pg.add_argument("--scans", type=Path, help="scan: the folder with v1.pdf, v2.pdf, v1_abbyy.gz and v2_abbyy.gz")
    pg.add_argument("--readings", type=Path, help="scan, build: the folder of page readings")
    pg.add_argument("--words", type=Path, help="words, build: the folder of word lists")
    pg.add_argument("--log", type=Path, help="build: write what became of every entry here, to check by hand")
    sub.add_parser("link-wiktionary", help="link meanings across languages from data/wiktionary/, data/wordnet/ and data/sources/ into data/linked/")
    n = sub.add_parser("trim-wordnet", help="download the open wordnets (Princeton, Arabic, MultiWordNet, ItalWordNet) and trim them into data/wordnet/")
    n.add_argument("--from", dest="source_dir", type=Path, help="read the downloads from this folder instead of fetching them")
    n.add_argument("--skip", action="append", default=[], choices=["awn", "mwn", "iwn", "fwn", "oewn"], help="leave out a source (e.g. --skip fwn for the Persian WordNet)")
    i = sub.add_parser("trim-itwiktionary", help="trim kaikki.org's Italian Wiktionary extract into data/sources/itwiktionary/")
    i.add_argument("path", nargs="?", default="-", help="the downloaded .jsonl.gz, or - for stdin (default)")
    d = sub.add_parser("trim-wikidata", help="trim Wikidata's lexeme dump into data/sources/wikidata/")
    d.add_argument("path", nargs="?", default="-", help="latest-lexemes.json.gz, or - for stdin (default)")
    x = sub.add_parser("trim-ipadict", help="ipa-dict's American English pronunciations into data/sources/ipadict/")
    x.add_argument("path", nargs="?", help="a downloaded en_US.txt instead of fetching it")
    x = sub.add_parser("build-wikimatrix", help="WikiMatrix sentence pairs for common words into data/wikimatrix/")
    x.add_argument("--from", dest="source_dir", type=Path, help="read downloaded WikiMatrix.*.tsv.gz files from this folder")
    e = sub.add_parser("build-examples", help="match Tatoeba sentences to words into data/examples/")
    e.add_argument("--from", dest="source_dir", type=Path, help="read the Tatoeba downloads from this folder instead of fetching them")
    r = sub.add_parser("ai-review", help="ask Gemini and a second checker (Workers AI, Groq or OpenRouter) about the meanings in data/linked/*/queue-*.jsonl (needs their keys, or --mock)")
    r.add_argument("--langs", nargs="+", default=list(LANGS), choices=LANGS)
    r.add_argument("--limit", type=int, default=0, help="ask Gemini about at most this many meanings (a small test batch)")
    r.add_argument("--batch", type=int, default=40, help="meanings per Gemini request")
    r.add_argument("--batch-second", type=int, default=20, help="meanings per second-check request (Groq splits them further, see GROQ_BATCH)")
    r.add_argument("--gemini-requests", type=int, default=0, help="stop Gemini after this many requests (0: until its daily quota says stop)")
    r.add_argument("--workers-neurons", type=float, default=9000, help="stop Workers AI after about this many neurons (free: 10,000 a day)")
    r.add_argument("--max-minutes", type=float, default=0, help="stop after this many minutes; the next run carries on")
    r.add_argument("--second-opinion-on-none", action="store_true", help="ask the second checker also when Gemini found no match")
    r.add_argument("--show-votes", action="store_true", help="print what each model said about the meanings asked in this run")
    r.add_argument("--skip-translations", action="store_true", help="don't translate the top words' glosses first")
    r.add_argument("--translate-top", type=int, default=3000, help="translate the glosses of each language's this many most common words")
    r.add_argument("--translate-batch", type=int, default=0, help="glosses per translation request (0 = 40 for the strong model, 20 for the light one)")
    r.add_argument("--translate-limit", type=int, default=0, help="translate at most this many glosses in this run")
    r.add_argument("--skip-translation-check", action="store_true", help="don't have a second model check the translations")
    r.add_argument("--check-batch", type=int, default=15, help="glosses per translation-check request (each with all its translations)")
    r.add_argument("--check-limit", type=int, default=0, help="check the translations of at most this many glosses in this run")
    r.add_argument("--only", action="append", choices=["translations", "linking", "roots", "meanings", "other translations", "dictionary links"], help="do only this job (can be given more than once)")
    r.add_argument("--skip-checks", action="store_true", help="don't check the dictionary links, only review unlinked meanings")
    r.add_argument("--mock", action="store_true", help="no network: two rule-based stand-ins, written to build/ai-mock/ unless --out")
    r.add_argument("--out", type=Path, help="where the votes and results go (default data/ai/)")
    r.add_argument("--no-decide", action="store_true", help="only collect votes; don't rebuild links and queues")
    dd = sub.add_parser("ai-decide", help="rebuild data/ai/ links, disputed and spot-check queues from the votes")
    dd.add_argument("--out", type=Path)
    rc = sub.add_parser("ai-rescue", help="add the results of a review run that could not be saved (its data/ai/ folder): votes, translations, checks; then run ai-decide")
    rc.add_argument("lost", type=Path)
    rc.add_argument("--out", type=Path)
    rs = sub.add_parser("ai-resolve", help="go through disputed meanings and spot checks in the terminal")
    rs.add_argument("--by", required=True, help="your name, saved with each decision")
    rs.add_argument("--only", choices=["disputed", "spotcheck", "vetoes"], help="only one of the two queues")
    rs.add_argument("--lang", choices=LANGS)
    rs.add_argument("--out", type=Path)
    jl = sub.add_parser("ai-judge-list", help="print the disputes waiting for the Claude judge, with the judging rules")
    jl.add_argument("--limit", type=int, default=150)
    jl.add_argument("--lang", choices=LANGS)
    jl.add_argument("--out", type=Path)
    jr = sub.add_parser("ai-judge-record", help="save the judge's answers (JSON lines) as votes, then rebuild links and queues")
    jr.add_argument("answers", type=Path, help="a file of JSON lines: key, side, pick, reason")
    jr.add_argument("--out", type=Path)
    jr.add_argument("--no-decide", action="store_true")
    mo = sub.add_parser("refresh-morphology", help="Arabic roots and patterns from CAMeL Lab's Camel Morph database into data/morphology/ar.jsonl")
    mo.add_argument("--db", type=Path, help="the database file already downloaded, instead of fetching it")
    rt = sub.add_parser("roots-test", help="how well the rule (and with --ai the models) finds Arabic roots that Camel Morph already gives")
    rt.add_argument("--ai", action="store_true", help="also ask the AI models there are keys for (a few requests each)")
    sub.add_parser("morphology-unmeaned", help="write data/morphology/ar-unmeaned.jsonl: analyzer words with no meaning in the dictionary data, for the AI review")
    tl = sub.add_parser("ai-translation-judge-list", help="print the translations the check held back, waiting for the Claude judge, with its rules")
    tl.add_argument("--limit", type=int, default=150)
    tl.add_argument("--lang", choices=LANGS)
    tl.add_argument("--no-rank", action="store_true", help="don't load the word list to order them most common first")
    tr_ = sub.add_parser("ai-translation-judge-record", help="save the judge's decisions on held translations (JSON lines)")
    tr_.add_argument("answers", type=Path, help="a file of JSON lines: key, lang, side, gloss (for own), reason")
    rl = sub.add_parser("ai-root-judge-list", help="print the Arabic words two models gave different roots, waiting for the Claude judge, with its rules")
    rl.add_argument("--limit", type=int, default=0)
    rr = sub.add_parser("ai-root-judge-record", help="save the judge's decisions on roots (JSON lines)")
    rr.add_argument("answers", type=Path)
    ml = sub.add_parser("ai-meaning-judge-list", help="print the AI-written meanings no checker accepted, waiting for the Claude judge, with its rules")
    ml.add_argument("--limit", type=int, default=150)
    mr = sub.add_parser("ai-meaning-judge-record", help="save the judge's decisions on held meanings (JSON lines)")
    mr.add_argument("answers", type=Path, help="a file of JSON lines: key, meaning_judged, side, meaning (for own), reason")
    for name, helptext in (("trim-northeuralex", "NorthEuraLex core words and IPA into data/sources/northeuralex/"),
                           ("trim-lilak", "Lilak's Persian word forms into data/sources/lilak/"),
                           ("trim-wold", "WOLD's English loanword records into data/sources/wold/"),
                           ("trim-morphit", "Morph-it!'s Italian word forms into data/sources/morphit/"),
                           ("build-clics", "CLICS4 colexifications into data/clics/")):
        x = sub.add_parser(name, help=helptext)
        x.add_argument("--from", dest="source_dir", type=Path, help="read the downloads from this folder instead of fetching them")
    sub.add_parser("build-frequency", help="word frequency from wordfreq into data/frequency/ (needs pip install wordfreq)")
    sub.add_parser("ai-probe", help="send a few small, labelled requests to each AI service and print what each answers (no data written)")
    a = p.parse_args(argv)

    if a.cmd == "refresh-morphology":
        from .morphology import refresh
        print(f"{refresh(db=a.db):,} Arabic lemmas with a root written to data/morphology/ar.jsonl")
        return 0
    if a.cmd == "roots-test":
        import os

        from .roots import Rule, models_test, rule_score
        for name, r in rule_score(Rule()).items():
            print(f"{name}: a root for {r['answered']:,} of {r['words']:,}, {100 * r['right'] / r['answered']:.1f}% of them right")
        if a.ai:
            models_test(os.environ)
        return 0
    if a.cmd == "morphology-unmeaned":
        from .morphology import write_unmeaned
        print(f"{write_unmeaned():,} analyzer words with no meaning written to data/morphology/ar-unmeaned.jsonl")
        return 0
    if a.cmd == "validate":
        from .validate import run
        return run()
    if a.cmd == "build":
        from .build import build
        build()
        return 0
    if a.cmd == "review":
        from .review import queue
        return queue()
    if a.cmd in ("approve", "reject"):
        from .review import set_status
        return set_status(a.entry, a.concept, "approved" if a.cmd == "approve" else "rejected", a.by, a.note)
    if a.cmd == "ingest-kaikki":
        from .kaikki import ingest
        counts = ingest(a.path, a.lang, only_known=not a.all)
        print(f"Staged {counts['words']} words, {counts['senses']} senses, {counts['forms']} forms, {counts['translations']} translations.")
        return 0
    if a.cmd == "trim-kaikki":
        from .wiktionary import trim
        if a.path == "-":
            src = io.TextIOWrapper(sys.stdin.buffer, encoding="utf-8")
            meta = trim(src, a.lang, a.source)
        else:
            with open(a.path, encoding="utf-8") as src:
                meta = trim(src, a.lang, a.source)
        mb = sum(f["bytes"] for f in meta["files"]) / 1e6
        print(f"Kept {meta['entries_kept']:,} of {meta['entries_read']:,} entries ({meta['words']:,} words, {meta['form_pointers']:,} form pointers) in {len(meta['files'])} files, {mb:.1f} MB.")
        return 0
    if a.cmd == "trim-etymology":
        return _trim_etymology(a)
    if a.cmd == "older-etymology":
        from .ety_older import collect, write
        rows, names = collect(a.paths)
        meta = write(rows, names, [Path(p).name for p in a.paths])
        mb = sum(f["bytes"] for f in meta["files"]) / 1e6
        print(f"{meta['forms']:,} older forms: {meta['with_meanings']:,} with meanings, {meta['with_steps']:,} with earlier steps, {mb:.1f} MB.")
        return 0
    if a.cmd == "pianigiani":
        needs = {"scan": ("scans", "readings"), "words": ("words",), "build": ("readings", "words")}[a.step]
        missing = [n for n in needs if getattr(a, n) is None]
        if missing:
            p.error(f"pianigiani {a.step} needs --{' and --'.join(missing)}")
        return _pianigiani(a)
    if a.cmd == "trim-wordnet":
        from .wordnet import trim
        meta = trim(a.source_dir, skip=a.skip)
        c = meta["counts"]
        print(f"Kept {c['synsets']:,} synsets: {c.get('words:ar', 0):,} Arabic, {c.get('words:it', 0):,} Italian and {c.get('words:fa', 0):,} Persian words.")
        return 0
    if a.cmd == "trim-itwiktionary":
        from .itwiktionary import trim_path
        m = trim_path(a.path)
        print(f"Kept {m['entries']:,} entries ({m['words']:,} words, {m['with_ipa']:,} with IPA, {m['translations']:,} translations).")
        return 0
    if a.cmd == "trim-wikidata":
        from .wikidata import trim_path
        for lang, m in trim_path(a.path).items():
            print(f"{lang}: {m['words']:,} words, {m['senses']:,} meanings ({m['senses_with_item']:,} with an item), {m['with_forms']:,} with forms.")
        return 0
    if a.cmd == "build-examples":
        from .tatoeba import build as build_examples
        m = build_examples(a.source_dir)
        for lang, v in m["langs"].items():
            print(f"{lang}: examples for {v['words']:,} words from {v['sentences']:,} sentences.")
        return 0
    if a.cmd == "ai-review":
        return _ai_review(a)
    if a.cmd == "ai-decide":
        from . import ai_review
        _rebuild(a.out or ai_review.OUT)
        print(ai_review.summary(ai_review.decide(out_dir=a.out or ai_review.OUT)))
        return 0
    if a.cmd == "ai-rescue":
        from . import ai_review
        out = a.out or ai_review.OUT
        print("; ".join(f"{slot}: {n:,} votes added" for slot, n in ai_review.rescue(a.lost, out).items()))
        for kind, n in ai_review.rescue_rows(a.lost, out).items():
            print(f"{kind}: {n:,} lines added")
        if not a.out:
            from . import ai_queue, ai_translate
            words = ai_queue.read_words()
            _rebuild(out)
            print(ai_translate.summary(ai_translate.write_meta(words.top, out / "translations", words.rest)))
        return 0
    if a.cmd == "ai-resolve":
        from . import ai_review
        out = a.out or ai_review.OUT
        saved = ai_review.resolve(a.by, out_dir=out, which=a.only or "both", lang=a.lang)
        if saved:
            print(ai_review.summary(ai_review.decide(out_dir=out)))
        return 0
    if a.cmd == "ai-judge-list":
        import json
        from . import ai_review
        rows = ai_review.judge_pending(a.out or ai_review.OUT, a.limit, a.lang)
        print(ai_review.JUDGE_RULES)
        print(f"\n{len(rows)} disputes:")
        for r in rows:
            print(json.dumps(r, ensure_ascii=False))
        return 0
    if a.cmd == "ai-judge-record":
        import json
        from . import ai_review
        out = a.out or ai_review.OUT
        answers = [json.loads(l) for l in a.answers.read_text(encoding="utf-8").splitlines() if l.strip().startswith("{")]
        saved, problems = ai_review.judge_record(answers, out_dir=out)
        for line in problems:
            print("skipped:", line)
        print(f"Saved {saved} judge votes.")
        if saved and not a.no_decide:
            print(ai_review.summary(ai_review.decide(out_dir=out)))
        return 0 if not problems else 1
    if a.cmd == "ai-translation-judge-list":
        import json
        from . import ai_translate
        units = None if a.no_rank else ai_translate.top_units()
        rows = ai_translate.judge_list(units, limit=a.limit, lang=a.lang)
        print(ai_translate.TRANSLATION_JUDGE_RULES)
        print(f"\n{len(rows)} held translations (of {len(ai_translate.held())} waiting):")
        for r in rows:
            print(json.dumps(r, ensure_ascii=False))
        return 0
    if a.cmd == "ai-translation-judge-record":
        import json
        from . import ai_translate
        answers = [json.loads(l) for l in a.answers.read_text(encoding="utf-8").splitlines() if l.strip().startswith("{")]
        saved, problems = ai_translate.judge_record(answers)
        for line in problems:
            print("skipped:", line)
        print(f"Saved {saved} judge decisions on translations.")
        if saved:
            print(ai_translate.summary(ai_translate.write_meta(ai_translate.top_units())))
        return 0 if not problems else 1
    if a.cmd == "ai-root-judge-list":
        import json
        from . import ai_roots
        rows = ai_roots.held()
        print(ai_roots.JUDGE_RULES)
        print(f"\n{min(len(rows), a.limit) if a.limit else len(rows)} of {len(rows)} words waiting:")
        for r in rows[:a.limit] if a.limit else rows:
            print(json.dumps(r, ensure_ascii=False))
        return 0
    if a.cmd == "ai-root-judge-record":
        import json
        from . import ai_roots
        answers = [json.loads(l) for l in a.answers.read_text(encoding="utf-8").splitlines() if l.strip().startswith("{")]
        saved, problems = ai_roots.judge_record(answers)
        for line in problems:
            print("skipped:", line)
        print(f"Saved {saved} judge decisions on roots.")
        return 0 if not problems else 1
    if a.cmd == "ai-meaning-judge-list":
        import json
        from . import ai_meanings
        rows = ai_meanings.held()
        print(ai_meanings.JUDGE_RULES)
        print(f"\n{min(len(rows), a.limit) if a.limit else len(rows)} of {len(rows)} meanings waiting:")
        for r in rows[:a.limit] if a.limit else rows:
            print(json.dumps(r, ensure_ascii=False))
        return 0
    if a.cmd == "ai-meaning-judge-record":
        import json
        from . import ai_meanings
        answers = [json.loads(l) for l in a.answers.read_text(encoding="utf-8").splitlines() if l.strip().startswith("{")]
        saved, problems = ai_meanings.judge_record(answers)
        for line in problems:
            print("skipped:", line)
        print(f"Saved {saved} judge decisions on meanings.")
        return 0 if not problems else 1
    if a.cmd == "trim-northeuralex":
        from .northeuralex import trim as t
        for lang, m in t(a.source_dir).items():
            print(f"{lang}: {m['words']:,} words for {m['meanings']:,} meanings.")
        return 0
    if a.cmd == "trim-lilak":
        from .lilak import trim as t
        m = t(a.source_dir)
        print(f"fa: {m['words']:,} words, {m['forms']:,} forms ({m['verbs_with_forms']:,} verbs).")
        return 0
    if a.cmd == "build-wikimatrix":
        from .wikimatrix import build as b
        m = b(a.source_dir)
        for lang, v in m["langs"].items():
            print(f"{lang}: sentence pairs for {v['words']:,} words.")
        return 0
    if a.cmd == "trim-ipadict":
        from .ipadict import run as t
        m = t(a.path)
        print(f"en: pronunciations for {m['entries']:,} words Wiktionary gives none for.")
        return 0
    if a.cmd == "trim-morphit":
        from .morphit import trim as t
        m = t(a.source_dir)
        print(f"it: {m['forms']:,} forms for {m['entries']:,} words; left out {m['left_out']}.")
        return 0
    if a.cmd == "trim-wold":
        from .wold import trim as t
        m = t(a.source_dir)
        print(f"en: {m['words']:,} words, {m['borrowed']:,} with a recorded source.")
        return 0
    if a.cmd == "build-clics":
        from .clics import build as b
        m = b(a.source_dir)
        print(f"{m['colexifications']:,} colexifications over {m['concepts']:,} meanings.")
        return 0
    if a.cmd == "build-frequency":
        from .frequency import build as b
        for lang, m in b()["langs"].items():
            print(f"{lang}: {m['words']:,} words ranked ({m['wordlist']} list).")
        return 0
    if a.cmd == "ai-probe":
        from .ai_probe import run as probe
        return probe()
    if a.cmd == "link-wiktionary":
        from .linking import run, summary
        print(summary(run()))
        return 0
    return 1


def _ai_review(a) -> int:
    import os
    from . import ai_models, ai_review
    from .data import REPO
    out = a.out or (REPO / "build" / "ai-mock" if a.mock else ai_review.OUT)
    if a.mock:
        gemini, workers = ai_models.Mock("gemini"), ai_models.Mock("workers")
        tcheck = ai_models.Mock("workers")
        tcheck.model = "mock-checker"     # not the translator, which would check nothing of its own
    else:
        gemini = ai_models.from_env("gemini", max_requests=a.gemini_requests)
        workers, tcheck = ai_models.checkers_from_env(neuron_budget=a.workers_neurons)
        spent = float(ai_review.load_usage(out).get("workers_neurons") or 0)
        for m in _workers_ai(workers, tcheck):
            m.spent = spent           # what earlier runs used today counts against today's budget
        if gemini is None and workers is None and tcheck is None:
            print("No model is set up: GEMINI_API_KEY and the second checkers' keys (CLOUDFLARE_ACCOUNT_ID and "
                  "CLOUDFLARE_API_TOKEN, GROQ_API_KEY, OPENROUTER_API_KEY) are missing. Nothing to do.")
            return 0
    from . import ai_meanings, ai_queue, ai_roots, ai_translate
    # The stronger Gemini models translate better (95 to 99% against 91 to 94% on the tests of Dec 24) but have a
    # small daily quota each. The two light ones have a bigger quota each. All work side by side, taking the most common
    # words still left. Linking uses the light ones.
    strong = [] if a.mock else ai_models.strong_translators_from_env()
    light = [(gemini, ai_translate.LIGHT)] if a.mock else [(ai_models.second_translator_from_env(), ai_translate.SECOND), (gemini, ai_translate.LIGHT)]
    models = ai_queue.Models([(m, x) for m, x in light if m is not None], [(m, ai_translate.STRONG) for m in strong], workers, tcheck)
    skip = set()
    if a.skip_translations:
        skip |= {"translations", "other translations", "meanings", "roots"}
    if a.skip_checks:
        skip.add("dictionary links")
    if a.only:
        skip = set(ai_queue.JOBS) - set(a.only)
    if not a.mock and os.environ.get("AI_MEANINGS", "").strip().lower() != "on":
        skip.add("meanings")          # the word list it would work on may still be replaced
    if not a.mock and os.environ.get("AI_ROOTS", "").strip().lower() == "off":
        skip.add("roots")
    words = ai_queue.Words() if skip >= {"translations", "other translations", "meanings", "roots"} else ai_queue.read_words(a.translate_top)
    index = ai_review.Index()
    settings = ai_queue.Settings(a.langs, out, max_minutes=a.max_minutes, batch=a.batch, batch_second=a.batch_second, check_batch=a.check_batch,
                                 translate_batch=a.translate_batch, limit=a.limit, translate_limit=a.translate_limit, check_limit=a.check_limit,
                                 second_opinion_on_none=a.second_opinion_on_none, skip=frozenset(skip), check_translations=not a.skip_translation_check)

    def save_usage() -> None:
        if not a.mock:
            for m in _workers_ai(workers, tcheck):
                ai_review.save_usage(m.neurons(), out)
    try:
        res = ai_queue.work(models, words, index, settings)
    finally:                          # a run that breaks off has used its share of the day too
        save_usage()

    def results() -> list[str]:
        lines = ["In this run:"] + [f"  - {job} of Arabic words: switched off by the repository variable AI_{job.upper()}"
                                    for job in ("roots", "meanings") if job in skip and not a.only]
        for lane, job in res.order:
            n = res.did[lane, job]
            extra = f" ({res.did['rejected', job]:,} rejected, {res.did['mended', job]:,} mended)" if lane == "check" and "translations" in job else ""
            lines.append(f"  - {job}: {'proposed' if lane == 'propose' else 'checked'} {n:,}{extra}")
        for u in ai_models.usage_by_model([m for m, _ in models.proposers] + ai_queue.members(workers, tcheck)):
            lines.append(f"{u['model']}: {u['requests']} requests, {u['failed']} failed, {u['input_tokens']:,} tokens in, {u['output_tokens']:,} out"
                         + (f"; stopped: {u['stopped']}" if u.get("stopped") else ""))
        if words.top:
            tout = out / "translations"
            ai_translate.write_held(tout)
            lines += ai_translate.write_quality(tout)
            lines.append(ai_translate.summary(ai_translate.write_meta(words.top, tout, words.rest)))
            lines.append(ai_roots.summary(ai_roots.write_meta(out / "roots", words.rootless)))
            lines.append(ai_meanings.summary(ai_meanings.write_meta(out / "meanings", words.unmeaned)))
        if a.show_votes and res.asked_keys:
            lines.append("")
            lines.append(ai_review.vote_table(list(res.asked_keys), res.items, index, out))
            lines.append("")
        if not a.no_decide:
            same = set(a.langs) == set(LANGS) and not a.skip_checks
            meta = ai_review.decide(out_dir=out, index=index, prepared=(res.items, res.counts) if same and res.items else None)
            lines.append(ai_review.summary(meta))
        return lines

    had = ai_review.added()
    lines = results()
    if res.late:                      # an answer that came while the results were made counts in them, and in the day's use
        if ai_review.end_run() != had:
            lines = results()
        save_usage()
    text = "\n".join(lines)
    print(text)
    step = os.environ.get("GITHUB_STEP_SUMMARY")
    if step:
        with open(step, "a", encoding="utf-8") as f:
            f.write("## AI review\n\n```\n" + text + "\n```\n")
    return 0


def _rebuild(out: Path) -> None:
    """The lists and counts a review run makes from the append-only files, made again after two versions were joined."""
    from . import ai_meanings, ai_roots, ai_translate
    if (out / "translations").exists():
        ai_translate.write_held(out / "translations")
        ai_translate.write_quality(out / "translations")
    ai_meanings.write_meta(out / "meanings")
    ai_roots.write_meta(out / "roots")


def _workers_ai(*pools):
    """The Workers AI checker in the checker pools (the same object in both), at most once."""
    from .ai_models import WorkersAI
    seen = []
    for pool in pools:
        for m in getattr(pool, "members", [pool] if pool is not None else []):
            m = getattr(m, "inner", m)
            if isinstance(m, WorkersAI) and m not in seen:
                seen.append(m)
    return seen


if __name__ == "__main__":
    sys.exit(main())
