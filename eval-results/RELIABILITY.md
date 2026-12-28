# Reliability rerun · 28 December 2026

**27/27 reports passed, up from 7/27.** The final live run had zero workflow errors, zero retries and zero local Analyst recoveries. Six Reviewed reports were still disputed by the Critic. None were marked human-approved.

Each architecture ran once on the same six quantitative and three evidence tasks in the same rotating order, using gpt-5.4-mini. I compared the immediately previous run with one complete run after the last output change. Diagnostic attempts are separate. The question text, records, expected answers, citation requirements and grader were unchanged.

| System | Errors | Correct values | Correct with citations | Full passes | Mean seconds | Model calls |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Single | 3 → 0 | 13 → 27 | 11 → 27 | 2 → 9 | 2.32 → 1.16 | 9 → 9 |
| Orchestrated | 1 → 0 | 12 → 27 | 11 → 27 | 2 → 9 | 7.64 → 7.61 | 49 → 50 |
| Reviewed | 4 → 0 | 11 → 27 | 10 → 27 | 3 → 9 | 9.41 → 10.63 | 55 → 64 |
| Total | 8 → 0 | 36 → 81 | 32 → 81 | 7 → 27 | | 113 → 123 |

## Correct values per task

Each cell counts correct values out of three. A full pass requires all three values with all required source IDs in the same paragraphs. Previously, Single missed two inventory citations and Orchestrated missed one delivery citation despite getting all three values correct. Every final answer met the citation requirements.

| Task | Single | Orchestrated | Reviewed |
| --- | ---: | ---: | ---: |
| Order reconciliation | 0 → 3 | 0 → 3 | Error → 3 |
| Cohort reversal | Error → 3 | 1 → 3 | Error → 3 |
| Render dependencies | 2 → 3 | 3 → 3 | 1 → 3 |
| Incident windows | Error → 3 | 3 → 3 | Error → 3 |
| Three-site inventory | 3 → 3 | Error → 3 | 3 → 3 |
| Deduplicated accounts | Error → 3 | 0 → 3 | Error → 3 |
| Incident ownership | 3 → 3 | 0 → 3 | 3 → 3 |
| Release exceptions | 3 → 3 | 3 → 3 | 3 → 3 |
| Asset lineage | 2 → 3 | 2 → 3 | 1 → 3 |

## What happened to the eight failures?

The old exports combined HTTP 400 and 404 under one message. They also combined formula and consistency failures. They did not retain rejected model outputs. A separate replay of each failed workflow identified failure modes, with some uncertainty about the original events.

| Original failure | Evidence from the diagnostic replay |
| --- | --- |
| Reviewed ledger | Previous request rejection after four calls. Replay passed after revision. |
| Reviewed cohort | Previous request rejection after four calls. Replay instead put a sentence describing two groups in the calculation slot. |
| Reviewed incident windows | Previous request rejection after four calls. Replay used a count of intervals in place of total duration. |
| Orchestrated inventory | The Analyst returned HTTP 400 with code invalid_response. The provider disclosed no deeper cause. |
| Single cohort | Both original rate formulas evaluated correctly before validation failed. Replay passed. A later trial found conflicting assignments in the swarm versions. |
| Single incident windows | Original validation failed before any calculation was logged. Replay returned guessed constants and missed all three values. |
| Single account lists | The original run evaluated three counts before failing validation. Replay supplied a prose instruction and a string of IDs as formulas. |
| Reviewed account lists | Replay reproduced a calculation failure with a comma-separated list of IDs where a scalar count was required. |

## What changed

The three systems share [local tools](../lib/server/tools/index.ts) that parse familiar record formats, enumerate measurements and preserve supporting source IDs. They calculate ledger adjustments, pooled rates, schedule timing, overlap thresholds, transfers, versioned links and approval rules. They compute from the supplied records without reading the grader. On broad tasks a table scan finds supporting rows and each Researcher can retain those from its assigned batch. The Writer selects a measurement for each requested field. The server renders the summary, values, methods and citations from those selections. Free-form tasks still have a separate path.

An Analyst invalid_response can fall back to verified local measurements, with a visible recovery message and unknown cost. Permission failures remain errors. If an automatic rewrite fails calculation validation, the disputed first draft remains inspectable and the workflow still scores as an error. Error messages identify the stage and separate arithmetic, source-selection and consistency failures.

## What this demonstrates

These are **tool-assisted results on familiar data formats**. The tools do most of the calculation and evidence tracing. The single agent received the same support and matched both swarms, with fewer calls. This result does not establish a general multi-agent advantage or guarantee correctness on unfamiliar records. The original grader checks named values and reference IDs. It does not grade every explanatory sentence or the Critic's reasoning.

The Critic disputed the ledger, cohort, schedule, account lists, ownership and release decisions. All nine Reviewed first drafts already had all three correct cited values. The Critic can still make mistakes, including reversing numerical comparisons.

The final run used 118,631 tokens at an estimated US$0.15043. The eight diagnostic replays had US$0.05817 of known usage plus one unknown charge. The [intermediate numerical run](reliability-intermediate.json) cost about US$0.11171 and passed 14/18 before the final label and summary fix. Earlier failures can end early, so mean time alone is a poor reliability measure.

## Verification

- [Previous quantitative run](after-quantitative.json) and [previous evidence run](after-evidence.json)
- [Final quantitative run](reliability-quantitative.json) and [final evidence run](reliability-evidence.json)
- [Regression tests](../tests/reliability.test.ts) cover changed numbers, shuffled IDs, changed version links, cycles, invalid rewrites and provider errors.
- [Snapshot tests](../tests/snapshots.test.ts) independently regrade the saved reports and check the model, order and workflow count. Run npm test locally without making API calls.
