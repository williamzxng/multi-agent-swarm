# How the five roles collaborate

## When should a team run?

**Auto** is the default in chat and for requests to the chat API. [chooseRoute](lib/routing.ts) is a local TypeScript function. It takes the question and either the records or their count. With records it can also detect independent labelled groups. A recommendation, conflicting evidence, ranking, constrained choice or explicit request for an independent check can justify a team. Ordinary lookups and calculations go to **Single**. You can see the choice before you send, and the server records the reason. No model reads the records just to decide which route to use.

Try “How many support tickets mention expired links?” and “Rank the improvements we should prioritise.” Watch the preview change. Select **Single** to keep even the ranking to one model step. The Writer can use the calculator, cite sources or say it lacks evidence. A failed step never silently launches a team. **Reviewed** explicitly requests a team with a Critic. **Orchestrated** runs a supervisor to split work once you have chosen that mode.

### When can one rule serve several groups?

For independent groups with the same numeric columns, [the planner](lib/server/shared-calculation.ts) sends the Analyst a question and a list of column symbols. For example, if A is units and B is capacity, the Analyst can return `ceil(A/B)`. The server checks the formula, binds each group’s own quantities and computes the result locally. One bad denominator only blocks its own section. A wrong shared method can affect every section.

This takes **one model call**. Other independent workloads still run concurrent Writers. Receipts distinguish `shared-rule` from `concurrent-writers`. The dedicated concurrent benchmark forces the latter to measure genuine overlap. The offline tests supply example rules and check the calculator, citations and transport. Only a live evaluation measures model accuracy.

### How do you compare the strategies fairly?

The [final comparison](docs/evaluation.md) uses one calculator for matching tables. Single gets all rows in one call. Concurrent Writers each get a row. Shared Rule gets the column descriptions and returns one formula for all rows. The [table formatter](lib/server/table-format.ts) keeps the names separate from the expressions and attaches citations on the server. All three strategies use the same comparison syntax. A failed worker cannot copy a neighbour's solution on these tasks.

### How this fits the Unified chatbot

Give the Unified chatbot a top-level router that chooses the capability and the budget. Treat voice as a way to provide input and hear results. A spoken question about an uploaded file can use the same retrieval and reasoning path as a typed question. General chat can answer directly. Coding, tool use and deep research have their own workflows.

For a document question, retrieve relevant records first. Then reuse this project's local decision to pick a single Writer or a reviewed team. Pass only the records and permissions that belong to that task. The Unified chatbot should enforce the overall spend limit. The swarm handles specialist work, citations and review inside that limit. The current app implements the second decision only.

See [the 36-case comparison](eval-results/SELECTIVE.md) for cost and accuracy.

## How does the visualisation work?

The pipeline emits a stream of events. Each event has an `atMs` timestamp measured from the start of the request on the server. A finished call also carries its own duration, `ms`. The timeline positions the start of each bar at `atMs / totalMs` and makes its width `ms / totalMs`. While waiting for the next event, the browser estimates the current elapsed time. After completion, the final server timings take over.

In the live churn example, Researchers 1 and 2 started together. Researcher 3 began at 3.08 seconds when the first slot freed up. Research finished after 4.24 seconds. Adding up the three bars would count the overlapping time twice.

[trace.ts](lib/trace.ts) maps a delegation to assignments, mailbox messages to named recipients and the fixed pipelines to direct transfers of validated results. A failed or empty assignment has no outgoing evidence arrow. Human review stays in the conversation. The graph separates Writer 1 from Writer 2 so you can compare both drafts after a correction. Replay reads the same events without calling the server.

The role switches are booleans validated against known agent names. [agents.ts](lib/server/agents.ts) copies the relevant agent and adds a predefined instruction for that call. The model, tools, validation and limits remain fixed. A focus is a preference the model can miss. The inspector shows which focus was applied.

## How does the team correct itself?

Try **Why do users leave?** in **Reviewed** mode. The research stage uses the same handoffs as Decentralised mode. After that the server runs a short, bounded conversation.

1. The Writer produces a cited draft. The server checks every ID against the evidence that reached the Writer.
2. [review.ts](lib/server/review.ts) pairs the title and summary with their exact quotes and does the same for each section. Only those pairs and the question go to the Critic on a normal run.
3. The Critic evaluates whether the text follows from the evidence. For example, nine requests for export formats cannot establish that nine customers left because of exports. Missing paragraphs, extra checks and changed citation lists fail validation.
4. A single `revise` verdict sends the flagged issues, draft and available verified quotes back to the Writer. The Critic checks the replacement. A second objection or a changed verdict on an identical draft blocks approval. The automatic loop stops after two drafts at most.
5. Open the agent cards for each round to compare inputs and outputs. A cleared draft still needs a human decision in [Review.tsx](components/Review.tsx). Approving or rejecting changes the local display. Nothing gets published.
6. A manual revision sends the draft, records, previously selected quotes, previous review and your note as data. The server rechecks the quotes, IDs and review coverage. It runs only the Writer and Critic once each. This is a separate request with its own usage total. The Critic checks the updated text against both the evidence and editorial scope.

The Critic can miss errors or disagree with an earlier judgement. It can only assess the supplied excerpts. An important detail omitted during research can remain missing. Click the citations to read the complete records. If evidence is missing, revise the question or data and rerun research.

### How are costs calculated?

The [cost function](lib/cost.ts) uses [standard GPT-6 Luna rates](https://developers.openai.com/api/docs/models/gpt-6-luna) in USD per million tokens. Multiply uncached input by 0.10, cache reads by 0.01, cache writes by 0.125 and output by 0.50, then divide the sum by one million. Subtract reads and writes from total input before pricing uncached input. Saved GPT-5.4 mini results retain their original rates. Each round appears separately. The sum excludes missing usage and unknown prices. Offline examples are free.

## How do agents share context?

In **Decentralised** mode, each Researcher decides where its verified quotes should go. The server still limits the number of calls, checks the citations and runs the selected recipients. You can compare this with **Orchestrated**, where the supervisor chooses a single route before research starts.

Follow **Why do users leave?** on the eight sample records.

1. The [pipeline](lib/server/pipeline.ts) gives records 1–3 to Researcher 1 and 4–6 to Researcher 2. Both start with empty notes. The first free worker takes records 7–8.
2. Each [peer Researcher](lib/server/agents.ts) returns its quotes, a summary of up to 220 characters and a recipient. A factual lookup can go to the Writer. An interpretation goes to the Analyst. No evidence requires an empty list and `None`.
3. The [shared context](lib/server/shared-context.ts) records the message only after validation. The server supplies the sender and sequence number. No model can pick another task’s slot. Each slot accepts one synchronous write, so two concurrent workers cannot overwrite each other. Closing research blocks late writes.
4. Open Researcher 3 and look at `sharedNotes`. It gets the sender and short summary from earlier successful matches. The notes available depend on finish order. An earlier note may be wrong. The Researcher can only quote its own records.
5. The Analyst receives only quotes addressed to it. The Writer can receive both directly addressed quotes and the Analyst’s cited insights. If nobody needs interpretation, the Analyst never runs. A source omitted from both inputs cannot appear in the report.
6. Open **Shared context** to follow message order, recipients and source IDs. The activity cards show task ownership and failures. A message can appear out of numerical Researcher order. The evidence merge uses assignment order to resolve ties consistently.

Every request gets a fresh store. You can inspect earlier turns on screen, but a later question cannot read their messages. The [communication tests](tests/communication.test.ts) force an out-of-order finish, mix direct and analysed evidence and try to overwrite a completed task.

## How does delegation work?

Try two questions in Orchestrated mode. In the live test on 28 December, “Why do users leave?” produced three research topics covering invitation problems, pricing and retention. The Analyst interpreted the combined quotes before the Writer produced the report. “How many departing trial users cited price in the exit survey?” needed one source. The Writer answered from the verified quote directly.

1. The [Orchestrator](lib/server/agents.ts) receives the question and the first 160 characters of each numbered record. It returns one to three short topic labels with source IDs and chooses either `direct` or `analysis`.
2. The [schema](lib/contracts.ts) restricts those choices. The [server](lib/server/research-tools.ts) checks IDs against the dataset, resolves each assignment and builds the dependency list. An invalid plan stops before delegation.
3. An explicit list selects up to six records. An empty list triggers local search. This adapts the RAG chatbot’s cosine ranking to word counts. It takes the six closest records, with ties in source order. It can miss synonyms. A Researcher still has to find an exact, relevant passage.
4. The [pipeline](lib/server/pipeline.ts) runs up to two Researchers at once. Each receives only the original question, its topic and its assigned records. The evidence merge adapts the deep research project’s round-robin selection. When topics overlap it keeps the longest verified quote per ID. Other excerpts from that source may drop out.
5. The server waits for every research assignment to settle. On the direct route, the Writer receives the verified quotes. On the analysis route, the Analyst must succeed before the Writer gets its cited insights. The [inspector](components/Workflow.tsx) shows each dependency as the work runs.

The supervisor plans once per question. It cannot add roles, start web searches, change time limits or rewrite another agent’s instructions. A short preview can hide relevant evidence. Compare a planned answer against the full dataset to catch missed sources.

## What runs at the same time?

In Parallel mode with eight records, [splitSources](lib/data.ts) assigns IDs before partitioning. Researcher 1 sees records 1–3, Researcher 2 gets 4–6, and Researcher 3 gets 7–8. All three are separate calls with the same role and isolated contexts.

1. Each worker takes the next index before its first `await`. With two workers, assignments 1 and 2 start immediately. The first available worker picks up assignment 3.
2. Each result goes into its own array slot. A quote must match a record from that assignment. A genuine quote from a sibling’s records fails this check.
3. `Promise.all` waits for the workers. Each researcher handles its own errors, so one failure leaves the other worker free to continue.
4. The server sorts the accepted quotes by source ID and sends them through a single Analyst call. The Writer receives only the resulting insights.

**Sequential** runs the same loop with one worker. **Original** puts all records in a single assignment, preserving the Phase 1 workflow. The UI and HTTP endpoint default to Auto. Calling the lower-level pipeline directly without a mode retains Original for compatibility.

## How to read the comparison

Click **Compare with sequential** after a complete parallel report to run the same question and records again. The server measures elapsed research time and total workflow time separately with `performance.now()`. Browser rendering and the network trip between the browser and the server are outside those measurements.

In the first live comparison the parallel Researchers took 2.99, 2.85 and 0.82 seconds individually. Their combined 6.66 seconds of work finished in 3.67 seconds because calls overlapped. A separate sequential run took 3.66 seconds for research. Individual request times and generated answers can vary. One pair demonstrates scheduling behaviour but cannot establish a typical speedup.

For a controlled exercise, try the sample in example mode. Each simulated call waits 750 ms. Three research calls need roughly 2.25 seconds sequentially or 1.50 seconds across two workers. Analysis and writing add the same two delays in both cases.

## What makes them different?

An agent is a configuration plus a shared function that runs it. All five can use the same underlying model. Their jobs differ because the instructions, available evidence and required outputs differ.

| Agent | Sees alongside the current question | Returns |
| --- | --- | --- |
| Orchestrator | Numbered source previews | Research assignments and a route |
| Researcher | Assigned records and either a topic or available peer notes | Up to six quotes with IDs, plus a summary and recipient in Decentralised or Reviewed mode |
| Analyst | Validated quotes and IDs | Up to five insights with supporting source IDs |
| Writer | Validated insights, direct quotes or both, with source IDs | A title, a cited summary and up to four cited sections |
| Critic | Draft parts and their exact cited quotes, plus a note for manual revisions | A verdict and reason for every part |

[agents.ts](lib/server/agents.ts) holds each name, role, system prompt, model, tools and output schema. The server runs local research tools from the validated plan. The model’s API tool list stays empty. You can edit the Writer’s style without changing how research works.

The generic `runAgent<T>` function in [pipeline.ts](lib/server/pipeline.ts) uses the schema to determine the output type. It emits a start event, requests one completion, checks the result and emits the validated output or a safe error. The code passes the request function in as `generate`. For live use that function calls OpenAI. Tests can supply predetermined responses to check failures without spending credits.

## Follow one source

Suppose source 3 includes the sentence “Six of eight participants looked for Invite on the board.” The Researcher might return this object.

```json
{
  "findings": [
    { "id": 3, "quote": "Six of eight participants looked for Invite on the board." }
  ]
}
```

The server checks for an exact substring of assigned record 3. It merges all accepted findings before sending them and the question to the Analyst. An insight might look like this.

```json
{
  "insights": [
    { "text": "Most participants expected to invite people from the board.", "references": [3] }
  ]
}
```

The Writer receives that insight and the question. It can cite 3. It cannot cite 7, even if record 7 exists in the original dataset. The browser resolves 3 against the original records for that turn, so changing the dataset later leaves earlier citations intact.

[contracts.ts](lib/contracts.ts) defines the JSON shapes with Zod. [openai.ts](lib/server/openai.ts) converts the selected schema to a strict response format with `zodTextFormat`. The server parses the JSON and checks it again with Zod before verifying the evidence. Shape validation catches a missing array. Evidence validation catches a well-formed array containing an invented source ID.

## Context and trust boundaries

Each call to `client.responses.create` starts with fresh instructions and one user message containing JSON. The model receives no previous response ID or full conversation history. The server sets `store: false`. The chat history lives in React memory for display only. Each new question must stand on its own.

Shared state is deliberately small. Local variables in one server request hold the question, records and validated intermediate objects. The Writer receives only the validated material for its route. The browser can choose one of eight modes. Prompts, tools, model and the concurrency limit stay under server control.

The system instructions come from code. Quotes and model text always travel as untrusted data in the user message. Strict schemas reject unexpected control fields. React displays text without executing HTML. Only the server can execute the allowed plan or access research tools. A malicious passage can still influence model wording. Check the cited text yourself. A valid ID proves the source was passed through, not that the claim logically follows from it.

## How this compares with one agent

Single reads the records and writes a report in one model step. Here you can inspect the point where a fact disappeared, change one specialist’s prompt, or reject an invalid citation before it reaches the report. The trade-offs are additional tokens, more waiting and the risk that an early omission carries through. The Writer cannot recover a fact the Researcher missed.

## Code map

| File | Responsibility |
| --- | --- |
| [app/page.tsx](app/page.tsx) | Checks whether live mode is configured and passes a boolean to the UI |
| [components/Chat.tsx](components/Chat.tsx) | Chat, cancellation, retry and per-turn dataset snapshots |
| [components/Dialogs.tsx](components/Dialogs.tsx) | Role settings, reference editor and help |
| [lib/server/shared-context.ts](lib/server/shared-context.ts) | Per-question evidence store, ownership checks, message history and recipient inboxes |
| [components/MessageHistory.tsx](components/MessageHistory.tsx) | Shared context panel with summaries and source IDs |
| [components/Workflow.tsx](components/Workflow.tsx) | Status, timing, usage and agent inputs and outputs |
| [components/AgentNetwork.tsx](components/AgentNetwork.tsx) | React Flow layout, agent nodes and animated connections |
| [components/RunMonitor.tsx](components/RunMonitor.tsx) | Execution timeline, activity view, clock and replay |
| [components/RunTiming.tsx](components/RunTiming.tsx) | Paired research and total elapsed times |
| [components/ReportView.tsx](components/ReportView.tsx) | Final report and original passages |
| [app/api/swarm/route.ts](app/api/swarm/route.ts) | Validates requests, creates the server-only SDK client and streams one JSON event per line |
| [lib/read-stream.ts](lib/read-stream.ts) | Reassembles events when network chunks split lines |
| [lib/data.ts](lib/data.ts) | Sample records, labels and input limits |
| [lib/server/examples.ts](lib/server/examples.ts) | Handwritten responses used only when no key is configured |
| [tests](tests) | Exercises routing, validation, timeouts, SDK calls and the stream reader |

## Limits and failure behaviour

The route accepts at most 64,000 bytes, a 1,000-character question and 16 records of up to 600 characters each. Reviewed mode permits eight model calls and a separate manual revision permits two. Orchestrated mode permits six model calls, Decentralised, Parallel and Sequential permit five and Original permits three, with a 45-second step deadline and a 110-second overall deadline. Single permits one model step. The output cap is 2,400 tokens or 4,000 for selected multi-step tasks. Chat and evaluation routes disable automatic retries in both the transport and SDK. A manual retry starts a new run and may incur additional charges.

A failed research assignment emits a `branch-error` event. The stream stays open for other assignments. If usable evidence remains, the report shows a warning and omits failed results. If there are no findings, the app distinguishes incomplete coverage from a successful search with no matches. An independent draft can fail without discarding its peer. If neither draft is valid, the review stops. In a sequential pipeline an analysis or writing failure stops the run. Stop cancels active requests and prevents queued work from starting.

If a request ends without usage information, there is no reliable token count for that call. Stopping a request cannot undo already incurred usage.

Auto can choose Reviewed, or you can select it yourself. Manual revisions require a reviewed draft. There is no external search or persistent memory. The Critic uses the same underlying model as the Writer.


## Independent solutions in Reviewed mode

For eligible live questions, [the pipeline](lib/server/pipeline.ts) sends separate copies of the same verified evidence and requested fields to two agents. The Analyst works backwards from constraints. The Writer works forwards from the records. Each has its own calculation log. The server validates both, then [compares them](lib/server/reasoning.ts) and flags potential missing sources. The Critic checks the requested stage, units and evidence, chooses a coherent draft and can request one anchored correction. Agreement between calls to the same model can still be wrong.

Specialised measurements, custom research, incomplete coverage, offline examples and manual revisions keep their earlier paths. [The paired benchmark](eval-results/REASONING.md) compares one call with independent review and shows how Auto chooses between them.
