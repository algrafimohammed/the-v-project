# Translation quality tests

- `sample-2026-12-24.jsonl`: 225 glosses, one target language each, for comparing translators and
  checks (`ai-probe`, tests starting with `q|`). `graded`: the random sample of Dec 23 with the grade
  (correct, close, wrong) of the translation in `first`; `fresh`: 25 more per language, picked at
  random on Dec 24 and not used while writing the new instructions.
- `sample-final-2026-12-24.jsonl`: 100 more per language, picked at random from the glosses not
  translated yet, kept unread for the last score of the setup that won the comparison. Scored on
  Dec 24 with Gemini 3.6 Flash and v7: 94.8% as translated, 96.4% of what is left after the check and
  repairs (289 of 300). It has been read now: the next setup needs a new sample.
- `rejected-2026-12-23.jsonl`: the 301 translations the first check had rejected by Dec 23, with its
  reasons, for testing repairs.
- `instructions.json`: the versions compared. v1 was used until Dec 23; v2 asks for every part and
  nothing else, with a stricter check; v3 adds worked examples, and a check that first writes what is
  missing, added or misspelled; v4 also lists the gloss's parts before translating; v5's
  check names the kind of problem and mends only missing or added parts;
  v6 also tells the check what each language does differently, like naming Arabic verbs in the past tense;
  v7 is v4 with rules against the kinds of mistakes that v2 and v4 still made (near words, a field's own term,
  glosses that can be read two ways). No example in them
  comes from the sample.
- `links.jsonl`: 240 links between meanings, for comparing linking instructions (`ai-probe`, tests starting with
  `q|links|`): 120 disputed ones with the judge's answer of Dec 25, and 120 where both models agreed, with the
  answer they gave. The agreed ones show what new instructions would lose. The judge also wrote the new rules, so
  its own answers favour them a little.

Nothing here is published or read by the app.
