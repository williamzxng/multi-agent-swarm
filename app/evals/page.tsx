import { connection } from "next/server";
import { writer } from "../../lib/server/agents";
import DeepSplitResults from "./DeepSplitResults";
import LunaResults from "./LunaResults";
import Benchmark from "./Benchmark";

export default async function Evaluations({ searchParams }: { searchParams: Promise<{ suite?: string }> }) {
  await connection();
  const { suite } = await searchParams;
  if (suite === "luna-final" || suite === "luna-fresh" || suite === "luna")
    return <LunaResults suite={suite}/>;
  if (suite === "deep-split") return <DeepSplitResults/>;
  return <Benchmark suite={suite} live={!!process.env.OPENAI_API_KEY?.trim()} model={writer.model}/>;
}
