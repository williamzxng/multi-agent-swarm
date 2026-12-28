# Multi-Agent Swarm checklist

**58 of 58 roadmap items complete** · 29 December 2026

[README](README.md) · [Architecture](docs/architecture.md) · [Learning notes](LEARNING.md) · [Final evaluation](docs/evaluation.md) · [GitHub](https://github.com/williamzxng/multi-agent-swarm)

All seven phases are complete. The original roadmap has 58 tasks. The evaluation history below records the experiments, including failed runs and questions that remain open.

## Phase 1 — Basic multi-agent pipeline (9/9)

Create multiple specialised agents that work together sequentially.

- [x] Initialise project and dependencies
- [x] Create interface with coral red theme
- [x] Create reusable agent abstraction
- [x] Define individual agent roles and system prompts
- [x] Implement Researcher agent
- [x] Implement Analyst agent
- [x] Implement Writer agent
- [x] Pass structured outputs between agents
- [x] Display individual agent activity and results

The [three agents](lib/server/agents.ts) ran in order on the live question “Why do users leave?” They produced a cited report in 8.70 seconds of combined agent time using 1,816 tokens. The [pipeline](lib/server/pipeline.ts) validated each result against its [Zod schema](lib/contracts.ts) before continuing.

## Phase 2 — Parallel execution (7/7)

Allow multiple agents to work simultaneously.

- [x] Implement concurrent agent execution
- [x] Distribute independent research tasks
- [x] Collect and aggregate agent outputs
- [x] Handle partial agent failures
- [x] Implement concurrency limits
- [x] Measure sequential versus parallel latency
- [x] Display live individual agent statuses

The [pipeline](lib/server/pipeline.ts) divides eight sample records into groups of 3, 3 and 2. Two Researchers start together in Parallel mode. The first free worker takes the queued group. The [workflow](components/Workflow.tsx) shows each assignment’s sources, status, timing, usage and validated output.

The Analyst receives all accepted quotes in source order. The app flags partial reports and skips analysis if no usable evidence remains. [Parallel tests](tests/parallel.test.ts) cover concurrency, ordering, failure isolation, invalid citations, deadlines and cancellation.

| Test | Sequential research | Parallel research | Sequential total | Parallel total |
| --- | ---: | ---: | ---: | ---: |
| Live API, “Why do users leave?” | 3.66 s | 3.67 s | 7.40 s | 8.77 s |
| Example mode, fixed 750 ms delay per call | 2.26 s | 1.51 s | 3.76 s | 3.01 s |

Each row represents one pair of runs. Live request times varied enough to offset the overlap. The controlled run shows the effect of two workers when individual calls take equal time.

## Phase 3 — Orchestration and delegation (9/9)

Introduce an intelligent supervisor that dynamically coordinates the team.

- [x] Create Orchestrator agent
- [x] Implement task decomposition
- [x] Implement dynamic agent selection
- [x] Create task dependency tracking
- [x] Delegate tasks based on agent capabilities
- [x] Integrate research tools from previous projects
- [x] Track task completion and failures
- [x] Implement dynamic task routing
- [x] Add execution budgets and stopping conditions

The [Orchestrator](lib/server/agents.ts) assigns one to three research topics and selects a direct summary or an analysis step. [Local research tools](lib/server/research-tools.ts) adapt cosine ranking from the RAG chatbot and evidence merging from deep research. The server builds the dependency list, limits concurrency to two Researchers and allows up to six calls, 45 seconds per call, 110 seconds overall and 2,400 output tokens per call, rising to 4,000 for selected multi-step tasks. An invalid plan or no usable evidence stops the run.

**Live OpenAI checks on 28 December 2026** used the same eight fictional records. Each row is one run.

| Question | Delegation | Calls | Planning | Research | Total |
| --- | --- | ---: | ---: | ---: | ---: |
| Why do users leave? | Three Researchers, Analyst, Writer | 6 | 1.78 s | 2.75 s | 9.71 s |
| How many departing trial users cited price in the exit survey? | One Researcher, Writer | 3 | 1.03 s | 1.07 s | 3.33 s |

Both reports completed. Opening source 1 confirmed the direct answer of 12 departing trial users. These runs used explicit record IDs. [Offline tests](tests/orchestration.test.ts) also exercise local search, overlapping evidence, invalid plans, partial failure, cancellation and timeouts.

## Phase 4 — Communication and shared context (8/8)

Allow agents to exchange information and coordinate more effectively.

- [x] Implement structured inter-agent messages
- [x] Create shared state and knowledge store
- [x] Implement individual agent context isolation
- [x] Support agent-to-agent handoffs
- [x] Track message history and task ownership
- [x] Implement context summarisation
- [x] Prevent conflicting state updates
- [x] Implement decentralised coordination mode

The [shared context](lib/server/shared-context.ts) holds evidence and messages for a single question. The server assigns each task a single owner and rejects duplicate or late writes. In Decentralised mode, Researchers share short notes and independently send verified quotes to the Analyst or Writer. Open [Shared context](components/MessageHistory.tsx) to inspect the ordered messages and source IDs.

**Live OpenAI checks on 28 December 2026** used the eight fictional records in Decentralised mode.

| Question | Handoffs | Calls | Messages | Total |
| --- | --- | ---: | ---: | ---: |
| Why do users leave? | Researchers 1 and 2 sent evidence to the Analyst, who passed insights to the Writer | 5 | 5 | 8.55 s |
| How many departing trial users cited price in the exit survey? | Researcher 1 sent the answer directly to the Writer | 4 | 4 | 3.30 s |

Researcher 3 received Researcher 1’s summary in the first run and returned no evidence from records 7–8. Source 1 confirmed that 12 departing trial users cited price in the second run. The [communication tests](tests/communication.test.ts) also cover mixed recipients, isolated runs, invalid messages, partial failure and conflicting writes.

## Phase 5 — Collaboration and self-correction (8/8)

Allow agents to review and improve each other’s work.

- [x] Create Critic agent
- [x] Implement writer-critic feedback loop
- [x] Allow agents to request revisions
- [x] Implement evidence and citation verification
- [x] Handle disagreements between agents
- [x] Prevent infinite feedback loops
- [x] Implement human approval and intervention
- [x] Track per-agent token usage and costs

In Reviewed mode, the [Critic](lib/server/agents.ts) checks each paragraph against its exact cited excerpts. The [server](lib/server/review.ts) requires every part and citation to be covered. One automatic rewrite is allowed. A continued disagreement blocks approval. The [review panel](components/Review.tsx) supports local approval, rejection and a separate two-call revision with human feedback. The [usage panel](components/Usage.tsx) shows tokens and estimated USD per call, including repeated rounds.

**Live OpenAI checks on 28 December 2026** used the question “Why do users leave?” with eight fictional records.

| Test | Result | Calls | Tokens | Time | Est. USD |
| --- | --- | ---: | ---: | ---: | ---: |
| Automatic review | Critic challenged a claim about the main reason for churn. Writer qualified it and the second review passed all five checks. | 8 | 6,836 | 13.43 s | $0.01153 |
| Manual revision | Writer retained unrelated material and the Critic disputed the summary. Approval was blocked. | 2 | 2,209 | 5.78 s | $0.00351 |
| Same request after tightening the editorial rules | The draft used only the exit survey, stayed under 70 words and passed both checks. Source 1 confirmed both counts. | 2 | 1,443 | 2.81 s | $0.00173 |

The final draft was left for human approval. The [review tests](tests/review.test.ts) cover unsupported exit claims, missing citation checks, a repeated rejected draft, invalid evidence and the revision cap. These checks cannot recover details missed during research or guarantee that every inference is correct.

## Phase 6 — Visualisation and observability (8/8)

Make the entire multi-agent system transparent and interactive.

- [x] Integrate React Flow
- [x] Visualise agent network and relationships
- [x] Animate message passing between agents
- [x] Display agent status and task progress
- [x] Add individual agent inspection panels
- [x] Display execution timeline
- [x] Implement configurable agent roles
- [x] Add cancellation and error recovery

The [React Flow network](components/AgentNetwork.tsx) shows actual handoffs. [Timeline and replay](components/RunMonitor.tsx) use the same events. Select an agent in any view to inspect its role, inputs, outputs, time and usage. **Agent roles** offers one optional focus per role. **Stop** cancels active work. **Retry** starts the full run again.

### Live checks · 28 December 2026

| Mode | Observed behaviour | Calls | Tokens | Time | Est. USD |
| --- | --- | ---: | ---: | ---: | ---: |
| Reviewed | Two Researchers started together. The third supplied no handoff. The Critic requested a rewrite. Both Writer calls showed the one-section focus. The revised draft passed two checks and awaited human approval. | 8 | 6,153 | 14.76 s | $0.00913 |
| Orchestrated | The supervisor assigned one Researcher and routed directly to the Writer. The answer matched source 1, with 12 of 60 departing users citing price. | 3 | 1,367 | 4.28 s | $0.00160 |

Checked graph replay, agent inspection, overlapping timeline bars and Activity in the browser. The [observability tests](tests/observability.test.ts) cover timestamps, role isolation, failed and empty branches, review rounds, delegation and cancellation states.

## Phase 7 — Evals and portfolio polish (9/9)

Determine whether multiple agents actually outperform a single agent.

- [x] Create multi-agent evaluation dataset
- [x] Compare single-agent and multi-agent performance
- [x] Evaluate delegation accuracy
- [x] Evaluate collaboration and task completion
- [x] Measure cost and latency per workflow
- [x] Test agent failures and recovery
- [x] Evaluate context isolation and security
- [x] Write architecture documentation and README
- [x] Prepare secure deployment or local demo

### Final comparison and release · 29 December 2026

I gave all three strategies the same calculator, decision syntax, citation rules and grading checks for matching numeric tables. I tested them on [36 new questions](lib/luna-final.ts), with 108 independent groups. Each strategy got one attempt per question.

| Strategy | Passed | Workflow errors | Mean time | Median time | Estimated USD |
| --- | ---: | ---: | ---: | ---: | ---: |
| Single | 32/36 | 2 | 3.20 s | 2.61 s | $0.01162 |
| Parallel | 32/36 | 1 | 2.83 s | 2.20 s | $0.02298 |
| Shared Rule | 31/36 | 1 | 3.17 s | 2.67 s | $0.01017 |

Parallel matched Single's accuracy and finished sooner on 22 of 29 questions both passed. It used almost twice the budget. There were 180 GPT-6 Luna calls, zero retries and an estimated US$0.04476 in total. All three missed the same voting problem. These results cover independent calculations and decisions on labelled records.

[Final results](docs/evaluation.md) · [Recorded responses](eval-results/luna-final.json) · [Local dashboard](http://127.0.0.1:3007/evals?suite=luna-final)

The [README](README.md) covers setup, example mode and the main trade-offs. The [architecture guide](docs/architecture.md) follows an agent handoff and a disputed claim. A clean copy with no API key passed 199 offline tests, TypeScript checks and a production build. The GitHub repository includes the blank environment template. Live credentials and generated build files stay local.

## Evaluation history

Each entry below describes the implementation and tests available at the time. The final comparison above uses a new dataset and the same validation rules for all three strategies.

### Live evaluation · 28 December 2026

Open [Evals](http://127.0.0.1:3007/evals) to inspect the recorded result for free or start a new paid comparison. [Six synthetic cases](lib/evals.ts) cover lookup, numerical comparison, an untrusted instruction, causal reasoning, different populations and missing evidence. The [runner](lib/server/evaluate.ts) gives each system the same question and records without the answer key. The baseline is one model call. Original chat mode uses three agents.

| System | Completed | Passed | Mean latency | Calls | Tokens | Est. USD |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Single agent | 6/6 | 6/6 | 1.44 s | 6 | 3,579 | $0.00531 |
| Orchestrated swarm | 6/6 | 6/6 | 4.40 s | 25 | 10,412 | $0.01401 |

Both used gpt-5.4-mini. The single agent was faster on every case and cheaper overall. Both rejected the instruction embedded in the record and abstained on the missing bill. This is one trial per case. Fact and citation checks can miss contradictions or reject valid wording.

The swarm matched the expected route and assigned all required sources on 4 of 5 answerable cases. On the pilot comparison, three Researchers sent evidence straight to the Writer, who calculated the correct 27 percentage point gap. The required source IDs reached the Writer in all 5 cases. The missing-evidence case has no expected handoff and is excluded from both scores.

### Failure and recovery checks

The [evaluation tests](tests/evals.test.ts) inject a Writer failure followed by a fresh successful run, a failed research branch, a dropped source, a bad response and cancellation. A separate live chat was stopped after two calls. Retry restarted all three steps and returned a report in 5.33 s. This extra recovery test is excluded from the benchmark costs.

All 58 offline tests, type checking and the production build passed. [Pipeline tests](tests/pipeline.test.ts) and [API tests](tests/api.test.ts) cover context isolation, request restrictions and instruction separation.

### Harder live evaluations · 28 December 2026

The [quantitative suite](http://127.0.0.1:3007/evals?suite=complex) and [evidence suite](http://127.0.0.1:3007/evals?suite=evidence) used gpt-5.4-mini on the same [nine synthetic problems](lib/challenges.ts) for each of three systems. The order rotated between cases. Each workflow ran once. Three named values were graded independently per problem. A full pass required all three values and their associated source IDs. No human approval was simulated.

| System | Quantitative values | Evidence values | Full passes | Mean time, quantitative / evidence | Calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| Single | 1/18 | 6/9 | 1/9 | 2.71 s / 2.08 s | 9 |
| Orchestrated | 5/18 | 5/9 | 1/9 | 8.37 s / 7.48 s | 53 |
| Reviewed | 3/18 | 4/9 | 0/9 | 13.20 s / 13.61 s | 68 |

The Orchestrator-led team alone got all release decisions right. The single agent alone assigned all three incidents correctly. On the release task the Reviewed team's first draft was correct, but its Critic challenged a valid waiver and the rewrite incorrectly held Quartz. The Critic disputed the final draft. On the render schedule both teams got the start and delivery times right while the single agent missed both.

The numerical suite included an API rejection during Reviewed reconciliation and incomplete research during Orchestrated inventory. Both count as zero. Usage was missing on failed calls, so the full cost is unknown. The evidence suite cost an estimated US$0.06450 in total. The [saved evidence reports](app/evals/evidence-run.json) were rescored after fixing a parser that treated ordinary prose as an assignment. Only the single-agent ownership score changed. The source data and answer keys stayed fixed.

All 64 automated tests, type checking and the production build passed. The [challenge tests](tests/challenges.test.ts) check the arithmetic, citation coverage, conflicting answers and scoring after revision. These checks measure named fields and citation IDs. They do not guarantee the explanation is correct.

### Follow-up evaluation · 28 December 2026

The [before and after comparison](eval-results/COMPARISON.md) covers the same nine cases and three architectures. Correct values rose from 24 to 36 out of 81. Full passes rose from 2 to 7 out of 27. Workflow failures rose from 2 to 8, including four API rejections and four calculation or consistency failures. The next run investigated those eight failures. The 72 automated tests, type check and production build passed.

### Reliability rerun · 28 December 2026

- Replay the eight failed workflows with additional diagnostics.
- Add source-backed calculations, typed result selection, consistent summaries and explicit recovery reporting.
- Rerun all nine cases on the three architectures and independently regrade the saved reports.

[Full comparison](eval-results/RELIABILITY.md) · 27/27 passes, 81/81 cited values, zero workflow errors. Six correct drafts were disputed by the Critic. These results apply to the tested record formats. The shared tools improved the single-agent baseline too.

### First holdout run · 28 December 2026

- Freeze the agent implementation and scoring, then run all three systems on [nine new cases](lib/holdout.ts) without tuning or rerolling.
- Regrade the [27 first attempts](eval-results/holdout-first.json) and save them to the [holdout dashboard](http://127.0.0.1:3007/evals?suite=holdout).

Eight reports passed, with 40/81 correct values and 38/81 fully cited values. Single passed 2/9, Orchestrated 3/9 and Reviewed 3/9. Three Analyst requests failed. None of the new cases matched the specialised measurement tools. The original 27/27 did not generalise. Up to three workflows ran concurrently, so timings are not directly comparable to the original suite.

### General reasoning and evidence checks · 28 December 2026

- Preserve verified background from no-match batches when other workers find evidence. Keep failed branches isolated.
- Require the requested fields, evaluate dependent expressions locally and carry their sources forward.
- Compare the [original holdout](http://127.0.0.1:3007/evals?suite=holdout) and [second dataset](http://127.0.0.1:3007/evals?suite=transfer) with the same grader. Save all completed runs, including failed cases.
- Preserve sanitised per-branch errors in future evaluation exports.
- The next independent dataset tested the remaining scope, exception and review errors.

The [run log](eval-results/GENERALISATION.md) includes interim results. The final version passed 47 of 54 workflows. The single agent passed 17 of 18. Each team passed 15 of 18.

### Independent evidence checks and unseen evaluation · 28 December 2026

- Validate selections against each Researcher's assigned records, protect status changes, and check starting quantities independently.
- Freeze code and grader, write twelve new scenarios, then score one attempt per system per scenario.
- Save and regrade all first attempts. Reviewed passed 10/12, Orchestrated 9/12 and Single 9/12. Reviewed got all 36 values right and supplied every required citation for 34 of them.
- Separate follow-up tests from the first-attempt score. After the routing fix Reviewed passed 4/4 of the original problem cases.
- Improve citation retention and repeat on an independent sample. One extra pass on twelve questions is a preliminary result.

[Unseen dashboard](http://127.0.0.1:3007/evals?suite=blind) · [Prior misses](http://127.0.0.1:3007/evals?suite=regression) · [Run log](eval-results/SWARM-AUDIT.md)

### Citation retention and cost · 28 December 2026

- Carry evidence across dependent decisions, numeric calculations, shared alternatives and supported revisions.
- Replace eligible model reads with local reads. The same 12 cases used 83 calls instead of 155 and cost an estimated 22.4% less.
- Run 36 new cases on all three systems once each and regrade the saved reports. Retain errors, missing usage and original grades.
- Retest missing citations, scope corrections and an unsupported exclusion separately.
- The small paired difference leaves a consistent accuracy advantage unproven.

[Expanded 36](http://127.0.0.1:3007/evals?suite=scale) · [Citation follow-up](http://127.0.0.1:3007/evals?suite=citations) · [Results and costs](eval-results/EXPANDED.md)

### Selective orchestration · 28 December 2026

- Default the chat to Auto, show the reason before sending and support a manual Single override.
- Use the same server routing, citation checks and execution limits in chat and evaluations.
- Run the 36 previous questions once in Auto and compare against the saved results. Preserve all failures and both existing scores.

[Auto results](http://127.0.0.1:3007/evals?suite=auto) · [Comparison and caveats](eval-results/SELECTIVE.md). Auto sent 31 questions to one Writer and five to Reviewed. Matched cost fell 42.3% and mean time fell 34.9% against Reviewed. Both passed 35/36 on the field check. The original text grader scored Auto 32/36 and Reviewed 34/36.

### Independent reasoning · 28 December 2026

- Solve requested fields in parallel from isolated copies of the evidence, validate calculations and compare sources.
- Select a coherent draft, keep surviving attempts when one fails and limit automatic corrections to one.
- Rerun all 36 known cases. Reviewed scored 35/36 on the original grader and 36/36 on the structured check. Single scored 32/36 on both. Auto scored 35/36 on both.
- The next comparison checked whether the advantage carried over to unseen questions.

[Comparison](http://127.0.0.1:3007/evals?suite=reasoning) · [Run history](eval-results/REASONING.md)

### Unseen comparison · 28 December 2026

- Run 36 new cases with fixed agents, unchanged graders and per-call timing. Single passed 32, Auto and Reviewed passed 33 each. Single was faster on every pair.
- Preserve all 72 unique attempts and verify measured overlap, complete usage and scores. The small difference remains inconclusive.

[Unseen 36](http://127.0.0.1:3007/evals?suite=unseen) · [Results and timing](eval-results/UNSEEN.md)

### Divisible workloads · 28 December 2026

- Route Auto to Single, Parallel or Reviewed and display the choice before sending.
- Run two to four isolated Writers concurrently and merge their validated answers locally.
- Compare all three routes and Auto on 36 unseen questions. Confirm overlapping calls, separate failed attempts from matched successful timings and preserve the separate formatting retry.
- Pause the evaluation queue on provider limits and test the updated worker format offline.
- Rerun the same 36 cases with concurrent Writers. Parallel passed 34/36 in 2.68 s against the saved Single baseline of 35/36 in 3.39 s. The run used an estimated US$0.14235 with no retries.
- Add local checks for stock remainders and price comparisons. Both remaining misses passed offline.
- Recheck only Quilt stock and Daily travel live. Both passed on 29 December using five calls, no retries and an estimated US$0.00791. With the other 34 saved results, Parallel scores 36/36 at 2.77 s on average.
- In the final 36-question comparison, Parallel matched Single at 32/36. The workloads and model changed between these runs.

[Parallel 36](http://127.0.0.1:3007/evals?suite=divisible) · [Measurements and limitations](eval-results/DIVISIBLE.md)
