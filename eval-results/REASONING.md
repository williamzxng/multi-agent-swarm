# Does independent review help?

[Open the comparison](http://127.0.0.1:3007/evals?suite=reasoning) · 28 December 2026

The final Reviewed run passed 35 of 36 questions. Single passed 32 and Auto passed 35. On the original grader, Reviewed won 4 head-to-head, lost 1 and tied on the rest. The exact paired test gave p = 0.375. A single run on known questions cannot establish consistent superiority.

## Live results

Pass counts are out of 36. The original grader checks the complete report. The second check validates each named result and its sources. Both count errors as failures. Time is mean server wall time per question including failed attempts, with up to five workflows in flight. Costs use the project’s estimated token rates in USD.

| Version | Mode | Original | Fields + sources | Errors | USD | Seconds | Model steps |
|---|---|---:|---:|---:|---:|---:|---:|
| Prior | single | 31 | 33 | 2 | 0.13024* | 3.60 | 36 |
| Prior | reviewed | 34 | 35 | 1 | 0.32258* | 9.57 | 108 |
| Prior | auto | 32 | 35 | 1 | 0.19273 | 6.23 | 46 |
| Independent drafts | single | 32 | 32 | 2 | 0.15989 | 5.44 | 36 |
| Independent drafts | reviewed | 31 | 34 | 0 | 0.42836 | 10.15 | 108 |
| Independent drafts | auto | 34 | 34 | 0 | 0.21830 | 6.37 | 52 |
| Scope restriction | reviewed | 32 | 33 | 1 | 0.46632* | 11.92 | 115 |
| Scope restriction | auto | 34 | 34 | 0 | 0.22276 | 6.59 | 52 |
| Calculated summaries | single | 32 | 32 | 2 | 0.15989 | 5.44 | 36 |
| Calculated summaries | reviewed | 35 | 36 | 0 | 0.38656 | 9.21 | 108 |
| Calculated summaries | auto | 35 | 35 | 0 | 0.21307 | 6.33 | 52 |

An asterisk marks partial usage. Each of the original Single and Reviewed sets had one unmetered question. The intermediate run also had unmetered usage. Full charges are unknown. Today's 144 unique attempts had US$1.44113* in metered workflow estimates, counting each shared result once. The cost of the comparison includes development attempts.

## What changed

The Analyst and Writer solve each task independently in parallel. The Analyst works back from constraints while the Writer applies changes in order. Both get copies of verified records. The server checks calculations, matches field names, flags potential missing operand sources and compares values. The Critic must compare differing named answers before selecting a complete draft. Only a grounded objection permits an automatic correction. An invalid candidate can be discarded if the other survives validation.

The first pass mixed starting figures and results in some summaries. Restricting characters in the generated scope sentence produced garbled text, so the final version builds the lead from resolved answers and source IDs. A field still needs all its sources in its own paragraph. Auto now sends time-boundary calculations for review.

## How to reproduce the comparison

Use the Reasoning tab and click Run again for a new paid run. Each question goes through Auto and its complementary route. That measures both routes once, with Auto sharing its underlying result. Auto chose Reviewed eight times. The first pass ran 72 workflows, then we kept the 36 fresh, unchanged Single controls and reran the entire team set twice. Auto therefore combines actual decisions and responses from the respective batches. The later batches contained more concurrent team work, so timing comparisons include different loads. The prior team run predates some citation fixes. The questions, records, model and both grading functions remained fixed. No system received the answer keys.

[First pass](reasoning-first.json) · [Second pass](reasoning-second.json) · [Final pass](reasoning-36.json) · [Prior comparison](SELECTIVE.md)

## Misses on the final comparison

- **Single** · Court booking audit (Writer · A calculation selected incompatible sources.) · Scanner performance (Missing, conflicting or incorrect · Percentage=8) · Studio fee (Writer · A calculation contained an invalid expression.) · Video edit length (Missing, conflicting or incorrect · Selected=1260)
- **Reviewed** · Elevation survey (Missing, conflicting or incorrect · Ascent=301)
- **Auto** · Scanner performance (Missing, conflicting or incorrect · Percentage=8)

## What the misses mean

The Elevation survey section reports `Ascent=301` and correctly explains the sum as `175+126`. The text grader interpreted “Ascent is 175+126” as a second assignment of 175. The structured check verified all 108 requested values and required sources. The grading logic and scores were left unchanged. Passing the source check does not verify every sentence or exclude unnecessary citations.

Reviewed recovered all four Single misses. In the warehouse and bookmobile cases, the Critic chose the Analyst when the Writer had made an incorrect calculation. Eight cases had just one valid draft after validation. The Critic flagged two summaries for formatting, on Streaming download and Evaporation experiment. Both used the correct assignments in their sections. These two drafts would still require human attention. Auto's one miss was a rate of 0.08 reported where the question requested 8 percent.

On the 35 matched questions with usage for both versions, Reviewed rose from US$0.32258 to US$0.37645, up 16.7%. Across all 36 the final Auto route cost 44.9% less than final Reviewed and was 31.3% faster on average. Single remained fastest and cheapest.
