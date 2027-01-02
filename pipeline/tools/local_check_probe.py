"""Throwaway test: how well models that fit a laptop check the graded sample (data/ai/quality/sample-2026-12-24.jsonl).
Runs against a llama-server on this machine, with the instructions and parser the real runs use. Saves nothing in the repo.
Use: local_check_probe.py <name> <think: 0|1> <temperature> <shard> <shards> [<size>]"""
import json
import os
import sys
import time

from wordpipe import ai_models as m
from wordpipe import ai_translate as t
from wordpipe.ai_probe import _sample
from wordpipe.data import DATA

name, think, temp, shard, shards = sys.argv[1], sys.argv[2] == "1", float(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
size = int(sys.argv[6]) if len(sys.argv) > 6 else 15
LAST: dict = {}


class Local(m.OpenAIChat):
    provider = "local"

    def _ask(self, text, system="", schema=None):
        body = {"messages": [{"role": "system", "content": system}, {"role": "user", "content": text}], "temperature": temp,
                "seed": 7, "max_tokens": 11000 if think else 5000, "chat_template_kwargs": {"enable_thinking": think}}
        if not think:
            body["response_format"] = {"type": "json_object"}
        status, r = m._post("http://127.0.0.1:8080/v1/chat/completions", {}, body, timeout=5400)
        if status != 200:
            raise m.ReviewError(f"{status}: {str(r)[:300]}")
        c = r["choices"][0]
        LAST.clear()
        LAST.update(raw=c["message"].get("content") or "", thought=len(c["message"].get("reasoning_content") or ""),
                    finish=c.get("finish_reason"), timings=r.get("timings"), usage=r.get("usage"))
        return m.extract_json(LAST["raw"])


words = json.loads((DATA / "ai" / "quality" / "instructions.json").read_text(encoding="utf-8"))["v7"]["check"]
rev, rows, q = Local("", [name]), _sample(), f"q|check|local|{name}|v7|{size}"
rev.timeout = 5400
began, limit = time.monotonic(), 60 * float(os.environ.get("PROBE_MINUTES", "150"))
for b, at in enumerate(range(0, len(rows), size)):
    if b % shards != shard:
        continue
    if time.monotonic() - began > limit:
        print(json.dumps({"q": q, "at": at, "error": "out of time"}), flush=True)
        continue
    part = rows[at:at + size]
    units = [t.Unit(t._key(r["from"], r["text"]), r["from"], r["text"], r["targets"], r["word"], r["word_lang"], r["pos"]) for _, r in part]
    todo = {u.key: {r["lang"]: r["first"]} for (_, r), u in zip(part, units)}
    text, by_id = t.build_check_request(units, todo)
    clock = time.monotonic()
    try:
        got = rev.ask_json(text, words, t.CHECK_SCHEMA, lambda o: t.parse_checks(o, by_id, todo), 1)
        have = {u.key: (ok, why, better, problem) for u, _, ok, why, better, problem in got}
        print(json.dumps({"q": q, "rows": [{"i": i, "check": have.get(u.key)} for (i, _), u in zip(part, units)],
                          "seconds": round(time.monotonic() - clock)}, ensure_ascii=False), flush=True)
    except (m.ReviewError, m.QuotaExhausted) as e:
        print(json.dumps({"q": q, "at": at, "error": str(e)[:300], "raw": LAST.get("raw", "")[:1500]}, ensure_ascii=False), flush=True)
    print(json.dumps({"info": q, "at": at, **{k: LAST.get(k) for k in ("thought", "finish", "timings", "usage")}}), flush=True)
