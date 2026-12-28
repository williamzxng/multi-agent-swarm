# General reasoning evaluation

28 December 2026 · gpt-5.4-mini · nine questions per suite · one attempt per system per full run

Every pass requires all three values and their required source IDs in the same paragraphs. Errors count as zero. The Critic's decision is independent of the score. These checks do not evaluate every sentence or penalise every unnecessary citation.

| Run | Full passes | Correct values | Cited values | Workflow errors | Mean seconds | Estimated USD |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original holdout](holdout-first.json) | 8/27 | 40/81 | 38/81 | 3 | 6.08 | unknown |
| [First complete revision](holdout-intermediate.json) | 18/27 | 72/81 | 63/81 | 0 | 9.80 | 0.229 |
| [Shared evidence revision](holdout-general.json) | 24/27 | 77/81 | 74/81 | 0 | 15.80 | 0.373 |
| [Final holdout](holdout-final.json) | 24/27 | 74/81 | 74/81 | 0 | 11.07 | 0.262 |
| [Second dataset, first use](transfer-first.json) | 18/27 | 57/81 | 57/81 | 5 | 16.59 | 0.388 |
| [Second dataset, after fixes](transfer-final.json) | 23/27 | 69/81 | 69/81 | 1 | 10.19 | 0.244 |

A separate [high-effort diagnostic](high-effort-diagnostic.json) was stopped after all three completed workflows returned no usable answer. Its recorded cost was US$0.095. Recorded calls across these new runs total an estimated US$1.59. Interrupted calls may have incurred additional charges. Each suite runs up to three workflows concurrently. The last two pairs of suites overlapped, so latency includes contention. Older runs include early failures.

The first use of the second dataset tested transfer. Its misses informed the final revision, so the last two rows measure different stages. Neither final result is an independent estimate on unseen questions. The original scenarios, first export and grader were unchanged. No specialised measurement table matched any of the 18 questions. The new general tools and reasoning settings applied to all systems.

## Final results across both sets

| System | Passed | Cited fields | Average seconds | Estimated USD |
| --- | ---: | ---: | ---: | ---: |
| Single | 17/18 | 51/54 | 3.83 | 0.061 |
| Orchestrated | 15/18 | 47/54 | 10.05 | 0.150 |
| Reviewed | 15/18 | 45/54 | 18.00 | 0.295 |

The orchestrated team delivered the required evidence in 18/18 cases. Both teams included warmups in race results and subtracted an earlier loss from a quantity that already reflected it. The orchestrated team also misapplied an escort exception. The single agent abstained on the production case. A Reviewed dispatch report contained the right values but a research branch failed, so it scored zero. The original export did not retain the branch reason. Future exports include safe branch diagnostics.

The Critic disputed seven passing reports and cleared a wrong production answer. A correct calculation cannot fix incorrectly selected inputs. A further evaluation should assess eligibility decisions independently and measure how often review corrects a bad draft or damages a good one. Keep the next dataset unseen until those changes are frozen.
