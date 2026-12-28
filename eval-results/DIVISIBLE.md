# Does parallel execution save time?

29 December 2026 · gpt-5.4-mini · USD

## Two live rechecks

Only the two previous Parallel failures were rerun. Both passed all value and citation checks. Five model calls used 3,943 tokens with no retries. Estimated new spend was **$0.007911**.

| Case | Outcome | Time | Estimated USD |
| --- | --- | ---: | ---: |
| Quilt stock | The server recomputed the three remainders as 11, 11 and 32 | 4.80 s | $0.0047475 |
| Daily travel | The Writers selected cash for Oslo and a pass for Lima | 3.42 s | $0.0031635 |

| Comparison | Correct | Mean | Estimated USD for 36 |
| --- | ---: | ---: | ---: |
| Single, saved control | 35/36 | 3.39 s | $0.12765 |
| Parallel, previous full run | 34/36 | 2.68 s | $0.14235 |
| Parallel, 34 saved and two rechecked | 36/36 | 2.77 s | $0.14227 |

The revised table replaces both previous failures with the live rechecks. Parallel averaged 18.3% less time and cost 11.5% more than Single. Both rechecks took longer than their Single counterparts. On the 35 cases both systems got right, Parallel finished sooner 24 times. The records come from different runs and the two fixes targeted known failures. This comparison cannot establish an accuracy advantage on fresh questions.

[Two live receipts](divisible-two-live.json) · [Updated dashboard](http://127.0.0.1:3007/evals?suite=divisible) · [Previous full run](http://127.0.0.1:3007/evals?suite=divisible-reliability)

## Reliability rerun on the same 36 questions

**Parallel improved to 34/36 and was 21% faster on average than the saved Single baseline.** It missed the accuracy target by one case. A pass still requires every result and its sources. Errors count as failures.

| Run | Correct | Mean | Median | Estimated USD for 36 |
| --- | ---: | ---: | ---: | ---: |
| Single, saved control | 35/36 | 3.39 s | 3.40 s | $0.12765 |
| Parallel, first attempts | 11/36 | 2.19 s | 2.07 s | $0.15129 |
| Parallel, format retry | 20/36 | 2.55 s | 2.32 s | $0.11021 partial |
| Parallel, reliability rerun | 34/36 | 2.68 s | 2.62 s | $0.14235 |

On 33 cases both got right, Parallel was faster 24 times and averaged 2.71 s against 3.39 s. For four groups the matched means were 2.65 s and 3.74 s. The rerun allowed one workflow at a time, while the original controls allowed four. All 36 rerun workflows had overlapping Writer calls. Different provider conditions and the use of known questions limit generalisation.

Only the 36 Parallel workflows were billed again. The run used 108 model calls, 79,273 tokens and zero paid retries. The USD estimate uses the project's model rates. Auto selected Parallel for 30 of these runs. Combining those with six saved Reviewed results gives Auto 32/36, 2.95 s and $0.15870, with the old controls already paid.

Writers receive local variables tied to the original records. The server checks operands and can evaluate comparisons directly. If matching groups supply a consistent reusable expression, the server can recompute an invalid result using the affected group's own values. No such repair was needed or credited in this run. The project now distinguishes exhausted credits from time-based throttling. The rerun guard reserves one cent per upcoming Writer and pauses if the estimated total would exceed $0.25 or usage is missing. This is a local estimate, not an account spending limit.

**Two live misses.** All three stock-remainder calculations failed validation. The travel answer selected the wrong fare even though its explanation identified the cheaper option. After the run, local unit checks for whole lots and metered versus fixed prices corrected both on saved inputs. All 36 passed the offline regression check. That check used the same known cases. The separate live follow-up appears above.

[Dashboard](http://127.0.0.1:3007/evals?suite=divisible-reliability) · [36 live receipts](divisible-live-fix.json) · [Frozen code hashes](divisible-live-fix.sha256) · [Patch to restore the tested pipeline](divisible-live-fix.patch) · [Offline checks](../tests/parallel-reliability.test.ts)

**Original result.** In the first live test, Parallel beat Single on 8 of the 10 questions both got right. On those same questions, mean response time fell from 3.43 to 2.17 seconds, a 37% reduction. Single still delivered 35 correct answers against Parallel’s 11 and cost 16% less across the full set.

## First attempts on 36 unseen questions

| Mode | All fields and sources correct | Mean | Median | Model calls | Estimated cost for 36 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Single | 35/36 (97.2%) | 3.39 s | 3.40 s | 36 | $0.12765 |
| Parallel | 11/36 (30.6%) | 2.19 s | 2.07 s | 108 | $0.15129 |
| Reviewed | 31/36 (86.1%) | 5.41 s | 5.42 s | 105 | $0.28122 |
| Auto | 12/36 (33.3%) | 2.54 s | 2.26 s | 106 | $0.16745 |

Auto actually ran on every question. It selected Parallel 30 times and Reviewed six times. Each Auto response also supplies the observation for its selected mode. We ran the other two modes separately. The 108 distinct workflows used 249 model calls with complete usage, estimated at **$0.56016**. Adding the Auto row again would double-count work.

The faster all-attempt mean includes early failures. All 36 parallel workflows had overlapping server-side request intervals. The time to receive all valid results depends on the slowest Writer plus validation and merging. Splitting work also repeats instructions and increases the chance of one invalid response spoiling the whole answer.

| Groups per question | Both correct out of 12 | Parallel faster among those | Single mean when both correct | Parallel mean when both correct |
| --- | ---: | ---: | ---: | ---: |
| 2 | 3 | 2/3 | 3.14 s | 2.04 s |
| 3 | 3 | 3/3 | 3.15 s | 2.02 s |
| 4 | 4 | 3/4 | 3.86 s | 2.37 s |

These matched samples are small and selected by success. They cannot establish a general speed advantage. Each strategy also uses a different prompt and response format, so this compares the product routes as a whole.

## What failed and what changed

The calculator rejected 38 of 108 first-run worker expressions. That affected 25 questions, including 22 with a partial answer. Failed expressions were discarded, so their exact text is unavailable. The strict score counts an incomplete answer as a failure. One incorrect Single answer and five failed Reviewed workflows are also included.

A separate formatting retry on the **same questions** scored 20/36 for Parallel and 21/36 for Auto. Parallel had ten rate-limited workflows and six incorrect reports. On 20 mutually correct cases it was faster 13 times and averaged 2.75 s versus 3.35 s. The rerun reused the original 72 Single and Reviewed controls, with up to three simultaneous workflows instead of four. This is a diagnostic comparison on known questions. Its $0.11021 incremental estimate covers only the 26 Parallel workflows with complete usage.

The intermediate worker format separates the field name from its value. The server accepts a redundant matching prefix, rejects other assignments, evaluates arithmetic and merges the validated sections. Ten further workflows hit provider limits despite running one workflow at a time. A final diagnostic confirmed that the new automatic pause stops the queue on the first rate limit. That intermediate format passed offline replay on 70 available sections, including 56 calculations. The credit-exhaustion check later identified a billing problem. Estimated spend before the reliability rerun across all workflows with complete usage was **$0.67036**. Missing usage and interrupted requests make the actual total unknown.

## Method and reproduction

Each fictional question contains two, three or four independent groups of four interleaved records. Tasks include net receipts, render queues, thresholds and stock calculations. Each group needs only its own input. The server passes only the assigned records and the relevant question to each Writer, keeping original source IDs. The benchmark checks every exact answer and required citation in its own section. It does not independently grade explanation quality. The original text grader also remains available and scored Single 34/36, with the other totals unchanged.

The first run rotated launch order by group count and allowed four workflows in flight. Times cover the server pipeline through validation, excluding browser rendering and queue time. One attempt per mode per question leaves ordinary provider latency variation. New runs use one workflow at a time to reduce throttling.

- [First attempts](http://127.0.0.1:3007/evals?suite=divisible-first) and [format retry](http://127.0.0.1:3007/evals?suite=divisible-second) display saved responses for free. **Rerun Parallel** makes paid requests after confirmation.
- [Cases](../lib/divisible.ts), [router](../lib/routing.ts), [partition rules](../lib/partitions.ts), [worker format](../lib/server/parallel-answers.ts) and [tests](../tests/divisible.test.ts) document the implementation. Run `npm test` for offline checks.
- [First data](divisible-36.json) and [retry data](divisible-second.json) include the same controls. [Interrupted batch](divisible-throttled.json) and [pause check](divisible-limit.json) contain only newly attempted Parallel rows. Each corresponding patch reconstructs that run’s server code from the delivered version in a disposable copy. The matching SHA-256 manifest covers the cases, server and graders.
