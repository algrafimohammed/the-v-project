"""A few small, labelled requests to each AI service, to find out why a run failed (ai-probe).

Run by hand from the ai-review workflow with the `probe` box ticked. It sends at most a handful of
tiny requests per service and prints, for each, the HTTP status, the service's own error message
(anything that looks like a key removed) and what came back. Keys are read from the environment
and never printed. Nothing is written to the repository.
"""
from __future__ import annotations

import json
import os
import re
import time
import urllib.error
import urllib.request
from collections import Counter

from .ai_models import USER_AGENT, _post, error_text

DATA = 'Here is the data. Answer with JSON only: {"answers": [{"item": "i1", "pick": "none", "reason": "test"}]}'
SYSTEM = "You check dictionary links. Answer with JSON only."
SCHEMA = {"type": "object", "properties": {"answers": {"type": "array", "items": {"type": "object", "properties": {
    "item": {"type": "string"}, "pick": {"type": "string"}, "reason": {"type": "string"}},
    "required": ["item", "pick", "reason"]}}}, "required": ["answers"]}


def _get(url: str, headers: dict) -> tuple[int, dict | str]:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, **headers})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            raw, status = r.read().decode("utf-8", "replace"), r.status
    except urllib.error.HTTPError as e:
        raw, status = e.read().decode("utf-8", "replace"), e.code
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        return 0, f"network error: {e.__class__.__name__}"
    try:
        return status, json.loads(raw)
    except json.JSONDecodeError:
        return status, raw


def _say(service: str, test: str, status: int, **info) -> None:
    print(json.dumps({"service": service, "test": test, "status": status, **info}, ensure_ascii=False))


def _post_safe(url, headers, body):
    try:
        return _post(url, headers, body, timeout=90)
    except Exception as e:                     # network errors: report, never stop the probe
        return 0, f"{e.__class__.__name__}: {e}"


def gemini(env) -> None:
    key = env.get("GEMINI_API_KEY", "").strip()
    if not key:
        return _say("gemini", "key", 0, note="GEMINI_API_KEY not set")
    model = env.get("GEMINI_MODEL", "").strip() or "gemini-flash-lite-latest"
    h = {"x-goog-api-key": key}
    base = "https://generativelanguage.googleapis.com/v1beta/models/"
    st, m = _get(base + model, h)                       # model details: costs no quota
    if isinstance(m, dict) and st == 200:
        _say("gemini", "model details", st, name=m.get("name"), version=m.get("version"),
             output_token_limit=m.get("outputTokenLimit"), thinking=m.get("thinking"),
             methods=m.get("supportedGenerationMethods"))
    else:
        _say("gemini", "model details", st, error=error_text(m))
    variants = {
        "plain (as before pull request 20)": {},
        "answer cap 16384": {"maxOutputTokens": 16384},
        "thinking budget 0": {"thinkingConfig": {"thinkingBudget": 0}},
        "thinking level minimal": {"thinkingConfig": {"thinkingLevel": "minimal"}},
    }
    for name, extra in variants.items():
        cfg = {"temperature": 0, "responseMimeType": "application/json", "responseSchema": SCHEMA, **extra}
        body = {"systemInstruction": {"parts": [{"text": SYSTEM}]},
                "contents": [{"role": "user", "parts": [{"text": DATA}]}], "generationConfig": cfg}
        st, r = _post_safe(base + model + ":generateContent", h, body)
        if st == 200 and isinstance(r, dict):
            meta = r.get("usageMetadata") or {}
            parts = ((r.get("candidates") or [{}])[0].get("content") or {}).get("parts") or []
            text = "".join(p.get("text", "") for p in parts if isinstance(p, dict) and not p.get("thought"))
            _say("gemini", name, st, answer=text[:120], output_tokens=meta.get("candidatesTokenCount"),
                 thinking_tokens=meta.get("thoughtsTokenCount"), model_version=r.get("modelVersion"))
        else:
            _say("gemini", name, st, error=error_text(r, 300))


def workers(env) -> None:
    acct, tok = env.get("CLOUDFLARE_ACCOUNT_ID", "").strip(), env.get("CLOUDFLARE_API_TOKEN", "").strip()
    if not (acct and tok):
        return _say("workers", "key", 0, note="Cloudflare secrets not set")
    h = {"Authorization": f"Bearer {tok}"}
    # Neurons used per model since midnight UTC, as Cloudflare counts them (needs Analytics read on the token).
    import datetime as dt
    day = dt.datetime.now(dt.timezone.utc).date()
    query = {"query": """query($acct: String!, $from: Date!, $to: Date!) { viewer { accounts(filter: {accountTag: $acct}) {
        aiInferenceAdaptiveGroups(limit: 50, filter: {date_geq: $from, date_leq: $to}) {
          sum { totalNeurons totalInputTokens totalOutputTokens } count dimensions { modelId date } } } } }""",
             "variables": {"acct": acct, "from": str(day - dt.timedelta(days=2)), "to": str(day)}}
    st, r = _post_safe("https://api.cloudflare.com/client/v4/graphql", h, query)
    if st == 200 and isinstance(r, dict) and not r.get("errors"):
        groups = (((r.get("data") or {}).get("viewer") or {}).get("accounts") or [{}])[0].get("aiInferenceAdaptiveGroups") or []
        for g in groups:
            _say("workers", "neurons used (Cloudflare's count)", st, **g.get("dimensions", {}), requests=g.get("count"),
                 **{k: v for k, v in (g.get("sum") or {}).items()})
        if not groups:
            _say("workers", "neurons used (Cloudflare's count)", st, note="no rows")
    else:
        _say("workers", "neurons used (Cloudflare's count)", st,
             error=error_text(r.get("errors") if isinstance(r, dict) else r, 300))
    model = env.get("WORKERS_AI_MODEL", "").strip() or "@cf/google/gemma-4-26b-a4b-it"
    body = {"model": model, "messages": [{"role": "system", "content": SYSTEM}, {"role": "user", "content": DATA}],
            "temperature": 0, "max_completion_tokens": 200, "chat_template_kwargs": {"enable_thinking": False},
            "reasoning_effort": "none", "response_format": {"type": "json_object"}}
    st, r = _post_safe(f"https://api.cloudflare.com/client/v4/accounts/{acct}/ai/v1/chat/completions", h, body)
    if st == 200 and isinstance(r, dict):
        r = r.get("result", r) if "choices" not in r else r
        msg = ((r.get("choices") or [{}])[0].get("message") or {})
        _say("workers", "one small request", st, answer=str(msg.get("content"))[:120], usage=r.get("usage"))
    else:
        _say("workers", "one small request", st, error=error_text(r, 300))


def openrouter(env) -> None:
    key = env.get("OPENROUTER_API_KEY", "").strip()
    if not key:
        return _say("openrouter", "key", 0, note="OPENROUTER_API_KEY not set")
    h = {"Authorization": f"Bearer {key}"}
    st, r = _get("https://openrouter.ai/api/v1/key", h)    # the key's limits and use: costs nothing
    d = r.get("data", {}) if isinstance(r, dict) else {}
    _say("openrouter", "key limits", st, is_free_tier=d.get("is_free_tier"), usage=d.get("usage"),
         limit=d.get("limit"), rate_limit=d.get("rate_limit"), error=None if st == 200 else error_text(r))
    st, r = _get("https://openrouter.ai/api/v1/models", {})
    free = [m for m in (r.get("data") or [])] if isinstance(r, dict) else []
    free = [m for m in free if str(m.get("id", "")).endswith(":free")]
    configured = [x.strip() for x in (env.get("OPENROUTER_MODELS", "") or "").split(",") if x.strip()]
    from .ai_models import OPENROUTER_MODELS
    configured = configured or [x.strip() for x in OPENROUTER_MODELS.split(",")]
    ids = {m["id"] for m in free}
    for c in configured:
        _say("openrouter", "configured model is listed", st, model=c, listed=(c in ids or c == "openrouter/free"))
    plain = [m["id"] for m in free if "reasoning" not in (m.get("supported_parameters") or [])
             and "response_format" in (m.get("supported_parameters") or [])]
    _say("openrouter", "free models without reasoning that take a JSON answer format", st, models=plain[:20], total_free=len(free))
    tries = ([c for c in configured if c in ids][:2] + plain[:2]) or configured[:2]
    for model in tries[:4]:
        for name, extra in (("as in the runs", {"max_tokens": 4096}),
                            ("low hidden reasoning, room 16384", {"max_tokens": 16384, "reasoning": {"effort": "low", "exclude": True}})):
            body = {"model": model, "messages": [{"role": "system", "content": SYSTEM}, {"role": "user", "content": DATA}],
                    "temperature": 0, "response_format": {"type": "json_object"}, **extra}
            st, r = _post_safe("https://openrouter.ai/api/v1/chat/completions", h, body)
            if st == 200 and isinstance(r, dict) and r.get("choices"):
                msg = r["choices"][0].get("message") or {}
                _say("openrouter", name, st, model=model, answered_by=r.get("model"),
                     answer=str(msg.get("content") or "")[:120], finish=r["choices"][0].get("finish_reason"),
                     usage=r.get("usage"))
            else:
                _say("openrouter", name, st, model=model, error=error_text(r, 300))


def _real_batch(n: int = 20):
    """A batch of real meanings with their candidates, from the disputed queue, as the review sends it."""
    from .ai_models import Item, build_prompt
    from .data import DATA as DATA_DIR
    items = []
    for p in sorted((DATA_DIR / "ai").glob("disputed-*.jsonl")):
        for raw in p.read_text(encoding="utf-8").splitlines():
            if raw.strip() and len(items) < n:
                r = json.loads(raw)
                items.append(Item(r["key"], r.get("sense", ""), r["lang"], r["word"], r.get("pos", ""),
                                  r.get("gloss") or "", r["candidates"]))
    return build_prompt(items)


def openrouter_models(env) -> None:
    """Every free model, with a real batch of 20 meanings, as a run would send it."""
    import time
    from .ai_models import SYSTEM as REVIEW_SYSTEM, parse_answers
    key = env.get("OPENROUTER_API_KEY", "").strip()
    if not key:
        return
    text, by_id, cand_ids = _real_batch()
    st, r = _get("https://openrouter.ai/api/v1/models", {})
    ids = sorted(m["id"] for m in (r.get("data") or []) if str(m.get("id", "")).endswith(":free")) if isinstance(r, dict) else []
    for model in ids:
        body = {"model": model, "messages": [{"role": "system", "content": REVIEW_SYSTEM}, {"role": "user", "content": text}],
                "temperature": 0, "max_tokens": 16384, "response_format": {"type": "json_object"}}
        t = time.monotonic()
        st, r = _post_safe("https://openrouter.ai/api/v1/chat/completions", {"Authorization": f"Bearer {key}"}, body)
        secs = round(time.monotonic() - t, 1)
        if st == 200 and isinstance(r, dict) and r.get("choices"):
            c = r["choices"][0]
            content = (c.get("message") or {}).get("content") or ""
            try:
                from .ai_models import extract_json
                n = len(parse_answers(extract_json(content), by_id, cand_ids)) if content.strip() else 0
            except Exception as e:
                n = f"unreadable: {e.__class__.__name__}"
            u = r.get("usage") or {}
            _say("openrouter", "real batch of 20", st, model=model, answered_by=r.get("model"), answers=n,
                 finish=c.get("finish_reason"), seconds=secs, output_tokens=u.get("completion_tokens"),
                 reasoning_tokens=(u.get("completion_tokens_details") or {}).get("reasoning_tokens"))
        else:
            _say("openrouter", "real batch of 20", st, model=model, seconds=secs, error=error_text(r, 200))
        time.sleep(4)


def _review_as_the_run_does(service, checker, batches) -> None:
    """Real batches of 20 through the same checker class the review uses."""
    import time
    from .ai_models import Item, ReviewError, QuotaExhausted
    from .data import DATA as DATA_DIR
    rows = []
    for p in sorted((DATA_DIR / "ai").glob("disputed-*.jsonl")):
        rows += [json.loads(x) for x in p.read_text(encoding="utf-8").splitlines() if x.strip()]
    for b in range(batches):
        items = [Item(r["key"], r.get("sense", ""), r["lang"], r["word"], r.get("pos", ""), r.get("gloss") or "",
                      r["candidates"]) for r in rows[b * 20:(b + 1) * 20]]
        t, before = time.monotonic(), len(checker.usage.notes)
        try:
            votes = checker.review(items)
            _say(service, f"the review's own code, batch {b + 1} of 20", 200, answered_by=checker.model,
                 answers=len(votes), seconds=round(time.monotonic() - t, 1), failures=checker.usage.notes[before:])
        except (ReviewError, QuotaExhausted) as e:
            _say(service, f"the review's own code, batch {b + 1} of 20", 0, error=str(e)[:300],
                 failures=checker.usage.notes[before:])


def openrouter_class(env) -> None:
    from .ai_models import _build
    built = _build("openrouter", env, 0, 0)
    if built:
        _review_as_the_run_does("openrouter", built[0], int(env.get("PROBE_BATCHES", "") or 3))


def gemini_class(env) -> None:
    from .ai_models import Gemini
    key = env.get("GEMINI_API_KEY", "").strip()
    if key:
        _review_as_the_run_does("gemini", Gemini(key, rpm=10), int(env.get("PROBE_BATCHES", "") or 2))


def gemini_translate(env) -> None:
    """The translation job's own code on real glosses, nothing saved: how much of each answer is usable."""
    import time
    from . import ai_translate as t
    from .ai_models import Gemini, QuotaExhausted, ReviewError
    key = env.get("GEMINI_API_KEY", "").strip()
    if not key:
        return
    g = Gemini(key, rpm=10)
    units, at = t.top_units(), 0
    for size in [int(x) for x in (env.get("PROBE_SIZES", "") or "20,20,40,60").split(",")]:
        chunk, at = units[at:at + size], at + size
        text, by_id = t.build_request(chunk)
        asked, began, before = sum(len(u.targets) for u in chunk), time.monotonic(), len(g.usage.notes)
        out0 = g.usage.output_tokens
        name = f"the translation job's own code, {size} glosses"
        try:
            got = g.ask_json(text, t.TRANSLATE_SYSTEM, t.request_schema(chunk), lambda obj: t.parse(obj, by_id))
        except (ReviewError, QuotaExhausted) as e:
            _say("gemini", name, 0, asked=asked, error=str(e)[:400], failures=g.usage.notes[before:])
            if isinstance(e, QuotaExhausted):
                return
            continue
        per = {l: sum(1 for _, k, _t in got if k == l) for l in ("ar", "en", "it", "fa")}
        _say("gemini", name, 200, kept=len(got), asked=asked, per_language=per, output_tokens=g.usage.output_tokens - out0,
             seconds=round(time.monotonic() - began, 1), requests=g.usage.requests, failures=g.usage.notes[before:],
             answer=g.last_answer, sample=[{"en": u.text, k: x} for u, k, x in got[:6]])


def gemini_models(env) -> None:
    """The models this key can see (costs no quota)."""
    st, r = _get("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", {"x-goog-api-key": env.get("GEMINI_API_KEY", "").strip()})
    names = [m["name"].split("/")[-1] for m in (r.get("models") or []) if "generateContent" in (m.get("supportedGenerationMethods") or [])] \
        if isinstance(r, dict) else []
    _say("gemini", "models", st, names=names, error=None if names else error_text(r))


def _reviewer(service: str, model: str, env):
    from . import ai_models as m
    if service == "gemini":
        return m.thinking_gemini(env["GEMINI_API_KEY"].strip(), model)
    if service == "workers":
        return m.WorkersAI(env["CLOUDFLARE_ACCOUNT_ID"].strip(), env["CLOUDFLARE_API_TOKEN"].strip(), model, rpm=20)
    if service == "groq":
        return m.Groq(env["GROQ_API_KEY"].strip(), [model], rpm=3)
    if service == "zai":                          # "<model>+quick": without thinking first
        z = m.ZAI(env.get("ZAI_API_KEY", "").strip(), [model.removesuffix("+quick")], thinking=not model.endswith("+quick"))
        if not z.key:
            raise m.QuotaExhausted("ZAI_API_KEY not set")
        z.tries = 3                               # no other model to take a failed batch here
        return z
    o = m.OpenRouter(env["OPENROUTER_API_KEY"].strip(), [model], rpm=4)
    o.rest, o.retry_delay = 0.0, 20.0             # one model only: wait and ask it again when it's busy
    return o


def _sample(which: str = "") -> list[tuple[int, dict]]:
    """The test glosses with their numbers; the "final" ones, kept unseen for the last score, only when asked for by name."""
    from .data import DATA as D
    rows = [json.loads(x) for p in sorted((D / "ai" / "quality").glob("sample-*.jsonl")) for x in p.read_text(encoding="utf-8").splitlines()]
    return [(i, r) for i, r in enumerate(rows) if (r["set"] == which if which else r["set"] != "final")]


def full(spec: str, env) -> None:
    """A whole setup as a run would do it, translate then check, mend and recheck:
    "q|full|<set>|<minutes for the checks>|<service>/<model>|<version>|<glosses a request>|<service>/<model>;..." Prints every row."""
    _, _, which, minutes, translator, version, size, members = spec.split("|", 7)
    got = quality(f"q|translate|{translator.replace('/', '|', 1)}|{version}|{size}|{which}", env)
    repairs(f"q|repair|{which}|{minutes}|{members}", env, [{**r, "first": got[i]} for i, r in _sample(which) if got.get(i)])


def repairs(spec: str, env, rows: list[dict] | None = None) -> None:
    """The check, repair and recheck as a run does them, on translations already made, in a folder of its own:
    "q|repair|<graded, fresh or rejected>|<minutes>|<service>/<model>;<service>/<model>;..." Prints every row."""
    import tempfile
    from pathlib import Path
    from . import ai_translate as t
    from .ai_models import SecondCheck
    from .data import DATA as D
    _, _, which, minutes, members = spec.split("|", 4)
    if rows is None:
        rows = [json.loads(x) for p in sorted((D / "ai" / "quality").glob("*.jsonl")) for x in p.read_text(encoding="utf-8").splitlines()]
        rows = [r for r in rows if r["set"] == which and r["first"]]
    out, units = Path(tempfile.mkdtemp()), {}
    for r in rows:
        key = t._key(r["from"], r["text"])
        units[key] = t.Unit(key, r["from"], r["text"], r["targets"], r["word"], r["word_lang"], r["pos"])
        t._append(out, r["from"], [{"key": key, "from": r["from"], "text": r["text"], "lang": r["lang"], "gloss": r["first"],
                                    "model": "gemini-flash-lite-latest", "date": "2026-12-23"}])
    pool = SecondCheck([_reviewer(*m.split("/", 1), env) for m in members.split(";")], rotate=True)
    log: list[str] = []
    res = t.check_run(list(units.values()), pool, out_dir=out, max_minutes=float(minutes), log=log.append)
    for p in sorted(out.rglob("*.jsonl")):
        for x in p.read_text(encoding="utf-8").splitlines():
            row = json.loads(x)
            if p.name[2:3] != "-" or "hands" in row or p.parent.name == t.CHECKS:      # not the texts we put in
                print(json.dumps({"q": f"q|repair|{which}", "file": p.name if p.parent.name != t.CHECKS else "check", "row": row}, ensure_ascii=False))
    print(json.dumps({"q": f"q|repair|{which}", "checked": res.checked, "rejected": res.not_acceptable, "repaired": res.repaired,
                      "passed": res.repairs_passed, "failed": res.repairs_failed, "waiting": res.waiting, "stopped": res.stopped,
                      "usage": pool.checker_usage(), "log": log[-12:]}, ensure_ascii=False), flush=True)


def quality(spec: str, env) -> dict[int, str]:
    """One setup on data/ai/quality's sample: "q|translate|<service>|<model>|<version in instructions.json>|<glosses a request>[|<set>]",
    "q|translate+repair|..." with a second pass by the same model, or "q|check|..." for how many of the sample's translations each check rejects. Prints every answer, saves nothing."""
    import time
    from . import ai_translate as t
    from .ai_models import QuotaExhausted, ReviewError
    from .data import DATA as D
    _, job, service, model, version, size, *which = spec.split("|")
    rows, answers = _sample(which[0] if which else ""), {}
    words = json.loads((D / "ai" / "quality" / "instructions.json").read_text(encoding="utf-8"))[version]
    rev, n, tries = _reviewer(service, model, env), int(size), 1 if "gemma" in model else 2
    began, limit = time.monotonic(), 60 * float(env.get("PROBE_MINUTES", "") or 45)
    queue = list(range(0, len(rows), n))
    while queue:
        at = queue.pop(0)
        if time.monotonic() - began > limit:             # a busy model must not hold up the others' results
            print(json.dumps({"q": spec, "at": at, "error": f"stopped after {limit / 60:g} minutes"}), flush=True)
            break
        part = rows[at:at + n]
        units = [t.Unit(t._key(r["from"], r["text"]), r["from"], r["text"], r["targets"], r["word"], r["word_lang"], r["pos"]) for _, r in part]
        try:
            if job in ("translate", "translate+repair"):
                text, by_id = t.build_request(units)
                schema = t.request_schema(units, bool(words.get("parts")))
                got = rev.ask_json(text, words["translate"], schema, lambda o: t.parse(o, by_id), tries)
                have = {(u.key, l): x for u, l, x in got}
                out = [{"i": i, "gloss": have.get((u.key, r["lang"]))} for (i, r), u in zip(part, units)]
                if job == "translate+repair":
                    todo: dict = {}
                    for (k, l), x in have.items():
                        todo.setdefault(k, {})[l] = x
                    again = [u for u in units if u.key in todo]
                    text, by_id = t.build_check_request(again, todo)
                    got = rev.ask_json(text, words["repair"], t.request_schema(again), lambda o: t.parse(o, by_id), tries)
                    fixed = {(u.key, l): x for u, l, x in got}
                    for o, (i, r), u in zip(out, part, units):
                        o["before"], o["gloss"] = o["gloss"], fixed.get((u.key, r["lang"])) or o["gloss"]
                for o in out:
                    o["by"] = rev.answered
                    if o["gloss"]:
                        answers[o["i"]] = o["gloss"]
            else:
                todo = {u.key: {r["lang"]: r["first"]} for (_, r), u in zip(part, units)}
                text, by_id = t.build_check_request(units, todo)
                got = rev.ask_json(text, words["check"], t.CHECK_SCHEMA, lambda o: t.parse_checks(o, by_id, todo), tries)
                have = {u.key: (ok, why, better, problem) for u, _, ok, why, better, problem in got}
                out = [{"i": i, "check": have.get(u.key)} for (i, _), u in zip(part, units)]
            print(json.dumps({"q": spec, "rows": out}, ensure_ascii=False), flush=True)
        except (ReviewError, QuotaExhausted) as e:
            print(json.dumps({"q": spec, "at": at, "error": str(e)[:400]}, ensure_ascii=False), flush=True)
            if isinstance(e, QuotaExhausted):
                break
            queue.append(at)                             # a busy service: this batch again after the others
    u = rev.usage
    print(json.dumps({"q": spec, "requests": u.requests, "failed": u.failed, "tokens_in": u.input_tokens, "tokens_out": u.output_tokens,
                      "notes": u.notes[-6:]}, ensure_ascii=False), flush=True)
    return answers


def load(spec: str, env) -> None:
    """How many translations a service can check in a day, for one that publishes no limits:
    "q|load|<service>|<model>|<version>|<translations a request>|<requests at once>|<minutes>". It checks saved
    translations that wait for a check, as a run would, prints every request's outcome and saves nothing. It stops
    when the service says that the allowance is used up, or refuses 15 requests in a row."""
    import threading
    from . import ai_translate as t
    from .ai_models import QuotaExhausted, ReviewError
    from .data import DATA as D
    _, _, service, model, version, size, lines, minutes = spec.split("|")
    words = json.loads((D / "ai" / "quality" / "instructions.json").read_text(encoding="utf-8"))[version]["check"]
    checked = t.load_checks(t.OUT)                        # of this very text: one mended since then waits again
    done = t.latest_translations(t.OUT)
    waiting = [(u, l, done[u.key, l]["gloss"]) for u in t.top_units() for l in u.targets if (u.key, l) in done and (u.key, l, done[u.key, l]["gloss"]) not in checked]
    members = [_reviewer(service, model, env) for _ in range(int(lines))]
    for m in members:
        m.tries = 1                                       # every request is counted by itself, a refused one too
    began, lock, state = time.monotonic(), threading.Lock(), {"at": 0, "refused": 0, "stop": ""}
    end, count, times = began + 60 * float(minutes), Counter(), []

    def line(n: int, rev) -> None:
        while time.monotonic() < end:
            with lock:
                if state["stop"] or state["at"] >= len(waiting):
                    return
                part = waiting[state["at"]:state["at"] + int(size)]
                state["at"] += int(size)
            by_key = {}
            for u, l, x in part:                          # one gloss can wait in several languages
                by_key.setdefault(u.key, (u, {}))[1][l] = x
            units, todo = [u for u, _ in by_key.values()], {k: d for k, (_, d) in by_key.items()}
            text, by_id = t.build_check_request(units, todo)
            start, why, got = time.monotonic(), "", []
            try:
                got = rev.ask_json(text, words, t.CHECK_SCHEMA, lambda o: t.parse_checks(o, by_id, todo), 1)
                why = "" if got else "the answer held no usable checks"
            except (ReviewError, QuotaExhausted) as e:
                why = str(e)[:200]
            took = round(time.monotonic() - start, 1)
            with lock:
                count["requests"] += 1
                count["checked"] += len(got)
                count["rejected"] += sum(not g[2] for g in got)
                if got:
                    times.append(took)
                    state["refused"] = 0
                else:
                    count["failed"] += 1
                    state["refused"] += 1
                if rev.stopped or state["refused"] >= 15:
                    state["stop"] = rev.stopped or f"15 requests in a row failed, the last with: {why}"
                print(json.dumps({"q": spec, "at": round(time.monotonic() - began), "line": n, "seconds": took, "asked": len(part),
                                  "checked": len(got), **({"error": why} if why else {})}, ensure_ascii=False), flush=True)

    threads = [threading.Thread(target=line, args=(n, r), daemon=True) for n, r in enumerate(members)]
    for th in threads:
        th.start()
    for th in threads:
        th.join()
    spent = time.monotonic() - began
    print(json.dumps({"q": spec, "minutes": round(spent / 60, 1), **count, "checks an hour": round(count["checked"] / max(spent, 1) * 3600),
                      "seconds an answer": sorted(times)[len(times) // 2] if times else None, "stopped": state["stop"],
                      "tokens_in": sum(r.usage.input_tokens for r in members), "tokens_out": sum(r.usage.output_tokens for r in members)},
                     ensure_ascii=False), flush=True)


def verbs(spec: str, env) -> None:
    """Glosses whose Arabic is a verb in the wrong form, asked again with today's instructions:
    "q|verbs|<service>|<model>|<glosses>|<glosses a request>". Prints every answer, saves nothing."""
    from . import ai_translate as t
    from .ai_models import QuotaExhausted, ReviewError
    _, _, service, model, n, size = spec.split("|")
    units = t.top_units()
    again, rev = t.old_verbs(units, t.OUT), _reviewer(service, model, env)
    units = [t.Unit(u.key, u.src, u.text, ["ar"], u.word, u.word_lang, u.pos) for u in units if (u.key, "ar") in again][:int(n)]
    good = bad = 0
    for at in range(0, len(units), int(size)):
        part = units[at:at + int(size)]
        text, by_id = t.build_request(part)
        try:
            got = rev.ask_json(text, t.TRANSLATE_SYSTEM, t.request_schema(part), lambda o: t.parse(o, by_id))
        except (ReviewError, QuotaExhausted) as e:
            print(json.dumps({"q": spec, "at": at, "error": str(e)[:300]}, ensure_ascii=False), flush=True)
            continue
        wrong = [x for u, l, x in got if t.wrong_verb_form("verb", l, x)]
        good, bad = good + len(got) - len(wrong), bad + len(wrong)
        print(json.dumps({"q": spec, "rows": [[u.text, x] for u, _, x in got]}, ensure_ascii=False), flush=True)
    print(json.dumps({"q": spec, "asked": len(units), "past": good, "still wrong": bad}), flush=True)


def meanings(spec: str, env) -> None:
    """AI-written meanings for a random sample of the Arabic words that have none, by each writer, then checked by each
    checker: "q|meanings|<words>|<words a request>|<service>/<model>;...|<service>/<model>;..." Prints every answer, saves nothing.
    With "saved" for the number, the 120 words of Dec 25 (data/ai/quality/meanings-2026-12-25.jsonl); a writer "saved" stands for
    the meanings a light Gemini model wrote for them, about one in five of them wrong."""
    from .data import DATA as D
    import random
    from . import ai_meanings as am
    from .ai_models import QuotaExhausted, ReviewError
    from .ai_queue import read_words
    _, _, n, size, writers, checkers = spec.split("|")
    old = [json.loads(l) for l in (D / "ai" / "quality" / "meanings-2026-12-25.jsonl").read_text(encoding="utf-8").splitlines()] if n == "saved" else []
    words = [am.Word(str(i), r["row"], r["same_root"]) for i, r in enumerate(old)] or random.Random(25).sample(
        sorted(read_words(quiet=True).unmeaned, key=lambda w: w.key), int(n))
    print(json.dumps({"q": spec, "words": [{**w.row, "same_root": w.same_root} for w in words]}, ensure_ascii=False), flush=True)

    def batches(rows):
        return [rows[at:at + int(size)] for at in range(0, len(rows), int(size))]

    def ask(rev, build, system, schema, parse, rows):
        got = []
        for part in batches(rows):
            text, by_id = build(part)
            try:
                got += rev.ask_json(text, system, schema, lambda o: parse(o, by_id))
            except (ReviewError, QuotaExhausted) as e:
                print(json.dumps({"q": spec, "model": rev.model, "error": str(e)[:300]}, ensure_ascii=False), flush=True)
                if isinstance(e, QuotaExhausted):
                    break
        u = rev.usage
        print(json.dumps({"q": spec, "model": rev.model, "requests": u.requests, "failed": u.failed, "tokens_in": u.input_tokens,
                          "tokens_out": u.output_tokens}), flush=True)
        return got
    judges = [_reviewer(*c.split("/", 1), env) for c in checkers.split(";") if c]
    for name in writers.split(";"):
        got = [(w, r["meanings"]) for w, r in zip(words, old)] if name == "saved" else ask(_reviewer(*name.split("/", 1), env), am.build_request, am.SYSTEM, am.SCHEMA, am.parse, words)
        print(json.dumps({"q": spec, "writer": name, "meanings": {am.vocalized(w.row) + "|" + w.row["pos"]: ms for w, ms in got}}, ensure_ascii=False), flush=True)
        todo = [(w.row, m) for w, ms in got for m in ms]
        for j in judges:
            rows = ask(j, am.build_check_request, am.CHECK_SYSTEM, am.CHECK_SCHEMA, am.parse_checks, todo)
            print(json.dumps({"q": spec, "writer": name, "checker": j.model, "checks": [[am.vocalized(r), m, v, why, better] for r, m, v, why, better in rows]},
                             ensure_ascii=False), flush=True)


def links(spec: str, env) -> None:
    """The linking instructions against another version, both asked now about the same meanings of data/ai/quality/links.jsonl:
    "q|links|<service>|<model>|<meanings>|<meanings a request>", with "|now" after it for the present instructions alone. Prints every answer, saves nothing. Asking only the disputed
    ones again would flatter any new version, because the old answers there were picked for being doubtful."""
    from .ai_models import ANSWER_SCHEMA, SYSTEM as NOW, SYSTEM_RULES, Item, QuotaExhausted, ReviewError, build_prompt, parse_answers
    from .data import DATA as D
    _, _, service, model, n, size, *alone = spec.split("|")
    rows = [json.loads(l) for l in (D / "ai" / "quality" / "links.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()][:int(n)]
    items = [Item(r["key"], r["sense"], r["lang"], r["word"], r["pos"], r["gloss"], r["candidates"]) for r in rows]
    rev = _reviewer(service, model, env)
    versions = {"now": NOW} if alone else {"now": NOW, "rules": SYSTEM_RULES}
    got: dict[str, dict] = {k: {} for k in versions}
    for at in range(0, len(items), int(size)):
        part = items[at:at + int(size)]
        text, by_id, cand_ids = build_prompt(part)
        for name, system in versions.items():
            try:
                for v in rev.ask_json(text, system, ANSWER_SCHEMA, lambda o: parse_answers(o, by_id, cand_ids)):
                    got[name][v.key] = v
            except (ReviewError, QuotaExhausted) as e:
                print(json.dumps({"q": spec, "at": at, "version": name, "error": str(e)[:300]}, ensure_ascii=False), flush=True)
    both = [r for r in rows if all(r["key"] in g for g in got.values())]
    for r in both:
        print(json.dumps({"q": spec, "key": r["key"], "set": r["set"], "right": r["answer"],
                          **{k: got[k][r["key"]].pick for k in got}}, ensure_ascii=False), flush=True)
    for group in sorted({r["set"] for r in both}):
        g = [r for r in both if r["set"] == group]
        print(json.dumps({"q": spec, "set": group, "answered by both": len(g),
                          **{k: sum(got[k][r["key"]].pick == r["answer"] for r in g) for k in got}}), flush=True)


def arabic_roots(spec: str, env) -> None:
    """The 220 test words of roots.py, asked of one model: "q|roots|<service>|<model>|<words a request>"."""
    from . import roots
    from .data import DATA as D
    _, _, service, model, size = spec.split("|")
    words = roots.test_words(roots.Rule(D), D)
    rev = _reviewer(service, model, env)
    said = roots.ask(rev, words, int(size))
    for w, s in zip(words, said):
        print(json.dumps({"q": spec, "w": w["v"], "pos": w["pos"], "root": w["root"], "said": s}, ensure_ascii=False), flush=True)
    print(json.dumps({"q": spec, "requests": rev.usage.requests, "failed": rev.usage.failed, **roots.score(words, said)}), flush=True)


def groq(env) -> None:
    key = env.get("GROQ_API_KEY", "").strip()
    if not key:
        return _say("groq", "key", 0, note="GROQ_API_KEY not set")
    from .ai_models import GROQ_MODELS
    for model in [x.strip() for x in (env.get("GROQ_MODELS", "") or GROQ_MODELS).split(",") if x.strip()]:
        body = {"model": model, "messages": [{"role": "system", "content": SYSTEM}, {"role": "user", "content": DATA}],
                "temperature": 0, "max_tokens": 300, "response_format": {"type": "json_object"}}
        st, r = _post_safe("https://api.groq.com/openai/v1/chat/completions", {"Authorization": f"Bearer {key}"}, body)
        if st == 200 and isinstance(r, dict):
            _say("groq", "one small request", st, model=model,
                 answer=str((r["choices"][0].get("message") or {}).get("content"))[:120], usage=r.get("usage"))
        else:
            _say("groq", "one small request", st, model=model, error=error_text(r, 300))


def run(env=os.environ) -> int:
    only = (env.get("PROBE_ONLY", "") or "").split(",")
    if only == ["roots"]:                      # how well the models find Arabic roots: see roots.py
        from .roots import models_test
        models_test(env)
        return 0
    specs = [x.strip() for x in only if x.strip().startswith("q|")]
    if specs:
        from concurrent.futures import ThreadPoolExecutor
        def one(x):
            print(json.dumps({"q": x, "started": time.strftime("%H:%M:%S", time.gmtime())}), flush=True)
            try:
                (repairs if x.startswith("q|repair|") else meanings if x.startswith("q|meanings|") else verbs if x.startswith("q|verbs|") else links if x.startswith("q|links|") else load if x.startswith("q|load|") else arabic_roots if x.startswith("q|roots|") else full if x.startswith("q|full|") else quality)(x, env)
            except Exception as e:
                print(json.dumps({"q": x, "error": f"{e.__class__.__name__}: {error_text(str(e))}"}), flush=True)
        in_turn = [x for x in specs if re.search(r"\bzai[|/]", x)]           # one account that is easily "too busy": not against each other
        with ThreadPoolExecutor(8) as pool:
            list(pool.map(lambda part: [one(x) for x in part], [[x] for x in specs if x not in in_turn] + [in_turn]))
    for f in (gemini, workers, openrouter, openrouter_models, groq, openrouter_class, gemini_class, gemini_translate, gemini_models):
        if (only == [""] and f in (openrouter_models, openrouter_class, gemini_class, gemini_translate, gemini_models)) or (
                only != [""] and f.__name__ not in only):
            continue
        try:
            f(env)
        except Exception as e:
            _say(f.__name__, "probe", 0, error=f"{e.__class__.__name__}: {error_text(str(e))}")
    return 0
