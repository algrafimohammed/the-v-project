# AI review of unlinked meanings

The dictionaries (`data/linked/`) leave many meanings unlinked: they wait in
`data/linked/<lang>/queue-*.jsonl`. This folder holds what two AI models say about them, the
links that come out of it, and the models' later check of the dictionaries' own links.

**What the app shows** (the per-language downloads, `pipeline/wordpipe/publish.py`): the dictionary links in
`data/linked/`, minus `rejected/`, plus the AI links in `links/`. Dictionary links show right away,
marked with their Source tag `dictionary`; AI links show only after both models agree. Licence: CC BY-SA 4.0, like the rest of `data/`.

## How it works

**The jobs, in order** (`pipeline/wordpipe/ai_queue.py`). Each run goes through them by itself, and
starts one only when nothing of the one before is left for its models:

1. the glosses of each language's 3,000 most common words: translate, then check (step 0 below);
2. the unlinked meanings: propose a link, then a second vote (steps 1 to 4);
3. roots for the Arabic words that have none: ask one model, then another (`roots/`, below);
4. meanings for the Arabic words that have a root and a pattern but no meaning: write, then check
   (`meanings/`, below);
5. the glosses of every other word: translate, then check, as in step 0;
6. the dictionaries' own links, which the app shows already (step 5).

The models that propose (Gemini) and those that check (Workers AI, Groq, OpenRouter; Z.ai only for translations of words past the top 3,000) each go through
this list in a lane of their own, side by side, since each has its own daily quota: a slow check holds up no
translation, and the other way round. The checkers stay with the first job while its translations are still being
made. `--only "linking"` does one job, and can be given more than once.

**Arabic roots** (`roots/`, `pipeline/wordpipe/ai_roots.py`; it starts once linking is done; the repository
variable `AI_ROOTS` set to `off` stops it). A word's root comes from a dictionary, else the morphology analyzer, else the word's
shape (`roots.py`); this job asks about the verbs, nouns and adjectives still without one, about 5,650.
A light Gemini model names the root or says the word has none (borrowed words, names), and a checker names
it too without seeing that answer. A root is taken only when both name the same one, other words have it
already and its letters stand in the word, so none is made up. On 220 words with known roots (Dec 25),
Gemini and Workers AI's Gemma agreed on 163, and 154 of those were right. Where two models differ the word
waits in `roots/held.jsonl` for the Claude judge, when you ask: `python -m wordpipe ai-root-judge-list` and
`ai-root-judge-record`. The app marks these roots "AI".

**AI-written meanings** (`meanings/`, `pipeline/wordpipe/ai_meanings.py`; off until the repository
variable `AI_MEANINGS` is `on`). The words come from `data/morphology/ar-unmeaned.jsonl`: with another list there, the
words it no longer has drop out of the app and the queues by themselves. The roots and patterns in
`data/morphology/` cover thousands of Arabic words no dictionary here has an entry for (ناطحة). A
model writes a short English meaning for each, helped by its vowels, root, pattern and the meanings of
words of the same root, or says it doesn't know the word. Only the stronger Gemini models do this: on
120 rare words (Dec 25) about 98 of 100 of their meanings were right, and about 80 of the light one's. A model of another
maker then says "right", "wrong" or that it doesn't know the word, which sends it to one more. Only a
meaning found right shows in the app, with the Source tag `ai`; it is then translated and linked like
any other. The rest waits in `meanings/held.jsonl` for the Claude judge, when you ask:
`python -m wordpipe ai-meaning-judge-list` and `ai-meaning-judge-record`.

0. **Translations first.** Each run starts by translating the glosses of each language's 3,000
   most common words (the app's own ranking) into the languages they lack: about 70,000 glosses,
   mostly English ones into Arabic, Italian and Persian. They are kept in `translations/`, one per
   line with the model and date, marked machine translated; a dictionary's own gloss in a language
   always wins. Several Gemini models translate side by side, the languages taking turns: the stronger
   ones (`GEMINI_TRANSLATE_MODEL`, a list, default `gemini-helium,gemini-4-hydrogen,gemini-3.8-flash,gemini-3.6-flash`,
   `none` to leave them out) take the most common words, 40 glosses a request, until each has used up its
   own small daily quota (20 free requests on Dec 24); `gemini-3.1-flash-lite` (`GEMINI_TRANSLATE_LIGHT`, `none` to leave it out), 40 a
   request with a daily quota of its own; and the first light one, 20 a request. Each has the
   instructions that suited it best in the tests of Dec 24 (`quality/`). Linking gets what's left of
   the light ones' quota. A translation made with older instructions shows until its replacement is saved. `--skip-translations` leaves them out.

   **A second model checks them.** Meanwhile the checkers in
   `TRANSLATION_CHECKERS` (by default Workers AI, Groq, OpenRouter and, for the words past the top 3,000, Z.ai) are asked, for each gloss and its translations, whether
   each translation is acceptable: the same meaning in correct, natural language and the right
   script. Wording different from what the checker would write still passes. Most common words go
   first, 15 glosses a request, and a model never checks its own translations. A translation
   rejected only for a missing or an added part is mended by that checker, which changes nothing
   else, and goes to a model that hasn't touched it, of another maker when one is free. It isn't told
   about the repair. The app shows neither text until the mended one passes. After two repairs, or
   for any other problem (a wrong meaning, a misspelled word), it waits for the judge. A mended row
   keeps the text `before` and every model that wrote it (`hands`). An acceptable
   translation stays marked machine translated. One that is not acceptable is held back: it goes to
   `translations/checks/held.jsonl` with the checker's reason and its own suggestion, and the app
   leaves it out (`ai_translate.load_usable`) until the Claude judge decides, when you ask, as with
   the disputes. The judge keeps Gemini's translation, takes the checker's, or writes its own (a
   veto, for you to check); with many items it looks for patterns first. `python -m wordpipe
   ai-translation-judge-list` prints what waits with the rules, and `ai-translation-judge-record`
   saves the decisions in `translations/judged.jsonl`. Translations not checked yet still show.
   `--skip-translation-check` leaves the check out.

1. **Candidates.** For each queued meaning, `python -m wordpipe ai-review` finds up to six
   concepts it might share: the shortlist the dictionaries already gave (`candidates` of an
   `ambiguous` meaning), the concepts of the English words its gloss lists with the same part of
   speech ("ornament, decoration"), and concepts whose definitions share rare words with the gloss.
   A meaning with no candidate, an Italian-only gloss, or a gloss that only points to another word
   ("Judeo-Arabic spelling of …") is not sent; `meta.json` counts these as `no-candidates`.
   A meaning's answers are tied to its candidate list. When a new dictionary changes that list
   (a new concept, a changed definition), an answer that picked a concept still on the list is
   kept for the new list (`carried_from` names the old key), so it isn't asked again; a "none"
   is asked again, since the model never saw the new candidates.
2. **Gemini** (both light models) reads batches of 40 meanings and picks, for each, the candidate with the same
   meaning or "none".
3. **A second checker** gives a second opinion on every meaning Gemini linked, in batches of 20.
   The second checker is Cloudflare Workers AI, Groq or OpenRouter: the checkers in
   `SECOND_CHECKERS` take turns batch by batch, so each gets its share of every run even when the
   run's time ends first (each Groq model counts as one checker). A batch that fails at one goes on
   to the next, and when one reaches its limit for the day the others carry on. Every vote records the model that gave it (`groq/…`,
   `openrouter/…`, or the Workers AI model). The second vote is always filed under `workers`.
   Meanings Gemini found no match for are not sent (they stay unlinked), which keeps the checkers
   inside their free allowances; `--second-opinion-on-none` sends them too. Both models take
   the languages in turns, so each day's quota is shared by Arabic, English, Italian and Persian.
4. **Deciding** (`python -m wordpipe ai-decide`, run after every review):
   - both pick the same concept: the link is approved (`links/`, Source tag `ai`, method
     `ai-agree`, confidence 0.75), and 2% of these go to the spot-check queue;
   - they disagree: the meaning goes to `disputed-*.jsonl`;
   - both say none: no link.
5. **Dictionary links are checked later.** Links that come straight from the dictionaries
   (`data/linked/<lang>/links-*.jsonl`, Source tag `dictionary`) don't wait for this review: they
   are meant to show in the app as they are. Checking them is the review's lowest-priority job: it
   starts only once every other job is done, and any job added later (user entries, use tags) goes before it. The review checks them least confident first, with the link's concept as the only candidate. If Gemini confirms one, it stays.
   If Gemini says no, the second checker is asked too: both say no, the link goes to `rejected/` and the
   build leaves it out; they disagree, it waits in `disputed-*.jsonl`. `--skip-checks` leaves the
   dictionary links alone.
6. **Claude judges the disputes, when you ask.** There's no schedule; a run happens only when you
   ask for one in the channel, so it uses Claude usage only when you have some to spare. Claude
   first weighs the two answers and sides with one, which then wins 2 to 1 (method `ai-judge`). If
   it likes neither, it chooses freely, another option or no match, and that choice wins as a veto
   (method `ai-veto`). Every veto is listed in `vetoes-NNN.jsonl` for you to check, and a sample of
   the 2-to-1 decisions joins the spot checks. Judge votes are kept in `votes/claude/`.
7. **You decide the rest** with `python -m wordpipe ai-resolve --by Mohammed` (below). Your
   picks become links with method `ai+human`; a spot check you reject removes the AI link; for a
   dictionary link to check, `1` keeps it and `n` removes it.

The review is guarded: the instructions are fixed, the meanings are passed as JSON data that the
instructions say to treat only as text, the answer must be JSON in one fixed shape, and any answer
that is not one of that meaning's candidates is thrown away (that meaning is asked again next run).
Every vote keeps the model's name and its short reason.

## Files

| File | Written by | What |
| --- | --- | --- |
| `votes/gemini/<lang>-NNN.jsonl`, `votes/workers/<lang>-NNN.jsonl` | `ai-review`, append-only | One vote per line: `key`, `sense`, `pick` (concept id or null), `reason`, `model`, `date`. This is the cache: a meaning with a vote is not asked again. |
| `votes/claude/<lang>-NNN.jsonl` | `ai-judge-record`, append-only | Claude's judge votes, with `side`: `gemini`, `workers` or `own` (a veto). |
| `human.jsonl` | `ai-resolve`, append-only | Your decisions: `key`, `sense`, `pick`, `by`, `date`, `from` (`disputed`, `spotcheck`, `check` or `veto`). |
| `links/<lang>-NNN.jsonl` | `ai-decide` | Approved links, with both votes and reasons under `review`. |
| `rejected/<lang>-NNN.jsonl` | `ai-decide` | Dictionary links that both models (or you) rejected, with the votes. The app leaves these out. |
| `disputed-NNN.jsonl` | `ai-decide` | Meanings the models disagree on, with all candidates and both votes. |
| `spotcheck-NNN.jsonl` | `ai-decide` | The sample of agreed links for you to check. |
| `translations/<from>-NNN.jsonl` | `ai-review`, append-only | Machine translations of the top words' glosses: `key`, `from`, `text`, `lang`, `gloss`, `model`, `date`. `translations/meta.json` counts what's done. |
| `translations/signatures.jsonl` | `ai-review`, append-only | Who worked on a translation: `id`, `stage` (`translate`, `check`, `repair` or `judge`), `service`, `model` (the exact one that answered), `asked` (the name it was asked by, when different), `instructions` (their version), `items` (glosses a request), `run`, `date`. The rows of every stage name theirs in `sig`; rows from before Dec 24, 2026 have none. |
| `translations/quality.json` | `ai-review` | The share of checked translations rejected, by translator, instructions, checker, language and kind of gloss. `stands_out` marks a rate far from the rest, `too_few` a group too small to say. Rebuilt every run. |
| `translations/misses.jsonl` | `ai-review`, append-only | One line (`key`, `date`) each time a request came back without all of a gloss's translations. After two, the gloss waits behind the others. The job also stops for the run when fewer than a quarter of its last six requests' translations were usable, so linking gets the rest of the day's quota. |
| `translations/checks/<lang>-NNN.jsonl` | `ai-review`, append-only | The second model's check of each translation: `key`, `lang`, `gloss` (the translation checked), `ok`, and when not acceptable `problem` (`missing`, `added`, both, or `other`), `reason` and `better`; `model`, `date`, `version`. A changed translation is checked again. |
| `translations/checks/held.jsonl` | `ai-review` | The translations the check found not acceptable and the judge has not decided yet, with Gemini's translation, the checker's reason and suggestion. Rebuilt every run. |
| `translations/judged.jsonl` | `ai-translation-judge-record`, append-only | The judge's decisions: `key`, `lang`, `gloss` (Gemini's), `side` (`gemini`, `checker` or `own`, a veto), `final` (the translation the app shows), `reason`, `model`, `date`. |
| `usage.json` | `ai-review` | Workers AI neurons used so far today (UTC), so later runs that day stay inside the free allowance. |
| `vetoes-NNN.jsonl` | `ai-decide` | Disputes where Claude chose an answer neither model gave (a veto), for you to check. |
| `meta.json` | `ai-decide` | Counts per language: queued, with candidates, linked, no match, disputed, waiting; spot checks done and how many were wrong. |

Do not edit the files `ai-decide` writes; it rebuilds them from the votes and `human.jsonl`.

A run saves its results at the end. If main's AI review files changed meanwhile (another run, or
a pull request that touches `data/ai/`), the append-only files keep both sides' lines
(`.gitattributes`), main's `meta.json` is kept, and the run rebuilds the queues with `ai-decide`
before it pushes. If it still can't push, its results are kept for 30 days as the run's
`ai-review-unsaved` artifact, so nothing the models answered is lost.

A vote belongs to a `key` made of the meaning's id, its gloss, its candidates and the prompt
version. If the dictionaries are rebuilt and a meaning's candidates change, its old votes stop
counting and it is asked again. Changing the instructions (`PROMPT_VERSION` in
`pipeline/wordpipe/ai_models.py`) asks everything again.

## Running it

The GitHub Action `.github/workflows/ai-review.yml` runs the review and commits the results.
It uses these repository secrets (Settings > Secrets and variables > Actions):

| Secret | What |
| --- | --- |
| `GEMINI_API_KEY` | A Gemini API key from Google AI Studio (the free tier is enough). |
| `CLOUDFLARE_ACCOUNT_ID` | Your Cloudflare account id (Workers AI). |
| `CLOUDFLARE_API_TOKEN` | A Cloudflare API token with the Workers AI permission. |
| `GROQ_API_KEY` | A Groq API key from console.groq.com (free plan). |
| `OPENROUTER_API_KEY` | An OpenRouter API key from openrouter.ai (free models). |

A second checker without its secret is skipped. Without any of them the Action does nothing and
succeeds. It runs:

- **by hand**: Actions > ai-review > Run workflow. Set `limit` to a small number (say 40) for a
  test, and tick `dry_run` to get the results as a download instead of a commit;
- **four times a day**, at 02:30, 08:30, 14:30 and 20:30 UTC (05:30, 11:30, 17:30 and 23:30 Riyadh
  time), to work through the backlog with that day's free quota. One run's 290 minutes ran out before
  every checker had its turn. Gemini, Groq and OpenRouter say when their day is used up; Workers AI's
  neurons are counted across the day's runs in `usage.json`, so the runs together stay inside the
  free 10,000;
- **when user entries wait**: the contributions Worker (a later step) will send a
  `repository_dispatch` of type `review-entries`.

Optional repository variables (same settings page, Variables tab) change the models:
`GEMINI_MODEL` (linking, default `gemini-flash-lite-latest`), `GEMINI_TRANSLATE_MODEL` (the
stronger translators, see above), `GEMINI_TRANSLATE_LIGHT` (default `gemini-3.1-flash-lite`), `GEMINI_RPM` (requests per minute, default
10), `WORKERS_AI_MODEL` (default `@cf/google/gemma-4-26b-a4b-it`), and `WORKERS_AI_NEURONS_IN` /
`WORKERS_AI_NEURONS_OUT` (that model's neurons per million tokens, from Cloudflare's pricing page,
used to stay inside the budget).

All models work side by side, each at its own pace, and a batch that one can't answer goes to another.
OpenRouter's free models take about a minute per answer, so four requests to it run at once
(`OPENROUTER_LINES`), sharing its limits per minute and per day. No Gemma model checks what a Gemma model wrote.

The second checkers are set by one variable, `SECOND_CHECKERS`: their order, each optionally
capped at a number of requests a run, for example `workers,groq:30,openrouter:1000`. The default
is `workers,groq,openrouter`, each up to its own daily limit. The Run workflow form has a
`checkers` field to change it for one run. More variables, all optional:
`GROQ_MODELS` (default `openai/gpt-oss-120b,qwen/qwen3.8-27b,openai/gpt-oss-20b`, one checker
each), `GROQ_DAILY_TOKENS` (default 190000 per model), `GROQ_REQUESTS` (default 95 per model),
`GROQ_BATCH` (meanings per Groq request, default 10), `OPENROUTER_MODELS` (free models in the
order to try, default `z-ai/glm-5.3:free,nvidia/nemotron-3-ultra-550b-a55b:free,prime-intellect/intellect-4:free,nvidia/nemotron-3.5-super-vl:free,openrouter/free`; the last is OpenRouter's own router to any free model, and the vote records the model that answered) and
`OPENROUTER_REQUESTS` (default 990).

The translation check has its own variable, `TRANSLATION_CHECKERS`, in the same form: which
checkers check the translations, default `workers,groq,openrouter` (the whole squad); `off` turns
the check off, and `groq` alone leaves Workers AI and OpenRouter to linking. A checker in both
lists is shared: the translation check goes first and linking gets what is left of its daily
limits, so while translations are being checked, linking's second check mostly waits. A cap here, such as `groq:40`, limits only the translation check's share (40 requests per
Groq model), leaving the rest of Groq's day to linking. The translation check takes turns between
its checkers, so each one's own rate limit adds up.

### Limits and how long the backlog takes

- **Gemini**: the free tier caps requests per minute and per day; AI Studio's rate-limit page
  shows the caps for your key. A run stops Gemini when Google says the day's quota is used up.
  About 189,000 meanings have candidates, which is about 4,700 requests of 40; checking the
  316,000 dictionary links afterwards takes about 7,900 more.
- **Workers AI**: 10,000 free neurons a day (reset at 00:00 UTC). A run stops at about 9,000. With
  the default model one meaning costs about 3.7 neurons, so about 2,400 second opinions a day.
- **Groq** (free plan): each model allows about 100 requests and 200,000 tokens a day, and 8,000
  tokens a minute. One meaning costs about 350 tokens, so each model gives about 500 second
  opinions a day, about 1,500 for the three default models. Requests are kept to 10 meanings and
  2 a minute to stay under the per-minute cap.
  Checking translations costs about 70 tokens each (a gloss with its three translations in one
  item), so each Groq model checks about 2,500 translations a day, about 7,500 for the three, and
  Workers AI about 9,000 (about 1 neuron each). With about 200,000 translations of the top words
  that is about 12 days, most common words first; OpenRouter, once its free models answer, could
  add up to about 40,000 a day and bring it to about 4 days.
- **OpenRouter** (free models): 20 requests a minute and 50 requests a day, or 1,000 a day once the
  account has bought $10 of credit. At 20 meanings a request that is about 1,000 or about 19,800
  second opinions a day. Free models change; when one is gone, busy or used up the next in
  `OPENROUTER_MODELS` is tried.

When a service refuses a request, the run's log shows the service's own error message (with
anything that looks like a key removed), so a wrong key and a blocked network can be told apart.

On your own computer, with the keys in your environment:

```sh
cd pipeline
python -m wordpipe ai-review --limit 40     # ask about 40 meanings, then rebuild links and queues
python -m wordpipe ai-review --mock --limit 400   # no network: rule-based stand-ins, writes build/ai-mock/
python -m wordpipe ai-decide                # rebuild links and queues from the votes
python -m wordpipe ai-resolve --by Mohammed # go through disputed meanings and spot checks
```

A judging run (only when you ask for one):

```sh
python -m wordpipe ai-judge-list --limit 150 > judge.txt   # the rules and 150 disputes, one JSON line each
# Claude writes one answer per line: {"key": "...", "side": "gemini|workers|own", "pick": 2, "reason": "..."}
python -m wordpipe ai-judge-record answers.jsonl            # saves the votes and rebuilds links and queues
```

`ai-resolve` shows each meaning, its candidates and both votes. Type a candidate's number to
link it, `n` for no match, `s` to skip, `q` to stop. Commit `data/ai/` afterwards.
