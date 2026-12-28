# Does the swarm win consistently?

28 December 2026 · gpt-5.4-mini · [Expanded dashboard](http://127.0.0.1:3007/evals?suite=scale)

**Reviewed led by three reports under the original rules and two under a separate field check. The evidence for a repeatable advantage is weak.** One of the two differences on the field check was a failed request. The other was a league ranking. On the 34 questions where all three produced reports, Reviewed passed 34, Single 33 and Orchestrated 32 under that check. Keep the single agent for routine work where price and speed matter.

## First attempts on 36 new questions

The [cases](../lib/scale.ts), answer keys, grader and runtime were fixed before the first API calls. Each system received the same question and records once. The server withheld the keys. All used the same model, calculator and validation rules. No specialised measurement tool matched. Up to five workflows ran together. The system starting first rotated within each group. Timing includes contention and failed attempts.

A pass needs three correct values and all required source IDs in the corresponding paragraphs. Workflow errors count as zero. All [108 original results](swarm-scale-first.json) remain in the denominator. A Critic dispute does not prevent a draft from being scored.

| Original grader | Single | Orchestrated | Reviewed |
|---|---:|---:|---:|
| Full reports | 31/36 | 33/36 | 34/36 |
| Calculations | 9/12 | 11/12 | 10/12 |
| Decisions | 10/12 | 10/12 | 12/12 |
| Reconciliation | 12/12 | 12/12 | 12/12 |
| Correct fields | 97/108 | 105/108 | 104/108 |
| Correct fields with required sources | 97/108 | 101/108 | 104/108 |
| Completed | 34 | 35 | 35 |
| Mean time | 3.60 s | 8.31 s | 9.57 s |
| Model calls | 36 | 106 | 108 |
| Tokens on metered workflows | 58,472 | 127,069 | 151,258 |
| Estimated USD on metered workflows | 0.13024 | 0.26852 | 0.32258 |
| Metered USD per original pass | 0.00420 | 0.00814 | 0.00949 |

On paired questions, Reviewed beat Single three times, lost zero and tied 33 times. Orchestrated won four, lost two and tied 30 times. Exact two-sided McNemar p-values were 0.250 and 0.688 respectively. Only questions with different outcomes inform that test. These synthetic tasks share formats. One run per question cannot measure variability across repeated runs or support a broad claim about real research tasks.

Reviewed is a different workflow from Orchestrated. It skips the supervisor and adds a Critic. Both use an Analyst and Writer on these broad tasks. The first Reviewed drafts already had 104 fully cited fields. The only rewrite retained the same score. The Critic flagged an unsupported wind farm explanation on a different report. There is no demonstrated accuracy gain from rewriting here.

## Checking the grader

The original text matcher interpreted “the order is 150 magazines” as a second answer to a question about sheets. It also treated “Ticket income: Income(…)” as a conflicting categorical assignment. Inspection confirmed the single and reviewed magazine answers both gave 2,907 sheets. The single theatre answer gave 5,376 credits.

The [secondary check](../lib/structured-audit.ts) was added after the run. It checks every exact named field against the same key, requires its sources, rejects invalid and duplicate IDs and checks for conflicting explicit equals assignments. It does not assess every statement in prose. It leaves the original grader and results untouched.

| Secondary check | Single | Orchestrated | Reviewed |
|---|---:|---:|---:|
| Full reports | 33/36 | 33/36 | 35/36 |
| Calculations | 11/12 | 11/12 | 11/12 |
| Decisions | 10/12 | 10/12 | 12/12 |
| Reconciliation | 12/12 | 12/12 | 12/12 |
| Correct, fully cited fields | 99/108 | 101/108 | 105/108 |

Reviewed won two paired comparisons and lost none under this rule (p = 0.50). Orchestrated won two and lost two (p = 1). One single-agent request failed on event access. All systems failed studio hire. The single selected incompatible calculator inputs, and both teams failed during the Analyst request. The single also returned placeholders for the league standings. Orchestrated omitted required alternatives on the film and design selections.

**Coverage is different from precision.** The reviewed reports included 137 additional citation IDs across 105 correct fields beyond the minimum keys. Some document exclusions and other context. The benchmark cannot establish whether every added citation was necessary. Only 31 of those fields matched the minimum set exactly.

## Savings on the same 12 questions

[Original results](swarm-blind-first.json) and [intermediate rerun](lean-matched.json) · [Dashboard](http://127.0.0.1:3007/evals?suite=blind)

| Metric | Before | Rerun |
|---|---:|---:|
| Single passes | 9/12 | 11/12 |
| Orchestrated passes | 9/12 | 11/12 |
| Reviewed passes | 10/12 | 11/12 |
| Correct fields missing citations | 5 | 1 |
| Calls | 155 | 83 |
| Tokens | 169,205 | 113,720 |
| Estimated USD | 0.30941 | 0.24009 |
| Reviewed USD | 0.15226 | 0.10760 |

Estimated total cost fell 22.4%, Reviewed cost fell 29.3% and calls fell 46.5%. Several changes landed together, including an earlier routing fix. These estimates describe an intermediate rerun on known questions. They do not isolate any single change or measure the final version on new inputs.

For broad, explicitly named tasks with no specialised measurements, eligible live teams read assigned records locally. This replaces paid copying and removes an independent relevance vote. The Analyst still checks scope. Focused research keeps the model path. The Critic receives evidence text once. The server carries citations across linked answers, accepted Analyst plans and unchanged supported sections during revision.

## Follow-ups on known problems

These tests happened after the unseen run and are excluded from its score.

- [Shared choices](citation-followup.json) passed 9/9 across the roster, film and design cases. All 27 answers included the required sources. Writers can now select a shared pool of alternatives, including eliminated options. Only fields comparing the pool inherit those sources.
- [Race timing](citation-timing.json) passed 2/3. The earlier Orchestrated citation omission was resolved. Reviewed included warmups. A [partial correction reminder](citation-timing-amended.json) also scored 2/3. After [flagging possible practice observations](citation-timing-scope.json), all three passed. These hints keep the full records available and may still be misinterpreted.
- [Wind farm](citation-status.json) passed 3/3. The original Reviewed report had the correct numbers but omitted support for excluding Farm C. The Writer can now cite up to the record limit directly. Both its new summary and its generation explanation cite the offline status and previous observation, records 7 and 8.

The final changes have only targeted checks. A new blind run is needed to measure their general effect.

## Cost and verification

This work made 165 workflow attempts across the matched rerun, expanded benchmark and targeted checks. The metered subtotal was **US$1.121**. The expanded benchmark contributed US$0.72134. Three workflows lacked complete usage, one per architecture, so full charges are unknown. The dashboard sums only workflows with complete usage and divides that subtotal by passes for partial unit costs. Estimates use the project's configured rates. The historical baseline is excluded from new spend.

Run `npm test` to regrade the stored reports without API calls. The tests verify scenario coverage, answer keys for the quantitative groups, paired outcomes, inherited evidence, local reads and missing usage. The [post-run changes](after-scale.patch) can be reverse-applied in a disposable project copy to reproduce the [expanded runtime](scale-frozen.sha1). Reversing [the earlier changes](after-matched.patch) next reproduces the [matched runtime](lean-matched.sha1). Both sets of file checksums were verified.
