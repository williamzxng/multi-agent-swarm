# Does splitting the work help?

[Back to the project](../README.md) · [Architecture](architecture.md) · [Questions and answer keys](../lib/luna-final.ts) · [Recorded results](../eval-results/luna-final.json)

On 29 December 2026 I tested three strategies on 36 new questions. Single and Parallel each got 32 right. Parallel finished sooner on 22 of the 29 questions both answered correctly. Shared Rule cost the least and finished one correct answer behind.

## Final comparison

| Strategy | All groups correct | Mean | Median | 95th percentile | Calls | Total estimated USD |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Single | 32/36 (88.9%) | 3.20 s | 2.61 s | 7.45 s | 36 | $0.01162 |
| Parallel | 32/36 (88.9%) | 2.83 s | 2.20 s | 4.61 s | 108 | $0.02298 |
| Shared Rule | 31/36 (86.1%) | 3.17 s | 2.67 s | 5.69 s | 36 | $0.01017 |

The 108 workflows made 180 model requests, with no retries. The total estimate from [reported token usage](../lib/cost.ts) was **US$0.04476** before rounding the three rows. This is the cost of this run. Actual charges and timing can vary.

## What changed between strategies?

- **Single** saw all rows and proposed a formula per row in one request.
- **Parallel** sent each row to a separate Writer at the same time. The server joined the results in the requested order.
- **Shared Rule** gave an Analyst the column labels and question. It returned one formula. The server substituted each row's values locally.

Every strategy used GPT-6 Luna with medium reasoning, a 4,000-token output limit per request and the same validation, arithmetic and citation rules. All three could use comparisons, rounding and absolute differences. The server attached the original record IDs to each row. This tests the complete workflow, including local evidence handling.

The set contains 24 calculations and 12 yes/no decisions. Twelve questions each have two, three and four independent groups. The [runner](../scripts/compare-luna.ts) rotated the six possible orders twice within each group size. It ran one workflow at a time, allowing overlap inside Parallel. Timing starts on the server and includes validation and merging. It excludes the browser and offline grading.

## Where did they fail?

| Strategy | Numeric | Yes/no | Workflow errors | Returned wrong values |
| --- | ---: | ---: | ---: | ---: |
| Single | 21/24 | 11/12 | 2 | 2 |
| Parallel | 20/24 | 12/12 | 1 | 3 |
| Shared Rule | 19/24 | 12/12 | 1 | 4 |

A [strict pass](../lib/structured-audit.ts) requires one section per group, the exact labelled value, all required citations and no contradictory assignments. Errors and partial results count as misses. The check cannot establish whether every sentence in an explanation is true.

- **Club quorum** tripped up all three. For Kiwi, the valid support count was 100 after subtracting seven invalid votes and adding 18 proxies. The question needed 49 additional votes. The three workflows returned 51.
- **Banner offcuts** had three independent groups. Two Writers returned correct results. An unmatched parenthesis in the third formula cost Parallel the whole question.
- **Ice rink resurfacing** passed all three strategies. Single took 12.77 seconds, Parallel 18.24 and Shared Rule 19.14. This slow case stayed in the averages.

Among questions Single and Parallel both passed, Parallel was faster on 5/10 two-group tasks, 9/10 three-group tasks and 8/9 four-group tasks. These are small samples with one attempt per workflow. They don't establish that more agents generally improve accuracy or speed on open-ended research.

## Why the baseline mattered

In the [earlier holdout](../eval-results/luna-fresh.json), Single returned 21 reports and passed 18 of 36 questions. The other 15 attempts failed during formula handling. The original Writer format let labels and comparisons reach an arithmetic-only parser. Parallel already handled some of those cases.

I put eligible tables through [one formula checker](../lib/server/shared-calculation.ts) and removed the ability to borrow another worker's formula on those tasks. The final set used different questions. The scores from the two sets describe different workloads, so the difference alone cannot measure the effect of the fixes.

## Inspect the results without spending credits

Run `npm test` to verify the [answer keys and mocked requests](../tests/luna-final.test.ts) and [saved run](../tests/luna-final-receipt.test.ts). With `npm run dev` running, open the [final comparison](http://127.0.0.1:3007/evals?suite=luna-final). Expand a question to inspect its records, responses, calculations and timings.

`node scripts/compare-luna.ts --final` previews the schedule without calling OpenAI. The live runner refuses to overwrite an existing result file. New live evaluations and `npm run test:live` are paid. The latter runs one Reviewed example and can make up to eight model calls.
