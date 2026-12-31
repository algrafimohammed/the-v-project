"""JSON Schemas for every line of the JSONL master data.

Tag values are checked against data/tags.json in validate.py, so the vocabulary
lives in one place and the web app can show its labels.
"""
LANG = {"enum": ["ar", "en", "it", "fa"]}
SOURCE = {
    "type": "object",
    "required": ["type"],
    "additionalProperties": False,
    "properties": {
        "type": {"enum": ["dictionary", "ai", "human", "author"]},
        "name": {"type": "string", "minLength": 1},
        "date": {"type": "string", "pattern": r"^\d{4}-\d{2}-\d{2}$"},
        "ref": {"type": "string"},
    },
    "allOf": [{"if": {"properties": {"type": {"const": "dictionary"}}}, "then": {"required": ["type", "name"]}}],
}
STATUS = {"enum": ["proposed", "approved", "rejected"]}
TEXT = {"type": "string", "minLength": 1, "maxLength": 200}

CONCEPT = {
    "type": "object",
    "required": ["id", "kind", "gloss", "sources", "status"],
    "additionalProperties": False,
    "properties": {
        "id": {"type": "string", "pattern": r"^[a-z][a-z0-9_]*$", "maxLength": 64},
        "kind": {"enum": ["meaning", "use"]},
        "gloss": {
            "type": "object",
            "required": ["ar", "en", "it", "fa"],
            "additionalProperties": False,
            "properties": {k: TEXT for k in ("ar", "en", "it", "fa")},
        },
        "refs": {"type": "object", "additionalProperties": {"type": "string"}},
        "sources": {"type": "array", "minItems": 1, "items": SOURCE},
        "status": STATUS,
        "note": {"type": "string"},
    },
}

ENTRY = {
    "type": "object",
    "required": ["id", "lang", "lemma", "pos", "kind"],
    "additionalProperties": False,
    "properties": {
        "id": {"type": "string", "pattern": r"^(ar|en|it|fa):[^:]+$"},
        "lang": LANG,
        "lemma": TEXT,
        "vocalized": TEXT,
        "translit": TEXT,
        "pos": {"enum": ["noun", "verb", "adjective", "adverb", "preposition", "particle", "interjection", "phrase"]},
        "kind": {"enum": ["word", "phrase"]},
        "forms": {"type": "array", "items": TEXT, "uniqueItems": True},
        "variety": {"type": "string"},
        "root": TEXT,
        "ipa": TEXT,
        "etymology": {"type": "string", "minLength": 1, "maxLength": 600},
    },
}

LINK = {
    "type": "object",
    "required": ["entry", "concept", "rank", "pos", "sources", "status"],
    "additionalProperties": False,
    "properties": {
        "entry": {"type": "string"},
        "concept": {"type": "string"},
        "rank": {"type": "integer", "minimum": 1},
        "pos": ENTRY["properties"]["pos"],
        "vocalized": TEXT,
        "tags": {
            "type": "object",
            "additionalProperties": False,
            "properties": {
                c: {"type": "array", "items": {"type": "string"}, "minItems": 1, "maxItems": 2, "uniqueItems": True}
                for c in ("usage", "region", "period", "register", "domain", "function")
            },
        },
        "example": {
            "type": "object",
            "required": ["text"],
            "additionalProperties": False,
            "properties": {"text": TEXT, "translation": {"type": "object", "additionalProperties": TEXT}},
        },
        "history": {"type": "string", "minLength": 1, "maxLength": 600},
        "sources": {"type": "array", "minItems": 1, "items": SOURCE},
        "status": STATUS,
        "confidence": {"type": "number", "minimum": 0, "maximum": 1},
        "review": {
            "type": "object",
            "required": ["by", "date"],
            "additionalProperties": False,
            "properties": {
                "by": TEXT,
                "date": TEXT,
                "votes": {"type": "array", "items": {"type": "object"}},
                "note": {"type": "string"},
            },
        },
    },
}

# --- The dictionary layer in data/linked/ (built from Wiktionary by `link-wiktionary`) ---------

SENSE_ID = {"type": "string", "pattern": r"^(ar|en|it|fa):[^|]+\|[a-z_]+\|([0-9a-f]{8}(-[0-9]+)?|word)$"}
LINKED_CONCEPT = {
    "type": "object",
    "required": ["id", "kind", "gloss", "anchor", "sources", "status"],
    "additionalProperties": False,
    "properties": {
        "id": {"type": "string", "pattern": r"^(wk_[0-9a-f]{12}|wn_[0-9]{8}-[nvar]|wd_Q[0-9]+|nel_[0-9]+)$"},
        "kind": {"const": "meaning"},
        "gloss": {"type": "object", "required": ["en"], "additionalProperties": False, "properties": {"en": TEXT, "it": TEXT}},
        "wordnet": {"type": "array", "minItems": 1, "uniqueItems": True, "items": {"type": "string", "pattern": r"^[0-9]{8}-[nvar]$"}},
        "wikidata": {"type": "array", "minItems": 1, "uniqueItems": True, "items": {"type": "string", "pattern": r"^Q[0-9]+$"}},
        "concepticon": {"type": "array", "minItems": 1, "uniqueItems": True, "items": {"type": "string", "pattern": r"^[0-9]+$"}},
        "definition": TEXT,
        "anchor": {"type": "string", "pattern": r"^en:[^|]+\|[a-z_]+$"},
        "sources": {"type": "array", "minItems": 1, "items": SOURCE},
        "status": STATUS,
    },
}
LINKED_LINK = {
    "type": "object",
    "required": ["concept", "sense", "word", "pos", "confidence", "method", "source", "status"],
    "additionalProperties": False,
    "properties": {
        "concept": {"type": "string"},
        "sense": SENSE_ID,
        "word": TEXT,
        "vocalized": TEXT,
        "pos": {"type": "string", "pattern": r"^[a-z_]+$"},
        "gloss": TEXT,
        "confidence": {"type": "number", "minimum": 0, "maximum": 1},
        "method": {"type": "string"},
        "source": {"const": "dictionary"},
        "dictionaries": {"type": "array", "minItems": 1, "uniqueItems": True, "items": {"enum": [
            "Wiktionary", "Princeton WordNet 3.0", "Arabic WordNet", "MultiWordNet", "ItalWordNet", "Persian WordNet",
            "Wikidata", "Italian Wiktionary", "NorthEuraLex"]}},
        "gl": {"enum": ["it", "ar", "fa"]},
        "status": STATUS,
    },
}
QUEUE_ITEM = {
    "type": "object",
    "required": ["sense", "word", "pos", "gloss", "reason"],
    "additionalProperties": False,
    "properties": {
        "sense": SENSE_ID,
        "word": TEXT,
        "pos": {"type": "string", "pattern": r"^[a-z_]+$"},
        "gloss": {"type": "string", "minLength": 1, "maxLength": 300},
        "reason": {"enum": ["ambiguous", "no-translation", "no-table"]},
        "gl": {"enum": ["it", "ar", "fa"]},
        "src": {"enum": ["itwikt", "wikidata", "northeuralex"]},
        "candidates": {"type": "array", "items": {"type": "string"}, "minItems": 1, "maxItems": 5},
    },
}


# --- The AI review in data/ai/ (written by `ai-review`, `ai-decide` and `ai-resolve`) -----------

_AI_KEY = {"type": "string", "pattern": r"^[0-9a-f]{16}$"}
_CONCEPT_ID = {"type": "string", "pattern": r"^(wk_[0-9a-f]{12}|wn_[0-9]{8}-[nvar]|wd_Q[0-9]+|nel_[0-9]+)$"}
_DAY = {"type": "string", "pattern": r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$"}
_REASON = {"type": "string", "maxLength": 160}
AI_VOTE = {
    "type": "object",
    "required": ["key", "sense", "pick", "reason", "model", "date"],
    "additionalProperties": False,
    "properties": {
        "key": _AI_KEY, "sense": SENSE_ID, "pick": {"oneOf": [_CONCEPT_ID, {"type": "null"}]},
        "reason": _REASON, "model": TEXT, "date": _DAY,
        "side": {"enum": ["gemini", "workers", "own"]},
        "carried_from": _AI_KEY,
    },
}
AI_HUMAN = {
    "type": "object",
    "required": ["key", "sense", "pick", "by", "date", "from"],
    "additionalProperties": False,
    "properties": {
        "key": _AI_KEY, "sense": SENSE_ID, "pick": {"oneOf": [_CONCEPT_ID, {"type": "null"}]},
        "by": TEXT, "date": _DAY, "from": {"enum": ["disputed", "spotcheck", "check", "veto"]}, "note": TEXT,
        "carried_from": _AI_KEY,
    },
}
_AI_VOTE_SUMMARY = {
    "type": "object", "required": ["slot", "model", "pick", "reason"], "additionalProperties": False,
    "properties": {"slot": {"enum": ["gemini", "workers", "claude"]}, "model": TEXT,
                   "pick": {"oneOf": [_CONCEPT_ID, {"type": "null"}]}, "reason": _REASON},
}
_SIG = {"type": "string", "pattern": r"^[0-9a-f]{8}$"}
AI_TRANSLATION_SIGNATURE = {
    "type": "object",
    "required": ["id", "stage", "service", "model", "instructions", "run", "date"],
    "additionalProperties": False,
    "properties": {
        "id": _SIG, "stage": {"enum": ["translate", "write", "check", "repair", "judge"]}, "service": TEXT, "model": TEXT, "asked": TEXT,
        "instructions": {"type": "string", "pattern": r"^[0-9]+(-[a-z]+)?$"}, "items": {"type": "integer", "minimum": 1}, "run": TEXT, "date": _DAY,
    },
}
_TRANSLATED = {"type": "string", "minLength": 1, "maxLength": 900}      # ai_translate.LONGEST
AI_TRANSLATION = {
    "type": "object",
    "required": ["key", "from", "text", "lang", "gloss", "model", "date"],
    "additionalProperties": False,
    "properties": {
        "key": _AI_KEY, "from": LANG, "text": {"type": "string", "minLength": 1, "maxLength": 300},
        "pos": {"enum": ["noun", "verb"]},             # where the same text is a gloss of both
        "lang": LANG, "gloss": _TRANSLATED, "model": TEXT, "date": _DAY,
        "sig": _SIG,
        # a translation a checker mended: the text before, and every model that wrote it
        "before": _TRANSLATED, "hands": {"type": "array", "items": TEXT, "minItems": 2},
    },
}
AI_TRANSLATION_MISS = {
    "type": "object",
    "required": ["key", "date"],
    "additionalProperties": False,
    "properties": {"key": _AI_KEY, "date": _DAY},
}
AI_TRANSLATION_CHECK = {
    "type": "object",
    "required": ["key", "lang", "gloss", "ok", "model", "date", "version"],
    "additionalProperties": False,
    "properties": {
        "key": _AI_KEY, "lang": LANG, "gloss": _TRANSLATED,
        "ok": {"type": "boolean"}, "reason": {"type": "string", "maxLength": 160},
        "better": _TRANSLATED, "model": TEXT, "date": _DAY,
        "version": {"type": "string", "pattern": r"^[0-9]+$"}, "sig": _SIG,
        "problem": {"enum": ["missing", "added", "missing and added", "other"]},
    },
}
AI_TRANSLATION_HELD = {
    "type": "object",
    "required": ["key", "from", "text", "lang", "gloss", "model", "checker", "reason"],
    "additionalProperties": False,
    "properties": {
        "key": _AI_KEY, "from": LANG, "text": {"type": "string", "minLength": 1, "maxLength": 300},
        "pos": {"enum": ["noun", "verb"]},             # where the same text is a gloss of both
        "lang": LANG, "gloss": _TRANSLATED, "model": TEXT,
        "checker": TEXT, "reason": {"type": "string", "maxLength": 160},
        "better": _TRANSLATED,
        "before": _TRANSLATED, "hands": {"type": "array", "items": TEXT, "minItems": 2},
    },
}
AI_TRANSLATION_JUDGED = {
    "type": "object",
    "required": ["key", "lang", "gloss", "side", "final", "reason", "model", "date"],
    "additionalProperties": False,
    "properties": {
        "key": _AI_KEY, "lang": LANG, "gloss": _TRANSLATED,
        "side": {"enum": ["gemini", "checker", "own"]}, "final": _TRANSLATED,
        "reason": {"type": "string", "maxLength": 160}, "model": TEXT, "date": _DAY, "sig": _SIG,
    },
}
_MEANING = {"type": "string", "minLength": 1, "maxLength": 120}
AI_MEANING = {
    "type": "object",
    "required": ["key", "w", "v", "pos", "root", "meanings", "model", "date", "sig"],
    "additionalProperties": False,
    "properties": {
        "key": _AI_KEY, "w": TEXT, "v": TEXT, "pos": {"type": "string", "pattern": r"^[a-z_]+$"}, "root": TEXT, "pat": TEXT,
        "meanings": {"type": "array", "maxItems": 2, "uniqueItems": True, "items": _MEANING}, "model": TEXT, "date": _DAY, "sig": _SIG,
    },
}
AI_MEANING_CHECK = {
    "type": "object",
    "required": ["key", "meaning", "verdict", "model", "date", "version", "sig"],
    "additionalProperties": False,
    "properties": {
        "key": _AI_KEY, "meaning": _MEANING, "verdict": {"enum": ["right", "wrong", "unknown"]}, "reason": _REASON, "better": _MEANING,
        "model": TEXT, "date": _DAY, "version": {"type": "string", "pattern": r"^[0-9]+$"}, "sig": _SIG,
    },
}
AI_MEANING_HELD = {
    "type": "object",
    "required": ["key", "word", "pos", "root", "writer", "verdict", "reason"],
    "additionalProperties": False,
    "properties": {
        "key": _AI_KEY, "word": TEXT, "pos": TEXT, "root": TEXT, "pat": TEXT, "writer": _MEANING,
        "verdict": {"enum": ["wrong", "unknown"]}, "reason": _REASON, "checker": _MEANING,
    },
}
AI_MEANING_JUDGED = {
    "type": "object",
    "required": ["key", "meaning", "side", "final", "reason", "model", "date", "sig"],
    "additionalProperties": False,
    "properties": {
        "key": _AI_KEY, "meaning": _MEANING, "side": {"enum": ["writer", "checker", "own", "none"]},
        "final": {"type": "string", "maxLength": 120}, "reason": _REASON, "model": TEXT, "date": _DAY, "sig": _SIG,
    },
}
_ROOT = {"type": "string", "pattern": "^([ء-ي] [ء-ي] [ء-ي]( [ء-ي])?|none|unknown)$"}
AI_ROOT = {
    "type": "object",
    "required": ["key", "w", "v", "pos", "root", "model", "date", "sig"],
    "additionalProperties": False,
    "properties": {
        "key": _AI_KEY, "w": TEXT, "v": {"type": "string"}, "pos": {"enum": ["verb", "noun", "adj"]}, "root": _ROOT, "said": _ROOT,
        "model": TEXT, "date": _DAY, "sig": _SIG,
    },
}
AI_ROOT_HELD = {
    "type": "object",
    "required": ["key", "w", "v", "pos", "first", "second"],
    "additionalProperties": False,
    "properties": {
        "key": _AI_KEY, "w": TEXT, "v": {"type": "string"}, "pos": {"enum": ["verb", "noun", "adj"]},
        "gloss": {"type": "string", "maxLength": 120}, "first": _ROOT, "second": _ROOT,
    },
}
AI_ROOT_JUDGED = {
    "type": "object",
    "required": ["key", "w", "side", "final", "reason", "model", "date", "sig"],
    "additionalProperties": False,
    "properties": {
        "key": _AI_KEY, "w": TEXT, "side": {"enum": ["first", "second", "own", "unsure"]},
        "final": {"type": "string", "pattern": "^([ء-ي] [ء-ي] [ء-ي]( [ء-ي])?|none)?$"}, "reason": _REASON, "model": TEXT, "date": _DAY, "sig": _SIG,
    },
}
AI_REJECTED = {
    "type": "object",
    "required": ["concept", "sense", "word", "pos", "by", "date", "votes"],
    "additionalProperties": False,
    "properties": {
        "concept": _CONCEPT_ID, "sense": SENSE_ID, "word": TEXT,
        "pos": {"type": "string", "pattern": r"^[a-z_]+$"},
        "gloss": {"type": "string", "minLength": 1, "maxLength": 300},
        "by": TEXT, "date": _DAY, "votes": {"type": "array", "items": _AI_VOTE_SUMMARY},
    },
}
AI_LINK = {
    "type": "object",
    "required": ["concept", "sense", "word", "pos", "confidence", "method", "source", "sources", "status", "review"],
    "additionalProperties": False,
    "properties": {
        "concept": _CONCEPT_ID,
        "sense": SENSE_ID,
        "word": TEXT,
        "pos": {"type": "string", "pattern": r"^[a-z_]+$"},
        "gloss": {"type": "string", "minLength": 1, "maxLength": 300},
        "confidence": {"type": "number", "minimum": 0, "maximum": 1},
        "method": {"enum": ["ai-agree", "ai-judge", "ai-veto", "ai+human"]},
        "source": {"const": "ai"},
        "sources": {"type": "array", "minItems": 1, "items": {
            "type": "object", "required": ["type", "name"], "additionalProperties": False,
            "properties": {"type": {"enum": ["ai", "human"]}, "name": TEXT}}},
        "status": {"const": "approved"},
        "review": {
            "type": "object", "required": ["by", "date", "votes"], "additionalProperties": False,
            "properties": {"by": TEXT, "date": _DAY, "note": TEXT, "votes": {"type": "array", "items": _AI_VOTE_SUMMARY}},
        },
    },
}

# --- Trimmed open wordnets in data/wordnet/ (written by `trim-wordnet`) --------------------------

_WN_WORD = {
    "type": "object", "required": ["w", "by"], "additionalProperties": False,
    "properties": {"w": TEXT, "by": {"type": "array", "minItems": 1, "uniqueItems": True, "items": {"enum": ["awn", "mwn", "iwn", "fwn"]}}},
}
WORDNET_SYNSET = {
    "type": "object",
    "required": ["id", "pos", "gloss", "en"],
    "additionalProperties": False,
    "properties": {
        "id": {"type": "string", "pattern": r"^[0-9]{8}-[nvar]$"},
        "pos": {"enum": ["noun", "verb", "adj", "adv"]},
        "gloss": {"type": "string", "maxLength": 300},
        "en": {"type": "array", "minItems": 1, "items": TEXT},
        "ar": {"type": "array", "minItems": 1, "items": _WN_WORD},
        "it": {"type": "array", "minItems": 1, "items": _WN_WORD},
        "fa": {"type": "array", "minItems": 1, "items": _WN_WORD},
        "def": {"type": "object", "additionalProperties": False, "properties": {"it": {"type": "string", "minLength": 1, "maxLength": 300}}},
    },
}


# --- Extra dictionaries in data/sources/ and examples in data/examples/ -------------------------

SOURCE_ROW = {
    "type": "object",
    "required": ["w", "pos", "src"],
    "properties": {
        "w": TEXT, "pos": {"type": ["string", "null"]}, "v": TEXT, "id": {"type": "string", "pattern": r"^L[0-9]+$"},
        "src": {"enum": ["itwikt", "wikidata", "northeuralex", "lilak", "wold", "ipadict", "morphit"]}, "gl": {"enum": ["it"]},
        "concepticon": {"type": "string", "pattern": r"^[0-9]+$"},
        "ipa": {"type": "string", "minLength": 1}, "ety": {"type": "string", "minLength": 1, "maxLength": 600},
        "forms": {"type": "array", "maxItems": 40, "items": {"type": "string", "minLength": 1}},
        "s": {"type": "array", "minItems": 1, "items": {
            "type": "object", "required": ["g"], "properties": {
                "g": {"type": "string", "minLength": 1, "maxLength": 400}, "gl": {"enum": ["en", "it", "ar", "fa"]},
                "id": {"type": "string", "pattern": r"^L[0-9]+-S[0-9]+$"}, "item": {"type": "string", "pattern": r"^(Q[0-9]+|nel:[0-9]+)$"},
                "ex": {"type": "array", "maxItems": 2, "items": {"type": "string"}},
            }}},
        "t": {"type": "array", "items": {"type": "object", "required": ["s", "l", "w"]}},
    },
}
_EX_SENTENCE = {"type": "object", "required": ["id", "t"], "properties": {"id": {"type": "integer"}, "t": {"type": "string", "minLength": 1}}}
EXAMPLE_ROW = {
    "type": "object",
    "required": ["w", "ex"],
    "additionalProperties": False,
    "properties": {
        "w": TEXT,
        "ex": {"type": "array", "minItems": 1, "maxItems": 3, "items": {
            "type": "object", "required": ["id", "t"], "additionalProperties": False,
            "properties": {"id": {"type": "integer"}, "t": {"type": "string", "minLength": 1},
                           "tr": {"type": "object", "additionalProperties": False,
                                  "properties": {l: _EX_SENTENCE for l in ("ar", "en", "it", "fa")}}}}},
    },
}


# --- Sentences laid out across the languages, in data/sentences/ -------------------------------

_LANG = {"enum": ["ar", "en", "it", "fa"]}
_ELEMENT = {"type": "string", "pattern": r"^[a-z]+[0-9]*$"}
_NOTE_ID = {"type": "string", "pattern": r"^[a-z][a-z0-9-]*$"}
_SENTENCE_WORDS = {"type": "array", "minItems": 1, "maxItems": 24, "items": {
    "type": "object", "additionalProperties": False, "required": ["t", "e"],
    "properties": {"t": TEXT, "e": {"type": "array", "minItems": 1, "items": _ELEMENT}, "j": {"const": 1}},
}}
_ORDER = {"type": "object", "additionalProperties": False, "required": ["o"], "properties": {
    "o": {"type": "array", "minItems": 1, "items": {"anyOf": [
        {"type": "integer", "minimum": 0},
        {"type": "array", "minItems": 2, "maxItems": 2, "prefixItems": [{"type": "integer", "minimum": 0}, TEXT]},
    ]}},
    "n": _NOTE_ID, "usual": {"const": 1},
}}
_WAY = {"type": "object", "additionalProperties": False, "required": ["by", "words", "orders"], "properties": {
    "by": {"enum": ["tatoeba", "ai"]}, "tatoeba": {"type": "integer"}, "edited": {"const": 1},
    "words": _SENTENCE_WORDS, "orders": {"type": "array", "minItems": 1, "items": _ORDER},
    "grammar": {"type": "array", "items": _NOTE_ID},
    "notes": {"type": "object", "propertyNames": _ELEMENT, "additionalProperties": _NOTE_ID},
    "gaps": {"type": "array", "minItems": 1, "items": _ELEMENT},
}}
SENTENCE = {
    "type": "object", "additionalProperties": False, "required": ["id", "lang", "end", "tatoeba", "words", "to"],
    "properties": {
        "id": _NOTE_ID, "lang": _LANG, "end": {"enum": [".", "?", "؟", "!"]}, "tatoeba": {"type": "integer"}, "words": _SENTENCE_WORDS,
        "to": {"type": "object", "minProperties": 1, "propertyNames": _LANG, "additionalProperties": {"type": "array", "minItems": 1, "items": _WAY}},
    },
}
_FOUR = {"type": "object", "additionalProperties": False, "required": ["ar", "en", "it", "fa"], "properties": {l: TEXT for l in ("ar", "en", "it", "fa")}}
SENTENCE_NOTE = {
    "type": "object", "additionalProperties": False, "required": ["id", "kind", "source"],
    "properties": {
        "id": _NOTE_ID, "kind": {"enum": ["grammar", "order"]},
        "text": _FOUR, "change": _FOUR, "where": _FOUR, "uses": _FOUR,
        # Where it comes from: no note without one, and only sources whose license lets the app use them.
        "source": {"type": "object", "additionalProperties": False, "required": ["name", "url", "license", "says"], "properties": {
            "name": TEXT, "url": {"type": "string", "pattern": r"^https://\S+$"}, "license": {"enum": ["CC BY 4.0", "CC BY-SA 4.0"]}, "says": TEXT,
        }},
    },
    "if": {"properties": {"kind": {"const": "grammar"}}}, "then": {"required": ["text"]}, "else": {"required": ["change"]},
}
