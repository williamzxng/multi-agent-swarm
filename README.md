# Multi-Agent Swarm

**[Try the walkthrough](#try-it)** · [Architecture](docs/architecture.md) · [Learning notes](LEARNING.md) · [Evaluation results](docs/evaluation.md) · [Project checklist](CHECKLIST.md)

When is it worth giving a question to a team of AI agents? For my seventh and final AI engineering roadmap project, I built a chat app that lets you watch agents divide the work, pass evidence to each other and challenge a draft before you approve it.

![The five Swarm roles, from Orchestrator and Researcher through Analyst, Writer and Critic](docs/team.svg)

Ask **Why do users leave?** and follow a claim back to the exit survey. Switch to **Timeline** to see which agents worked at the same time. Click an agent to inspect exactly what it received, what it returned and its estimated cost.

## Try it

Would you approve this sentence from the Writer's first draft?

> Inviting a teammate caused users to return more often.

<details>
<summary>Read source 5</summary>

In the fictional dataset, 54% of people who invited a teammate returned the next month, compared with 22% of people who didn't. Users chose whether to invite.

</details>

<details>
<summary>See what the Critic flagged and how the Writer revised it</summary>

The Critic challenged the word “caused”. People who already liked the product might have been more likely to invite teammates.

The Writer's second draft reads “Monthly return rates were 54% for people who invited a teammate and 22% for those who didn’t. Because users chose whether to invite, the gap alone cannot establish cause.”

</details>

[Run the app locally](#run-locally) with the API key blank to try three scripted questions about a fictional design tool. Start with **Reviewed** mode and the original eight records.

| Question | What to watch for |
| --- | --- |
| Why do users leave? | The Writer claims inviting a teammate caused people to return. Open source 5 and see why the Critic asks for a rewrite. |
| What should we build next? | Open **Orchestrated** mode to see how a usability study and 31 support tickets inform a recommendation about the Invite button. |
| What do users love? | Switch to **Decentralised** and watch evidence about live comments go straight to the Writer. |

## How it works

**Auto** previews a route before you send. You can override it to see how another team handles the same records.

| Mode | Who does the work |
| --- | --- |
| Single | One Writer reads the records and answers the question. |
| Parallel | Independent groups get separate Writers. Matching tables can share one formula that the server applies locally. |
| Reviewed | A Critic checks the draft against the cited passages. The Writer gets one automatic revision. You decide whether to approve the result. |
| Orchestrated | An Orchestrator assigns research topics and decides whether the Writer needs an Analyst. |
| Decentralised | Researchers exchange short notes and choose where to send their findings. |
| Original and Sequential | Follow the original Researcher, Analyst and Writer pipeline, or run the same research batches as Parallel one at a time. |

I wrote the [agent definitions](lib/server/agents.ts) and [execution pipeline](lib/server/pipeline.ts) in TypeScript using the native OpenAI Responses API and Zod. Next.js, React and Tailwind CSS power the interface. React Flow draws the network from events the server sends as each step runs.

## Run locally

Use Node.js 22.18 or newer and npm.

```sh
git clone https://github.com/williamzxng/multi-agent-swarm.git
cd multi-agent-swarm
npm ci
cp -n .env.example .env.local
npm run dev
```

Open [127.0.0.1:3007](http://127.0.0.1:3007/). On macOS you can also double-click [Start-Swarm.command](Start-Swarm.command).

For custom questions and records, set `OPENAI_API_KEY` in `.env.local` to your [OpenAI API key](https://platform.openai.com/api-keys) and restart the server. Git ignores this file. The default model is `gpt-6-luna`.

Keep the server local. It has no sign-in or account-wide spending limit. Live questions send data to OpenAI and use paid credits, including sample questions when a key is present. **Replay** is free. **Retry** starts another run.

## Test and evaluate

```sh
npm run typecheck
npm test
npm run build
```

Open the [saved comparison](http://127.0.0.1:3007/evals?suite=luna-final) with the app running. You can inspect all 36 questions, answers, source records and timings without making another API call.

| Strategy | Passed | Mean time | Estimated cost for 36 questions |
| --- | ---: | ---: | ---: |
| Single | 32/36 | 3.20 s | US$0.01162 |
| Parallel | 32/36 | 2.83 s | US$0.02298 |
| Shared Rule | 31/36 | 3.17 s | US$0.01017 |

Each strategy got one attempt per question. Every group needed the right answer and all required citations. These were divisible tasks with labelled numeric records. [See the failures and how I scored them](docs/evaluation.md).

## What I learnt

My earlier projects covered [conversation history](https://github.com/williamzxng/plain-chatbot), [retrieval](https://github.com/williamzxng/rag-chatbot), [tools](https://github.com/williamzxng/agentic-chatbot), [research](https://github.com/williamzxng/deep-research-chatbot), [voice](https://github.com/williamzxng/voice-agent) and [coding](https://github.com/williamzxng/coding-agent). This time the hardest part was making the comparison fair.

In an early test, Single rejected expressions like `West=14*9` while Parallel could strip the label and calculate the answer. Once I gave all three strategies the same calculator and citation checks, Single and Parallel tied on a fresh set. Parallel saved about 0.38 seconds per question and cost almost twice as much.

[See all 58 roadmap steps](CHECKLIST.md) · [Follow one source through the code](LEARNING.md#follow-one-source)
