import { writer } from "../lib/server/agents";
import { connection } from "next/server";
import Chat from "../components/Chat";

export default async function Home() {
  await connection();
  return <Chat model={writer.model} offline={!process.env.OPENAI_API_KEY?.trim()} />;
}
