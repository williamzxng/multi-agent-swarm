import { lunaFinal } from "../../../lib/luna-final.ts";
import { lunaFresh } from "../../../lib/luna-fresh.ts";
import { diagnoseFormulas } from "../../../lib/server/eval-diagnostics.ts";
import type { Generate } from "../../../lib/server/openai.ts";
import { divisible36 } from "../../../lib/divisible.ts";
import { deepSplit } from "../../../lib/deep-split.ts";
import { writer } from "../../../lib/server/agents.ts";
import { unseen36 } from "../../../lib/unseen.ts";
import { scale } from "../../../lib/scale.ts";
import { blind } from "../../../lib/blind.ts";
import { transfer } from "../../../lib/transfer.ts";
import { holdout } from "../../../lib/holdout.ts";
import OpenAI from "openai";
import { z } from "zod";
import { challenges, evidenceCases } from "../../../lib/challenges.ts";
import { scenarios, challengeSystems } from "../../../lib/evals.ts";
import { evaluate } from "../../../lib/server/evaluate.ts";
import { openAITransport } from "../../../lib/server/openai.ts";

export const runtime = "nodejs";
export const maxDuration = 120;
const selection = z.strictObject({
  id: z.string(), system: z.enum([...challengeSystems, "auto", "parallel"]),
  groupStrategy: z.enum(["shared-rule","concurrent-writers"]).optional(),
});

// The browser can select one fixed case per POST. It cannot supply answers,
// change the model or increase the pipeline's execution limits.
export async function POST(request: Request) {
  if (request.headers.get("content-type") !== "application/json" ||
      request.headers.get("sec-fetch-site") === "cross-site") {
    return Response.json({ message: "Use the local evaluations page." }, { status: 403 });
  }
  const choice = selection.safeParse(await request.json().catch(() => null));
  const scenario = [...scenarios, ...challenges, ...evidenceCases, ...holdout, ...transfer, ...blind, ...scale, ...unseen36, ...divisible36, ...deepSplit, ...lunaFresh, ...lunaFinal].find(s => s.id === choice.data?.id);
  if (!choice.success || !scenario) return Response.json({ message: "Unknown evaluation." }, { status: 400 });
  const {system,groupStrategy} = choice.data;
  const fresh = lunaFresh.includes(scenario);
  const deep = deepSplit.includes(scenario) || fresh || lunaFinal.includes(scenario);
  if ((groupStrategy && (!deep || system!=="parallel")) ||
      (deep && system!=="single" && !(system==="parallel" && groupStrategy)) ||
      (system==="parallel" && !deep && !divisible36.includes(scenario)) ||
      (system==="reviewed" && !scenario.complex))
    return Response.json({ message: "Unknown evaluation." }, { status: 400 });
  if (deep && writer.model!=="gpt-6-luna")
    return Response.json({message:"This comparison requires GPT-6 Luna."},{status:409});
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return Response.json({ message: "A live key is required." }, { status: 503 });
  let retries = 0;
  const generate = openAITransport(new OpenAI({ apiKey }), () => { retries++; }, 0);
  // Keep the same completion in memory only until the evaluation finishes.
  // Diagnose errors after timing and scoring. Store only fixed labels.
  let candidate:unknown;
  const observe:Generate=async (...args)=>{
    const result=await generate(...args);
    candidate=result.value;
    return result;
  };
  const inspect=fresh && system==="single";
  const result = await evaluate(scenario, system, inspect ? observe : generate, request.signal, true,
    divisible36.includes(scenario) || groupStrategy==="concurrent-writers");
  const diagnostics=inspect && result.outcome==="error" ? diagnoseFormulas(candidate) : undefined;
  return Response.json({ ...result, retries, diagnostics }, { headers: { "Cache-Control": "no-store" } });
}
