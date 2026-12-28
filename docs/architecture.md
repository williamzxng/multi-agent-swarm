# How Swarm answers a question

[Back to the project](../README.md) · [Learning notes](../LEARNING.md) · [Evaluation results](evaluation.md)

A question creates one run. The chat keeps the turns on screen, but each new question starts with its own records and empty message history. Every numbered citation belongs to the dataset captured when that question was sent.

## Follow a question through Reviewed mode

Try **Why do users leave?** with the sample records and a blank API key. Record 5 says 54% of users who invited a teammate returned the following month, compared with 22% of those who didn't. Users chose whether to send invitations.

```mermaid
flowchart TD
  Q[Question and numbered records] --> R[Researchers inspect assigned records]
  R --> V{Verified evidence?}
  V -->|None| E[Stop and explain]
  V -->|Some| A[Analyst interprets findings]
  V -->|Direct handoff| W[Writer drafts report]
  A --> W
  W --> C[Critic checks cited passages]
  C -->|Supported| H[Human review]
  C -->|First objection| F[Writer revises once]
  F --> C
  C -->|Still disputed| B[Block approval]
```

The Writer's first draft claims the invitation caused the higher return rate. The Critic flags that sentence and points back to record 5. The revised paragraph keeps both percentages and explains why the comparison cannot establish cause. You can read the source before approving or rejecting the draft.

The [scripted example](../lib/server/examples.ts) fixes the agent responses so you can repeat the correction. The [pipeline](../lib/server/pipeline.ts) still checks them and emits the events. With a live key, the agents can reach different conclusions.

## What an agent can see

| Role | Receives | Returns |
| --- | --- | --- |
| Orchestrator | Question and source previews | A bounded plan with research topics and a direct or analytical route |
| Researcher | Assigned records and, on peer routes, a snapshot of earlier notes | Exact quotes, source IDs and an optional handoff |
| Analyst | Verified findings or numeric column descriptions | Cited insights or a formula for matching rows |
| Writer | The evidence or calculations for its assignment | A report, an individual result or a revised draft |
| Critic | Draft and the supporting excerpts for each part | Checks tied to the draft's source IDs |

The [agent definitions](../lib/server/agents.ts) set the role, prompt, model, tools and output schema. The [OpenAI client](../lib/server/openai.ts) sends one fresh request per model step. The server keeps instructions separate from the question, evidence and previous outputs. It parses structured responses with [Zod](../lib/contracts.ts) and checks quotes and source IDs before handing them on.

The [shared context](../lib/server/shared-context.ts) gives each assignment one place to publish a result. A second write or a write after the research stage closes fails. The server sequences messages by arrival and merges accepted evidence in source order. Peers can read short summaries without receiving another agent's full transcript.

## How the server chooses a route

[Auto](../lib/routing.ts) uses local rules. A request for verification may go to Reviewed. A question about separate labelled groups may go to Parallel. A routine lookup goes to Single. You can also pick a mode directly.

- **Orchestrated** uses a model to propose up to three assignments. The server checks the plan and executes [local search and evidence merging](../lib/server/research-tools.ts).
- **Decentralised** lets each Researcher choose a recipient. The server still controls the allowed roles, source access and run limits.
- **Parallel research** runs up to two Researchers at once. Sequential uses the same batches in order. Original gives all records to one Researcher.
- **Parallel answers** can give two to four independent groups their own Writers. The [partitioner](../lib/partitions.ts) rejects requests that depend on other groups' answers. When the numeric layouts match, [Shared Rule](../lib/server/shared-calculation.ts) can derive one formula and calculate every row locally.

For eligible tables, [Single and concurrent Writers](../lib/server/table-format.ts) use the same formula validation, row bindings and source mapping as Shared Rule. A model supplies an expression such as `ceil(A/B)`. The [calculator](../lib/server/calculator.ts) parses a restricted grammar. It never runs generated JavaScript.

## What reaches the browser

The [API route](../app/api/swarm/route.ts) validates up to 16 records and streams one JSON event per line. The [stream reader](../lib/read-stream.ts) handles events split across network chunks. The [network](../components/AgentNetwork.tsx), [timeline](../components/RunMonitor.tsx) and [inspector](../components/Workflow.tsx) read the same events. Replay uses the events already in memory.

A failed research branch can leave a labelled partial report. If none of the evidence survives, the run stops. The default limits are 45 seconds per step and 110 seconds per run. Reviewed allows up to eight model calls. A human revision can start a separate two-call run. Automatic API retries are disabled.

A valid citation identifies a source. A person still needs to decide whether it supports the claim. The app has no persistent chat store, public access controls or external web search.

[Inspect the code map](../LEARNING.md#code-map) · [Check the roadmap](../CHECKLIST.md)
