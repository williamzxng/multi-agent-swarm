# Does the swarm beat one agent?

28 December 2026 · gpt-5.4-mini · one first attempt per system per new question

## Unseen evaluation

| System | Full passes | Correct values | Fully cited values | Errors | Mean time | Model calls | Estimated USD |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Single | 9/12 | 30/36 | 29/36 | 2 | 3.69 s | 12 | 0.044 |
| Orchestrated | 9/12 | 33/36 | 31/36 | 1 | 10.40 s | 69 | 0.113 |
| Reviewed | 10/12 | 36/36 | 34/36 | 0 | 13.17 s | 74 | 0.152 |

The Reviewed team won on the gauge and tank questions and lost on equipment checkout. Both missed the weighted course question and both passed eight others. The difference is one case. The comparison measures the whole workflow, including extra calls, time and cost. A single trial on twelve synthetic questions cannot establish a general advantage.

All twelve initial Reviewed drafts had correct values. Eleven passed the citation check. The Critic requested one rewrite, which lost the source for a pass mark and reduced full passes to ten. It also missed the omitted substitution rule on equipment checkout. The lead came from the work before review on this run.

The one-call baseline failed on an invalid formula, a report format limit and an incomplete chain of citations. Orchestration delivered the expected evidence on all twelve tasks. Its reports exceeded a format limit once and omitted required citations twice. Correct values alone do not establish sound reasoning.

[First-attempt results](swarm-blind-first.json) · [Questions and answer keys](../lib/blind.ts) · [Saved dashboard](http://127.0.0.1:3007/evals?suite=blind)

## Previous failures

Four questions accounted for seven failed workflows in the two preceding final runs. Each row uses the same four questions and three architectures. This is a development set.

| Run | Single | Orchestrated | Reviewed |
| --- | ---: | ---: | ---: |
| [Previous holdout](holdout-final.json) and [second set](transfer-final.json) | 3/4 | 1/4 | 1/4 |
| [Independent classification](swarm-regression-v1.json) | 3/4 | 4/4 | 3/4 |
| [Protected status records](swarm-regression-v2.json) | 3/4 | 3/4 | 3/4 |
| [Timeline audit](swarm-audit-final.json) | 2/4 | 4/4 | 3/4 |

The Analyst examines the starting point, population and each field's evidence separately. Research selections are keyed to assigned IDs. A potential rule stays visible even when other records are excluded. The initial Writer omits evidence rejected by both stages or classified as already applied with a matching temporal marker. The Critic can inspect the original records, including exclusions. Classification can still be wrong. The Reviewed team counted an earlier loss twice on the production case.

## Method

The runtime and grading rules were frozen before writing eight quantitative and four decision or lookup tasks. The same model, Writer calculation tools, data and grader applied to all three systems. No specialised measurement tables matched. Expected answers were withheld from agents. Three workflows ran concurrently per suite. The regression and first unseen runs overlapped, so timings include contention. Costs are estimates based on reported tokens.

The grader requires all three named values and their prescribed IDs in the same paragraphs, rejects conflicting assignments and scores workflow errors as zero. It cannot judge every sentence or whether every additional source was relevant. Tests independently recompute the values and rescore the saved reports.

The [file checksums](audit-frozen.sha1) identify the code used for the first attempts. The [subsequent changes](after-blind.patch) cover the Critic and routing follow-ups. Reversing that patch in a copy of the project restores the frozen evaluation runtime.

## Critic follow-up

The app renders citations from the reference list. The Critic now checks that list explicitly. It also classifies quantities so the server can challenge fractional counts of indivisible items while accepting continuous measurements. This check depends on the model choosing the correct quantity type. The follow-up uses all sixteen already seen questions and is excluded from the headline benchmark.

The [follow-up](swarm-review-guard.json) passed 13/16, unchanged overall. The reviewer accepted fractional measurements correctly, but the Writer rounded away evidence of an earlier counting mistake in the production problem. A course report again exceeded a format limit, and the roster lost one citation. The review changes alone did not improve the total.

## Direct handoff follow-up

One five-call run had three Researchers, a Writer and a Critic. All peers sent their records straight to the Writer. For broad, multi-field Reviewed questions without specialised measurements, the server now schedules the independent Analyst even when all peers choose a direct handoff. This remains within the eight-step budget. Only verified assignments enter this audit.

On the [final matched rerun](swarm-audit-rerun.json), Reviewed passed 4/4 with 12/12 cited values, Orchestrated passed 3/4 with 12/12 values and 9/12 cited, and Single passed 3/4 with 9/12 cited. The remaining failures were missing citations for the race results in Orchestrated and abstention on ceramic production in Single. All twelve workflows completed. This run tested the four earlier problems only. The revised runtime has not been tested on another independent unseen set.

The live runs in this update cost an estimated US$0.90 in total, including development runs, the unseen test and both follow-ups.
