"""Etymology trees: reading kaikki's {{etymon}} trees and template chains, and publishing them by word."""
import io
import json

from wordpipe import etymology, publish
from conftest import ROWS, write_jsonl

# The tail of شجرة's {{etymon}} expansion as the dump has it: the rendered labels ate the JSON's start.
SHAJARA = (
    'Etymology tree\nArabic شَجَر (šajar)\nProto-Semitic *-at-\nArabic ـَة (-a)\nArabic شجرة\n'
    '[Appendix:Glossary#inherited|Inherited]] from", "keyword" : "inherited" } ], "status" : "ok", '
    '"lang_name" : "Proto-Semitic", "term" : "*-at-", "lang" : "sem-pro" } ], "keyword_label" : "Inherited from", '
    '"keyword" : "inherited" } ], "status" : "ok", "lang_name" : "Arabic", "term" : "ـَة", "lang" : "ar" } ], '
    '"keyword_label" : "From", "is_group" : true, "keyword" : "affix" } ], "lang_name" : "Arabic", "term" : "شجرة", '
    '"status" : "ok", "lang" : "ar" }" data-lang="ar" data-title="شجرة">'
)


def test_a_tree_with_its_start_eaten_still_reads():
    tree = etymology.parse_tree(SHAJARA)
    assert tree["term"] == "شجرة"
    steps = etymology._steps(tree["children"], 0, frozenset())
    assert steps[0]["k"] == ["formed"]
    suffix = steps[0]["n"][0]
    assert (suffix["l"], suffix["t"]) == ("ar", "ـَة")
    assert suffix["e"][0]["k"] == ["inh"] and suffix["e"][0]["n"][0]["t"] == "*-at-"


def test_etymon_arguments_give_the_whole_first_step():
    row = {"lang_code": "ar", "word": "شجرة", "pos": "noun", "etymology_templates": [
        {"name": "ety", "args": {"1": "ar", "2": ":af", "3": "شَجَر<t:trees>", "4": "ـَة<id:singulative>"}, "expansion": SHAJARA}]}
    line, names = etymology.trim_row(row, "ar")
    first = line["e"][0]
    assert first["k"] == ["formed"]
    # Both parts, though the tree itself lost the first; the second keeps what the tree knows behind it.
    assert [n["t"] for n in first["n"]] == ["شَجَر", "ـَة"]
    assert first["n"][1]["e"][0]["n"][0]["l"] == "sem-pro"
    assert names["sem-pro"] == "Proto-Semitic"


def test_a_plain_chain_of_templates_is_kept_in_order_and_stops_at_a_cognate():
    row = {"lang_code": "en", "word": "eye", "pos": "noun", "etymology_templates": [
        {"name": "inh", "args": {"1": "en", "2": "enm", "3": "eie"}},
        {"name": "inh", "args": {"1": "en", "2": "ang", "3": "ēage", "t": "eye"}},
        {"name": "cog", "args": {"1": "de", "2": "Auge"}},
        {"name": "inh", "args": {"1": "en", "2": "gem-pro", "3": "*augô"}},
    ]}
    line, _ = etymology.trim_row(row, "en")
    me = line["e"][0]
    assert me["k"] == ["inh"] and me["n"][0] == {"l": "enm", "t": "eie", "e": [{"k": ["inh"], "n": [{"l": "ang", "t": "ēage", "g": "eye"}]}]}


def test_an_arabic_word_from_its_verb_gets_the_root_behind_the_verb():
    row = {"lang_code": "ar", "word": "خليفة", "pos": "noun", "etymology_templates": [
        {"name": "ety", "args": {"1": "ar", "2": "خَلَفَ"}, "expansion": ""},
        {"name": "ar-active participle", "args": {}},
        {"name": "ar-root", "args": {"1": "خ ل ف"}},
    ]}
    line, _ = etymology.trim_row(row, "ar")
    verb = line["e"][0]["n"][0]
    assert line["e"][0]["k"] == ["der"] and verb["t"] == "خَلَفَ"
    assert verb["e"] == [{"k": ["root"], "n": [{"l": "ar", "t": "خ ل ف"}]}]


def test_rows_without_any_earlier_form_are_left_out():
    assert etymology.trim_row({"lang_code": "en", "word": "x", "etymology_templates": [{"name": "cog", "args": {}}]}, "en") is None
    assert etymology.trim_row({"lang_code": "fa", "word": "abc", "etymology_templates": []}, "fa") is None


def test_published_trees_mark_app_words_and_list_words_that_share_a_form(small_data, tmp_path):
    data = small_data
    write_jsonl(data / "etymology" / "en" / "en-001.jsonl", [
        {"w": "eye", "pos": "noun", "e": [{"k": ["inh"], "n": [{"l": "enm", "t": "eie", "e": [{"k": ["inh"], "n": [{"l": "ang", "t": "ēage"}]}]}]}]},
        {"w": "eyeball", "pos": "noun", "e": [{"k": ["formed"], "n": [{"l": "en", "t": "eye"}, {"l": "en", "t": "ball"}, {"l": "en", "t": "-s"}]}]},
    ])
    (data / "etymology" / "en" / "meta.json").write_text(json.dumps({"names": {"enm": "Middle English"}}), encoding="utf-8")
    out = tmp_path / "out"
    manifest = publish.build_all(data, out / "web", out / "site", quiet=True, read=lambda lang, _d: (ROWS[lang], []), tmp_dir=out / "tmp")
    ety = manifest["etymology"]
    assert ety["words"] == 2
    folder = out / "web" / "ety" / ety["version"]

    def get(kind, key):
        b = json.loads((folder / kind / f"{publish.bucket(key, ety[kind]['count'])}.json").read_text(encoding="utf-8"))
        return b.get(key)

    eyeball = get("tb", "en:eyeball")
    assert eyeball[0]["p"] == ["noun"]
    # "eye" in eyeball's tree is the app's word en:eye.
    assert eyeball[0]["e"][0]["n"][0]["i"] == "en:eye"
    assert get("kin", "en|eye") == ["en:eye", "en:eyeball"]
    # A suffix is shared by too many words to make a family.
    assert get("kin", "en|-s") is None
    assert json.loads((folder / "names.json").read_text(encoding="utf-8"))["enm"] == "Middle English"


def test_older_entry_meanings_and_steps():
    from wordpipe.ety_older import keys, read_entry
    row = {"word": "sugre", "lang_code": "enm", "lang": "Middle English", "senses": [
        {"glosses": ["sugar (crystallised sucrose used as a sweetener)"]},
        {"glosses": ["alternative form of sugren"], "alt_of": [{"word": "sugren"}]}],
        "etymology_templates": [{"name": "bor", "args": {"1": "enm", "2": "fro", "3": "çucre"}},
                                {"name": "bor", "args": {"1": "fro", "2": "roa-oit", "3": ""}}]}
    gl, only_of, steps, names = read_entry(row)
    assert gl == ["sugar (crystallised sucrose used as a sweetener)"]
    assert not only_of
    # A step the dictionary left without a written form ends the chain there.
    assert steps == [{"k": ["bor"], "n": [{"l": "fro", "t": "çucre"}]}]
    assert names["enm"] == "Middle English"
    assert "bakaną" in keys("*bakaną") and "bakana" in keys("*bakaną")


def test_graft_carries_a_chain_on_from_the_older_forms_entry():
    from wordpipe.publish import _graft
    older = {"gem-pro|*bakaną": {"l": "gem-pro", "t": "*bakaną", "e": [{"k": ["inh"], "n": [{"l": "ine-pro", "t": "*bʰeh₃g-"}]}]}}
    steps = [{"k": ["inh"], "n": [{"l": "ang", "t": "bacan", "e": [{"k": ["inh"], "n": [{"l": "gem-pro", "t": "*bakaną"}]}]}]}]
    _graft(steps, older, frozenset(), 0)
    leaf = steps[0]["n"][0]["e"][0]["n"][0]
    assert leaf["x"] == 1 and leaf["e"][0]["n"][0]["t"] == "*bʰeh₃g-"
    # A loop back to a form already on the way is not followed.
    loop = {"gem-pro|*bakaną": {"l": "gem-pro", "t": "*bakaną", "e": [{"k": ["inh"], "n": [{"l": "ang", "t": "bacan"}]}]}}
    steps2 = [{"k": ["inh"], "n": [{"l": "ang", "t": "bacan", "e": [{"k": ["inh"], "n": [{"l": "gem-pro", "t": "*bakaną"}]}]}]}]
    _graft(steps2, loop, frozenset(), 0)
    assert "e" not in steps2[0]["n"][0]["e"][0]["n"][0]


def test_template_code_is_taken_out_of_a_form():
    known = {"la", "en", "ang", "grc"}
    assert etymology.tidy_form({"l": "en", "t": "-er<id:verbal>"}, known)["t"] == "-er"
    form = etymology.tidy_form({"l": "en", "t": "la:Cumaeus<t:of Cumae><unc:1>"}, known)
    assert (form["l"], form["t"], form["g"], form["u"]) == ("la", "Cumaeus", "of Cumae", 1)
    # A form with nothing left in it says nothing, and goes; a reconstructed one keeps its star.
    assert etymology.tidy_steps([{"k": ["der"], "n": [{"l": "en", "t": "+"}]}], known) == []
    assert etymology.tidy_form({"l": "ang", "t": "*hūs-"}, known)["t"] == "*hūs-"


def test_an_older_form_is_the_entry_with_the_same_marks():
    from wordpipe import ety_older
    malus, long_a = {"word": "malus"}, {"word": "malus", "forms": [{"form": "mālus", "tags": ["canonical"]}]}
    assert ety_older.match("mālus", long_a) == 3
    assert ety_older.match("mālus", long_a) > ety_older.match("mālus", malus)
    assert ety_older.match("mālus", {"word": "bonus"}) == 0


def test_two_words_written_alike_are_told_apart_by_what_the_tree_says():
    from wordpipe import ety_older
    rows = [{"m": 2, "y": "1", "g": ["an ounce, a twelfth"], "e": [{"k": ["der"], "n": []}]},
            {"m": 2, "y": "2", "g": ["a lynx"], "e": [{"k": ["inh"], "n": []}]}]
    got, sure = ety_older.choose(rows, {"twelfth part"})
    assert sure and got[0]["g"] == ["an ounce, a twelfth"]
    # Nothing to tell them apart by: both meanings, and neither's history.
    got, sure = ety_older.choose(rows, set())
    assert not sure and got[0]["g"] == ["an ounce, a twelfth", "a lynx"] and got[0]["e"] == []
    # Written without its marks, a word can look just like another: what the tree says of it decides.
    leopard, ounce = {"m": 3, "y": "", "g": ["snow leopard"], "e": []}, {"m": 2, "y": "", "g": ["twelfth part"], "e": []}
    assert ety_older.choose([leopard, ounce], {"ounce, twelfth part"})[0] == [ounce]
    assert ety_older.choose([leopard, ounce], set())[0] == [leopard]


def test_a_reading_keeps_no_page_code():
    n = {"l": "ota", "t": "پیشرو", "r": '<i class="Latn mention" lang="tr">peşrev</i>', "g": 'a<span class="serial-comma">,</span> b <i class="x'}
    assert etymology.tidy_form(n) == {"l": "ota", "t": "پیشرو", "r": "peşrev", "g": "a, b"}


def test_a_verbs_stem_names_its_verb():
    from wordpipe import publish
    n = etymology.tidy_form({"l": "fa", "t": 'در\n<pos:present stem of <i class="Arab mention" lang="fa">دریدن</i> (daridan, “to bite, ravage”)>'}, {"fa"})
    assert n == {"l": "fa", "t": "در", "b": "دریدن", "g": "to bite, ravage"}
    # Its meanings and its word are the verb's, not those of در "door".
    assert etymology.node_key(n) == "fa|دریدن"
    steps = [{"k": ["formed"], "n": [n]}]
    publish._ety_link(steps, lambda lang, t: f"{lang}:{t}")
    assert steps[0]["n"][0]["i"] == "fa:دریدن"
    assert etymology.tidy_form({"l": "fa", "t": "['فروختن\n, '>']"}, {"fa"})["t"] == "فروختن"


def test_a_step_given_twice_is_there_once_with_its_history():
    bor = lambda **k: {"k": ["bor"], "n": [{"l": "pt-BR", "t": "babaçu", **k}]}  # noqa: E731
    history = [{"k": ["bor"], "n": [{"l": "yrl", "t": "babasú"}]}]
    assert etymology.tidy_steps([bor(), bor(e=history)]) == [bor(e=history)]
    assert etymology.tidy_steps([bor(r="x"), bor()]) == [bor(r="x")]
    # Two different histories of the same form, and forms with nothing written, are not the same step.
    other = [{"k": ["inh"], "n": [{"l": "tpw", "t": "ybá"}]}]
    assert len(etymology.tidy_steps([bor(e=history), bor(e=other)])) == 2


def test_a_noun_and_a_verb_with_one_history_both_keep_it(tmp_path):
    rows = [{"word": "overdose", "lang_code": "en", "pos": pos, "etymology_templates": [
        {"name": "af", "args": {"1": "en", "2": "over-", "3": f"dose#{pos}"}}]} for pos in ("noun", "verb")]
    src = "".join(json.dumps(r) + "\n" for r in rows)
    etymology.trim(io.StringIO(src), "en", out_dir=tmp_path)
    got = [json.loads(x) for x in (tmp_path / "en" / "en-001.jsonl").read_text(encoding="utf-8").splitlines()]
    assert [r["pos"] for r in got] == ["noun", "verb"] and got[0]["e"] == got[1]["e"]
