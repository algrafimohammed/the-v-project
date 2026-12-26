"""The regular reviews of main and the gate for their fixes (.github/scripts/review_main.py)."""
import importlib.util
from pathlib import Path

import pytest

SCRIPT = Path(__file__).parents[2] / ".github" / "scripts" / "review_main.py"
spec = importlib.util.spec_from_file_location("review_main", SCRIPT)
rm = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rm)


def run(name="check", status="completed", conclusion="success", app="github-actions", title="", summary=""):
    return {"name": name, "status": status, "conclusion": conclusion, "app": {"slug": app}, "output": {"title": title, "summary": summary}}


def rabbit(**kw):
    return run(name="CodeRabbit", app="coderabbitai", **kw)


# --- the copy ---


def test_generated_files_stay_out_of_the_copy():
    out = ["data/ar/words.jsonl", "data/README.md", "web/package-lock.json", "LICENSE", "web/static/favicon.svg"]
    keep = ["web/src/lib/database.ts", "pipeline/words/ai_review.py", ".github/workflows/check.yml", "web/package.json"]
    assert all(rm.LEFT_OUT.search(p) for p in out)
    assert not any(rm.LEFT_OUT.search(p) for p in keep)


def test_a_large_change_goes_in_parts(monkeypatch):
    monkeypatch.setattr(rm, "MAX_FILES", 2)
    have = {"a": ("100644", "1"), "gone": ("100644", "9")}
    want = {"a": ("100644", "2"), "b": ("100644", "3"), "c": ("100644", "4")}
    first, part, left = rm.next_part(have, want)
    assert part == ["a", "b"] and left == 2
    second, part, left = rm.next_part(first, want)
    assert part == ["c", "gone"] and left == 0
    assert second == want
    assert rm.next_part(second, want)[1] == []


def test_one_file_over_the_size_still_goes_alone():
    want = {"a": ("100644", "1"), "b": ("100644", "2")}
    assert rm.next_part({}, want, lambda blob: rm.MAX_BYTES + 1)[1:] == (["a"], 1)


# --- what CodeRabbit's checks say (titles and summaries as it wrote them on pull requests 24, 28 and 30) ---


@pytest.mark.parametrize(
    "runs, state",
    [
        ([], "waiting"),
        ([run()], "waiting"),
        ([rabbit(conclusion="skipped", title="Review skipped: manual review required for this OSS repository")], "waiting"),
        ([rabbit(conclusion="cancelled", title="Review cancelled")], "waiting"),
        ([rabbit(title="Review rate limited")], "waiting"),
        ([rabbit(status="in_progress", conclusion=None)], "running"),
        ([rabbit(title="Finished", summary="Result: Success - Review completed with incomplete coverage")], "reviewed"),
    ],
)
def test_review_state(runs, state):
    assert rm.review_state(runs) == state


@pytest.fixture
def github(monkeypatch):
    """A made-up standing pull request: what is posted and pushed is kept here."""
    seen = {"posted": [], "git": [], "state": "reviewed", "notes": 0}

    def api(path, method="GET", **fields):
        if method == "POST":
            seen["posted"].append(fields["body"])
            return {}
        if path.startswith("commits/"):
            return {"commit": {"committer": {"date": "2026-12-25T00:00:00Z"}}}
        return [{"number": 40, "head": {"sha": "a" * 40}}]

    def git(*args, **_kw):
        seen["git"].append(args)
        return "b" * 40 if args[0] == "rev-parse" else "10"

    monkeypatch.setattr(rm, "api", api)
    monkeypatch.setattr(rm, "git", git)
    monkeypatch.setattr(rm, "pages", lambda path: [{"body": rm.NOTE + " (x)."}] * seen["notes"] if "comments" in path else [])
    monkeypatch.setattr(rm, "review_state", lambda runs: seen["state"])
    monkeypatch.setattr(rm, "tree", lambda ref: {"a": ("100644", "1")})
    monkeypatch.setattr(rm, "code_of", lambda ref: seen["main"])
    monkeypatch.setattr(rm, "commit_copy", lambda *a: "c" * 40)
    monkeypatch.setattr(rm.time, "sleep", lambda s: None)
    seen["main"] = {"a": ("100644", "1")}
    return seen


def test_quiet_without_new_code_or_during_a_review(github):
    assert "No new code" in rm.send(False)
    github["state"] = "running"
    assert "still reviewing" in rm.send(False)
    assert not github["posted"] and not any(a[0] == "push" for a in github["git"])


def test_new_code_is_sent_head_first_and_noted_once(github):
    github["main"] = {"a": ("100644", "2")}
    assert "1 changed file." in rm.send(True).replace("Changed", "changed") and not github["posted"]
    rm.send(False)
    pushes = [a[-1] for a in github["git"] if a[0] == "push"]
    assert pushes == [f"{'c' * 40}:refs/heads/{rm.HEAD}", f"{'a' * 40}:refs/heads/{rm.BASE}"]
    assert len(github["posted"]) == 1 and github["posted"][0].startswith(rm.NOTE)


def test_the_first_run_makes_the_branches_and_a_closed_pull_request_stops_it(github, monkeypatch):
    monkeypatch.setattr(rm, "standing_pull", lambda: None)
    there = [""]
    seen = rm.git
    monkeypatch.setattr(rm, "git", lambda *a, **k: there[0] if a[0] == "ls-remote" else seen(*a, **k))
    github["main"] = {".gitignore": ("100644", "1"), "a": ("100644", "2")}
    assert "Next: a draft pull request" in rm.send(False)
    assert [a[-1].split(":")[1] for a in github["git"] if a[0] == "push"] == [f"refs/heads/{rm.HEAD}"]
    there[0] = "x refs/heads/" + rm.HEAD
    assert "nothing is sent" in rm.send(False)
    assert not github["posted"]


def test_a_missed_review_is_noted_again_but_not_for_ever(github):
    github["state"] = "waiting"
    github["notes"] = rm.MAX_NOTES - 1
    assert "not been reviewed yet" in rm.send(False)
    github["notes"] = rm.MAX_NOTES
    with pytest.raises(SystemExit):
        rm.send(False)


def test_a_review_is_asked_for_only_when_one_is_missing(github):
    assert "reviewed already" in rm.ask() and not github["posted"]
    github["state"] = "waiting"
    rm.ask()
    assert github["posted"][0].startswith(rm.ASK)


# --- the pipeline's code ---

OLD = '''"""Doc."""
import os
import json


def used(a):
    """Old."""
    return json.dumps(a)


def unused(a):
    return a


X = used(1)
'''


def test_comments_docstrings_and_hints_change_nothing():
    new = OLD.replace("def used(a):", "# why\ndef used(a: int) -> str:").replace('"""Old."""', '"""New."""')
    assert rm.same_python(OLD, new)


def test_unused_code_may_go_and_used_code_may_not():
    without = OLD.replace("def unused(a):\n    return a\n\n\n", "").replace("import os\n", "")
    assert rm.same_python(OLD, without, "import os\nos.sep", "mod")
    assert not rm.same_python(OLD, without, "from .mod import unused", "mod")
    assert not rm.same_python(OLD, without, "mod.os.sep", "mod")
    assert not rm.same_python(OLD, OLD.replace("def used(a):", "def usd(a):"))


@pytest.mark.parametrize("change", [("return a", "return a + 1"), ("used(1)", "used(2)"), ("import os", "import os, sys"), ("X = used(1)\n", "")])
def test_any_other_change_is_seen(change):
    assert not rm.same_python(OLD, OLD.replace(*change))


# --- the gate ---


def test_the_repository_is_read_from_the_clone(monkeypatch):
    monkeypatch.delenv("GITHUB_REPOSITORY", raising=False)
    for url in ("https://github.com/someone/words.git\n", "git@github.com:someone/words.git", "https://github.com/someone/words"):
        monkeypatch.setattr(rm, "git", lambda *_a, u=url: u)
        rm.repo.cache_clear()
        assert rm.repo() == "someone/words"
    rm.repo.cache_clear()


def test_pipeline_code_is_known_whatever_its_package_is_called():
    old, new = "x = 1\n", "x = 2\n"
    assert judge([("M", "pipeline/words/publish.py")], old, new)
    assert judge([("M", "pipeline/words/publish.py")], old, "x = 1  # one\n") == []


def judge(changes, old="", new="", lines=10, busy=None):
    return rm.objections(changes, lines, lambda side, _p: old if side == "old" else new, lambda _p: "", busy or {})


def test_site_code_passes_to_the_build_comparison():
    assert judge([("M", "web/src/lib/rings.ts"), ("M", "web/src/lib/components/Board.svelte")]) == []


@pytest.mark.parametrize(
    "path",
    [
        "data/linked/ar/a.jsonl",
        ".github/workflows/check.yml",
        ".github/scripts/review_main.py",
        "web/package.json",
        "web/package-lock.json",
        "web/svelte.config.js",
        "web/static/_headers",
        "web/src/app.html",
        "pipeline/requirements.txt",
        "LICENSE",
        "README.md",
    ],
)
def test_everything_else_is_asked_about(path):
    assert judge([("M", path)])


def test_adding_removing_overlapping_and_large_fixes_are_asked_about():
    assert "adds a file" in judge([("A", "web/src/lib/new.ts")])[0]
    assert "takes away a file" in judge([("D", "web/src/lib/old.ts")])[0]
    assert "pull request 35" in judge([("M", "web/src/lib/a.ts")], busy={"web/src/lib/a.ts": 35})[0]
    assert judge([("M", "web/src/lib/a.ts")], lines=rm.MAX_FIX_LINES + 1)
    assert judge([])


def test_tests_may_grow_but_not_shrink():
    old = "test('a', () => { expect(1).toBe(1); });\ntest('b', () => { expect(2).toBe(2); });\n"
    path = [("M", "web/tests/a11y.spec.ts")]
    assert judge(path, old, old + "test('c', () => { expect(3).toBe(3); });\n") == []
    assert judge(path, old, old.splitlines()[0])
    assert judge(path, old, old.replace("expect(2).toBe(2);", ""))
    assert judge(path, old, old.replace("test('b'", "test.skip('b'") + "test('c', () => { expect(3).toBe(3); });\n")


SITE_TEST = """import { expect, test } from 'vitest';
const near = (a: number) => expect(a).toBeCloseTo(1);
test('first', async () => {
	await expect
		.poll(() => page.locator('.x').count())
		.toBe(2);
	expect(f({ a: [1, 2] })).toEqual({ b: 3 });
});
it.each([1, 2])('second %s', (n) => expect(n).toBeGreaterThan(0));
"""


@pytest.mark.parametrize(
    "change",
    [
        (".toBe(2)", ".toBe(3)"),
        ("expect(f({ a: [1, 2] })).toEqual({ b: 3 });", "expect(true).toBe(true);"),
        ("toBeGreaterThan(0)", "toBeGreaterThan(-9)"),
        ("toBeCloseTo(1)", "toBeCloseTo(1, 0)"),
        ("'first'", "'renamed'"),
    ],
)
def test_a_check_moved_or_softened_in_a_site_test_is_asked_about(change):
    path = [("M", "web/src/lib/rings.test.ts")]
    assert judge(path, SITE_TEST, SITE_TEST.replace(*change) + "test('extra', () => { expect(1).toBe(1); expect(2).toBe(2); });\n")
    assert judge(path, SITE_TEST, SITE_TEST.replace("\t", "    ").replace("async () => {", "async () => {\n\texpect(9).toBe(9);")) == []


def test_a_check_moved_or_softened_in_a_pipeline_test_is_asked_about():
    path = [("M", "pipeline/tests/test_words.py")]
    old = "def helper(x):\n    assert x\n\n\ndef test_a():\n    assert f(1) == 2\n    with pytest.raises(ValueError):\n        f(0)\n\n\ndef test_b():\n    assert f(2) == 3\n"
    assert judge(path, old, old + "\n\ndef test_c():\n    assert f(3) == 4\n") == []
    assert judge(path, old, old.replace("    assert f(1) == 2  # why\n", "    assert f(1) == 2\n")) == []
    for was, now in [("assert f(1) == 2", "f(1)"), ("assert f(2) == 3", "assert True"), ("ValueError", "Exception"), ("    assert x", "    assert True"), ("test_b", "test_d")]:
        assert judge(path, old, old.replace(was, now) + "\n\ndef test_c():\n    assert 1\n    assert 2\n")


TRICKY_SITE_TEST = """test('a', () => {
	const list = rows.filter((r) => r / 2 > 1); // it's
	if (list.length) expect(list[0]).toBe('a b');
	expect(')').toBe(close(`${list.map((x) => `<${x}>`).join(' ')} )`));
	expect(name).toMatch(/[)'/]+ x/);
	expect(last).toBe(1);
});
"""


@pytest.mark.parametrize(
    "change",
    [
        ("'a b'", "'ab'"),
        ("join(' ')", "join('')"),
        ("+ x/", "+x/"),
        ("toBe(close(", "toBe(open("),
        ("(list.length)", "(false)"),
        ("	expect(last)", "	return;\n	expect(last)"),
        ("	expect(last)", "	if (list) expect(last)"),
        ("	expect(last)", "	list && expect(last)"),
        ("	expect(last).toBe(1);", "	const later = () => { expect(last).toBe(1); };"),
        ("	expect(last)", "	// expect(last)"),
    ],
)
def test_a_site_test_that_checks_less_is_asked_about(change):
    path = [("M", "web/src/lib/rings.test.ts")]
    assert change[0] in TRICKY_SITE_TEST
    assert judge(path, TRICKY_SITE_TEST, TRICKY_SITE_TEST.replace(*change))
    assert judge(path, TRICKY_SITE_TEST, TRICKY_SITE_TEST.replace("; // it's", ";").replace("expect(last)", "expect(\n  last\n)")) == []


@pytest.mark.parametrize(
    "change",
    [
        ("    x = f(1)\n", "    return\n    x = f(1)\n"),
        ("    x = f(1)\n", "    x = f(1)\n    if not x:\n        return\n"),
        ("    assert x == 'a b'\n", "    if x:\n        assert x == 'a b'\n"),
        ("    assert x == 'a b'\n", "    try:\n        assert x == 'a b'\n    except AssertionError:\n        pass\n"),
        ("    assert x == 'a b'\n", "    with suppress(AssertionError):\n        assert x == 'a b'\n"),
        ("    assert x == 'a b'\n", "    def later():\n        assert x == 'a b'\n"),
        ("    for y in x:\n", "    for y in []:\n"),
        ("[1, 2]", "[]"),
        ("\n\ndef test_b", "\n\ndef test_a():\n    pass\n\n\ndef test_b"),
    ],
)
def test_a_pipeline_test_that_checks_less_is_asked_about(change):
    path = [("M", "pipeline/tests/test_words.py")]
    old = "@pytest.mark.parametrize('n', [1, 2])\ndef test_a(n):\n    x = f(1)\n    assert x == 'a b'\n    for y in x:\n        assert y\n\n\ndef test_b():\n    assert 1\n"
    assert change[0] in old
    assert judge(path, old, old.replace(*change))
    assert judge(path, old, old.replace("    x = f(1)\n", "    x = f(1)\n    assert x\n")) == []


def test_every_check_of_the_real_test_files_is_read():
    root = Path(rm.__file__).resolve().parents[2]
    files = [p for p in [*root.glob("web/src/**/*.test.ts"), *root.glob("web/tests/**/*.ts")]]
    for p in files:
        text = p.read_text(encoding="utf-8")
        code = rm.code_only(text)
        assert len(code) == len(text) and code.count("(") == code.count(")") and code.count("{") == code.count("}"), p.name
        kept = "".join(said for steps in rm.script_checks(text).values() for (_, said), check in steps if check)
        assert len(rm.EXPECT.findall(kept)) == len(rm.EXPECT.findall(code)) > 0, p.name
        assert rm.weaker_tests(text, text, False) is None
        assert rm.weaker_tests(text, text.replace("\t", "  "), False) is None, p.name


def test_another_fix_to_the_same_file_counts_as_an_open_pull_request(monkeypatch):
    pulls = [{"number": 1, "head": {"ref": rm.HEAD}}, {"number": 7, "head": {"ref": "claude/review-fix-1"}}, {"number": 8, "head": {"ref": "claude/review-fix-2"}}]
    monkeypatch.setattr(rm, "pages", lambda path: pulls if path.startswith("pulls?") else [{"filename": "web/src/lib/a.ts"}])
    assert rm.files_in_open_pulls(8) == {"web/src/lib/a.ts": 7}


def test_the_rules_come_from_main_and_the_fix_can_write_nothing():
    text = (Path(rm.__file__).resolve().parents[1] / "workflows" / "review-fix.yml").read_text(encoding="utf-8")
    setup, jobs = text.split("\njobs:\n")
    # What GitHub starts from main's own copy of the file; the third such trigger is blocked in public repositories.
    assert "  workflow_run:\n    workflows: [check]" in setup and "  pull_request" not in setup.split("\non:\n")[1]
    assert "secrets." not in jobs and "cache:" not in jobs and jobs.count("ref: main") == 3
    runs_the_fix = jobs.split("  build:\n")[1].split("  same-site:\n")[0]
    assert runs_the_fix.count("persist-credentials: false") == 2 and "write" not in runs_the_fix and "GH_TOKEN" not in runs_the_fix
    # A branch's name is somebody's text: it goes in as a variable, never into a command.
    assert not any("${{ inputs" in line or "head_branch }}" in line for line in jobs.splitlines() if "run:" in line)


def test_a_fix_is_found_by_its_branch(monkeypatch):
    monkeypatch.setattr(rm, "repo", lambda: "me/app")
    monkeypatch.setattr(rm, "git", lambda *a, **_k: "start\n" if a[0] == "merge-base" else "")

    def pull(**kw):
        return {"number": 7, "draft": False, "base": {"ref": "main"}, "head": {"ref": "claude/review-fix-1", "sha": "new", "repo": {"full_name": "me/app"}}, **kw}

    def found(*pulls, branch="claude/review-fix-1", sha="new"):
        monkeypatch.setattr(rm, "pages", lambda _path: list(pulls))
        return rm.find(branch, sha)

    assert found(pull()) == found(pull(), sha="") == {"pull": "7", "sha": "new", "base": "start"}
    theirs = pull(head={"ref": "claude/review-fix-1", "sha": "new", "repo": {"full_name": "you/app"}})
    for pulls, kw in [((), {}), ((pull(draft=True),), {}), ((pull(base={"ref": "other"}),), {}), ((theirs,), {}), ((pull(),), {"sha": "old"}), ((pull(),), {"branch": "claude/other"})]:
        with pytest.raises(SystemExit):
            found(*pulls, **kw)


# --- merging ---


@pytest.mark.parametrize(("onto", "files", "fine"), [("main1", "", True), ("main2", "data/ai/meta.json\n", True), ("main2", "web/src/a.ts\n", False)])
def test_a_merge_onto_another_main_is_reported(monkeypatch, onto, files, fine):
    good = {"state": "open", "draft": False, "head": {"sha": "fix"}, "base": {"ref": "main"}}
    monkeypatch.setattr(rm, "pages", lambda _path: [run()])
    monkeypatch.setattr(rm, "api", lambda path, *_a, **_k: {"sha": "made"} if path.endswith("/merge") else {"parents": [{"sha": onto}]} if "commits/" in path else good)
    monkeypatch.setattr(rm, "git", lambda *a, **_k: {"merge-base": "start\n", "rev-parse": "main1\n"}.get(a[0], files if "main1" in a else ""))
    if fine:
        assert rm.merge(7, "fix", 1) == "Merged pull request 7."
    else:
        with pytest.raises(SystemExit, match="same moment"):
            rm.merge(7, "fix", 1)


def test_a_fix_merges_only_when_every_check_passed():
    mine = {"gate", "same-site", "merge"}
    own = run(name="merge", status="in_progress", conclusion=None)
    assert rm.verdict([own], mine)[0] == "wait"  # the main check hasn't started yet
    assert rm.verdict([own, run(status="in_progress", conclusion=None)], mine)[0] == "wait"
    assert rm.verdict([own, run(), run(status="queued", conclusion=None)], mine)[0] == "wait"
    assert rm.verdict([own, run(), run(name="CodeQL", conclusion="failure")], mine)[0] == "stop"
    assert rm.verdict([own, run(), run(conclusion="cancelled")], mine)[0] == "stop"
    assert rm.verdict([own, run(), rabbit(conclusion="skipped")], mine)[0] == "go"
