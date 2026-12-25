"""Models working side by side: a slow or stopped one holds up no other, and nothing is lost or done twice."""
import json
import threading
import time

import pytest

from wordpipe import ai_models, ai_review, ai_translate
from wordpipe.ai_models import Mock, QuotaExhausted, ReviewError, side_by_side

from test_ai_review import linked  # noqa: F401  (a fixture)
from test_ai_translate import _unit


def _rows(path):
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines()]


def _named(model, slot="workers", **kw):
    m = Mock(slot, **kw)
    m.model = m.answered = model
    return m


def _go(members, batches, **kw):
    todo, saved, failed = list(batches), [], []
    stopped, left = side_by_side(members, lambda r: todo.pop(0) if todo else None, lambda r, b, got: saved.append((r, b)),
                                 failed=lambda r, b, e: failed.append((r, b)), **kw)
    return saved, failed, stopped, left, todo


def test_a_slow_model_holds_up_no_other():
    def slow(b):
        time.sleep(0.5)
        return b
    saved, _, stopped, left, _ = _go([("slow", slow), ("quick", lambda b: time.sleep(0.01) or b)], [[n] for n in range(12)])
    assert sorted(b[0] for _, b in saved) == list(range(12)) and not stopped and not left
    assert sum(1 for r, _ in saved if r == "slow") == 1


def test_a_failed_batch_goes_to_another_model_once_each():
    def bad(b):
        raise ReviewError("no")
    saved, failed, _, left, _ = _go([("bad", bad), ("good", lambda b: time.sleep(0.05) or b)], [[1], [2], [3]])
    assert sorted(b[0] for _, b in saved) == [1, 2, 3] and not left
    assert {r for r, _ in failed} == {"bad"}
    saved, failed, _, left, _ = _go([("a", bad), ("b", bad)], [[1]])
    assert not saved and len(failed) == 2 and left == [[1]]          # nobody could: it waits for the next run


def test_a_model_out_of_quota_leaves_its_batch_to_the_others():
    def out(b):
        raise QuotaExhausted("daily limit")
    saved, _, stopped, left, _ = _go([("out", out), ("good", lambda b: time.sleep(0.05) or b)], [[1], [2]])
    assert sorted(b[0] for _, b in saved) == [1, 2] and stopped == {0: "daily limit"} and not left
    _, _, stopped, left, todo = _go([("out", out)], [[1], [2]])
    assert left == [[1]] and todo == [[2]]


def test_a_batch_only_goes_to_a_model_with_the_same_job():
    def bad(b):
        raise ReviewError("no")
    saved, _, _, left, _ = _go([("g", bad), ("w", lambda b: b)], [], job=lambda r: r)
    todo = {"g": [[1]], "w": [[2]]}
    saved = []
    _, left = side_by_side([("g", bad), ("w", lambda b: b)], lambda r: todo[r].pop() if todo[r] else None,
                           lambda r, b, got: saved.append((r, b)), job=lambda r: r)
    assert saved == [("w", [2])] and left == [[1]]


def test_a_bug_is_not_hidden():
    with pytest.raises(KeyError):
        _go([("x", lambda b: {}["y"]), ("z", lambda b: b)], [[1]])


def test_only_one_saves_at_a_time():
    at_once, most, lock = [0], [0], threading.Lock()

    def save(r, b, got):
        with lock:
            at_once[0] += 1
            most[0] = max(most[0], at_once[0])
        time.sleep(0.002)
        with lock:
            at_once[0] -= 1
    todo = [[n] for n in range(30)]
    side_by_side([(n, lambda b: b) for n in range(5)], lambda r: todo.pop() if todo else None, save)
    assert most[0] == 1


def test_translators_share_the_words_and_sign_their_own(tmp_path):
    units = [_unit(f"gloss number {n}") for n in range(60)]
    a, b = _named("gemini-one", "gemini"), _named("gemini-two", "gemini")
    res = ai_translate.run_team(units, [(a, ai_translate.STRONG, 0), (b, ai_translate.LIGHT, 0)], out_dir=tmp_path, batch=5, log=lambda s: None)
    assert res.waiting == 0 and sum(res.per_model.values()) == res.translated
    rows = [r for f in tmp_path.rglob("*.jsonl") for r in _rows(f) if "gloss" in r]
    assert len(rows) == res.translated and len({(r["key"], r["lang"]) for r in rows}) == len(rows)
    asked = [it["text"] for m in (a, b) for req in m.seen_translations for it in req]
    assert len(asked) == len(set(asked)) == 60                         # no gloss was asked twice


def test_the_second_light_model_has_its_own_name_and_can_be_switched_off():
    m = ai_models.second_translator_from_env({"GEMINI_API_KEY": "k"})
    assert m.model == "gemini-3.1-flash-lite" and ai_models.second_translator_from_env({}) is None
    assert ai_models.second_translator_from_env({"GEMINI_API_KEY": "k", "GEMINI_TRANSLATE_LIGHT": "none"}) is None


def test_arabic_with_every_vowel_marked_is_made_plain():
    full, plain = "عُضْوٌ فِي قَبِيلَةٍ", "عضو في قبيلة"
    assert ai_translate.plain_arabic(full, "a member of a clan") == plain
    assert ai_translate.plain_arabic(full, "form of عُضْو") == full                     # the source marks vowels itself
    assert ai_translate.plain_arabic("عِلم أو معرفة", "knowledge") == "عِلم أو معرفة"      # one mark tells two words apart
    assert ai_translate.plain_arabic("خطرًا، شدّة", "x") == "خطرًا، شدّة"


def test_numbers_the_gloss_does_not_have_are_left_out():
    assert ai_translate.check("ar", "1. جمال؛ 2. شخص جميل؛ 3. الحبيب", "beauty; beautiful person; the beloved") == "جمال؛ شخص جميل؛ الحبيب"
    assert ai_translate.check("it", "1. possedere", "1. to possess") == "1. possedere"
    assert ai_translate.check("it", "il decennio degli anni 1980", "the decade of the 1980s") == "il decennio degli anni 1980"


def test_no_gemma_checks_a_gemma():
    gemma, other = _named("@cf/google/gemma-4-26b-a4b-it"), _named("groq/other")
    assert not ai_models.may_check(gemma, ["gemma-4-31b-it"]) and ai_models.may_check(other, ["gemma-4-31b-it"])
    assert ai_models.may_check(gemma, ["gemini-flash-lite-latest"])
    assert not ai_models.may_check(other, ["groq/other"])


def test_gemini_proposes_while_the_checkers_are_slow(linked, tmp_path):  # noqa: F811
    """On Dec 24 a run of five hours asked Gemini nothing, because the checkers always had 20 or more waiting."""
    g, w1, w2 = Mock("gemini"), _named("w1"), _named("w2")
    pool = ai_models.SecondCheck([w1, w2], rotate=True)
    pool.parallel = True
    one = ai_review.run(["ar", "it"], g, pool, out_dir=tmp_path / "p", linked_dir=linked, log=lambda s: None)
    two = ai_review.run(["ar", "it"], Mock("gemini"), Mock("workers"), out_dir=tmp_path / "s", linked_dir=linked, log=lambda s: None)
    assert one.counts == two.counts and one.waiting == two.waiting and sorted(one.asked_keys) == sorted(two.asked_keys)

    def votes(d):
        return {(p.parent.name, r["key"]) for p in d.rglob("*.jsonl") for r in _rows(p) if "key" in r}
    assert votes(tmp_path / "p") == votes(tmp_path / "s") != set()
    asked = [i.key for m in (w1, w2) for b in m.seen for i in b]
    assert len(asked) == len(set(asked))


def test_translation_checkers_work_side_by_side(tmp_path):
    units = [_unit(f"gloss number {n}") for n in range(30)]
    ai_translate.run_team(units, [(_named("gemini-one", "gemini"), ai_translate.LIGHT, 0)], out_dir=tmp_path, log=lambda s: None)
    one, two = _named("groq/one"), _named("openrouter/two")
    pool = ai_models.SecondCheck([ai_models.Capped(one, 2), two], rotate=True)
    pool.parallel = True
    res = ai_translate.check_run(units, pool, out_dir=tmp_path, batch=3, log=lambda s: None)
    assert res.waiting == 0 and res.checked == sum(len(u.targets) for u in units) and one.usage.requests == 2


def test_every_setup_signs_with_a_name_the_data_check_accepts():
    """"2-strong" was refused on Dec 25, which failed the checks of every branch with the new data."""
    import re
    from wordpipe import schema
    kinds = [v for v in vars(schema).values() if isinstance(v, dict) and "instructions" in (v.get("properties") or {})]
    assert kinds
    for kind in kinds:
        for setup in (ai_translate.LIGHT, ai_translate.SECOND, ai_translate.STRONG):
            assert re.search(kind["properties"]["instructions"]["pattern"], setup.name)


def test_a_finished_model_takes_no_failed_batch_either():
    def bad(b):
        raise ReviewError("no")
    out_of_time = lambda r: r == "late"
    saved, failed, _, left, _ = _go([("bad", bad), ("late", lambda b: b)], [], finished=out_of_time)
    assert not saved and not left
    todo = [[1]]
    saved = []
    _, left = side_by_side([("bad", bad), ("late", lambda b: b)], lambda r: todo.pop() if r == "bad" and todo else None,
                           lambda r, b, got: saved.append(b), finished=out_of_time)
    assert left == [[1]] and not saved


def test_a_repair_does_not_replace_a_newer_translation(tmp_path):
    u = _unit(targets=("it",))
    ai_translate.run_team([u], [(_named("first", "gemini"), ai_translate.LIGHT, 0)], out_dir=tmp_path, log=lambda s: None)
    before = ai_translate.latest_translations(tmp_path)[u.key, "it"]

    class Mender(Mock):
        def _ask(self, text, system="", schema=None):
            # While this one checks, the translator saves a better text.
            ai_translate._append(tmp_path, "en", [{**before, "gloss": "organo della vista nuovo"}])
            return {"checks": [{"item": "c1", "lang": "it", "ok": False, "missing": "a part", "reason": "incomplete", "fixed": "organo della vista riparato"}]}
    m = Mender("workers")
    m.model = m.answered = "openai/gpt-oss-120b"
    res = ai_translate.CheckResult()
    ai_translate._check_round([u], m, res, out_dir=tmp_path, batch=5, limit=0, minutes=0, repaired=False, repair=True, log=lambda s: None)
    assert res.not_acceptable == 1 and res.repaired == 0
    assert ai_translate.latest_translations(tmp_path)[u.key, "it"]["gloss"] == "organo della vista nuovo"
