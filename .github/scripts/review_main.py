"""Regular CodeRabbit reviews of main, and the gate its small fixes go through (see .github/REVIEWS.md).

CodeRabbit only reviews pull requests, so one standing draft pull request carries main's code to it:

- `coderabbit/main` holds a copy of main's code, without the word data and other generated files.
- `coderabbit/reviewed` holds the copy it has already reviewed, so the pull request shows only what is new.

Nothing here is ever merged into main. Commands:

  send      bring the copy up to date when main has new code, and leave a note that it is ready
  ask       ask CodeRabbit to review the copy, from the owner's account: it doesn't answer GitHub's own bot
  find      the open pull request of a fix's branch, and the main it started from
  gate      check a fix: only files and changes that cannot change the site or the word data
  merge     wait for a fix's checks and merge it when every one of them passed
"""

from __future__ import annotations

import argparse
import ast
import functools
import json
import os
import re
import subprocess
import sys
import time
from collections import Counter
from pathlib import Path

HEAD = "coderabbit/main"
BASE = "coderabbit/reviewed"
ASK = "@coderabbitai review"
NOTE = "New code from main is ready for its review"
CODERABBIT = "coderabbitai"

# One review takes at most 100 files on the free plan. Fewer files get a closer look.
MAX_FILES = 70
MAX_BYTES = 900_000
MAX_NOTES = 4

LEFT_OUT = re.compile(
    r"^data/|^LICENSE$|(^|/)package-lock\.json$|\.(png|jpe?g|gif|svg|ico|woff2?|ttf|wasm|sqlite|db)$", re.I
)

# What a fix may touch without being asked about. Everything else waits for the owner.
SITE_CODE = re.compile(r"^web/src/.+\.(ts|js|svelte|css)$")
SITE_TESTS = re.compile(r"^web/tests/.+\.ts$|^web/src/.+\.test\.ts$")
PIPELINE = re.compile(r"^pipeline/(?!tests/)[^/]+/.+\.py$")
PIPELINE_TESTS = re.compile(r"^pipeline/tests/.+\.py$")
MAX_FIX_FILES = 30
MAX_FIX_LINES = 500


def git(*args: str, stdin: str | None = None, cwd: str | None = None) -> str:
    done = subprocess.run(["git", *args], input=stdin, capture_output=True, text=True, cwd=cwd)
    if done.returncode:
        raise RuntimeError(f"git {' '.join(args[:3])}: {done.stderr.strip()[-600:]}")
    return done.stdout


@functools.cache
def repo() -> str:
    """owner/name: from GitHub Actions, or from where this copy was cloned from."""
    named = os.environ.get("GITHUB_REPOSITORY")
    return named or re.sub(r"\.git$", "", "/".join(re.split(r"[/:]", git("remote", "get-url", "origin").strip())[-2:]))


def api(path: str, method: str = "GET", **fields):
    cmd = ["gh", "api", f"repos/{repo()}/{path}", "-X", method]
    if fields:
        cmd += ["--input", "-"]
    done = subprocess.run(cmd, input=json.dumps(fields) if fields else None, capture_output=True, text=True)
    if done.returncode:
        raise RuntimeError(f"{method} {path}: {(done.stderr or done.stdout).strip()[-600:]}")
    return json.loads(done.stdout) if done.stdout.strip() else None


def pages(path: str) -> list:
    out: list = []
    join = "&" if "?" in path else "?"
    for page in range(1, 31):
        got = api(f"{path}{join}per_page=100&page={page}")
        got = got.get("check_runs", []) if isinstance(got, dict) else got
        out += got
        if len(got) < 100:
            return out
    raise RuntimeError(f"{path}: more than 30 pages")


# --- the copy of main's code ---------------------------------------------------------------------------


def tree(ref: str) -> dict[str, tuple[str, str]]:
    """path -> (mode, blob) of every file of a commit."""
    out = {}
    for row in git("ls-tree", "-r", "-z", ref).split("\0"):
        if row:
            meta, path = row.split("\t", 1)
            mode, kind, blob = meta.split()
            if kind == "blob":
                out[path] = (mode, blob)
    return out


def code_of(ref: str) -> dict[str, tuple[str, str]]:
    return {p: v for p, v in tree(ref).items() if not LEFT_OUT.search(p)}


def next_part(have: dict, want: dict, size=lambda blob: 0) -> tuple[dict, list[str], int]:
    """The copy after its next part: at most MAX_FILES changed files, in path order, so a folder stays together.

    Returns the new copy, the files that changed in it, and how many are left for the next time."""
    changed = sorted(p for p in have.keys() | want.keys() if have.get(p) != want.get(p))
    part: list[str] = []
    total = 0
    for path in changed:
        weight = size(want[path][1]) if path in want else 0
        if part and (len(part) >= MAX_FILES or total + weight > MAX_BYTES):
            break
        part.append(path)
        total += weight
    new = dict(have)
    for path in part:
        if path in want:
            new[path] = want[path]
        else:
            del new[path]
    return new, part, len(changed) - len(part)


def commit_copy(files: dict, parent: str | None, message: str) -> str:
    index = Path(git("rev-parse", "--absolute-git-dir").strip()) / "review-main-index"
    index.unlink(missing_ok=True)
    env = {**os.environ, "GIT_INDEX_FILE": str(index)}
    who = {"NAME": "github-actions[bot]", "EMAIL": "41898282+github-actions[bot]@users.noreply.github.com"}
    for role in ("AUTHOR", "COMMITTER"):
        env |= {f"GIT_{role}_{k}": v for k, v in who.items()}

    def run(*args: str, stdin: str | None = None) -> str:
        return subprocess.run(["git", *args], input=stdin, capture_output=True, text=True, env=env, check=True).stdout

    run("update-index", "-z", "--add", "--index-info", stdin="".join(f"{m} {b}\t{p}\0" for p, (m, b) in files.items()))
    made = run("write-tree").strip()
    commit = run("commit-tree", made, *(["-p", parent] if parent else []), "-F", "-", stdin=message).strip()
    index.unlink(missing_ok=True)
    return commit


# --- CodeRabbit ----------------------------------------------------------------------------------------


def review_state(runs: list[dict]) -> str:
    """What CodeRabbit's checks on a commit say: "reviewed", "running", or "waiting" (never asked, refused, stopped)."""
    state = "waiting"
    for run in runs:
        if (run.get("app") or {}).get("slug") != CODERABBIT:
            continue
        out = run.get("output") or {}
        text = f"{out.get('title') or ''} {out.get('summary') or ''}".lower()
        if run["status"] != "completed":
            state = "running"
        elif run["conclusion"] in ("success", "neutral", "failure") and "review completed" in text:
            return "reviewed"
    return state


def standing_pull() -> dict | None:
    owner = repo().split("/")[0]
    found = api(f"pulls?state=open&head={owner}:{HEAD}&base={BASE}")
    return found[0] if found else None


def copy_main(have: dict, parent: str) -> tuple[str, str] | None:
    """The commit with the next part of main's code on top of `parent`, and what is in it; None with nothing new."""
    new, part, left = next_part(have, code_of("origin/main"), lambda blob: int(git("cat-file", "-s", blob)))
    if not part:
        return None
    what = f"{len(part)} changed file{'s' * (len(part) != 1)}" + (f", {left} more in the next part" if left else "")
    main = git("rev-parse", "origin/main").strip()
    # [skip ci]: this copy has no word data, so the repository's own checks can't run on it.
    return commit_copy(new, parent, f"Main's code at {main[:7]}: {what} [skip ci]\n\nMain-Commit: {main}\n"), what


def start(dry: bool) -> str:
    """The first time: both branches. Opening the pull request between them is left to the owner's account."""
    if git("ls-remote", "origin", f"refs/heads/{HEAD}").strip():
        return f"No standing pull request is open ({HEAD} into {BASE}), so nothing is sent."
    if dry:
        return "Would make the two branches."
    git("fetch", "-q", "origin", "main")
    first = {p: v for p, v in code_of("origin/main").items() if p in (".gitattributes", ".gitignore")}
    base = commit_copy(first, None, "Start of the reviews: nothing reviewed yet [skip ci]\n")
    head, what = copy_main(first, base)
    git("push", "-q", "origin", f"{base}:refs/heads/{BASE}", f"{head}:refs/heads/{HEAD}")
    return f"Made {BASE} and {HEAD} ({what}). Next: a draft pull request between them."


def last_copy() -> tuple[dict, str, str]:
    """The standing pull request, its last commit, and whether CodeRabbit has reviewed that."""
    pull = standing_pull()
    if not pull:
        raise SystemExit(f"The standing pull request ({HEAD} into {BASE}) is not open.")
    head = pull["head"]["sha"]
    return pull, head, review_state(pages(f"commits/{head}/check-runs"))


def send(dry: bool) -> str:
    if not standing_pull():
        return start(dry)
    pull, head, state = last_copy()
    if state == "running":
        return "CodeRabbit is still reviewing the last part."
    if state == "waiting":  # the note was missed, or CodeRabbit had no free review left
        since = api(f"commits/{head}")["commit"]["committer"]["date"]
        notes = sum((c["body"] or "").startswith(NOTE) for c in pages(f"issues/{pull['number']}/comments?since={since}"))
        if notes >= MAX_NOTES:
            raise SystemExit(f"{head[:7]} has waited through {notes} notes without a review.")
        return leave_note(pull, head, "It has not been reviewed yet.", dry)
    git("fetch", "-q", "origin", "main", head)
    made = copy_main(tree(head), head)
    if not made:
        return "No new code on main since the last review."
    commit, what = made
    if not dry:
        # The head first: a pull request whose head is already in its base counts as merged.
        git("push", "-q", "origin", f"{commit}:refs/heads/{HEAD}")
        git("push", "-q", "origin", f"{head}:refs/heads/{BASE}")
        time.sleep(45)  # CodeRabbit first takes note of the new commit
    return leave_note(pull, commit, f"{what[0].upper()}{what[1:]}.", dry)


def leave_note(pull: dict, head: str, what: str, dry: bool) -> str:
    text = f"{NOTE} ({head[:7]}). {what}"
    if not dry:
        api(f"issues/{pull['number']}/comments", "POST", body=text)
    return ("Would leave this note: " if dry else "Left this note: ") + text


def ask() -> str:
    pull, head, state = last_copy()
    if state != "waiting":
        return f"Not asked: {head[:7]} is {'being reviewed' if state == 'running' else 'reviewed already'}."
    footer = "\n\n---\n_Generated by [Claude Code](https://claude.ai/code)_"
    api(f"issues/{pull['number']}/comments", "POST", body=ASK + footer)
    return f"Asked CodeRabbit to review {head[:7]}."


# --- the gate for fixes --------------------------------------------------------------------------------


def same_python(before: str, after: str, elsewhere: str = "", module: str = "") -> bool:
    """True when two versions of a module do the same: only comments, docstrings, type hints and layout differ,
    or a top-level function, class or import went that nothing names any more (`elsewhere`: the other modules)."""

    class Strip(ast.NodeTransformer):
        def _body(self, node):
            self.generic_visit(node)
            if node.body and isinstance(node.body[0], ast.Expr) and isinstance(getattr(node.body[0], "value", None), ast.Constant):
                if isinstance(node.body[0].value.value, str):
                    node.body = node.body[1:] or [ast.Pass()]
            return node

        def _function(self, node):
            node.returns = None
            return self._body(node)

        visit_Module = visit_ClassDef = _body
        visit_FunctionDef = visit_AsyncFunctionDef = _function

        def visit_arg(self, node):
            node.annotation = None
            return node

    def parts(text: str) -> list:
        # Hints on class fields stay: dataclasses read them.
        return Strip().visit(ast.parse(text)).body

    old, new = parts(before), parts(after)
    left = [ast.dump(n) for n in new]
    for node in old:
        if left and ast.dump(node) == left[0]:
            left.pop(0)
            continue
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            if node.decorator_list:
                return False
            names, where = [node.name], after + "\n" + elsewhere
        elif isinstance(node, (ast.Import, ast.ImportFrom)) and getattr(node, "module", "") != "__future__":
            names = [(a.asname or a.name).split(".")[0] for a in node.names]
            # Other modules import the same names for themselves: only taking it from this one counts.
            taken = rf"\b{re.escape(module)}\.(\w+)|\b{re.escape(module)} import ([^\n]*)"
            where = after + "\n" + "\n".join(" ".join(m) for m in re.findall(taken, elsewhere))
        else:
            return False
        if any(re.search(rf"\b{re.escape(n)}\b", where) for n in names):
            return False
    return not left


TEST_CASE = re.compile(r"^\s*(?:async\s+)?def test_|\b(?:test|it)(?:\.each\([^\n]*\))?\(", re.M)
TEST_NAME = re.compile(r"""^[ \t]*(?:test|it)(?:\.\w+(?:\([^\n]*?\))?)?\(\s*(?:'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`|([^\s,]+))""", re.M)
EXPECT = re.compile(r"\bexpect\w*(?:\s*\.\w+)*\s*\(")
TURNED_OFF = re.compile(r"\.(?:skip|only|fixme|todo|fails)\b|\bx(?:it|test|fail)\b|pytest\.(?:mark\.)?(?:skip|xfail)")
# What decides whether the lines after it, or inside it, run at all.
FLOW = re.compile(r"(?<![.\w$])(?:if|else|for|while|do|switch|case|return|throw|try|catch|finally|break|continue)\b(?!\s*:)|&&|\|\||\?\?|\?(?![.?:])")

# One thing a test does, in order: how deep it stands and what stands there, and whether it is a check.
Step = tuple[tuple, bool]


def python_checks(text: str) -> dict[str, list[Step]]:
    """Every function of a test file, with its asserts, pytest.raises and the like word for word, what they stand
    inside, and whatever can end or skip a part of it."""
    out: dict[str, list[Step]] = {}

    def walk(node, where: str, inside: tuple) -> None:
        for field, value in ast.iter_fields(node):
            for child in value if isinstance(value, list) else [value]:
                if not isinstance(child, ast.AST):
                    continue
                name, around = where, inside
                steps = out.setdefault(where, [])
                if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
                    name, around = f"{where}.{child.name}", ()
                    # A second one of the same name would replace the first, and a decorator can leave cases out.
                    out.setdefault(name, []).append((("def", *map(ast.dump, child.decorator_list)), False))
                elif isinstance(child, ast.Assert):
                    steps.append(((*inside, ast.dump(child.test)), True))
                elif isinstance(child, (ast.With, ast.AsyncWith)):
                    head = [ast.dump(i.context_expr) for i in child.items]
                    steps += [((*inside, h), True) for h in head]
                    around = (*inside, "with", *head)
                elif isinstance(child, (ast.If, ast.While)):
                    around = (*inside, type(child).__name__, ast.dump(child.test))
                    steps.append((around, False))
                elif isinstance(child, (ast.For, ast.AsyncFor)):
                    around = (*inside, "for", ast.dump(child.target), ast.dump(child.iter))
                    steps.append((around, False))
                elif isinstance(child, (ast.Return, ast.Raise, ast.Break, ast.Continue)):
                    steps.append(((*inside, ast.dump(child)), False))
                elif isinstance(child, (ast.Try, ast.ExceptHandler, ast.Match, ast.match_case)):
                    said = [ast.dump(x) for x in (getattr(child, k, None) for k in ("type", "subject", "pattern", "guard")) if x]
                    around = (*inside, type(child).__name__, *said)
                    steps.append((around, False))
                elif around and field in ("orelse", "finalbody"):
                    around = (*inside, field)
                walk(child, name, around)

    walk(ast.parse(text), "", ())
    return out


HIDDEN = "\x01"


def code_only(text: str) -> str:
    """TypeScript with every letter inside its strings and patterns hidden and its comments blank, place for place,
    so a bracket or a word in them isn't taken for code."""
    out, i, n = list(text), 0, len(text)
    open_: list[int] = []        # for each template string we are in the code of: how many { of that code are open
    last = ""                    # the last code before here, to tell a pattern from a division

    def hide(a: int, b: int, with_: str = HIDDEN) -> None:
        for k in range(a, min(b, n)):
            if out[k] != "\n" or with_ == HIDDEN:
                out[k] = with_

    def template(k: int) -> int:
        """From inside a template string to its end, or to the code in it."""
        while k < n and text[k] != "`":
            if text.startswith("${", k):
                open_.append(0)
                return k + 2
            step = 2 if text[k] == "\\" else 1
            hide(k, k + step)
            k += step
        return k + 1

    while i < n:
        c = text[i]
        if c.isspace():
            i += 1
            continue
        if text.startswith("//", i) or text.startswith("/*", i):
            end = text.find("\n", i) if text[i + 1] == "/" else text.find("*/", i) + 2
            end = n if end < i + 2 else end
            hide(i, end, " ")
            i = end
            continue
        if c in "'\"":
            k = i + 1
            while k < n and text[k] not in (c, "\n"):
                k += 2 if text[k] == "\\" else 1
            hide(i + 1, k)
            i = k + 1
        elif c == "`":
            i = template(i + 1)
        elif c == "}" and open_ and not open_[-1]:
            open_.pop()
            i = template(i + 1)
        elif c == "/" and (not last or last[-1] in "(,=:[!&|?{};+-*%<>~^" or re.search(r"(?<![.\w$])(?:return|typeof|case|in|of|do|else)$", last)):
            k, group = i + 1, False
            while k < n and text[k] != "\n" and (group or text[k] != "/"):
                group = text[k] == "[" or (group and text[k] != "]")
                k += 2 if text[k] == "\\" else 1
            hide(i + 1, k)
            i = k + 1
        else:
            if open_ and c in "{}":
                open_[-1] += 1 if c == "{" else -1
            i += 1
        last = (last + c)[-12:] if i < n and not text[i - 1].isspace() else last
    return "".join(out)


def without_layout(text: str, code: str) -> str:
    """`text` without the spaces of its layout; those between two words, and those inside strings, stay."""
    out: list[str] = []
    gap = False
    word = re.compile(r"[\w$]")
    for t, c in zip(text, code):
        if c != HIDDEN and c.isspace():
            gap = True
            continue
        if gap and out and c != HIDDEN and word.match(c) and word.match(out[-1]):
            out.append(" ")
        gap = False
        out.append(t)
    return "".join(out)


def script_checks(text: str) -> dict[str, list[Step]]:
    """Every test of a TypeScript file by its title, with its expect(...) statements word for word, how deep each
    stands, and whatever can end or skip a part of it."""
    code = code_only(text)
    depth, deep = 0, []
    for c in code:
        depth -= c in ")]}"
        deep.append(depth)
        depth += c in "([{"
    deep.append(depth)

    def said(a: int, b: int) -> str:
        return without_layout(text[a:b], code[a:b])

    def closing(i: int, end: int) -> int:
        """Just past the bracket that closes the one at i."""
        return next((k + 1 for k in range(i + 1, end) if deep[k] == deep[i] and code[k] in ")]}"), end)

    starts = [(m.start(), next(g for g in m.groups() if g is not None)) for m in TEST_NAME.finditer(text) if code[m.start(): m.end()].strip()[:2] in ("te", "it")]
    out: dict[str, list[Step]] = {}
    for (at, name), (end, _) in zip([(0, ""), *starts], [*starts, (len(text), "")]):
        steps = out.setdefault(name, [])
        done = at
        for m in sorted([*EXPECT.finditer(code, at, end), *FLOW.finditer(code, at, end)], key=lambda m: m.start()):
            i = m.start()
            if i < done:
                continue                                 # inside the check before it, which is kept whole
            here = deep[i] - deep[at]
            if m.re is EXPECT:
                done = closing(m.end() - 1, end)
                while more := re.compile(r"\s*(?:\.\s*\w+\s*)*\(").match(code, done, end):
                    done = closing(more.end() - 1, end)  # to the end of the statement: expect(x).not.toBe(y)
                steps.append(((here, said(i, done)), True))
            else:
                word, stop = m.group(), m.end()
                if word in ("return", "throw", "case"):
                    stop = next((k for k in range(stop, end) if code[k] in ";\n" or deep[k] < deep[i]), end)
                elif head := re.compile(r"\s*\(").match(code, stop, end):
                    stop = closing(head.end() - 1, end) if word.isalpha() else stop
                steps.append(((here, said(i, stop)), False))
    return out


def weaker_tests(before: str, after: str, python: bool) -> str | None:
    """Why a changed test file may check less than before. Checks can only be added: one that reads differently, or
    that something new can skip, may be weaker, which the owner decides."""
    checks = python_checks if python else script_checks
    try:
        old, new = checks(before), checks(after)
    except SyntaxError:
        return "can't be read"
    if len(TEST_CASE.findall(after)) < len(TEST_CASE.findall(before)) or old.keys() - new.keys():
        return "takes a test away or renames it"
    for name, had in old.items():
        where = name.strip(".") or "the shared part"
        left = iter(had)
        want = next(left, None)
        for step in new[name]:
            if step == want:
                want = next(left, None)
            elif not step[1]:
                return f"changes when a part of \"{where}\" runs"
        if want is not None:
            return f"changes or drops a check in \"{where}\""
    if len(TURNED_OFF.findall(after)) > len(TURNED_OFF.findall(before)):
        return "turns a test off"
    return None


def objections(changes: list[tuple[str, str]], lines: int, read, elsewhere, busy: dict[str, int]) -> list[str]:
    """Why a fix may not go in by itself; empty when it may. `changes`: (git status letter, path)."""
    out = []
    if not changes:
        out.append("It changes nothing.")
    if len(changes) > MAX_FIX_FILES or lines > MAX_FIX_LINES:
        out.append(f"It is too large: {len(changes)} files, {lines} lines.")
    for status, path in changes:
        if status != "M":
            what = {"A": "adds", "D": "takes away"}.get(status, "moves")
            out.append(f"{path}: {what} a file, which the owner decides.")
            continue
        if path in busy:
            out.append(f"{path}: pull request {busy[path]} is changing it too.")
        if SITE_TESTS.search(path) or PIPELINE_TESTS.search(path):
            why = weaker_tests(read("old", path), read("new", path), path.endswith(".py"))
            if why:
                out.append(f"{path}: {why}.")
        elif PIPELINE.search(path):
            if not same_python(read("old", path), read("new", path), elsewhere(path), Path(path).stem):
                out.append(f"{path}: changes what the word data pipeline does.")
        elif not SITE_CODE.search(path):  # site code is proved by comparing the two built sites
            out.append(f"{path}: not a file a fix may change by itself.")
    return out


FIX = "claude/review-fix-"


def find(branch: str, sha: str = "") -> dict[str, str]:
    """The open pull request of a fix, for the workflow. Its checks finish before anything here starts, so `sha`,
    the commit they ran on, must still be its last one."""
    if not branch.startswith(FIX):
        raise SystemExit(f"Not a fix from the reviews: {branch}")
    for pull in pages("pulls?state=open"):
        head = pull["head"]
        if head["ref"] == branch and (head["repo"] or {}).get("full_name") == repo() and pull["base"]["ref"] == "main":
            if pull["draft"]:
                raise SystemExit(f"Pull request {pull['number']} is a draft.")
            if sha and head["sha"] != sha:
                raise SystemExit(f"Pull request {pull['number']} has a newer commit: its own checks come first.")
            git("fetch", "-q", "origin", "main", head["sha"])
            return {"pull": str(pull["number"]), "sha": head["sha"], "base": git("merge-base", "origin/main", head["sha"]).strip()}
    raise SystemExit(f"No open pull request from {branch} into main.")


def files_in_open_pulls(but: int) -> dict[str, int]:
    busy: dict[str, int] = {}
    for pull in pages("pulls?state=open"):
        if pull["number"] == but or pull["head"]["ref"] == HEAD:
            continue
        for file in pages(f"pulls/{pull['number']}/files"):
            busy.setdefault(file["filename"], pull["number"])
    return busy


def gate(old: str, new: str, number: int) -> list[str]:
    start = git("merge-base", old, new).strip()
    rows = git("diff", "--name-status", "--no-renames", "-z", start, new).split("\0")
    changes = [(rows[i], rows[i + 1]) for i in range(0, len(rows) - 1, 2)]
    counts = [r.split("\t")[:2] for r in git("diff", "--numstat", "--no-renames", start, new).splitlines()]
    lines = sum(int(n) for row in counts for n in row if n.isdigit())
    refs = {"old": start, "new": new}
    modules = [p for p in tree(new) if p.startswith("pipeline/") and p.endswith(".py")]
    return objections(
        changes,
        lines,
        lambda side, path: git("show", f"{refs[side]}:{path}"),
        lambda but: "\n".join(git("show", f"{new}:{p}") for p in modules if p != but),
        files_in_open_pulls(number) if number else {},
    )


def verdict(runs: list[dict], mine: set[str]) -> tuple[str, str]:
    """("wait" | "stop" | "go", why) from all checks on a fix's last commit; `mine`: this workflow's own jobs."""
    seen: dict[str, list[dict]] = {}
    for run in runs:
        if run["name"] not in mine:
            seen.setdefault(run["name"], []).append(run)
    bad = [n for n, rs in seen.items() if any(r["status"] == "completed" and r["conclusion"] not in ("success", "neutral", "skipped") for r in rs)]
    if bad:
        return "stop", f"Did not pass: {', '.join(sorted(bad))}."
    open_ = [n for n, rs in seen.items() if any(r["status"] != "completed" for r in rs)]
    if open_ or not any(r["conclusion"] == "success" for r in seen.get("check", [])):
        return "wait", f"Waiting for: {', '.join(sorted(open_)) or 'check'}."
    return "go", "Every check passed."


def merge(number: int, sha: str, minutes: int) -> str:
    end = time.time() + minutes * 60
    mine = set(filter(None, os.environ.get("OWN_JOBS", "").split(",")))
    while True:
        answer, why = verdict(pages(f"commits/{sha}/check-runs?filter=latest"), mine)
        if answer == "go":
            break
        if answer == "stop" or time.time() > end:
            raise SystemExit(f"Not merged. {why}")
        time.sleep(30)
    pull = api(f"pulls/{number}")
    if pull["state"] != "open" or pull["draft"] or pull["head"]["sha"] != sha or pull["base"]["ref"] != "main":
        raise SystemExit("Not merged. The pull request changed, is closed or is a draft.")
    # The checks ran on main as it was: only the AI review's own results may have reached it since.
    git("fetch", "-q", "origin", "main", sha)
    start = git("merge-base", "origin/main", sha).strip()
    since = [p for p in git("diff", "--name-only", start, "origin/main").splitlines() if not p.startswith("data/ai/")]
    if since:
        raise SystemExit(f"Not merged. Main has new changes ({since[0]} and {len(since) - 1} more): bring the branch up to date.")
    main = git("rev-parse", "origin/main").strip()
    made = api(f"pulls/{number}/merge", "PUT", sha=sha, merge_method="merge")["sha"]
    # GitHub can't be told which main to merge into, so look at which one it was.
    onto = api(f"commits/{made}")["parents"][0]["sha"]
    if onto != main:
        git("fetch", "-q", "origin", "main")
        new = [p for p in git("diff", "--name-only", main, onto).splitlines() if not p.startswith("data/ai/")]
        if new:
            raise SystemExit(f"Merged pull request {number}, but {new[0]} reached main at the same moment: look at both together.")
    return f"Merged pull request {number}."


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("send").add_argument("--dry-run", action="store_true")
    sub.add_parser("ask")
    look = sub.add_parser("find")
    look.add_argument("branch")
    look.add_argument("--sha", default="")
    check = sub.add_parser("gate")
    check.add_argument("old")
    check.add_argument("new")
    check.add_argument("--pull", type=int, default=0)
    go = sub.add_parser("merge")
    go.add_argument("pull", type=int)
    go.add_argument("sha")
    go.add_argument("--minutes", type=int, default=75)
    args = parser.parse_args()
    if args.command == "send":
        print(send(args.dry_run))
    elif args.command == "ask":
        print(ask())
    elif args.command == "find":
        print("\n".join(f"{k}={v}" for k, v in find(args.branch, args.sha).items()))
    elif args.command == "merge":
        print(merge(args.pull, args.sha, args.minutes))
    else:
        found = gate(args.old, args.new, args.pull)
        print("\n".join(["Ask first:", *(f"- {o}" for o in found)]) if found else "Fine to go in by itself, once the built site is the same.")
        sys.exit(1 if found else 0)


if __name__ == "__main__":
    main()
