"""Italian etymologies from Pianigiani's 1907 dictionary, for words no newer source explains.

Ottorino Pianigiani, "Vocabolario etimologico della lingua italiana" (1907), public domain, read from
the Internet Archive's page scans (pianigiani_scan.py). Everything here is done by rule: no step is
written or guessed by a model.

1. Words. Three readings of every line vote (`vote_line`); an origin word counts only when readings
   agree on it or a word list of its language has it (`Verifier.check`).
2. Entries. An indented line that starts with a small letter opens an entry; the alphabet weeds out
   the rest. The author's own corrections come first (CORRECTIONS, REWRITTEN).
3. Steps. The book prints origin words in small capitals after the language's abbreviation: "= lat.
   PROFÀNUS da PRO avanti e FÀNUM tempio". `analyse` reads the wordings it knows, and leaves an entry
   out rather than read half of it. The first origin named is taken, or the one the author prefers
   ("ma invece dal …"); "forse", "sembra" and the like make the step uncertain.
4. Outdated or not. A word with a Wiktionary etymology keeps that one. Where only the Italian
   Wiktionary has a text, an entry that contradicts it is dropped (`clash`).

data/etymology/pianigiani/it.jsonl has one line per kept entry, in the shape of data/etymology/it/:
  w    the word    e  the steps back; each step also has
         s    "pianigiani1907", where it comes from
         old  1: an old etymology, not proven outdated. Any newer one replaces it: `standing` leaves
              the entry out of the build as soon as Wiktionary has an etymology for the word
  at   volume and page of the scan
"""
from __future__ import annotations

import bisect
import difflib
import itertools
import json
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from typing import Iterable, Iterator

from .data import DATA

OUT = DATA / "etymology" / "pianigiani"
SOURCE = "pianigiani1907"
VOLUMES = ("v1", "v2")


def fold(s: str) -> str:
    """Letters only, lower case, without accents: how readings are compared."""
    if s.isascii():
        return re.sub(r"[^a-z]", "", s.lower())
    for a, b in (("æ", "ae"), ("œ", "oe"), ("Æ", "AE"), ("Œ", "OE"), ("ß", "ss"), ("ﬁ", "fi"), ("ﬂ", "fl")):
        s = s.replace(a, b)
    return re.sub(r"[^a-z]", "", "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn"))


def bare(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def plain(s: str) -> str:
    return s.replace("\u00ad", "").replace("’", "'").replace("‘", "'").replace("`", "'")


def distance(a: str, b: str) -> int:
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        new = [i]
        for j, y in enumerate(b, 1):
            new.append(min(row[j] + 1, new[-1] + 1, row[j - 1] + (x != y)))
        row = new
    return row[-1]


def is_caps(t: str) -> bool:
    letters = [c for c in t if c.isalpha()]
    return len(letters) >= 2 and sum(c.isupper() for c in letters) / len(letters) > .5


# ---- 1. Three readings of a page -> words with votes ------------------------------------------------

GLUED = re.compile(r"(?<=[a-zA-Z]\.)(?=[^\W\d_]{2,})|(?<=[=—»;:,])(?=[^\W_])|(?<=[^\W_])(?=[=])|(?<=[’'])(?=[A-Z]{2})")
ABBREVIATION = re.compile(r"(?:(?:a|b|ant|med|mod|bass|barb|tardo|a\. ?a)\.? ?)?(?:lat|gr|fr|ted|got|germ|sscr|prov|sp|port|cat|arab|ebr|"
                          r"pers|celt|ingl|oland|rum|sass)\.")


def _median(v):
    return sorted(v)[len(v) // 2] if v else 0


def _run_lines(rec: dict, run: str) -> dict[int, list]:
    """The lines of one new reading, by column, in page coordinates at 300 dpi: [word, left, top, right, bottom]."""
    info, f = rec[run], 300 / {"a": 300, "b": 400}[run]
    out = {}
    for c in rec["cols"]:
        if c["r"] != run:
            continue
        if c["n"] == 2:
            top, rule = info["hdr"] * f + 3, info["rule"][1] * f
        else:
            top, rule = (info["hdr"] * f if info["hcov"] > .6 else 0), 0
        dx, dy = c["x0"] + (rule if c["i"] == 1 else 0), top - 20
        out[c["i"]] = [[[t, x + dx, y + dy, x + dx + w, y + dy + h] for t, x, y, w, h, _ in line] for line in c["lines"]]
    return out


def _middle(line) -> float:
    return _median([(w[2] + w[4]) / 2 for w in line])


def page_lines(folder: Path, vol: str, page: int) -> list[dict]:
    """The page's lines, each with its three readings: a, b (new) and old."""
    rec = json.loads((folder / f"{vol}-{page:03d}.json").read_text(encoding="utf-8"))
    p = folder / f"{vol}-{page:03d}-old.json"
    old = json.loads(p.read_text(encoding="utf-8")) if p.exists() else []
    first, second = _run_lines(rec, "a"), _run_lines(rec, "b")
    out = []
    for col in sorted(first):
        lines = [l for l in first[col] if len(l) > 1 or len(l[0][0]) > 2]
        if not lines:
            continue
        starts = sorted(l[0][1] for l in lines if len(l) >= 3) or [l[0][1] for l in lines]
        left, right = starts[len(starts) // 4], max(l[-1][3] for l in lines)

        def clean(l):  # speckle left of the text edge, read as a sign or two
            while len(l) > 1 and l[0][3] <= left + 4 and l[0][1] < left - 6:
                l = l[1:]
            return l

        others = [clean(l) for l in second.get(col, [])]
        olds = [w for w in ([x for x in l if x[1] >= left - 25 and x[3] <= right + 25] for l in old) if w]
        for l in map(clean, lines):
            y = _middle(l)

            def near(ls):
                return sorted((w for m in ls if abs(_middle(m) - y) < 9 for w in m), key=lambda w: w[1])

            out.append({"col": col, "y": y, "a": l, "b": near(others), "old": near(olds)})
    return out


def _units(line: list) -> list:
    """Words glued after a full stop, a colon or "=" ("gr.PHRÀG-NYMI") taken apart, with a share of the box each."""
    out = []
    for w in line:
        parts = [x for x in GLUED.split(w[0]) if x]
        if len(parts) == 1:
            out.append(w[:5])
            continue
        x, width = w[1], w[3] - w[1]
        for q in parts:
            end = x + width * len(q) / len(w[0])
            out.append([q, x, w[2], end, w[4]])
            x = end
    return out


def vote_line(a: list, b: list, old: list) -> list[dict]:
    """One line's words: {t: the text most readings agree on, n: how many, cap: small capitals, r: the readings}."""
    words = [(r, u) for r, line in enumerate((a, b, old)) for u in _units(line)]
    parent = list(range(len(words)))

    def root(i):
        while parent[i] != i:
            i = parent[i]
        return i

    for i, j in itertools.combinations(range(len(words)), 2):
        (ri, p), (rj, q) = words[i], words[j]
        both = min(p[3], q[3]) - max(p[1], q[1])
        if ri != rj and both > 2 and both > .5 * min(p[3] - p[1], q[3] - q[1]):
            parent[root(i)] = root(j)
    groups = defaultdict(list)
    for i, w in enumerate(words):
        groups[root(i)].append(w)
    out = []
    for g in groups.values():
        g.sort(key=lambda z: z[1][1])
        r = [" ".join(u[0] for k, u in g if k == n) for n in range(3)]
        x0, x1 = min(u[1] for _, u in g), max(u[3] for _, u in g)
        small = any("s" in w[5] and w[3] > x0 + 2 and w[1] < x1 - 2 for w in old)
        votes = defaultdict(list)
        for n in (1, 0, 2):
            if r[n]:
                votes[fold(r[n])].append(n)
        best = max(votes.values(), key=lambda v: (len(v), v[0] != 2))
        texts = [r[n] for n in best if n != 2] or [r[n] for n in best]
        # Of equal readings the one that saw the small capitals, then the one that kept the words apart.
        t = max(texts, key=lambda z: (sum(c.isupper() for c in z) if any(map(is_caps, z.split())) else 0, z.count(" "), texts.index(z) == 0))
        cap = any(is_caps(x) for y in r[:2] for x in y.split()) or (small and not any(r[:2]))
        out.append({"t": t, "n": len(best) if fold(t) else 3, "cap": cap, "small": small, "r": r, "x": x0})
    out.sort(key=lambda z: z["x"])
    i = 0
    while i + 1 < len(out):  # one word that two readings place a little apart
        p, q = out[i], out[i + 1]
        if fold(p["t"]) == fold(q["t"]) and not any(x and y for x, y in zip(p["r"], q["r"])) and abs(p["x"] - q["x"]) < 60:
            p["r"] = [x or y for x, y in zip(p["r"], q["r"])]
            p["n"] = max(p["n"], sum(1 for x in p["r"] if x and fold(x) == fold(p["t"])))
            p["cap"] = p["cap"] or q["cap"]
            del out[i + 1]
        else:
            i += 1
    for z in out:  # a language's abbreviation that any reading got whole beats a garbled one
        if not z["cap"] and not ABBREVIATION.fullmatch(z["t"].strip()):
            hit = next((x.strip() for x in z["r"] if ABBREVIATION.fullmatch(x.strip())), None)
            if hit:
                z["t"], z["n"] = hit, max(z["n"], 2)
    return out


def _joined(head: dict, tail: dict) -> dict:
    """A word broken at the end of a line and its other half."""
    cut = lambda s: re.sub(r"[-¬]$", "", s)
    first = tail["t"].partition(" ")[0]
    j = {**head, "t": cut(head["t"]) + "\u00ad" + tail["t"], "cap": head["cap"] or (tail["cap"] and not first.islower()),
         "small": head["small"] or tail["small"], "r": [cut(x) + y if x and y else "" for x, y in zip(head["r"], tail["r"])]}
    j["n"] = max(1, min(head["n"], tail["n"]), sum(fold(x) == fold(j["t"]) for x in j["r"] if x))
    return j


def paragraphs(folder: Path, vol: str) -> Iterator[dict]:
    """The volume's paragraphs, over columns and pages: {vol, page, indented, words}."""
    cur = None
    for page in sorted(int(p.stem[-3:]) for p in folder.glob(f"{vol}-[0-9][0-9][0-9].json")):
        lines = page_lines(folder, vol, page)
        for col in (0, 1):
            keep: list[dict] = []
            for l in (l for l in lines if l["col"] == col):
                if keep and l["y"] - keep[-1]["y"] > 110 and l["y"] > 2300:
                    break  # the foot of the page
                if len(re.sub(r"\W", "", "".join(w[0] for w in l["a"]))) >= 2 or len(l["a"]) >= 3:
                    keep.append(l)
            for i, l in enumerate(keep):
                # The text edge from the lines around: pages lie a little askew.
                edge = sorted(m["a"][0][1] for m in keep[max(0, i - 7):i + 8] if len(m["a"]) >= 2)
                indent = l["a"][0][1] - (edge[len(edge) // 3] if edge else l["a"][0][1])
                words = vote_line(l["a"], l["b"], l["old"])
                if not words:
                    continue
                if cur is None or 17 <= indent <= 75:
                    if cur:
                        yield cur
                    cur = {"vol": vol, "page": page, "indented": 17 <= indent <= 75, "words": []}
                w = cur["words"]
                if w and re.search(r"[^\W\d_][-¬]$", w[-1]["t"].strip()) and words[0]["t"][:1].isalpha():
                    w[-1] = _joined(w[-1], words[0])
                    words = words[1:]
                w.extend(words)
    if cur:
        yield cur


# ---- 3. An entry's text -> origin steps ---------------------------------------------------------------

# The languages as the book abbreviates or names them (its list, volume 1 p. XIII) -> the codes of data/etymology/.
# Misreadings of "lat." are frequent enough to be listed.
_OLD, _MID = r"(?:a|ant|antic|antico)\.? ?", r"(?:med|medio|m)\.? ?"
_LAT = r"(?:(?<==)a[tf]\.|(?<= )at\.|[l/1j|iIZ!]a[tliî/f(ì1!]\.|(?<![a-z])lat\b|latin[oa]\b)"
LANGUAGES: list[tuple[str, str]] = [(p, code) for code, *ps in (
    ("la-med", rf"(?:[bB]\. ?[5ò6]|[bdh56òó]|bass|basso|barb|barbaro|mediev|medioev|medioevale|med)\.?[- ]{{0,2}}{_LAT}",
     rf"{_LAT} (?:barb|barbaro|mediev|medioev|medioevale|basso)\b\.?"),
    ("la-lat", rf"(?:tardo|tard\.) {_LAT}"),
    ("la-vul", rf"(?:volg|volgar|volgare|rust|rustico|pop)\.? {_LAT}", rf"{_LAT} (?:volg|volgare|rustico|pop)\b\.?"),
    ("la-new", rf"{_LAT} (?:scientif|scentif|scient|mod|bot|botan)\b\.?", rf"(?:mod|moderno) {_LAT}"),
    ("la", rf"(?:{_OLD}|class\. ?|classico )?{_LAT}(?: class(?:ico)?\b\.?)?"),
    ("gkm", r"(?:biz|bizant)\.(?: gr\.)?", r"bizantino", r"(?:b|bass|basso)\.? (?:gr\.|greco)", r"gr\.? biz(?:ant)?\."),
    ("el", r"(?:mod\. ?gr|gr\.? ?mod|greco moderno)\b\.?"),
    ("grc", r"gr\b\.?", r"grec[oa]\b"),
    ("goh", rf"{_OLD}a(?:lto)?\.? ?ted(?:esco)?\b\.?"),
    ("gmh", rf"(?:{_MID}a(?:lto)?\.? ?ted(?:esco)?\b\.?|(?:m|medio)\. ?ted\b\.?)"),
    ("de", r"mod\. ?a\. ?ted\b\.?", r"(?:mod\. ?)?ted\b\.?", r"tedesco"),
    ("got", r"got\b\.?", r"gotico"),
    ("ang", r"ang[- .]{0,3}sass\b\.?", r"anglo[- ]?sassone"),
    ("osx", rf"{_OLD}sass\b\.?"),
    ("enm", rf"{_OLD}ingl\b\.?"),
    ("en", r"ingl\b\.?", r"inglese"),
    ("fro", rf"{_OLD}fr(?:anc)?\b\.?", rf"{_OLD}francese"),
    ("fr", r"(?:mod\. ?)?fr(?:anc)?\b\.?", r"francese"),
    ("pro", rf"{_OLD}prov\b\.?", r"prov(?:enz)?\b\.?", r"provenzale"),
    ("osp", rf"{_OLD}sp(?:agn?)?\b\.?"),
    ("es", r"spagn?\b\.?", r"sp\.", r"spagnuolo", r"spagnolo"),
    ("ca", r"cat(?:al)?\.", r"catalano"),
    ("pt", r"port\.", r"portoghese"),
    ("ro", r"rum\.", r"rumeno"),
    ("xaa", r"arab?\.?[- ](?:ispan|sp)\.?"),
    ("ar", r"arab\b\.?", r"ar\.", r"arabo"),
    ("fa", r"pers(?:iano)?\b\.?"),
    ("tr", r"turco\b", r"turc?\."),
    ("he", r"ebr(?:aico|eo)?\b\.?"),
    ("sa", r"s[sa]cr\b\.?", r"s[ao]nscr(?:ito)?\b\.?"),
    ("ae", r"zendo?\b\.?"),
    ("non", rf"{_OLD}(?:nord|scand|isl)\b\.?"),
    ("gmq", r"scand\b\.?", r"nord\."),
    ("nl", r"ol(?:and)?\.", r"olandese", r"neerl\."),
    ("dum", rf"{_OLD}(?:oland|neerl)\b\.?"),
    ("vls", r"fiamm?\b\.?", r"fiammingo"),
    ("sv", r"sved(?:ese)?\b\.?"),
    ("da", r"dan(?:ese)?\b\.?"),
    ("gem", r"germ\b\.?", r"germanico"),
    ("cel", r"celt\b\.?", r"celtico"),
    ("cel-gau", r"gall\.", r"gallico"),
    ("sga", rf"{_OLD}irl\b\.?"),
    ("ga", r"irl\."),
    ("gd", r"gael\.", r"gaelico"),
    ("br", r"(?:b(?:ass)?\. ?)?bret(?:one)?\b\.?", r"armor(?:ic)?\."),
    ("cy", r"galles\b\.?", r"cimb?r\."),
    ("cu", rf"{_OLD}slav\b\.?"),
    ("sla", r"slav(?:o)?\b\.?"),
    ("ru", r"russo\b", r"russ?\."),
    ("pl", r"pol\."),
    ("cs", r"cz?ec\."),
    ("hu", r"ungh?(?:erese)?\.?", r"magiaro"),
    ("vec", r"venez?\.", r"veneto", r"veneziano"),
    ("lmo", r"lomb\.", r"lombardo", r"milan\.", r"mil\."),
    ("pms", r"piem\.", r"piemontese"),
    ("nap", r"nap(?:ol)?\.", r"napoletano"),
    ("scn", r"sic(?:il)?\.", r"siciliano"),
    ("sc", r"sard\.", r"sardo"),
    ("lij", r"genov\.", r"lig\."),
    ("eu", r"basco\b", r"bask?\."),
    ("cop", r"copt\."),
    ("syc", r"sir\.", r"siriaco"),
    ("it", r"(?:mod\. ?)?ital?\b\.?", r"italiano", rf"{_OLD}ital?\b\.?", r"ant\.(?= <)", r"antico(?= <)", r"tosc\.", r"volg\."),
) for p in ps]
NAMES = {
    "ae": "Avestan", "ang": "Old English", "ar": "Arabic", "br": "Breton", "ca": "Catalan", "cel": "Celtic", "cel-gau": "Gaulish",
    "cop": "Coptic", "cs": "Czech", "cu": "Old Church Slavonic", "cy": "Welsh", "da": "Danish", "de": "German", "dum": "Middle Dutch",
    "el": "Greek", "en": "English", "enm": "Middle English", "es": "Spanish", "eu": "Basque", "fa": "Persian", "fr": "French",
    "fro": "Old French", "ga": "Irish", "gd": "Scottish Gaelic", "gem": "Germanic", "gkm": "Medieval Greek", "gmh": "Middle High German",
    "gmq": "North Germanic", "goh": "Old High German", "got": "Gothic", "grc": "Ancient Greek", "he": "Hebrew", "hu": "Hungarian",
    "it": "Italian", "la": "Latin", "la-lat": "Late Latin", "la-med": "Medieval Latin", "la-new": "New Latin", "la-vul": "Vulgar Latin",
    "lij": "Ligurian", "lmo": "Lombard", "nap": "Neapolitan", "nl": "Dutch", "non": "Old Norse", "osp": "Old Spanish", "osx": "Old Saxon",
    "pl": "Polish", "pms": "Piedmontese", "pro": "Old Occitan", "pt": "Portuguese", "ro": "Romanian", "ru": "Russian", "sa": "Sanskrit",
    "sc": "Sardinian", "scn": "Sicilian", "sga": "Old Irish", "sla": "Slavic", "sv": "Swedish", "syc": "Classical Syriac", "tr": "Turkish",
    "vec": "Venetan", "vls": "West Flemish", "xaa": "Andalusian Arabic",
}
LG = "(?:" + "|".join(p for p, _ in LANGUAGES) + ")"


OLDER = {"fr": "fro", "es": "osp", "en": "enm"}


def language(text: str | None) -> str | None:
    """The code of the language an abbreviation names."""
    s = (text or "").strip()
    if not s:
        return None
    if re.fullmatch(r"ant\.|antico", s):
        return "it"
    if s in ("at.", "af."):
        return "la"
    return next((code for p, code in LANGUAGES if re.fullmatch(p, s)), None)


T = r"<(\d+)>"  # an origin word: its number among the entry's small capitals
GLOSS = r"(?:[^<>.;:=\[\]()|—]|\b(?:propr|fig|accus|acc|genit|gen|lett|p|estens|q)\.){0,90}?"
ADV = (r"(?:direttamente|propriamente|propr\.|medesimo|stesso|lo stesso|diritto|immediatamente|anche|forse|un|una|supposto|supposta|forma|"
       r"voce|verbo|nome|tema|un verbo|un supposto|una forma|una supposta forma|un diminutivo)")
FORMED = (r"(?:dimin(?:ut(?:ivo)?)?\b\.?|diminut\.|accrescit(?:ivo)?\b\.?|accresc\.|peggior(?:ativo)?\b\.?|frequent(?:ativo)?\b\.?|"
          r"intens(?:ivo)?\b\.?|vezzegg(?:iativo)?\b\.?|dispreg(?:iativo)?\b\.?)")
FORM_OF = (r"(?:p\. ?p\.|p\. ?pass\.|part\. ?pass\.|partic(?:ipio)?\.? pass(?:ato)?\.?|participio|p\. ?pres\.|part\. ?pres\.|supino|"
           r"accusat(?:ivo)?\.?|genit(?:ivo)?\.?|plur(?:ale)?\.?|femm(?:in(?:ile|ino)?)?\.?|neutro|neut\.|astratto|astrat\.|"
           r"sostantivo verbale|aggettivo|agg\.|comparativo|superlativo|deriv(?:ato|ativo)?\.?)")
KIND = rf"(?:(?P<kind>{FORMED}|{FORM_OF}) (?:di|da|del|dal|dello|dell'|dall'|della) ?(?:verbo )?)"
EQUAL = rf"(?: ?= ?(?:{LG} )?<\d+>)?"  # "= gr. X" after a word: the same word elsewhere, not a step

HEDGE = re.compile(r"\b(forse|sembra|sembrano|pare|probabil\w*|credesi|crede|vuolsi|vuole|quasi|alcun[oi]|altri|taluno|taluni|taluna|second[oa]|"
                   r"dubbi\w*|incert\w*|suppon\w*|suppost\w*|presunt\w*|oscur\w*|dicono|suolsi|per taluni|verosimil\w*|potrebbe|parrebbe|"
                   r"sembrerebbe|ipotetic\w*)\b")
PREFERS = re.compile(r"\b(ma (?:invece|piuttosto|meglio|pi[uú] |forse|sembra|pare|probabil|è)(?!\w* (?:ad )?(?:altri|alcun|talun))|o (?:piuttosto|meglio)|"
                     r"(?<!altri )(?<!alcuni )(?:piuttosto|meglio))\b", re.I)
DISPUTED = re.compile(r"\boppure\b|\binvece\b|\bo d(?:al|a|all'|allo)\b|\bAltri\b|\bAlcun[io]\b|\bTalun[oi]\b")
CROSS_REFERENCE = re.compile(r"^(?:e simili )?(?:v\.|vedi|lo stesso (?:che|di)|= ?v\.)", re.I)
# What may stand right before the first origin word: "dal lat.", "= gr.", "detto per", "dimin. di", …
LEAD = re.compile(
    rf"(?:^|[\s:;,])(?:(?P<mark>=|d'|dall'|dallo|dalla|dal|dai|dagli|dalle|da|(?:dett[oa]|sta|usat[oa]|abbreviat[oa]|accorciat[oa]) "
    rf"(?:afereticamente |per aferesi |volgarm\. |popolarm\. )?per|per aferesi (?:da|di)))? ?(?:{ADV} )*{KIND}?"
    rf"(?:(?P<lg0>{LG}): ?)?(?P<lg>{LG})? ?$")
VERB = re.compile(r"^(?:[eèÈE](?: (?:il|lo|la|l')|(?=$))|pare invece derivi|voce |forma |parola |nome |lo stesso che |propr\. |e |propriam(?:ente|\.) )?"
                  r"(?:deriv(?:a|ato|ata|\.)|vien[e]?|proviene|tratto|tratta|trae|detto|detta|contratto|contratta|formato|formata|corrott[oa]|"
                  r"alterat[oa]|sincopat[oa]|dalla|voce|forma|sta)?(?: (?:cos[iìí]|direttamente|pure|anche))? ?$")
COGNATES = re.compile(rf"^(?:\d\. )?(?:{LG})[ .:;,e]")
PART_1 = re.compile(rf"(?:(?P<lg>{LG}) )?(?:(?:una |la )?(?:partic(?:ella|\.)|prefisso|prep(?:osizione|\.)|prefissa) )?{T}")
PART_2 = re.compile(rf"(?: = (?:{LG} )?<\d+>)?{GLOSS}(?:,? (?:e|ed)) (?:(?:da|di|dal|dall'|del) )?"
                    rf"(?:(?:il |lo |la |suff(?:isso|\.) |una term\. |term(?:inazione|\.) )?(?P<lg>{LG}) )?(?:(?:suff(?:isso|\.)|terminazione|una terminazione) )?{T}")
COMPOUND_LEAD = re.compile(rf"(?:^|[\s:;,=])(?:comp(?:osto|osta|\.)?|formato|formata) (?:di|da|del|dal|dalla|della|dell'|dall') ?"
                           rf"(?:(?:una |la )?(?:partic(?:ella|\.)|prefisso|prep\.) |{LG} )*$")
# How a chain goes on after an origin word and its meaning.
THEN_COMPOUND = re.compile(rf"^{EQUAL}{GLOSS}[,;:]? ?(?:che è |parola |voce |propr\. |forma )?(?:comp(?:osto|osta|\.)?|formato|formata|contratto|risultante) "
                           r"(?:di|da|del|dal|dalla|della|dell'|dall') ?")
THEN_KIND = re.compile(rf"^{EQUAL}{GLOSS}[,;:]? ?(?:che è |che sta per |che propr\. è |forma |propr\. |voce )?(?P<kind>{FORMED}|{FORM_OF}) ?"
                       rf"(?:di|da|del|dal|dell'|dall'|dello) ?(?:(?P<lg>{LG}) )?{T}")
THEN_BOTH = re.compile(rf"^{GLOSS}[,;:]? ?(?:formato |composto )?(?:da|di) ?")
THEN_FROM = re.compile(
    rf"^{EQUAL}(?:,? (?:o|od|e|ed) (?:anche )?<\d+>(?=[ ,]))?{GLOSS}[,;:]? ?(?:,? ?(?:ed? |il quale |la quale |che |cui |ond'|parola |voce |verbo |forma )*"
    r"(?:deriv(?:a|ato|ata|ante|\.)|vien[e]?|proviene|provien|tratto|tratta|trae|trasse|formato|formata|questo|questa|a sua volta|staccasi|nasce|mosso|e|è|sorto) ?"
    rf"(?:anch'esso|questo|questa|direttamente|origine|pure|propr\.)? ?)?(?:dall'|dallo|dalla|dal|dai|dagli|da|d') ?(?:{ADV} )*"
    rf"(?:(?P<kind>{FORMED}|{FORM_OF}) (?:di|da|del|dal|dell'|dall') ?)?(?:(?P<lg0>{LG}): ?)?(?:(?P<lg>{LG}) )?{T}")
BRACKETS = [re.compile(p) for p in (r" ?\([^()\[\]]*\)", r" ?\[[^\[\]]*\]", r" ?[\[|{][^\[\]|{}()]{0,260}[\]|}]", r" ?\([^()]*\)")]
VARIANTS = re.compile(r"^((?:,? ?(?:e|ed|o|od|,)(?: (?:più|pi[uú]))?(?: (?:ant|antic|antico|comun|comunem|volg|poet|anche)\.?)? ?[-a-zàèéìíòóùú'’]+,?"
                      rf"(?= (?:=|\d\.|<|d|v\.|{LG}|[A-ZÈ]))){{1,3}})")
CAPS_WORD = re.compile(r"^([^\w*\-<]*)((?:\* ?)?-?\w[\w'\-!€&]*(?:[(\[|][sSmMcCeE8 ]{1,3}[)\]|]?)?)(.*)$")


def marked(words: list[dict]) -> tuple[str, list[dict]]:
    """The entry's text with every small-capitals word as <n>, and those words."""
    terms: list[dict] = []
    text = []
    for w in words:
        t = plain(w["t"])
        if w["cap"]:
            parts = t.split(" ")
            for i, x in enumerate(parts):
                m = CAPS_WORD.match(x)
                if m and (is_caps(m.group(2)) or (w["small"] and len(parts) == 1)):
                    terms.append({"t": m.group(2), "r": w["r"]})
                    parts[i] = f"{m.group(1)}<{len(terms) - 1}>{m.group(3)}"
            t = " ".join(parts)
        text.append(t)
    s = " ".join(text)
    for a, b in ((r"\s*(={1,2}|=>|=»|»=)\s*", " = "), (r"(d?all'|d')\s+", r"\1"), (r"(?<!\w)(d?all'|d')(?=\S)", r"\1 "),
                 (r"(<\d+>)(?=[^\s,.;:)\]<])", r"\1 "), (r"(?<=[^\s(\[<])(<\d+>)", r" \1"), (r"\s+([,;:.)\]])", r"\1"), (r"\s+", " ")):
        s = re.sub(a, b, s)
    return s.strip(), terms


def origin_text(s: str) -> str:
    """The part of an entry that gives the origin: before the meaning, without the brackets (cognates, references)."""
    s = re.sub(rf"[—–-]{{1,2}} (?={LG} (?:\S+ ){{0,2}}<)", "= ", s)  # "=" read as a dash
    s = re.sub(r"\s—? ?— ", " — ", s)
    for end in (r"(?<!:) ?— ?(?=[«A-ZÈÀ0-9\"'])", r"\bDeriv[.,]"):
        m = re.search(end, s)
        s = s[:m.start()] if m else s
    s = VARIANTS.sub(lambda m: m.group(0) if re.search(r"\b(da|dal|di|del)\b", m.group(0)) else "", s).strip()
    s = re.sub(r"^(?:Dett[oa]|P\. ?p\.|P\. ?pres\.|Part\.|Partic|Dimin|Accresc|Comp|Formato|Forse|Sembra|Voce|Forma)\b", lambda m: m.group(0).lower(), s)
    for a, b in ((r"^\d\.? ?", ""), (r"^[«|^. ]+", ""), (r"= (?:=|[«|^.]+) ?", "= "), (r"^[DB](al|a|all'|allo|alla)\b", r"d\1"), (r"\* ?(?=<)", ""), (r"(?<= )['\"‘’“”.,] (?=<)", ""),
                 (r"\b(lat\. e gr\.|lat\. gr\.|gr\.-lat\.|gr\. lat\.) (?=<)", "lat. "), (r"\b(lat|gr|fr|sp|ted),(?= ?<)", r"\1."),
                 # "- genit. PHÓTOS -": another form of the same word
                 (r" ?[-—–]{1,2} ?(?:genit|gen|acc|accus|plur|fut|aor|perf|part\. ?pass|p\. ?p|p\. ?pres|pass|infin|inf)\.? (?:di )?<\d+>,? ?[-—–]{1,2}", ""),
                 (r"(?<=>),? ?(?:genit|gen|acc)\.? <\d+>(?=[ ,])", "")):
        s = re.sub(a, b, s)
    for _ in range(3):
        for r in BRACKETS:
            s = r.sub("", s)
    return re.sub(r"\s+", " ", re.sub(r"\s+([,;:.])", r"\1", s)).strip()


def _kind(m: re.Match) -> str:
    return "formed" if m.group("kind") and re.match(FORMED, m.group("kind")) else "der"


def _parts(s: str, pos: int):
    """"A meaning e B meaning" from pos: the two parts as (number, language or None), and where they end."""
    a = PART_1.match(s, pos)
    b = a and PART_2.match(s, a.end())
    if not b:
        return None
    return [(int(m.group(m.lastindex)), language(m.group("lg"))) for m in (a, b)], b.end()


def _same(lg: str | None) -> str | None:
    """The language of the word before, for a word printed without one: marked "?", since it may also be Italian."""
    return lg and lg.rstrip("?") + "?"


def _compound(parts: list, lg: str | None) -> list:
    first = parts[0][1] or _same(lg)
    return [("formed", [(parts[0][0], first, []), (parts[1][0], parts[1][1] or _same(first), [])])]


def _broken(s: str, i: int) -> bool:
    """Whether another origin word follows with nothing between: a word the readings tore apart, or a phrase."""
    return bool(re.match(r"[ .:'+-]*<", s[s.find(f"<{i}>") + len(f"<{i}>"):]))


def _further(s: str, i: int, lg: str | None, depth: int = 0) -> list:
    """The steps the text gives behind origin word i: [(kind, [(number, language, steps)])]."""
    rest = s[s.find(f"<{i}>") + len(f"<{i}>"):]
    if depth > 5 or (PREFERS.search(rest[:60]) and not re.match(r"^[^<]{0,60}<", rest)):
        return []
    m = THEN_COMPOUND.match(rest)
    if m and not HEDGE.search(m.group(0)):
        got = _parts(rest, m.end())
        return _compound(got[0], lg) if got else []
    m = THEN_KIND.match(rest)
    if not m or HEDGE.search(m.group(0)):
        m2 = THEN_BOTH.match(rest)
        got = m2 and not HEDGE.search(m2.group(0)) and _parts(rest, m2.end())
        if got and not PREFERS.search(rest[:got[1]]):
            return _compound(got[0], lg)
        m = THEN_FROM.match(rest)
        if not m or HEDGE.search(m.group(0)) or PREFERS.search(m.group(0)):
            return []
    j = int(m.group(m.lastindex))
    if _broken(s, j):
        return []
    named = m.group("lg") or m.groupdict().get("lg0")
    if named and named.strip() in ("ant.", "antico") and lg and lg != "it":
        code = OLDER.get(lg.rstrip("?"), lg)  # "dal fr. X, dall'ant. Y": the older stage of the same language
    else:
        code = language(named) or _same(lg)
    return [(_kind(m), [(j, code, _further(s, j, code, depth + 1))])]


def _known_lead(p: str) -> bool:
    """Whether what stands before the origin's wording is only cognates or a plain "deriva", "detto", …"""
    if re.search(r"[:;] ?$", p) and re.search(r"\w\. ", p) and len(p) < 260 and not re.search(
            r"\b(?:che|cui|(?:onde|donde)(?! (?:l'|lo |il )?\w+\.)|perch[eé]|quale|cio[eè]|Il|La)\b", p):
        return True
    p = p.strip(" ,;:.")
    q = re.sub(r"\s+", " ", HEDGE.sub("", p)).strip(" ,;:")
    if not p or VERB.match(q):
        return True
    if COGNATES.match(p + " "):
        tail = re.split(r"[:;]", q)[-1].strip()
        return len(tail) < 70 and not re.search(
            r"\b(?:che|cui|onde|donde|affine|confronta|riscontro|cfr|come|quale|mediante|simile)\b", tail)
    return False


def first_origin(s: str, start: int = 0) -> tuple[str, list, bool]:
    """The first origin named from `start` on: ("ok" or why not, its steps, whether the author is unsure)."""
    m = re.compile(T).search(s, start)
    if not m:
        return ("cross-reference" if CROSS_REFERENCE.match(s[start:].strip()) else "no origin word"), [], False
    lead, i = s[start:m.start()], int(m.group(1))
    unsure = bool(HEDGE.search(lead))
    c = COMPOUND_LEAD.search(lead)
    if c and _known_lead(lead[:c.start()]):
        got = _parts(s, start + c.end()) or _parts(s, m.start())
        if not got:
            return "wording not covered", [], unsure
        named = re.search(rf"({LG}) $", lead)
        return "ok", _compound(got[0], language(named.group(1)) if named else None), unsure
    r = LEAD.search(lead)
    if not r or not (r.group("mark") or r.group("lg") or r.group("kind")) or not _known_lead(lead[:r.start()]):
        return "wording not covered", [], unsure
    unsure = unsure or bool(DISPUTED.search(s[m.end():]))
    lg = language(r.group("lg")) or language(r.group("lg0"))
    if not r.group("mark") and not r.group("kind") and not (lg or "").startswith(("la", "grc", "gkm")):
        return "wording not covered", [], unsure  # "fr. AISE": a cognate; only "lat. X" and "gr. X" alone are origins
    if lg is None and re.search(r"(?:da|di) ?$", lead):
        got = _parts(s, m.start())
        if got:
            return "ok", [("formed", [(got[0][0][0], None, []), (got[0][1][0], got[0][1][1], [])])], unsure
    if _kind(r) == "der" and r.group("mark") not in (None, "=") and re.match(r" [^<,;:.()=]{3,}", s[m.end():]):
        got = _parts(s, m.start())  # "dal gr. A meaning e B meaning": put together from both
        between = s[m.end():got[1]] if got else ""
        if got and not PREFERS.search(between) and not re.search(r"\b(?:che|onde|cui|donde|da|dal|dallo|dalla|come|perch[eé]|comp\w*|format[oa])\b", between):
            return "ok", [("formed", [(i, lg, []), (got[0][1][0], got[0][1][1] or _same(lg), [])])], unsure
    if _broken(s, i):
        return "unreadable", [], unsure
    if re.match(r" [^<,;:.()=]{3,}, <", s[m.end():]):
        return "wording not covered", [], unsure  # "dal gr. A meaning, B meaning e C": three parts or more
    return "ok", [(_kind(r), [(i, lg, _further(s, i, lg))])], unsure


def analyse(s: str) -> tuple[str, list, bool]:
    """The origin an entry stands by: the first one, or a later one the author prefers."""
    if CROSS_REFERENCE.match(s):
        return "cross-reference", [], False
    later = next((x for x in PREFERS.finditer(s) if "<" in s[:x.start()]), None)
    if later:
        status, steps, unsure = first_origin(s, later.end())
        return ("ok", steps, unsure) if status == "ok" else ("several proposals", [], True)
    return first_origin(s)


# ---- 1b. Is an origin word read right? ------------------------------------------------------------------

DIGITS = str.maketrans("8015€!|36&", "SOISEIISOA")
# Letters the new readings mix up in small capitals (an accented E above all: R, K, F, B).
MIXED_UP = {"k": "e", "r": "e", "f": "e", "b": "e", "x": "en", "h": "ein", "m": "e", "c": "oeg", "g": "co", "o": "c", "u": "oi", "l": "it",
            "t": "il", "i": "l", "n": "x", "d": "o", "w": "mv", "z": "e", "v": "y", "y": "v", "q": "o", "j": "i"}
# (right letter, what the Archive's old reading makes of it): differences that don't count against a word.
OLD_SLIPS = {("e", "b"), ("c", "o"), ("c", "g"), ("i", "t"), ("i", "l"), ("u", "n"), ("t", "p"), ("n", "h"), ("m", "h"), ("g", "o"), ("r", "a"),
             ("z", "e"), ("h", "n"), ("s", "b"), ("e", "s"), ("n", "x"), ("y", "v"), ("t", "l")}
# Origin words in which all three readings share a slip, found by looking over the ones no list has. They stay out.
MISREAD = set("""coadiutvare peponere pcenitentiarius maotare moysa novenusa prater jioere tricipitrm tollutjare sevo giagnosis diaptrike
optomai opomai stiohos nootambulus seoretor drys mollus ohrysanthemum presbys sementi thome
rr prx caruto sestus oidos leibo""".split())
# Entries left out after reading through all that were kept: a misread letter gave another real word, a guess the author
# only reports was taken for his own, or the headword is another word (tritavo, lepóre "charm").
LEFT_OUT = set("abéto amaurosi amazzone aro bertesca carosello diesis esimio ferie lepòre melico mirialitro prelazione tritato".split())
READING = re.compile(r"-?\w[\w'\-!€&]*(?:[(\[|][\w ]{1,3}[)\]|]?)?")
LISTS = {"gkm": ("grc",), "fro": ("fro", "fr"), "fr": ("fr", "fro"), "osp": ("es",), "dum": ("nl",), "vls": ("nl",), "enm": ("en",)}
# kaikki.org's extracts that serve as word lists, by language code.
WORD_LISTS = {"la": "Latin", "grc": "Ancient Greek", "goh": "Old High German", "gmh": "Middle High German", "de": "German", "got": "Gothic",
              "ang": "Old English", "fro": "Old French", "fr": "French", "pro": "Old Occitan", "es": "Spanish", "pt": "Portuguese",
              "ca": "Catalan", "nl": "Dutch", "tr": "Turkish", "en": "English", "non": "Old Norse", "sv": "Swedish", "da": "Danish",
              "ro": "Romanian", "osx": "Old Saxon"}


def word_list(rows: Iterable[dict], code: str) -> Iterator[tuple[str, str, int]]:
    """(spelling, romanization, 3 for a headword or 1 for a form of one) from a language's kaikki.org rows."""
    skip = {"romanization", "table-tags", "inflection-template", "class", "error-unrecognized-form", "canonical"}
    best: dict[tuple[str, str], int] = {}

    def add(w, rom, rank):
        if w and " " not in w and w != "-" and len(w) <= 30:
            best[(w, rom)] = max(best.get((w, rom), 0), rank)

    for r in rows:
        if r.get("lang_code") != code:
            continue
        forms = r.get("forms") or []
        canon = [f["form"] for f in forms if "canonical" in (f.get("tags") or [])]
        rom = next((f["form"] for f in forms if "romanization" in (f.get("tags") or [])), "")
        a_form = all("form-of" in (s.get("tags") or []) or s.get("form_of") for s in r.get("senses") or [{}])
        for w in canon or [r["word"]]:
            add(w, rom, 1 if a_form else 3)
        if canon:
            add(r["word"], "", 1)
        for f in forms:
            if not skip & set(f.get("tags") or []):
                add(f.get("form") or "", f.get("roman") or "", 1)
    for (w, rom), rank in best.items():
        yield w, rom, rank


def clean_reading(t: str) -> str:
    """One reading of a word: digits read for letters put back, "(M)" joined, an accented letter read twice only once."""
    t = re.sub(r"[(\[|](\w{1,3})[)\]|]?$", r"\1", re.sub(r"^1(?=[NMnm])", "I", plain(t)))
    for _ in range(3):
        t = re.sub(r"(?<=[^\W\d_])[8015€!36&]|[8015€!36&](?=[^\W\d_])", lambda m: m.group(0).translate(DIGITS), t)
    out = ""
    for c in t:
        if out and c.isalpha() and bare(c).lower() == bare(out[-1]).lower() and (bare(c) != c) != (bare(out[-1]) != out[-1]):
            out = out[:-1] + (c if bare(c) != c else out[-1])
        else:
            out += c
    return out.strip("'.,;:()")


def _undo_e(readings: list[str]) -> list[str]:
    """The new readings take an accented small-capital E for R, K or F, the old one for b: where they disagree so, it is an E."""
    f = [fold(x) for x in readings]
    if len({len(x) for x in f}) != 1:
        return readings
    out = [list(x) for x in f]
    for i in range(len(f[0])):
        c = {x[i] for x in f}
        if len(c) > 1 and c <= set("rkfbehxmc") and (("b" in c and c & set("rkfehx")) or ("e" in c and c & set("rkfb"))):
            for o in out:
                o[i] = "e"
    return [r if "".join(o) == x else "".join(o) for r, o, x in zip(readings, out, f)]


def _letter_vote(readings: list[str]) -> str | None:
    """Letter by letter, what two of the three readings have; None when some letter has no majority."""
    f = [fold(x) for x in readings]
    if len(f) < 3:
        return None
    mid = min(f, key=lambda x: sum(distance(x, y) for y in f))
    cols, extra = [Counter(c) for c in mid], defaultdict(Counter)
    for y in f:
        if y is mid:
            continue
        for op, a, b, c, d in difflib.SequenceMatcher(None, mid, y, False).get_opcodes():
            if op == "equal" or (op == "replace" and b - a == d - c):
                for i in range(a, b):
                    cols[i][y[c + i - a]] += 1
            else:
                for i in range(a, b):
                    cols[i][""] += 1
                if d > c:
                    extra[a][y[c:d]] += 1
    out = ""
    for i, c in enumerate(cols):
        out += "".join(s for s, n in extra[i].items() if n >= 2)
        ch, n = c.most_common(1)[0]
        if n < 2:
            return None
        out += ch
    return out


def _key(lg: str, s: str) -> str:
    k = fold(s)
    if lg == "la":
        return k.replace("v", "u").replace("j", "i")
    if lg == "grc":  # his transliteration and Wiktionary's: y/u, ch/kh, gg/ng, no h at the start
        k = re.sub(r"^h", "", k)
        for a, b in (("rh", "r"), ("kh", "ch"), ("y", "u"), ("ks", "x"), ("gg", "ng"), ("gk", "nk"), ("gch", "nch")):
            k = k.replace(a, b)
    return k


def as_printed(lg: str, t: str) -> str:
    """The book's own letters in lower case, without the accents that only mark the stress (its note 1)."""
    d = unicodedata.normalize("NFD", t.lower())
    drop = "Mn" if lg.startswith("la") or lg == "it" else None
    return unicodedata.normalize("NFC", "".join(c for c in d if unicodedata.category(c) != drop and c not in "\u0300\u0301"))


class Verifier:
    """Checks origin words against word lists: <folder>/<code>.tsv, as `word_list` gives them."""

    def __init__(self, folder: Path | None = None, italian: Iterable[str] = ()):
        self.folder, self.lists, self.roman = folder, {}, {"grc": {}, "got": {}}
        self.italian = defaultdict(list)
        for w in italian:
            if " " not in w:
                self.italian[fold(w)].append(w)

    def list_of(self, lg: str) -> dict[str, list[tuple[str, int]]]:
        if lg not in self.lists:
            d = defaultdict(list)
            if lg == "it":
                for k, ws in self.italian.items():
                    d[k] = [(w, 3) for w in ws]
            elif self.folder and (self.folder / f"{lg}.tsv").exists():
                with (self.folder / f"{lg}.tsv").open(encoding="utf-8") as f:
                    for row in f:
                        w, rom, rank = row.rstrip("\n").split("\t")
                        src = rom if lg in self.roman else w
                        if src and w[:1] not in "-*" and w[-1:] != "-":
                            d[_key(lg, src)].append((w, int(rank)))
                            if rom and lg in self.roman:
                                self.roman[lg].setdefault(w, rom)
            self.lists[lg] = dict(d)
        return self.lists[lg]

    def italian_word(self, printed: str, folded: str | None = None) -> str | None:
        """The app's Italian word for a printed one. The book marks every stress, so only an accent on the last letter is spelling."""
        f = folded or fold(printed)
        ws = [w for w in self.italian.get(f, ()) if w == w.lower()]
        if len(re.findall(r"[aeiou]+", f)) > 1:
            ends = printed[-1:].lower() in tuple("àáèéìíòóùú")
            ws = [w for w in ws if (w[-1:] in tuple("àèéìòóù")) == ends]
        plain_ones = [w for w in ws if bare(w[:-1]) == w[:-1]]
        return min(plain_ones or ws, key=lambda w: (len(w), w), default=None)

    def _spelling(self, lg: str, z: str) -> str | None:
        """The word list's spelling, when it has only one for these letters."""
        got = self.list_of(lg)[_key(lg, z)]
        top = max(r for _, r in got)
        ws = {w for w, r in got if r == top}
        if len(ws) > 1 and lg in ("la", "grc"):
            ws = {w for w in ws if not w[:1].isupper()} or ws
        w = next(iter(ws)) if len(ws) == 1 else None
        return w.lower() if w and w.isupper() else w

    def _repairs(self, z: str, lg: str, agreed: bool, readings: list[str]) -> set[str]:
        """Listed words one mixed-up letter away. Where two readings agree, only a letter the third one
        questions, or a K or a final B (an E in small capitals), may change."""
        words = self.list_of(lg)
        third = [fold(x) for x in readings if fold(x) != z and len(fold(x)) == len(z)]
        open_ = [i for i, c in enumerate(z) if not agreed or c == "k" or (c == "b" and z[i + 1:] in ("", "m")) or any(o[i] != c for o in third)]
        hits = {y for i in open_ for r in MIXED_UP.get(z[i], "") for y in [z[:i] + r + z[i + 1:]] if _key(lg, y) in words}
        if not hits:
            for i, j in itertools.combinations([i for i in open_ if z[i] in "krfbhx"], 2):
                y = z[:i] + "e" + z[i + 1:j] + "e" + z[j + 1:]
                if _key(lg, y) in words:
                    hits.add(y)
        return {y for y in hits if lg == "la" or any(rank == 3 for _, rank in words[_key(lg, y)])}

    def check(self, term: dict, lg: str) -> tuple[str, str, str] | None:
        """(word, romanization, "listed" | "repaired" | "unlisted"), or None when the reading can't be trusted."""
        target = fold(clean_reading(term["t"]))
        readings, best_of = [], [None, None, None]
        for which, r in enumerate(term["r"]):
            words = [w for w in map(clean_reading, READING.findall(plain(r).replace("ﬁ", "fi"))) if fold(w)]
            best = min(words, key=lambda w: distance(fold(w), target), default=None)
            if best and distance(fold(best), target) <= max(2, len(target) // 2):
                readings.append(best)
                best_of[which] = best
        readings = readings or [clean_reading(term["t"])]
        votes = Counter(map(fold, readings))
        (top, n), voted, with_e = votes.most_common(1)[0], _letter_vote(readings), _undo_e(readings)
        if lg != "it" and any(z in MISREAD for z in votes):
            return None
        agreed, suffix = n >= 2, term["t"].strip().startswith("-")
        order = sorted(readings, key=lambda x: (-votes[fold(x)], -sum(c.isupper() for c in x)))

        def found(code: str, z: str, how: str):
            w, printed = self._spelling(code, z), next((x for x in order if fold(x) == z), z)
            if code == "it":
                return self.italian_word(printed, z) or as_printed("it", printed), "", how
            if code in self.roman and w:
                return w, self.roman[code].get(w, ""), how
            return w or as_printed(lg, printed).replace("-", ""), "", how

        codes = () if suffix else LISTS.get(lg, ("la",) if lg.startswith("la") else (lg,))
        e_word, e_n = Counter(map(fold, with_e)).most_common(1)[0]
        for code in codes:
            words = self.list_of(code)
            if not words:
                continue
            if with_e != readings and e_n >= 2 and len(e_word) >= 3 and _key(code, e_word) in words:
                return found(code, e_word, "listed")
            for z in [top] if agreed else [*map(fold, order), *([voted] if voted else [])]:
                if len(z) >= 2 and _key(code, z) in words:
                    return found(code, z, "listed")
            if code == "la" and agreed:  # his Æ, read as an E
                z = re.sub(r"^(pr)?e", r"\1ae", top)
                if z != top and len(z) >= 5 and _key(code, z) in words:
                    return found(code, z, "listed")
            if agreed and len(top) >= 5:
                for z in map(fold, order):
                    if z != top and len(z) >= 5 and _key(code, z) in words and distance(z, top) <= 2:
                        return found(code, z, "listed")
            hits = Counter(y for z in ({top} if agreed else {*map(fold, order), *([voted] if voted else [])}) if len(z) >= 4
                           for y in self._repairs(z, code, agreed, readings)).most_common(2)
            if hits and (len(hits) == 1 or hits[0][1] > hits[1][1]):
                if agreed or sum(distance(hits[0][0], fold(x)) <= 1 for x in readings) >= 2:
                    return found(code, hits[0][0], "repaired")
            # Every reading can take a small capital C for an O, and an E for a B.
            if code == "la" and agreed and len(top) >= 5:
                at = [i for i, c in enumerate(top) if c in "ob"]
                swaps = ({y for n_ in (1, 2) for some in itertools.combinations(at, n_)
                          for y in ["".join({"o": "c", "b": "e"}[c] if i in some else c for i, c in enumerate(top))]
                          if _key(code, y) in words})
                if len(swaps) == 1:
                    return found(code, swaps.pop(), "repaired")
        # Not in a list: the Archive's reading has to bear out a new one, letter by letter.
        old, new = best_of[2] and fold(best_of[2]), [fold(x) for x in best_of[:2] if x]
        top = next((z for z in map(fold, order) if len(z) >= 2 and self._borne_out(z, old, new)), "")
        if not top:
            return None
        printed = next(x for x in order if fold(x) == top)
        if re.search(r"\d", printed):
            return None
        if e_word != top and any(self.list_of(c) for c in codes):
            return None
        if lg.startswith("la") and re.search(r"[kw]|[^aeiouy]{4}|^sb|[^aou]b$|bm$|[cdfghpqvz]$", top) and not suffix:
            return None  # no Latin word looks like that
        return ("-" if suffix else "") + as_printed(lg, printed).strip("-"), "", "unlisted"

    @staticmethod
    def _borne_out(z: str, old: str | None, new: list[str]) -> bool:
        """Whether an unlisted word stands: a new reading has it, and the Archive's differs only in ways it is known for."""
        if z not in new:
            return False
        if old is None:
            return new.count(z) >= 2
        if len(old) != len(z):
            return new.count(z) >= 2 and distance(old, z) <= 1 and "k" not in z
        return all(p == q or (p, q) in OLD_SLIPS for p, q in zip(z, old))


# ---- 2 and 4. Entries -> data ---------------------------------------------------------------------------

# The author's own corrections ("Correzioni ed aggiunte", vol. 1 p. XV, vol. 2 p. V), typed from the page. Those
# that touch an origin word or a headword are here; the others change cognates, meanings or add an opinion.
CORRECTIONS = {  # headword: (origin word as printed, as it should read)
    "babordo": ("bac-boord", "BAK-BOORD"), "bordare": ("bigordark", "BIGORDÀRE"), "bottarga": ("bttharka", "BUTARKHA"),
    "maresciallo": ("scatch", "SCALH"), "bifolco": ("becium", "BUBÚLCUS"),
}
REWRITTEN = {  # headword: the origin text that takes the place of the printed one
    "ammannare": "ma probabilmente è dal got. MANVIAN preparare",
    "atro": "= lat. ÀTRUM che taluno riferisce alla rad.",
    "borrana": "pare invece derivi dall' ar. ABÛRASHH",
    "commodoro": "meglio dall' oland. COMMANDEUR = ingl. COMNANDORE",
    "gaio": "meglio dall' a. a. ted. WÂHI bello, gentile",
    "umbone": "= lat. UMBÒNEM propr. cosa convessa",
    "aligusta": "",  # "ma invece è detto per La ligusta o Locusta": the printed origin is withdrawn
}
HEADWORDS = {"pustula": "pustola", "ofleide": "ofieide"}
PREFIXES = set("ex dis in ad con com co de re per pro sub sopra sovra ab ob trans tras tra fra inter ante anti pre en epi apo ana an a e s syn "
               "para peri meta hypo ypo hyper yper dia cata kata ec ek ne non di bis tri se".split())


def headwords(words: list[dict], italian: Verifier) -> tuple[list[str], str, int, bool]:
    """The app's words an entry opens with ("proferíre e profferíre"), the first as read, how many words they take,
    and whether all three readings agree on the first."""
    sure = False
    out: list[str] = []
    seen = ""
    i = 0
    while i < min(len(words), 8):
        reads = [re.sub(r"[=:;.,\[\]()|«»*]+", "", clean_reading(plain(r).split(" ")[0])).strip() for r in words[i]["r"] if r]
        reads = [r for r in reads if fold(r)]
        if not reads:
            break
        seen = seen or reads[0]
        got = None
        votes = Counter(map(fold, reads)).most_common()
        sure = sure or (i == 0 and votes[0][1] == 3)
        if i == 0 and len(votes) > 1 and all(italian.italian_word(f, f) for f, _ in votes[:2]):
            return [], seen, 1, False  # "allídere" or "allúdere": both are words, so neither is safe
        for f, _ in votes[:1] if votes[0][1] >= 2 else votes:
            r = max((x for x in reads if fold(x) == f), key=lambda x: sum(x[-1:].lower() == y[-1:].lower() for y in reads))
            got = italian.italian_word(r, HEADWORDS.get(f, f)) or ("-" in r and italian.italian_word(r.split("-")[0])) or None
            if got:
                break
        if got:
            out.append(got)
        elif i == 0:
            return [], seen, 1, False
        i += 1
        nxt = plain(words[i]["t"]) if i < len(words) else ""
        if nxt not in ("e", "o", "ed", "od") and not plain(words[i - 1]["t"]).endswith(","):
            break
        j = i + (nxt in ("e", "o", "ed", "od"))
        while j < len(words) and plain(words[j]["t"]) in ("più", "piú", "ant.", "antic.", "anche", "comun.", "comunem."):
            j += 1
        if j >= len(words) or words[j]["cap"] or not re.match(r"[a-zàèéìíòóú'-]{3,},?$", plain(words[j]["t"])):
            break
        a, b = fold(words[j]["t"]), fold(seen)
        if a[:2] != b[:2]:
            break
        i = j
    return list(dict.fromkeys(out)), seen, i, sure


def in_order(keys: list, sure: list[bool]) -> set[int]:
    """The longest run of keys that keeps the alphabet, and those a place or two off that every reading agrees on
    (the book has a few). The others are no headwords, or misread ones."""
    tails: list = []
    last: list[int] = []
    before = [-1] * len(keys)
    for i, k in enumerate(keys):
        p = bisect.bisect_right(tails, k)
        tails[p:p + 1] = [k]
        last[p:p + 1] = [i]
        before[i] = last[p - 1] if p else -1
    run, i = [], last[-1] if last else -1
    while i >= 0:
        run.append(i)
        i = before[i]
    run.reverse()
    keep, known = set(run), {keys[i] for i in run}
    for i, k in enumerate(keys):
        if i not in keep and sure[i] and k not in known:
            p = bisect.bisect_left(run, i)
            if keys[run[max(0, p - 3)]] <= k <= keys[run[min(len(run) - 1, p + 2)]]:
                keep.add(i)
    return keep


def _as_words(text: str) -> list[dict]:
    return [{"t": t, "n": 3, "cap": is_caps(t), "small": False, "r": [t, t, t]} for t in text.split()]


def corrected(head: str, words: list[dict]) -> list[dict]:
    if head in REWRITTEN:
        return _as_words(REWRITTEN[head])
    if head in CORRECTIONS:
        wrong, right = CORRECTIONS[head]
        return [{**w, "t": right, "cap": True, "r": [right] * 3} if w["cap"] and distance(fold(w["t"]), fold(wrong)) <= 2 else w for w in words]
    return words


def steps_of(found: list, terms: list[dict], head: str, verify: Verifier, unsure: bool = False) -> tuple[list[dict], str]:
    """Steps as data, with every word checked; and, when none is left, why."""
    out, why = [], ""
    for kind, forms in found:
        nodes = []
        for i, lg, further in forms:
            code = (lg or "it").rstrip("?")
            got = verify.check(terms[i], code)
            if got and got[2] == "unlisted" and (lg is None or (lg.endswith("?") and len(forms) > 1 and len(got[0]) > 3)):
                # No language of its own: Italian when the app has the word, else the language of the word before.
                as_italian = verify.check(terms[i], "it")
                if as_italian and as_italian[2] != "unlisted":
                    code, got = "it", as_italian
                elif lg is None:
                    got, why = None, "no language named"
            if not got:
                nodes, why = [], why or "unreadable"
                break
            node = {"l": code, "t": got[0]}
            if got[1]:
                node["r"] = got[1]
            if node["l"] == "it" and fold(node["t"]) == fold(head):
                nodes, why = [], "the word itself"
                break
            deeper = steps_of(further, terms, head, verify)[0]
            if deeper:
                node["e"] = deeper
            nodes.append(node)
        # A prefix alone ("formato col prefisso lat. EX") doesn't say where the word came from, nor does a scrap of one.
        if len(nodes) == 1 and (fold(nodes[0]["t"]) in PREFIXES or 0 < len(fold(nodes[0]["t"])) < 3):
            nodes, why = [], "only a prefix"
        if nodes:
            out.append({"k": [kind], "n": nodes, **({"u": 1} if unsure else {}), "s": SOURCE, "old": 1})
    return out, why


# Languages that count as one when an old path is held against a newer one.
FAMILIES = {"gr": ("grc", "gkm", "el", "grk"), "gem": ("gem", "gmw", "gmq", "goh", "gmh", "de", "got", "ang", "osx", "non", "nl", "dum", "vls", "sv",
            "da", "lng", "frk", "odt", "gml", "xvn"), "en": ("en", "enm"), "fr": ("fro", "fr", "frm"), "pro": ("pro", "oc"), "es": ("es", "osp"),
            "ar": ("ar", "xaa"), "fa": ("fa", "ira", "pal", "peo", "ae"), "he": ("he", "hbo"), "cel": ("cel", "ga", "sga", "cy", "br", "gd"),
            "sla": ("sla", "cu", "ru", "pl", "cs"), "tr": ("tr", "ota"), "la": ("la", "itc")}
FAMILY = {code: fam for fam, codes in FAMILIES.items() for code in codes}
IN_PROSE = {"la": r"latin|\blat\.", "gr": r"grec|greek|\bgr\.", "fr": r"frances|french", "pro": r"provenz|occitan", "es": r"spagn|spanish|castigl",
            "gem": r"german|tedesc|gotic|longobard|lombardic|franco\b|francon|frankish|gothic|old high|sasson|olandes|dutch|norre|norse|scandinav|"
                   r"svedes|danes|fiamming", "pt": r"portogh|portugu", "ca": r"catalan", "ar": r"\barab", "fa": r"persian|iranic|iranian",
            "he": r"ebraic|hebrew", "en": r"ingles|english", "sa": r"sanscrit|sanskrit", "cel": r"celt|gallic|gaul|bretone|gaelic|irland|irish",
            "sla": r"slav|russ|polacc|serbo|croat|ceco|slove", "tr": r"turc|turk", "eu": r"basc|basque", "hu": r"unghere|hungar"}


def families(steps: list[dict]) -> list[str]:
    """The languages of a path, nearest first."""
    out = []
    for s in steps:
        for n in s["n"]:
            code = n["l"]
            out.append(FAMILY.get(code) or FAMILY.get(code.split("-")[0]) or code)
            out += families(n.get("e") or [])
    return out


def families_in_text(text: str) -> list[str]:
    """The languages a written etymology names, in its order."""
    hits = ((m.start(), fam) for fam, p in IN_PROSE.items() for m in [re.search(p, text.lower())] if m)
    return [fam for _, fam in sorted(hits)]


def clash(old: list[str], newer: list[str]) -> bool:
    """Whether an old path is outdated: it names a language the newer one lacks, or another order."""
    a, b = ([x for x in dict.fromkeys(v) if x != "it"] for v in (old, newer))
    return any(x not in b for x in a) or [b.index(x) for x in a] != sorted(b.index(x) for x in a)


def _rows(folder: Path, pattern: str) -> Iterator[dict]:
    for p in sorted(folder.glob(pattern)):
        with p.open(encoding="utf-8") as f:
            yield from (json.loads(l) for l in f if l.strip())


class Newer:
    """What Wiktionary has on a word's origin: trees and texts of the English one, texts of the Italian one."""

    def __init__(self, data_dir: Path = DATA):
        self.trees, self.texts, self.italian = defaultdict(list), defaultdict(list), defaultdict(list)
        for r in _rows(data_dir / "etymology" / "it", "it-*.jsonl"):
            self.trees[r["w"]].append(families(r["e"]))
        for r in _rows(data_dir / "wiktionary" / "it", "it-*.jsonl"):
            if r.get("ety") and "of" not in r:
                self.texts[r["w"]].append(families_in_text(r["ety"]))
        for r in _rows(data_dir / "sources" / "itwiktionary" / "it", "it-*.jsonl"):
            if r.get("ety") and "mancante" not in r["ety"]:
                self.italian[r["w"]].append(families_in_text(r["ety"]))

    def verdict(self, word: str, steps: list[dict]) -> str:
        """"new" or "fits a text" (kept); "covered" or "outdated: …" (not)."""
        mine = families(steps)
        for have in (self.trees, self.texts):
            if word in have:
                return "outdated: covered" if all(clash(mine, t) for t in have[word]) else "covered"
        if word in self.italian:
            return "outdated: contradicted" if all(clash(mine, t) for t in self.italian[word]) else "fits a text"
        return "new"


def read(folder: Path, verify: Verifier, newer: Newer) -> tuple[list[dict], Counter, list[dict]]:
    """Every entry of both volumes -> (the lines to keep, counts, a log of every entry for checking by hand)."""
    count: Counter = Counter()
    found = []
    for vol in VOLUMES:
        for q in paragraphs(folder, vol):
            if q["indented"] and re.match(r"[-'a-zàèéìíòóùú]", plain(q["words"][0]["t"])[:1]):
                found.append((q, *headwords(q["words"], verify)))
    keep = in_order([(q["vol"], fold(heads[0] if heads else seen)) for q, heads, seen, *_ in found], [f[-1] and bool(f[1]) for f in found])
    rows, log = [], []
    for i, (q, heads, seen, taken, _) in enumerate(found):
        at = f"{q['vol'][1]}:{q['page']}"
        if i not in keep:
            count["not an entry"] += 1
            continue
        count["entries"] += 1
        if not heads:
            count["word not in the app"] += 1
            log.append({"w": seen, "at": at, "why": "word not in the app"})
            continue
        text, terms = marked(corrected(heads[0], q["words"][taken:]))
        text = origin_text(text)
        status, origin, unsure = analyse(text)
        steps, why = steps_of(origin, terms, heads[0], verify, unsure) if status == "ok" else ([], status)
        shown = re.sub(T, lambda m: terms[int(m.group(1))]["t"], text)
        if not steps:
            count[why] += 1
            log.append({"w": heads[0], "at": at, "why": why, "text": shown})
            continue
        count["origin read"] += 1
        for w in heads:
            if w in LEFT_OUT:
                count["left out by hand"] += 1
                continue
            v = newer.verdict(w, steps)
            count[v] += 1
            log.append({"w": w, "at": at, "why": v, "e": steps, "text": shown})
            if v in ("new", "fits a text"):
                rows.append({"w": w, "e": steps, "at": at})
    seen_rows = set()
    out = []
    for r in sorted(rows, key=lambda r: (r["w"], r["at"])):
        k = json.dumps([r["w"], r["e"]], ensure_ascii=False)
        if k not in seen_rows:
            seen_rows.add(k)
            out.append(r)
    return out, count, log


def write(rows: list[dict], count: Counter, out_dir: Path = OUT) -> dict:
    from .etymology import walk_forms
    from .pianigiani_scan import SCANS
    out_dir.mkdir(parents=True, exist_ok=True)
    body = "".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) + "\n" for r in rows)
    (out_dir / "it.jsonl").write_text(body, encoding="utf-8", newline="\n")
    used = {n["l"] for r in rows for n in walk_forms(r["e"])}
    meta = {"lang": "it", "title": "Ottorino Pianigiani, Vocabolario etimologico della lingua italiana (1907)", "license": "Public domain",
            "source": list(SCANS.values()), "words": len({r["w"] for r in rows}), "etymologies": len(rows), "counts": dict(count.most_common()),
            "names": {c: n for c, n in sorted(NAMES.items()) if c in used}}
    (out_dir / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    return meta


def as_text(steps: list[dict]) -> str:
    """The path in words for a word's card, like Wiktionary's: "From Latin profanus, from … (Pianigiani, 1907)."."""
    def form(n):
        return f"{NAMES[n['l']]} {n['t']}" + (f" ({n['r']})" if n.get("r") else "")

    parts = []
    while steps:
        s = steps[0]
        parts.append(("perhaps " if s.get("u") else "") + "from " + " + ".join(map(form, s["n"])))
        steps = s["n"][0].get("e") if len(s["n"]) == 1 else None
    text = ", ".join(parts)
    return f"{text[:1].upper()}{text[1:]} (Pianigiani, 1907)."


def standing(data_dir: Path = DATA) -> dict[str, list[dict]]:
    """The old etymologies that still stand, by word: none that Wiktionary has since given or contradicted."""
    rows = list(_rows(data_dir / "etymology" / "pianigiani", "it.jsonl"))
    if not rows:
        return {}
    newer = Newer(data_dir)
    out: dict[str, list[dict]] = defaultdict(list)
    for r in rows:
        if newer.verdict(r["w"], r["e"]) in ("new", "fits a text"):
            out[r["w"]].append(r)
    return dict(out)
