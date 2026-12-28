import OpenAI from "openai";
import { requestSchema, type RunEvent } from "../../../lib/contracts.ts";
import { exampleTransport } from "../../../lib/server/examples.ts";
import { openAITransport } from "../../../lib/server/openai.ts";
import { runPipeline } from "../../../lib/server/pipeline.ts";

export const runtime = "nodejs";
export const maxDuration = 120;

function problem(message: string, status = 400) {
  return Response.json({ message }, { status });
}

async function readBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > 64000) {
      await reader.cancel();
      return;
    }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return problem("Expected a JSON request.", 415);
  }
  const task = requestSchema.safeParse(await readBody(request).catch(() => null));
  if (!task.success) return problem("Check your question and the size of your reference data.");

  task.data.mode ??= "auto";
  const key = process.env.OPENAI_API_KEY?.trim();
  const generate = key ? openAITransport(new OpenAI({ apiKey: key }), undefined, 0) : exampleTransport(task.data);
  if (!generate) return problem("Add OPENAI_API_KEY to .env.local and restart the server to ask your own questions. You can try a sample question with the original dataset now.", 503);

  const cancelled = new AbortController();
  const signal = AbortSignal.any([request.signal, cancelled.signal]);
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const emit = (event: RunEvent) => {
        if (!signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };
      try {
        await runPipeline(task.data, { generate, emit, signal, example: !key, localReads: true });
      } finally {
        if (!cancelled.signal.aborted) controller.close();
      }
    },
    cancel() { cancelled.abort(); },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}
