"""Etymology trees from Wiktionary, trimmed into data/etymology/<lang>/.

Only what a dictionary records goes in: no step is guessed. Wiktionary keeps, for many
entries, a structured tree of where the word came from (the {{etymon}} template); kaikki.org's
dump carries it inside the template's rendered HTML as JSON. When an entry has no such tree,
the chain of {{inh}}, {{bor}}, {{der}} … templates in its etymology is read in the order the
dictionary wrote it ("from X, from Y") and kept as long as it stays a plain chain.

One line per Wiktionary entry that has at least one step:
  w    the word, normalized like data/wiktionary/ (Arabic and Persian letters folded)
  v    the written form with vowel marks, when it differs from w
  pos  part of speech
  e    the steps back from the word: a list of {k, n, u?}
         k  what kind of step (see KINDS), a list so more labels can join later
         n  the earlier forms it came from: {l: language code, t: term, r?: romanization,
            b?: the verb it is a stem of, g?: gloss, u?: 1 when the dictionary marks that form as uncertain, e?: its own steps}
         u  1 when the dictionary marks the step itself as uncertain
meta.json maps every language code seen to its English name.
"""
from __future__ import annotations

import html
import json
import re
import unicodedata
from pathlib import Path
from typing import IO, Iterable, Iterator

from .data import DATA
from .wiktionary import ARABIC_SCRIPT, LICENSE, SHARD_BYTES, _fix, _stream

OUT = DATA / "etymology"

# Wiktionary's step keywords -> the labels the app shows (plan section 11).
KINDS = {
    "inherited": "inh", "inh": "inh",
    "bor": "bor", "borrowed": "bor", "ubor": "bor", "obor": "bor",
    "lbor": "lbor", "slbor": "lbor", "learned borrowing": "lbor", "semi-learned borrowing": "lbor",
    "calque": "calque", "cal": "calque", "partial calque": "calque", "pcal": "calque",
    "semantic loan": "calque", "sl": "calque",
    "affix": "formed", "af": "formed", "compound": "formed", "com": "formed", "prefix": "formed",
    "pre": "formed", "suffix": "formed", "suf": "formed", "confix": "formed", "con": "formed",
    "nominalization": "formed", "denominal": "formed", "deverbal": "formed", "reduplication": "formed",
    "univerbation": "formed", "afeq": "formed",
    "clipping": "short", "clip": "short", "back-formation": "short", "bf": "short", "blend": "short",
    "abbreviation": "short", "abbrev": "short", "ellipsis": "short", "acronym": "short", "initialism": "short",
    "derived": "der", "der": "der", "uder": "der", "from": "der",
    "root": "root",
    "influence": "infl",
}
# Templates that continue a plain chain when there is no tree.
CHAIN = {"inh": "inh", "inh+": "inh", "inh-lite": "inh", "bor": "bor", "bor+": "bor", "der": "der", "der+": "der",
         "der-lite": "der", "lbor": "lbor", "slbor": "lbor", "ubor": "bor", "obor": "bor", "cal": "calque",
         "calque": "calque", "pcal": "calque", "sl": "calque", "semantic loan": "calque", "uder": "der"}
FORMED = {"af", "affix", "compound", "com", "prefix", "pre", "suffix", "suf", "confix", "con"}
SKIP_LANGS = {"und", "mul"}
# Languages the trees' templates name by code before any tree names them in words.
LANG_NAMES = {"ar": "Arabic", "en": "English", "it": "Italian", "fa": "Persian", "la": "Latin", "grc": "Ancient Greek",
              "fr": "French", "de": "German", "es": "Spanish", "cmn-pinyin": "Chinese (Pinyin)",
              "cmn-wadegiles": "Chinese (Wade-Giles)", "cim": "Cimbrian", "sla": "Slavic", "mr": "Marathi",
              "gsw": "Alemannic German", "nrf": "Norman", "hit": "Hittite", "ary": "Moroccan Arabic", "apc": "Levantine Arabic",
              "xhu": "Hurrian", "roa": "Romance", "itc": "Italic", "rom": "Romani", "bnt": "Bantu", "gmy": "Mycenaean Greek",
              "sqj-pro": "Proto-Albanian", "bal": "Baluchi", "yua": "Yucatec Maya", "mnc": "Manchu", "ug": "Uyghur",
              "lld": "Ladin"}
# Older codes Wiktionary still accepts for stages of Latin.
OLD_CODES = {"ML.": "la-med", "LL.": "la-lat", "NL.": "la-new", "VL.": "la-vul", "EL.": "la-ecc", "RL.": "la-ren"}
MAX_DEPTH = 40


def _closers(s: str) -> list[str]:
    """The brackets that close in s without having opened there, in order (strings skipped)."""
    stack: list[str] = []
    missing: list[str] = []
    in_str = esc = False
    for ch in s:
        if in_str:
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == '"':
                in_str = False
        elif ch == '"':
            in_str = True
        elif ch in "{[":
            stack.append(ch)
        elif ch in "}]":
            if stack:
                stack.pop()
            else:
                missing.append(ch)
    return missing


def parse_tree(expansion: str) -> dict | None:
    """The tree JSON inside an {{etymon}} expansion.

    The JSON sits in a data attribute, and the dump renders the wiki links in its labels, which
    eats the start of the JSON up to the deepest label. What is left is the tail of every open
    object: the term, the language and the keyword of each step survive. The lost openers are
    put back from the brackets that close without opening.
    """
    end_attr = expansion.rfind('" data-')
    if end_attr < 0:
        return None
    end = expansion.rfind("}", 0, end_attr)
    # The JSON's surviving tail starts at the first quote (closing the eaten label), or at a list of forms.
    starts = []
    q = expansion.find('"')
    if 0 <= q < end:
        starts.append(q + 1)
    t = expansion.find('"terms" : [')
    if 0 <= t < end:
        starts.append(t)
    for start in starts:
        body = expansion[start:end + 1].lstrip(" ,")
        prefix = []
        prev = None
        for ch in reversed(_closers(body)):
            if ch == "}":
                prefix.append("{")
            else:
                prefix.append('"_arr" : [' if prev in ("{", None) else "[")
            prev = ch.replace("}", "{").replace("]", "[")
        try:
            root = json.loads("".join(prefix) + body)
        except json.JSONDecodeError:
            continue
        if isinstance(root, dict):
            return _fix_arrays(root)
    return None


def _fix_arrays(o):
    """Name the arrays whose keys were lost: a list of steps is `children`, a list of forms `terms`."""
    if isinstance(o, list):
        return [_fix_arrays(x) for x in o]
    if not isinstance(o, dict):
        return o
    out = {}
    for k, v in o.items():
        v = _fix_arrays(v)
        if k == "_arr":
            first = v[0] if v and isinstance(v[0], dict) else {}
            k = "terms" if "lang" in first or "term" in first else "children"
            if k in o:  # don't overwrite a key that survived
                continue
        out[k] = v
    # A list of forms right under a form means the step around them was lost.
    if "lang" in out and "terms" in out and "children" not in out:
        out["children"] = [{"terms": out.pop("terms")}]
    return out


def _form(t: dict, depth: int, seen: frozenset) -> dict | None:
    lang = t.get("lang") or ""
    term = unicodedata.normalize("NFC", (t.get("term") or "").strip())
    if not lang or lang in SKIP_LANGS:
        return None
    node: dict = {"l": lang, "t": term}
    if t.get("transliteration"):
        node["r"] = t["transliteration"]
    if t.get("gloss"):
        node["g"] = t["gloss"][:80]
    if t.get("is_uncertain"):
        node["u"] = 1
    key = (lang, term)
    if depth < MAX_DEPTH and key not in seen and not t.get("is_duplicate"):
        steps = _steps(t.get("children") or [], depth + 1, seen | {key})
        if steps:
            node["e"] = steps
    return node


def _steps(groups: list, depth: int, seen: frozenset) -> list[dict]:
    out = []
    for g in groups:
        if not isinstance(g, dict):
            continue
        kind = KINDS.get((g.get("keyword") or "").strip())
        if kind is None:
            label = (g.get("keyword_label") or "").lower()
            kind = next((v for k, v in KINDS.items() if len(k) > 3 and k in label), "der")
        forms = [f for f in (_form(t, depth, seen) for t in g.get("terms") or [] if isinstance(t, dict)) if f]
        if not forms:
            continue
        step: dict = {"k": [kind], "n": forms}
        if g.get("is_uncertain"):
            step["u"] = 1
        out.append(step)
    return out


# Some entries write a form with the template's own code still in it: "-er<id:verbal>", "la:Cumaeus",
# "دار\n<pos:present stem of <i …>داشتن</i>>", "confection#Verb", "+" for "the usual form".
HTML_TAG = re.compile(r"</?(?:i|b|em|strong|span|sup|sub|small|bdi|abbr|a)(?:\s[^<>]*)?>")
MOD = re.compile(r"<([a-z]+)(?::|(?=>))")
CODE_PREFIX = re.compile(r"^([A-Z]{2}\.|[a-z]{2,4}(?:-[A-Za-z]{2,4})*):(?=\S)")
STEM_OF = re.compile(r"\bstem of ([^(<]*[^(<\s])")
LISTED = re.compile(r"^\[\s*'([^\W\d_][^',<>\[\]]*).*$", re.S)
NOT_A_FORM = {"+", "-", "—", "–", "?", "*", "^"}


def _split_mods(text: str) -> tuple[str, dict[str, str]]:
    """A form without the "<key:value>" notes written into it, and those notes."""
    out, mods, i = [], {}, 0
    while i < len(text):
        m = MOD.match(text, i)
        if not m:
            out.append(text[i])
            i += 1
            continue
        depth, j = 1, m.end()
        while j < len(text) and depth:
            depth += {"<": 1, ">": -1}.get(text[j], 0)
            j += 1
        mods.setdefault(m.group(1), text[m.end():j - 1 if not depth else j].strip())
        i = j
    return "".join(out), mods


def _shown(text: str) -> str:
    """A reading or gloss as a page shows it, without the page's own code (also when a dump cut it short)."""
    text = html.unescape(re.sub(r"<[a-z/][^<>]*$", "", HTML_TAG.sub("", text)))
    return re.sub(r"\s+", " ", text).strip()


def tidy_form(n: dict, known: Iterable[str] = ()) -> dict | None:
    """The form with only what the dictionary shows of it: its writing, reading, language, gloss and doubt.
    None when the language is one the trees leave out (a scientific name)."""
    if any(re.search(r"<|&\w+;", n.get(k) or "") for k in "rg"):
        n = {k: v for k, v in ((k, _shown(v) if k in "rg" else v) for k, v in n.items()) if v or k not in "rg"}
    t = n.get("t") or ""
    if not re.search(r"[<>#:+*?^\n—–\[-]", t) and n["l"] not in OLD_CODES:
        return n
    lang, term = OLD_CODES.get(n["l"], n["l"]), re.sub(r"^w:", "", HTML_TAG.sub("", t))
    term, mods = _split_mods(term)
    term = re.sub(r"\s+", " ", term).strip()
    m = CODE_PREFIX.match(term)
    code = m and OLD_CODES.get(m.group(1), m.group(1))
    if code and (code in known or code.split("-")[0] in known or code.split("-")[0] in SKIP_LANGS):
        lang, term = code, term[m.end():].strip()
    if re.fullmatch(r"[a-z]{2,4}(?:-[a-z]{2,4})*", mods.get("lang", "")):
        lang = mods["lang"]
    if lang not in known and lang.split("-")[0] in known:
        lang = lang.split("-")[0]  # "la-cla", a kind of Latin: the app names it Latin
    if lang.split("-")[0] in SKIP_LANGS:
        return None
    # "confection#Verb": the part of the page, not of the word.
    term = re.sub(r"(?<=\S)#.*$", "", term).strip()
    if not term or term in NOT_A_FORM:
        term = HTML_TAG.sub("", mods.get("alt", "")).strip()
    # "['فروختن\n, '>']": the page's own list, the form first in it.
    term = LISTED.sub(r"\1", term).strip()
    if re.search(r"<[a-z]|^\[\s*'", term) or term in NOT_A_FORM:
        term = ""
    out = {**n, "l": lang, "t": unicodedata.normalize("NFC", term)}
    gloss = HTML_TAG.sub("", mods.get("t") or mods.get("lit") or "")
    if gloss and not n.get("g") and "<" not in gloss:
        out["g"] = gloss[:80]
    if "unc" in mods:
        out["u"] = 1
    # A verb's stem is often spelt like a word that has nothing to do with it (در of دریدن, and در "door"):
    # with its verb named, it is the verb that says what it means.
    if m := STEM_OF.search(mods.get("pos", "")):
        out["b"] = unicodedata.normalize("NFC", m[1])
        if not out.get("g") and (q := re.search("“([^”]+)”", mods["pos"][m.end():])):
            out["g"] = q[1][:80]
    return out


def _joined(steps: list[dict]) -> list[dict]:
    """The steps, one that is there twice (once naming the form, once with its history too) only once."""
    out: list[dict] = []
    for s in steps:
        same = lambda o: o["k"] == s["k"] and o.get("s") == s.get("s") and [(n["l"], n["t"]) for n in o["n"]] == [(n["l"], n["t"]) for n in s["n"]]  # noqa: B023, E731
        i = next((i for i, o in enumerate(out) if any(n["t"] for n in s["n"]) and same(o)), None)
        if i is None:
            out.append(s)
            continue
        ns = []
        for a, b in zip(out[i]["n"], s["n"]):
            if a.get("e") and b.get("e") and a["e"] != b["e"]:
                break  # two histories of one form: both stay
            ns.append({k: v for k, v in {**a, **b}.items() if k != "u" or (a.get("u") and b.get("u"))})
        if len(ns) < len(s["n"]):
            out.append(s)
            continue
        out[i] = {k: v for k, v in {**out[i], "n": ns}.items() if k != "u" or s.get("u")}
    return out


def tidy_steps(steps: list[dict], known: Iterable[str] = ()) -> list[dict]:
    """The steps with every form tidied; one that says nothing (no form left in it) is left out."""
    out = []
    for s in steps:
        ns = []
        for n in s["n"]:
            was = n.get("t")
            n = tidy_form(n, known)
            if n is None or (was and not n["t"] and not n.get("e")):
                continue
            if n.get("e"):
                e = tidy_steps(n["e"], known)
                n = {**n, "e": e} if e else {k: v for k, v in n.items() if k != "e"}
            ns.append(n)
        if ns:
            out.append({**s, "n": ns})
    return _joined(out)


ITEM = re.compile(r"^([a-z]{2,3}(?:-[a-z]{2,4})*):(.*)$")


def _etymon_args(args: dict) -> list[dict]:
    """One level of steps from {{etymon}}'s own arguments: ":kind", then "lang:term<…>" forms."""
    steps: list[dict] = []
    for n in range(2, 30):
        a = (args.get(str(n)) or "").strip()
        if not a:
            continue
        if a.startswith(":"):
            word = a[1:].split("<")[0].strip()
            steps.append({"k": [KINDS.get(word, "der")], "n": []})
            continue
        if not steps:
            continue
        a = a.split("<")[0].strip()
        m = ITEM.match(a)
        lang, term = (m.group(1), m.group(2).strip()) if m else (args.get("1") or "", a)
        if lang in SKIP_LANGS:
            continue
        steps[-1]["n"].append({"l": lang, "t": "" if term in ("-", "—") else unicodedata.normalize("NFC", term)})
    return [s for s in steps if s["n"]]


def _tree_steps(row: dict) -> tuple[list[dict], dict[str, str]] | None:
    """Steps from the {{etymon}} tree, and the language names seen in it.

    The template's own arguments give the first step whole; the tree, which can lose forms at its
    start, gives everything further back for each form it kept.
    """
    for t in row.get("etymology_templates") or []:
        args = t.get("args") or {}
        if t.get("name") in ("etymon", "ety") and str(args.get("2", "")).startswith(":"):
            top = _etymon_args(args)
            tree = parse_tree(t.get("expansion") or "")
            names: dict[str, str] = {}
            deep: list[dict] = []
            if tree:
                _names(tree, names)
                me = (row.get("lang_code") or "", unicodedata.normalize("NFC", row.get("word") or ""))
                deep = _steps(tree.get("children") or [], 0, frozenset({me}))
            if not top:
                return (deep, names) if deep else None
            found = {(n["l"], n["t"]): n for st in deep for n in st["n"]}
            for st in top:
                for i, n in enumerate(st["n"]):
                    hit = found.get((n["l"], n["t"]))
                    if hit:
                        st["n"][i] = hit
            # A step the tree knows but the arguments don't name (an Arabic root, say) stays.
            known = {(n["l"], n["t"]) for st in top for n in st["n"]}
            top += [st for st in deep if not any((n["l"], n["t"]) in known for n in st["n"])]
            return top, names
    return None


def _names(o, names: dict[str, str]) -> None:
    if isinstance(o, dict):
        if o.get("lang") and o.get("lang_name"):
            names.setdefault(o["lang"], o["lang_name"])
        for v in o.values():
            _names(v, names)
    elif isinstance(o, list):
        for v in o:
            _names(v, names)


def _arg_form(args: dict, lang_key: str, term_key: str) -> dict | None:
    lang = args.get(lang_key) or ""
    term = (args.get(term_key) or "").strip()
    if not lang or lang in SKIP_LANGS or term in ("-", "—"):
        return None if not lang or lang in SKIP_LANGS else {"l": lang, "t": ""}
    node: dict = {"l": lang, "t": unicodedata.normalize("NFC", term)}
    if args.get("tr"):
        node["r"] = args["tr"]
    gloss = args.get("t") or args.get("gloss") or args.get("5")
    if gloss:
        node["g"] = gloss[:80]
    return node


def _chain_steps(row: dict) -> list[dict]:
    """A plain chain read from the etymology's templates, in the order the dictionary wrote them."""
    templates = [t for t in row.get("etymology_templates") or [] if t.get("name") not in ("ar-root", "ar-rootbox", "root", "PIE root", "etydate", "q", "qualifier", "lb", "gloss", "sense")]
    top: list[dict] = []
    tail = top
    for i, t in enumerate(templates):
        name = t.get("name") or ""
        args = t.get("args") or {}
        if name in FORMED and i == 0:
            parts = [f for f in (_arg_form({"1": args.get("1"), "x": args.get(str(n)), "tr": args.get(f"tr{n - 1}"), "t": args.get(f"t{n - 1}")}, "1", "x") for n in range(2, 8)) if f and f["t"]]
            if len(parts) >= 1:
                tail.append({"k": ["formed"], "n": parts})
            break
        if name == "ety" and args.get("1") == row.get("lang_code") and args.get("2") and not args["2"].startswith(":"):
            # Wiktionary's short form for "from this word of the same language" (a participle from its verb).
            kind, form = "der", _arg_form({"1": args["1"], "2": args["2"]}, "1", "2")
        else:
            kind = CHAIN.get(name)
            if not kind:
                break
            form = _arg_form(args, "2", "3")
        if not form:
            break
        tail.append({"k": [kind], "n": [form]})
        if not form["t"]:
            break
        tail = form.setdefault("e", [])
    _drop_empty(top)
    return top


def _drop_empty(steps: list[dict]) -> None:
    for s in steps:
        for n in s["n"]:
            if "e" in n:
                if n["e"]:
                    _drop_empty(n["e"])
                else:
                    del n["e"]


def _root_step(row: dict) -> dict | None:
    for t in row.get("etymology_templates") or []:
        if t.get("name") in ("ar-root", "ar-rootbox"):
            r = (t.get("args") or {}).get("1")
            if r:
                return {"k": ["root"], "n": [{"l": "ar", "t": r}]}
    return None


def _has_root(steps: list[dict]) -> bool:
    return any("root" in s["k"] or any(_has_root(n.get("e") or []) for n in s["n"]) for s in steps)


def trim_row(row: dict, lang: str, keep: set[str] | None = None) -> tuple[dict, dict[str, str]] | None:
    """One kaikki row -> its etymology line and the language names it named, or None."""
    if row.get("lang_code") != lang:
        return None
    fix = _fix(lang)
    raw = row.get("word") or ""
    word = fix(raw)
    if not word or (lang == "fa" and not ARABIC_SCRIPT.search(word)):
        return None
    if keep is not None and word not in keep:
        return None
    got = _tree_steps(row)
    steps, names = got if got else (_chain_steps(row), {})
    if lang == "ar" and not _has_root(steps):
        root = _root_step(row)
        if root:
            # The root sits behind the oldest Arabic form on the chain, or behind the word itself.
            node_steps = steps
            last = None
            while node_steps:
                ar = [n for s in node_steps for n in s["n"] if n["l"] == "ar" and n["t"]]
                if not ar:
                    break
                last = ar[0]
                node_steps = last.get("e") or []
            if last is not None:
                last.setdefault("e", []).append(root)
            else:
                steps = steps + [root]
    steps = tidy_steps(steps, _known_langs())
    if not steps:
        return None
    out: dict = {"w": word}
    if raw != word:
        out["v"] = unicodedata.normalize("NFC", raw)
    if row.get("pos"):
        out["pos"] = row["pos"]
    out["e"] = steps
    return out, names


def trim(src: IO[str], lang: str, source: str = "", out_dir: Path = OUT, keep: set[str] | None = None) -> dict:
    rows: list[dict] = []
    names: dict[str, str] = {}
    read = 0
    seen: set[str] = set()
    for row in _stream(src):
        read += 1
        got = trim_row(row, lang, keep)
        if not got:
            continue
        line, n = got
        for k, v in n.items():
            names.setdefault(k, v)
        # The same history can be the noun's and the verb's: each keeps its own row.
        key = json.dumps([line["w"], line.get("pos"), line["e"]], ensure_ascii=False, sort_keys=True)
        if key in seen:
            continue
        seen.add(key)
        rows.append(line)
    rows.sort(key=lambda r: (r["w"], r.get("pos") or "", json.dumps(r["e"], ensure_ascii=False)))
    d = out_dir / lang
    d.mkdir(parents=True, exist_ok=True)
    for p in d.glob(f"{lang}-*.jsonl"):
        p.unlink()
    files = []
    buf: list[str] = []
    size = 0

    def flush():
        nonlocal buf, size
        if buf:
            name = f"{lang}-{len(files) + 1:03d}.jsonl"
            (d / name).write_text("".join(buf), encoding="utf-8", newline="\n")
            files.append({"name": name, "bytes": size})
            buf, size = [], 0

    for r in rows:
        line = json.dumps(r, ensure_ascii=False, separators=(",", ":")) + "\n"
        n = len(line.encode("utf-8"))
        if size + n > SHARD_BYTES:
            flush()
        buf.append(line)
        size += n
    flush()
    meta = {"lang": lang, "source": source, "license": LICENSE, "entries_read": read, "entries_kept": len(rows),
            "words": len({r["w"] for r in rows}), "names": dict(sorted(names.items())), "files": files}
    (d / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    return meta


def read_lang(lang: str, data_dir: Path = DATA) -> Iterator[dict]:
    d = data_dir / "etymology" / lang
    for p in sorted(d.glob(f"{lang}-*.jsonl")):
        with p.open(encoding="utf-8") as f:
            for raw in f:
                if raw.strip():
                    yield json.loads(raw)


def names(data_dir: Path = DATA, langs: Iterable[str] = ("ar", "en", "it", "fa", "pianigiani")) -> dict[str, str]:
    """Every language code's English name, from the meta.json of each folder in data/etymology/."""
    out: dict[str, str] = {}
    for lang in langs:
        p = data_dir / "etymology" / lang / "meta.json"
        if p.exists():
            for k, v in json.loads(p.read_text(encoding="utf-8")).get("names", {}).items():
                out.setdefault(k, v)
    return dict(sorted({**LANG_NAMES, **out}.items()))


_KNOWN: set[str] = set()


def _known_langs() -> set[str]:
    """The language codes the data already names, to tell "la:Cumaeus" from a word with a colon."""
    if not _KNOWN:
        _KNOWN.update(names(), LANG_NAMES)
    return _KNOWN


MARKS = re.compile(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]")


def form_key(lang: str, term: str) -> str:
    """How forms are joined across trees: the language and the exact written form."""
    return f"{lang}|{unicodedata.normalize('NFC', term)}"


def node_key(n: dict) -> str:
    """The key of an earlier form in a tree: a verb's stem goes by its verb."""
    return form_key(n["l"], n.get("b") or n["t"])


def walk_forms(steps: list[dict]) -> Iterator[dict]:
    for s in steps:
        for n in s["n"]:
            yield n
            yield from walk_forms(n.get("e") or [])
