# Course Back

A sponsor puts up a reward per seat. A learner takes a seat with a small deposit and writes, in their own words and in any language, an explanation of the course's question. GenLayer validators read the explanation against the sponsor's two to four key ideas. If every idea is covered and nothing contradicts them, the learner gets the deposit back plus the reward. If not, they try again, up to three failed readings.

The contract is [`contracts/course_back.py`](contracts/course_back.py) (GenVM v0.4, Studio v0.123 with fees).

## What the validators are asked

There is one asking per order. **Forward** shows QUESTION, KEY_IDEAS, EXPLANATION. **Backward** shows EXPLANATION first and lists the ideas reversed, and its answers are mapped back. For each idea the model answers `covered`, `missing` or `unclear`, and for the whole text whether it `contradicts` an idea: `yes`, `no` or `unclear`.

| Mask | Built from |
|---|---|
| `C` / `M` / `U` per idea | covered in both orders / missing in both / anything else |
| `-Y` / `-N` / `-U` | contradicts in both / in neither / anything else |

| Outcome | When | Effect |
|---|---|---|
| **pass** | every idea `C` and `N` | after the 10-minute appeal window: deposit + reward to the learner |
| **fail** | any `M`, or `Y` | one failed reading; at the third, deposit + reward go to the sponsor |
| **unclear** | anything else | nothing moves, no fail counted |

Code decides the outcome from the mask, not the model. Every validator reruns both askings and agrees only if the whole mask is equal.

## Checked before any model runs

- An explanation that contains a key idea word for word is refused.
- An explanation already read in this course, after case and spacing are normalised, is refused. This stops copying another learner.
- Text must be one line with no control or bidirectional-override characters. Persian ZWNJ is allowed. Angle brackets and their look-alikes are fenced to round brackets.
- The model sees the question, the ideas, the explanation and an appellant's reason. It never sees an address, an amount or an id.

## Appeal

**Who:**
- The learner may appeal a fail.
- The sponsor may appeal a pass.

**When and what it costs:** once, inside the window, staking a quarter of the deposit.

**How it is decided:** both askings run again with the reason fenced as one party's argument.

**Result:**
- A better result for the appellant replaces the first one, and the stake comes back.
- Otherwise the stake goes to the other side.

## Money

All money moves as credit inside the contract:
- `deposit()` adds credit.
- `withdraw()` pays out all of your free credit.
- `open_course` holds reward × seats from the sponsor's credit.
- `close_course` returns the rewards of untaken seats once the course ends.
- `lapse` sends an unfinished seat's deposit and reward to the sponsor after the end.

`stats().balance_owed` always equals what the contract holds.

## Tests

```bash
pip install -r requirements-dev.txt
pytest tests/ -q                 # offline: a stub runtime and scripted validators, no network
npm ci && node tests/on_chain/smoke.mjs   # against Studio, with throwaway accounts
```

### The on-chain run

One run of `tests/on_chain/smoke.mjs` on Studio (chain 61999), contract
`0xc3Ed82c5b426c5842087460107800e05095acfCF`: 38 checks, 0 failed
([run-checks.txt](tests/on_chain/run-checks.txt), every transaction in
[run-record.json](tests/on_chain/run-record.json)). Among them: an English
explanation read `CCC-N` and passed; one written to leave out the appeal idea
read `CMC-N`, failed, and its appeal was upheld; the same learner's Persian
explanation then read `CCC-N` and passed; an unanswered seat lapsed to the
sponsor after the course ended; and the contract held exactly what it owed
before every withdrawal.

The site offers ready-made texts for the demo lesson. Every wording in
`web/lib/samples.ts` was handed to the validators once
(`web/tools/try-samples.mjs`, test contract `0xc3Ed82c5b426c5842087460107800e05095acfCF`):
18 of 18 read as their button says
([sample-checks.txt](tests/on_chain/sample-checks.txt)).

## The site

`web/` is the Next.js site (a classroom blackboard; Persian text gets its own
face and direction wherever it appears). It reads contract
`0xBF5C6005482cF188A7B12e13d1106BE1d3C5C8D0`. A demo sponsor, derived on the
server from `DEMO_KEY`, signs only `deposit` and `open_course` for two fixed
demo courses, one in English and one in Persian; nothing a visitor types is
signed by it.

```bash
cd web && npm ci && npm run build && DEMO_KEY=0x... npm start
```

## Limits

- The validators judge whether the explanation covers the ideas, not whether it is elegant.
- A learner who paraphrases another learner's explanation is not caught. Only an exact (normalised) copy is.
- Text only.

License: MIT.
