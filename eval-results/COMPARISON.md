# Multi-agent swarm evaluation · 28 December 2026

Full passes rose from **2 to 7 out of 27**. Workflow errors rose from **2 to 8**. The single agent returned the most correct values. The Reviewed swarm passed the most complete cases, including two drafts its own Critic disputed.

## Same tasks, same scoring

Each architecture ran once on each of the same nine synthetic cases with gpt-5.4-mini. The original questions, records, expected answers, rotating order and grading code were unchanged. Each result has three named values. A full pass requires all three values and all required source IDs in the corresponding paragraphs. Failed workflows earn zero. The grader scores the last Reviewed draft even when disputed. No human approved these drafts.

| System | Correct / 27 | Correct with sources / 27 | Full passes / 9 | Errors / 9 | Model steps |
| --- | ---: | ---: | ---: | ---: | ---: |
| Single | 7 → 13 | 7 → 11 | 1 → 2 | 0 → 3 | 9 → 9 |
| Orchestrated | 10 → 12 | 10 → 11 | 1 → 2 | 1 → 1 | 53 → 49 |
| Reviewed | 7 → 11 | 7 → 10 | 0 → 3 | 1 → 4 | 68 → 55 |
| Combined | 24 → 36 | 24 → 32 | 2 → 7 | 2 → 8 | 130 → 113 |

## Correct values per case

Each cell shows before → after, out of three. A star marks a full pass. A 3 without a star means at least one citation was missing.

| Case | Single | Orchestrated | Reviewed |
| --- | ---: | ---: | ---: |
| Order reconciliation | 0 → 0 | 0 → 0 | Error → Error |
| Cohort reversal | 1 → Error | 2 → 1 | 1 → Error |
| Render dependencies | 0 → 2 | 2 → 3 | 2 → 1 |
| Incident windows | 0 → Error | 0 → 3★ | 0 → Error |
| Three-site inventory | 0 → 3 | Error → Error | 0 → 3★ |
| Account lists | 0 → Error | 1 → 0 | 0 → Error |
| **Quantitative / 18** | **1 → 5** | **5 → 7** | **3 → 4** |
| Incident ownership | 3★ → 3★ | 0 → 0 | 2 → 3★ |
| Release exceptions | 1 → 3★ | 3★ → 3★ | 2 → 3★ |
| Asset lineage | 2 → 2 | 2 → 2 | 0 → 1 |
| **Evidence / 9** | **6 → 8** | **5 → 5** | **4 → 7** |

## What changed

- Every system can use the same bounded server calculator. For named fields and common calculation requests, the Writer returns formulas or categories in structured output. The server evaluates formulas, checks for conflicting explicit assignments, and records the math. Models can still supply wrong operands or a numeric constant.
- For broad multi-record questions, the Orchestrator fills gaps in source assignments. Researchers can select complete records by ID. The Writer can inspect verified supporting records alongside the Analyst's summary. The Orchestrated team assigned the required evidence and chose the expected route on 9/9 tasks. Required evidence reached the Writer without branch errors on 7/9.
- Automatic rewrites require a verifiable source excerpt for every objection. In the release case the Critic helped correct Quartz from HOLD to SHIP, then disputed the correct decision. An authentic quote can still be misinterpreted.
- Temporary connection and service errors can retry once per step, at most twice per workflow. No transient retry fired in the full rerun. Four requests were rejected by the API. The retained error messages do not identify the precise cause. Four more reports failed the calculation or conflict check. The combined validation message does not distinguish these causes.

## Timing and cost

| Mean seconds per attempt | Single | Orchestrated | Reviewed |
| --- | ---: | ---: | ---: |
| Quantitative | 2.71 → 2.48 | 8.37 → 7.62 | 13.20 → 8.51 |
| Evidence | 2.08 → 2.02 | 7.48 → 7.70 | 13.61 → 11.19 |

Early failures shorten average times. The evidence suite cost an estimated US$0.06450 before and US$0.06530 after. The 23 rerun workflows with known usage cost an estimated US$0.15793 in total. Four lacked usage, so a full cost comparison is unavailable.

## Reproduction and limits

The [quantitative](http://127.0.0.1:3007/evals?suite=complex) and [evidence](http://127.0.0.1:3007/evals?suite=evidence) pages show the saved results. Run again makes paid calls. The [original checklist](../CHECKLIST.md) records the quantitative baseline as counts. Original [evidence reports](../app/evals/evidence-run.json) are retained. The [quantitative export](after-quantitative.json) and [evidence export](after-evidence.json) contain every scored attempt. All 27 were independently rescored against the unchanged grader.

An earlier [five-workflow diagnostic](diagnostic-partial.json) showed the models skipping prompt-only calculations. These five completed workflows cost an estimated US$0.04801, plus any charge for an interrupted request. After implementing the structured formula format, the complete benchmark restarted from the first case. No partial results were mixed into either comparison column.

This is one trial on known cases. Scores measure named values and source IDs. They cannot establish that explanations are sound, isolate the effect of any one change, or show a repeatable advantage for either swarm.
