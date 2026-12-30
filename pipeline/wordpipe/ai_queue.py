"""The AI review's jobs, one after the other in the order Mohammed set, in one run (ai-review).

  1. translate the glosses of each language's top words, and check the translations     (ai_translate)
  2. link the meanings the dictionaries left unlinked                                  (ai_review, kind "queue")
  3. find roots for the Arabic words that have none                                    (ai_roots)
  4. write meanings for the Arabic words that have none, and check them                (ai_meanings)
  5. translate the glosses of every other word, and check those                        (ai_translate)
  6. check the links the dictionaries gave, which the app shows already                (ai_review, kind "check")

Every job needs one kind of model to propose (Gemini) and another to check (Workers AI, Groq, OpenRouter), each with
a daily quota of its own. So two lanes run side by side: the proposing models go through the jobs in this order, and so
do the checking ones, each starting a job only when nothing of the one before is left for it. When a job
runs out of work its models move on to the next by themselves, in the same run. A lane whose models have all used
up their day stops, and the next run starts again at the first job that still has work.
"""
from __future__ import annotations

import threading
import time
from collections import defaultdict
from dataclasses import dataclass, field, replace
from pathlib import Path
from typing import Callable

from . import LANGS, ai_meanings, ai_review, ai_roots, ai_translate
from .ai_models import Reviewer, beyond_translations, for_top_words

JOBS = ("translations", "linking", "roots", "meanings", "other translations", "dictionary links")
STRONG_MINUTES = 60.0       # an often busy strong model gets no more than this part of a run for the top words
LATE_MINUTES = 8.0          # how long past its time a run waits for the last answers before it writes its results


@dataclass
class Models:
    light: list[tuple[Reviewer, ai_translate.Setup]]        # Gemini's models with the bigger daily quotas
    strong: list[tuple[Reviewer, ai_translate.Setup]] = field(default_factory=list)   # better, about 20 requests a day each
    second: Reviewer | None = None       # checks links
    checker: Reviewer | None = None      # checks translations and written meanings

    @property
    def proposers(self) -> list[tuple[Reviewer, ai_translate.Setup]]:
        return [*self.strong, *self.light]


@dataclass
class Settings:
    langs: list[str]
    out_dir: Path
    max_minutes: float = 0
    batch: int = 40
    batch_second: int = 20
    check_batch: int = 15
    translate_batch: int = 0
    limit: int = 0                  # most meanings to propose a link for
    translate_limit: int = 0
    check_limit: int = 0
    second_opinion_on_none: bool = False
    skip: frozenset = frozenset()   # names of JOBS to leave out
    check_translations: bool = True
    pause: float = 20.0             # seconds the checking lane waits for new work


@dataclass
class Report:
    did: dict = field(default_factory=lambda: defaultdict(int))
    waiting: dict = field(default_factory=dict)
    lines: list[str] = field(default_factory=list)
    asked_keys: dict = field(default_factory=dict)
    items: list = field(default_factory=list)
    counts: dict = field(default_factory=dict)
    order: list = field(default_factory=list)      # (lane, job) in the order they had work
    late: bool = False                             # an answer was still awaited when the run ended


def _alive(models: list) -> bool:
    return any(m is not None and not m.stopped for m in models)


def _members(pool: Reviewer | None) -> list[Reviewer]:
    return [] if pool is None else list(getattr(pool, "members", [pool]))


def members(*pools: Reviewer | None) -> list[Reviewer]:
    """Every checker in these pools, each once."""
    return list({id(m): m for pool in pools for m in _members(pool)}.values())


def work(models: Models, words: "Words", index: ai_review.Index, s: Settings, log: Callable[[str], None] = print, **review) -> Report:
    """Run both lanes until their work, their models or the time run out. `review` goes to ai_review.run."""
    started, rep = time.monotonic(), Report()
    ai_review.begin_run()
    tout, mout, rout = s.out_dir / "translations", s.out_dir / "meanings", s.out_dir / "roots"
    counts: dict = {}
    items = ai_review.review_items(index, s.langs, counts=counts, out_dir=s.out_dir, **review) if not {"linking", "dictionary links"} <= s.skip else []
    if items:
        ai_review.carry_votes(items, s.out_dir, index.aliases)
    prepared = (items, counts)
    rep.items, rep.counts = items, counts
    proposing = threading.Event()             # set while the first job's translations are still being made
    proposing.set()
    done_proposing = threading.Event()

    def left() -> float:
        """Minutes left (0 = no limit)."""
        return max(0.01, s.max_minutes - (time.monotonic() - started) / 60) if s.max_minutes else 0.0

    def out_of_time() -> bool:
        return bool(s.max_minutes) and (time.monotonic() - started) / 60 >= s.max_minutes

    def did(lane: str, job: str, n: int) -> None:
        if n:
            rep.did[lane, job] += n
            if (lane, job) not in rep.order:
                rep.order.append((lane, job))

    spent: dict[str, int] = defaultdict(int)       # the limits are for the whole run, not for each job

    def allowance(what: str, limit: int) -> int | None:
        """What is left of a limit (0 = there is none); None when it is used up."""
        return (limit - spent[what] if limit > spent[what] else None) if limit else 0

    def translate(job: str, units: list, strong_minutes: float) -> None:
        team = [(m, setup, min(left() or strong_minutes, strong_minutes) if (m, setup) in models.strong else left())
                for m, setup in models.proposers if not m.stopped]
        limit = allowance("translate", s.translate_limit)
        if units and team and limit is not None:
            tr = ai_translate.run_team(units, team, out_dir=tout, batch=s.translate_batch, limit=limit, log=log)
            spent["translate"] += tr.asked
            did("propose", job, tr.translated)
            rep.waiting["propose", job] = tr.waiting

    def link(lane: str, job: str) -> None:
        proposers = [m for m, _ in models.light if not m.stopped] if lane == "propose" else None
        second = models.second if lane == "check" else None
        limit = allowance("link", s.limit) if lane == "propose" else 0
        if not items or limit is None or not (proposers or _alive(_members(second))):
            return
        res = ai_review.run(s.langs, proposers, second, out_dir=s.out_dir, index=index, batch=s.batch, batch_second=s.batch_second,
                            limit=limit, max_minutes=left(), second_opinion_on_none=s.second_opinion_on_none,
                            kind="queue" if job == "linking" else "check", prepared=prepared, log=log)
        slot = "gemini" if lane == "propose" else "workers"
        did(lane, job, res.asked[slot])
        if lane == "propose":
            spent["link"] += res.asked[slot]
        rep.waiting[lane, job] = res.waiting[slot]
        rep.asked_keys.update(dict.fromkeys(res.asked_keys))

    top_checker = for_top_words(models.checker)
    top_keys = {u.key for u in words.top}
    # A gloss can belong to a top word and to a rarer one: only a checker trusted with the top words sees it.
    shared = [u for u in words.rest if u.key in top_keys]
    rarer = [u for u in words.rest if u.key not in top_keys]

    def check_translations(job: str, *parts: tuple[list, Reviewer | None]) -> int:
        """Check these glosses, each part by its own checkers."""
        n, waiting = 0, {}
        for k, (units, checker) in enumerate(parts):
            limit = allowance("check", s.check_limit)
            if not units or limit is None or not s.check_translations or not _alive(_members(checker)):
                continue
            cr = ai_translate.check_run(units, checker, out_dir=tout, batch=s.check_batch, limit=limit, max_minutes=left(), log=log)
            spent["check"] += cr.asked
            did("check", job, cr.checked)
            rep.did["rejected", job] += cr.not_acceptable
            rep.did["mended", job] += cr.repaired
            waiting[k] = cr.waiting
            n += cr.checked
        if waiting:
            rep.waiting["check", job] = sum(waiting.values())
        return n

    def propose_lane() -> None:
        try:
            if "translations" not in s.skip:
                translate("translations", words.top, STRONG_MINUTES)
            proposing.clear()
            for job in JOBS[1:]:
                if job in s.skip or out_of_time() or not _alive([m for m, _ in models.proposers]):
                    continue
                if job in ("linking", "dictionary links"):
                    link("propose", job)
                elif job == "roots":
                    r = ai_roots.ask(words.rootless, [m for m, _ in models.light], ai_roots.FIRST, out_dir=rout, max_minutes=left(), log=log)
                    did("propose", job, r.asked)
                    rep.waiting["propose", job] = r.waiting
                elif job == "meanings":
                    # Only the strong models, whose small quota linking leaves unused: on 120 rare words (Dec 25) they
                    # had about 98 of 100 meanings right, and the light one about 80.
                    r = ai_meanings.write(words.unmeaned, [m for m, _ in models.strong], out_dir=mout, max_minutes=left(), log=log)
                    did("propose", job, r.written + r.unknown)
                    rep.waiting["propose", job] = r.waiting
                else:
                    translate(job, words.rest, STRONG_MINUTES)
        finally:
            proposing.clear()
            done_proposing.set()

    def check_lane() -> None:
        checkers = [*_members(models.checker), *_members(models.second)]
        others = beyond_translations(models.checker)
        while _alive(checkers) and not out_of_time():
            last_pass = done_proposing.is_set()
            before = sum(n for (lane, _), n in rep.did.items() if lane == "check")
            while "translations" not in s.skip:
                # New translations of the top words keep coming: stay with them until the translators are through.
                n = check_translations("translations", (words.top, top_checker))
                if n and not s.check_limit:
                    continue
                if not proposing.is_set() or out_of_time() or not _alive(_members(top_checker)):
                    break
                time.sleep(s.pause)
            for job in JOBS[1:]:
                if job in s.skip or out_of_time():
                    continue
                if job in ("linking", "dictionary links"):
                    link("check", job)
                elif job == "roots":
                    r = ai_roots.ask(words.rootless, _members(others), ai_roots.SECOND, out_dir=rout, batch=ai_roots.SECOND_BATCH, max_minutes=left(), log=log)
                    did("check", job, r.asked)
                    rep.waiting["check", job] = r.waiting
                elif job == "meanings":
                    r = ai_meanings.check_run(others, out_dir=mout, max_minutes=left(), log=log)
                    did("check", job, r.checked)
                    rep.waiting["check", job] = r.waiting
                else:
                    check_translations(job, (shared, top_checker), (rarer, models.checker))
            if last_pass and sum(n for (lane, _), n in rep.did.items() if lane == "check") == before:
                return                        # nothing new came since the pass before
            if s.check_limit and last_pass:
                return
            if not last_pass:
                done_proposing.wait(s.pause)

    broken: list[BaseException] = []

    def lane(f: Callable[[], None]) -> Callable[[], None]:
        def go() -> None:
            try:
                f()
            except BaseException as e:        # a bug in one lane must not pass in silence, nor cost the other its work
                broken.append(e)
        return go

    threads = [threading.Thread(target=lane(f), daemon=True) for f in (propose_lane, check_lane)]
    for t in threads:
        t.start()
    for t in threads:
        t.join(max(0.0, started + (s.max_minutes + LATE_MINUTES) * 60 - time.monotonic()) if s.max_minutes else None)
    if any(t.is_alive() for t in threads):    # the answers it has are saved already; the one it waits for may still come while the results are made
        rep.late = True
        log(f"An answer was still awaited {LATE_MINUTES:g} minutes after the time was up; the run ends without it.")
    if broken:
        raise broken[0]
    if out_of_time():
        log(f"Stopped after {s.max_minutes:g} minutes; the next run carries on.")
    return rep


@dataclass
class Words:
    """What the jobs work through, most used words first."""
    top: list = field(default_factory=list)         # glosses of the top words (ai_translate.Unit)
    rest: list = field(default_factory=list)        # glosses of every other word
    unmeaned: list = field(default_factory=list)    # Arabic words with no meaning (ai_meanings.Word)
    rootless: list = field(default_factory=list)    # Arabic words with no root (ai_roots.Word)


def read_words(top: int = ai_translate.TOP_WORDS, quiet: bool = False) -> Words:
    from .publish import prepare
    _, concepts, L, _ = prepare(quiet=quiet)
    first = ai_translate.units_from(L, concepts, top)
    asked = {u.key: set(u.targets) for u in first}
    # A gloss of a top word can lack one more language in a rarer word: that one is asked for here.
    rest = [replace(u, targets=more) for u in ai_translate.units_from(L, concepts, 0)
            if (more := [t for t in u.targets if t not in asked.get(u.key, ())])]
    return Words(first, rest, ai_meanings.words_from(L, concepts), ai_roots.words_from(L, concepts))
