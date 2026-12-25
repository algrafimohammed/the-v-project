"""Pianigiani's 1907 dictionary: the readings' vote, the origin wordings, the old mark and the build."""
import json

import pytest

from wordpipe import pianigiani as P
from wordpipe import publish


def words(text: str) -> list[dict]:
    return P._as_words(text)


def origin(text: str):
    """The steps read from an entry, as nested (kind, [(language, word, further)]), and whether they are uncertain."""
    marked, terms = P.marked(words(text))
    status, steps, unsure = P.analyse(P.origin_text(marked))

    def show(s):
        return [(k, [(lg, terms[i]["t"], show(e)) for i, lg, e in forms]) for k, forms in s]

    return status, show(steps), unsure


def box(text: str, x: int) -> list:
    out = []
    for w in text.split():
        out.append([w, x, 100, x + 10 * len(w), 130, ""])
        x += 10 * len(w) + 8
    return out


def test_two_readings_outvote_a_third_and_small_capitals_survive():
    got = P.vote_line(box("bòrea lat. BÒREA dal gr. BORÈAS", 0), box("bòrea /at. BÓREA dal gr. BORÉAS", 0), box("bòrea lat. bòrba dal gr. borèas", 0))
    assert [P.fold(w["t"]) for w in got] == ["borea", "lat", "borea", "dal", "gr", "boreas"]
    assert [w["cap"] for w in got] == [False, False, True, False, False, True]
    assert got[1]["t"] == "lat." and got[2]["n"] == 2


@pytest.mark.parametrize("text, steps", [
    # "= lat. X da Y": a chain
    ("= lat. MUCRONÀTUS da MÙCRO punta acuta. — Fornito di punta.", [("der", [("la", "MUCRONÀTUS", [("der", [("la?", "MÙCRO", [])])])])]),
    # cognates before the origin are no steps; brackets are left out
    ("prov. borc(s); sp. e port. burgo: dal b. lat. BÚRGUS (v. Borghese) e questo dal gr. PÝRGOS torre.",
     [("der", [("la-med", "BÚRGUS", [("der", [("grc", "PÝRGOS", [])])])])]),
    # put together from two words, of two languages
    ("= lat. scientif. NUMMULÍTHES da NÙMMUS moneta e gr. LÍTHOS pietra.",
     [("der", [("la-new", "NUMMULÍTHES", [("formed", [("la-new?", "NÙMMUS", []), ("grc", "LÍTHOS", [])])])])]),
    ("dal gr. TÀXIS disposizione e DÈRMA pelle.", [("formed", [("grc", "TÀXIS", []), ("grc?", "DÈRMA", [])])]),
    ("dimin. di SPÀLLA.", [("formed", [(None, "SPÀLLA", [])])]),
    ("detto per DISBASSÀRE e val quanto Abbassare.", [("der", [(None, "DISBASSÀRE", [])])]),
    # "ant." after a French word is Old French
    ("dal fr. CORSELET dall'ant. CORSALET.", [("der", [("fr", "CORSELET", [("der", [("fro", "CORSALET", [])])])])]),
    # another form of the word between dashes is not a step
    ("dal gr. AÈR genit. ÀEROS aria e MÈTRON misura.", [("formed", [("grc", "AÈR", []), ("grc?", "MÈTRON", [])])]),
    ("dal gr. PHÒS - genit. PHÒTOS - luce e SPHAÎRA globo.", [("formed", [("grc", "PHÒS", []), ("grc?", "SPHAÎRA", [])])]),
])
def test_origins_are_read_by_their_wording(text, steps):
    assert origin(text) == ("ok", steps, False)


def test_doubt_is_kept_and_the_author_s_choice_wins():
    assert origin("sembra dal ted. WURST salsiccia.")[2] is True
    status, steps, _ = origin("Alcuni dal gr. BÀZO parlo; ma invece è dal lat. BÀSIUM bacio.")
    assert status == "ok" and steps == [("der", [("la", "BÀSIUM", [])])]
    assert origin("Il Diez lo trae dal lat. PIX pece, ma forse è voce onomatopeica.")[0] == "several proposals"


def test_another_scholar_s_view_is_not_the_author_s():
    status, steps, unsure = origin("detto per SCATTÀRE; il Caix invece dal lat. SCATÈRE sprillare.")
    assert status == "ok" and steps == [("der", [(None, "SCATTÀRE", [])])] and unsure


def test_an_unnamed_language_can_be_italian(verify):
    text, terms = P.marked(words("dal b. lat. MURMURIUM comp. di BOZZA e MIELE."))
    steps, _ = P.steps_of(P.analyse(P.origin_text(text))[1], terms, "x", verify)
    assert [n["l"] for n in steps[0]["n"][0]["e"][0]["n"]] == ["it", "la-med"]


def test_wordings_it_does_not_know_are_left_out():
    assert origin("Quella parte dell'elmo che copre il VÍSO alzandosi.")[0] == "wording not covered"
    assert origin("dal gr. KALÒS bello, EÎDOS forma e SKOPÈO osservo.")[0] == "wording not covered"
    assert origin("fr. AISE contento.")[0] == "wording not covered"  # a cognate, with nothing that says "from"
    assert origin("v. Borniolo.")[0] == "cross-reference"


@pytest.fixture
def verify(tmp_path):
    (tmp_path / "la.tsv").write_text("profānus\t\t3\nmedicīna\t\t3\nmasculus\t\t3\npraeludere\t\t1\nepitaphium\t\t3\n", encoding="utf-8")
    (tmp_path / "grc.tsv").write_text("φάρμακον\tphármakon\t3\n", encoding="utf-8")
    return P.Verifier(tmp_path, ["città", "profano", "bozza", "bozzello", "pero", "però"])


def term(*readings):
    return {"t": readings[0], "r": list(readings)}


def test_an_origin_word_must_be_listed_or_agreed_on(verify):
    assert verify.check(term("PROFÀNUS", "PROFANUS", "profànus"), "la") == ("profānus", "", "listed")
    # Greek goes back to its own letters, with the usual romanization
    assert verify.check(term("PHÀRMAKON", "PHARMAKON", "pharmakon"), "grc") == ("φάρμακον", "phármakon", "listed")
    # an accented E read as R or K
    assert verify.check(term("RPITÀPHIUM", "kPITÀPHIUM", "bpitàphium"), "la")[0] == "epitaphium"
    # a C every reading takes for an O, and his Æ read as an E
    assert verify.check(term("MASOULUS", "MÀSOULUS", "mAsoulus"), "la") == ("masculus", "", "repaired")
    assert verify.check(term("PRELUDERE", "PRELÙDERE", "preludere"), "la") == ("praeludere", "", "listed")
    # a slip all three share, found by hand
    assert verify.check(term("PEPONERE", "PEPONERE", "peponere"), "la") is None
    # not in the list, but every reading agrees; and not, when none do
    assert verify.check(term("MURMÙRIUM", "MURMURIUM", "murmurium"), "la-med") == ("murmurium", "", "unlisted")
    assert verify.check(term("nIFURCUS", "mirCncUs", "bifOrcus"), "la") is None


def test_only_an_accent_on_the_last_letter_is_spelling(verify):
    assert verify.italian_word("profàno") == "profano"
    assert verify.italian_word("cittá") == "città"
    assert verify.italian_word("péro") == "pero" and verify.italian_word("però") == "però"


def test_headwords_out_of_the_alphabet_are_dropped():
    keys = ["abate", "bora", "borgo", "a", "bozza", "bozzello", "bove", "bozzolo", "brace"]
    kept = P.in_order(keys, [True] * 9)
    assert 3 not in kept and {0, 1, 2, 4, 5, 6, 7, 8} <= kept  # "bove" is only a little late
    assert 6 not in P.in_order(keys, [False] * 9)


def test_outdated_means_a_language_the_newer_path_lacks_or_another_order():
    assert not P.clash(["la"], ["la", "gr"])
    assert not P.clash(["la", "gr"], ["la", "gr", "ine-pro"])
    assert P.clash(["gem"], ["la"])
    assert P.clash(["gr", "la"], ["la", "gr"])
    assert P.families_in_text("dal latino taxus, a sua volta dal greco τάξος") == ["la", "gr"]


def test_the_author_s_corrections_come_first(verify):
    w = P.corrected("babordo", words("dall' oland. BAC-BOORD che vale lo stesso."))
    assert P.marked(w)[1][0]["t"] == "BAK-BOORD"
    assert P.corrected("aligusta", words("dal lat. ALIGÙSTA")) == []


ROW = {"w": "bozzello", "at": "1:205", "e": [{"k": ["der"], "s": P.SOURCE, "old": 1, "n": [
    {"l": "la", "t": "bocia", "e": [{"k": ["der"], "s": P.SOURCE, "old": 1, "n": [{"l": "grc", "t": "βοτίον", "r": "botíon"}]}]}]}]}


def write(path, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8")


def test_a_newer_etymology_replaces_an_old_one(tmp_path):
    write(tmp_path / "etymology" / "pianigiani" / "it.jsonl", [ROW])
    assert list(P.standing(tmp_path)) == ["bozzello"]
    # The Italian Wiktionary's text names Latin and Greek too: the old path still fits. Then one that contradicts it.
    itw = tmp_path / "sources" / "itwiktionary" / "it" / "it-001.jsonl"
    write(itw, [{"w": "bozzello", "ety": "dal latino bocia, dal greco"}])
    assert list(P.standing(tmp_path)) == ["bozzello"]
    write(itw, [{"w": "bozzello", "ety": "dal longobardo"}])
    assert P.standing(tmp_path) == {}
    itw.unlink()
    write(tmp_path / "wiktionary" / "it" / "it-001.jsonl", [{"w": "bozzello", "pos": "noun", "ety": "From Latin."}])
    assert P.standing(tmp_path) == {}


def test_the_build_credits_the_book_and_keeps_the_old_mark_to_itself(tmp_path):
    write(tmp_path / "etymology" / "pianigiani" / "it.jsonl", [ROW])
    (tmp_path / "etymology" / "pianigiani" / "meta.json").write_text(json.dumps({"names": {"la": "Latin", "grc": "Ancient Greek"}}), encoding="utf-8")
    w = publish.Word("it:bozzello", "it", "bozzello", {"id": "it:bozzello", "lang": "it", "lemma": "bozzello", "dict": ["itwikt"]})
    L = {"it": publish.Language("it", {w.id: w}, {}, {})}
    old = publish.add_old_etymologies(L, tmp_path)
    assert w.entry["etymology"] == "From Latin bocia, from Ancient Greek βοτίον (botíon) (Pianigiani, 1907)."
    assert w.entry["dict"] == ["itwikt", "pianigiani"]
    got = publish.write_etymology(L, tmp_path / "web", tmp_path, old)
    buckets = (tmp_path / "web" / "ety" / got["version"] / "tb").glob("*.json")
    tree = {k: v for b in buckets for k, v in json.loads(b.read_text(encoding="utf-8")).items()}["it:bozzello"][0]
    assert tree["e"][0]["s"] == P.SOURCE and '"old"' not in json.dumps(tree)
    assert tree["e"][0]["n"][0]["e"][0]["n"][0]["t"] == "βοτίον"
