# Does selective orchestration save money?

28 December 2026 · [Auto results](http://127.0.0.1:3007/evals?suite=auto) · [Earlier run](http://127.0.0.1:3007/evals?suite=scale)

**Auto spent 42.3% less than Reviewed on the same 35 metered questions.** Mean workflow time fell 34.9% across all 36. The structured check tied, while the original text grader awarded Auto two fewer passes. The previous Single run was still the fastest and cheapest.

## What changed

The default chat mode used to start the Reviewed team for every request. The [router](../lib/routing.ts) now reads the question and source count locally before the first model call. It previews the decision while you type. [The server](../lib/server/pipeline.ts) makes its own decision and emits a routing event. A user can override the choice using the mode selector. No paid classifier, extra discovery call or automatic escalation after a failure is involved.

The [36 cases](../lib/scale.ts) used the same gpt-5.4-mini model and two existing checks. We kept the first Auto result for each question, including errors. Up to five workflows ran concurrently, as in the earlier run. The comparison uses the [saved baseline](swarm-scale-first.json), saving the cost of rerunning three controls. The new run used the later citation fixes. Network conditions and generation can vary, so the changes cannot all be attributed to routing. These were known cases.

| Metric | Earlier Single | Earlier Orchestrated | Earlier Reviewed | Auto |
|---|---:|---:|---:|---:|
| Original text grader | 31/36 | 33/36 | 34/36 | 32/36 |
| Structured field and citation check | 33/36 | 33/36 | 35/36 | 35/36 |
| Mean seconds | 3.60 | 8.31 | 9.57 | 6.23 |
| Median seconds | 3.57 | 8.18 | 8.96 | 5.63 |
| Model steps | 36 | 106 | 108 | 46 |
| Workflow errors | 2 | 1 | 1 | 1 |
| Estimated spend with reported usage, USD | 0.13024 | 0.26852 | 0.32258 | 0.19273 |
| Workflows with known usage | 35 | 35 | 35 | 36 |

One Reviewed workflow lacked usage data. For a fair cost comparison, exclude the same question from both sides. On these 35 questions, the estimated cost fell from US$0.32258 to US$0.18625. The prior Single run was missing a different question. On its 35 matched cases, Single cost US$0.13024 and Auto cost US$0.18487, a 41.9% premium for Auto. Costs use the project's token rates. Time includes failures, measured on the server through report completion or failure.

## Where the money went

| Auto route | Questions | Model steps | Field check | Mean seconds | Estimated USD |
|---|---:|---:|---:|---:|---:|
| Single | 31 | 31 | 30/31 | 5.62 | 0.14984 |
| Reviewed | 5 | 15 | 5/5 | 9.97 | 0.04290 |

All 36 attempts together used 82,174 tokens and zero retries. The team handled design selection, event access, quality control, maintenance priority and league tie resolution. This mix reflects the inputs. The rules are English heuristics. They can miss a hard problem or overreact to a word such as “rank”.

## What failed

The real failure was court booking. The Writer selected incompatible inputs for the calculator and returned no report after 18.24 seconds. Automatic reruns would add cost, so the failed attempt stays visible. The earlier Reviewed failure was a different case, studio hire, which Auto passed.

The original text grader flagged three other reports. For fabric it read the first operand of a length expression as the answer. For message routing it read starting nodes as final destinations. For magazine printing it confused the print quantity with the number of sheets. The existing [field check](../lib/structured-audit.ts) confirmed the requested answers and source IDs in all three. Both grades remain visible. Neither verifies every sentence or measures how many extra citations were unnecessary.

## Verification

The [export](auto-36.json) includes the decision, reason, usage, report and issues for each case. Run `npm test` for the [routing and regrading tests](../tests/selective.test.ts). They do not call the paid API. The [checksums](auto-36.sha256) identify the routing and grading code used for the rerun. To reconstruct the earlier runtime in a disposable copy, reverse [the routing changes](selective-runtime.patch) before following the steps in [the expanded benchmark](EXPANDED.md).
