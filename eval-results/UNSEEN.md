# Does the swarm win on new questions?

28 December 2026 · [Dashboard](http://127.0.0.1:3007/evals?suite=unseen) · [Raw results](unseen-36.json) · [Questions and keys](../lib/unseen.ts) · [Frozen file hashes](unseen-36.sha256)

**The full swarm and Auto each gained one pass over Single. Single was faster on all 36 questions.** The earlier 36 known cases gave the team a four-question lead. These new questions give weaker evidence for an accuracy advantage.

| Mode | Fields and sources | Text grader | Mean | Median | Est. USD for 36 | Model calls |
|---|---:|---:|---:|---:|---:|---:|
| Single | 32/36 (88.9%) | 31/36 | 3.94 s | 3.62 s | $0.1381 | 36 |
| Auto | 33/36 (91.7%) | 32/36 | 4.87 s | 3.85 s | $0.2018 | 54 |
| Full swarm (Reviewed) | 33/36 (91.7%) | 33/36 | 7.55 s | 6.94 s | $0.3621 | 112 |

## Where it helped

| Task family | Single | Auto | Full swarm |
|---|---:|---:|---:|
| Three independent answers | 11/12 | 11/12 | 11/12 |
| Dependent calculations | 12/12 | 12/12 | 11/12 |
| Decisions under constraints | 9/12 | 10/12 | 11/12 |

Both Single and Reviewed passed 30 questions and both missed one. Reviewed alone passed three, while Single alone passed two. With only five disagreements the exact two-sided paired test gives p = 1.00. This is inconclusive. Each question was run once per underlying route. A larger independent sample and repeated trials would be needed to separate small differences from run-to-run variation. The family breakdown is exploratory.

Auto sent eight questions to Reviewed, where Reviewed beat Single 7 to 6. On the other 28 both routes scored 26. Auto cost 44.3% less and took 35.4% less time on average than full review. Single remains the cheapest and fastest option.

## Timing and reliability

The two agents each solved the whole request. Across 36 workflows their calls overlapped for 3.05 seconds on average and the two drafts together took 4.02 seconds of wall time. Critic calls took another 3.26 seconds. Two workflows needed a rewrite and recheck. The observed overlap measures concurrency, not a separate serial experiment. On the 30 cases both systems passed, mean latency was 3.75 seconds for Single and 7.41 seconds for Reviewed.

One draft failed calculation validation in 12 team workflows. All 36 still returned reports, including one flagged for human attention over formatting. Single had two workflow errors and Auto had one. As in the earlier test, disputed final drafts are scored and errors count as misses.

Parallelism can reduce wall time if agents handle different, independently expensive tasks, such as reading separate long documents or waiting for separate tools. A single agent that can already launch the same tools concurrently may obtain a similar speedup. These short local-record tasks measure independent verification and review.

## Audit of misses

- Only Reviewed passed Quiet appliances, Concert rehearsal and Blind tasting. Single gave a description where a model name was requested, attempted an incompatible calculation and mishandled tied extremes respectively.
- Only Single passed Zine launch and Parcel adjustment. The team subtracted the prize cost from gross ticket revenue and removed packaging from shipment mass. Both prompts could be more explicit about gross versus net quantities. The original scoring keys were retained.
- Both missed Harbour standings. Single failed its calculation. Reviewed provided the correct names in the explanation but wrote times into the requested name fields.
- Auto missed Concert rehearsal, Harbour standings and Blind tasting. The text grader additionally rejected the correct Robotics trials answer for Single and Auto because the opening battery reading appeared in the explanation.

## Method and spend

The 36 new fictional cases contain seven records and three required outputs each. The same gpt-5.4-mini model, existing prompts, router, tools and both grading functions were used without tuning. Correctness requires all three named values and their required citations. This check does not verify every explanatory sentence. The server received a case ID and mode. Only the task and its evidence, never the answer key, went into the agents' inputs.

Each case ran through Auto and its complementary route. Execution order alternated and the three task families were interleaved with up to five workflows in flight. Timings include failures and contention. Auto shares the actual run of its chosen route. The 72 unique workflows made 148 model calls with zero retries and complete usage. Estimated total spend was US$0.50019 using the project's token rates. Adding all three columns would double-count Auto. The dashboard loads the saved data for free. Running the suite again makes paid calls on now-known cases.
