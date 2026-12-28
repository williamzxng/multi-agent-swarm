// SDK errors may carry a specific code AND a broader type. Only return
// fixed labels and durations to the browser, never the raw error message.
export function exhausted(error: unknown) {
  const e = error as {code?: string; type?: string; error?: {code?: string; type?: string}} | null;
  const codes = [e?.code, e?.type, e?.error?.code, e?.error?.type];
  if (codes.includes("credit_balance_exhausted")) return "OpenAI API credits exhausted. Check billing before retrying.";
  if (codes.includes("insufficient_quota") || codes.includes("billing_hard_limit_reached"))
    return "OpenAI quota exhausted. Check your API billing and usage limits.";
}

export function providerLimit(error: unknown) {
  const billing = exhausted(error);
  if (billing) return billing;
  const message = (error as {message?: string})?.message ?? "";
  const window = /per day|\b[rt]pd\b/i.test(message) ? "daily " :
    /per min|\b[rt]pm\b/i.test(message) ? "per-minute " : "";
  const delay = message.match(/try again in ((?:\d+(?:\.\d+)?(?:ms|s|m|h)\s*){1,4})/i)?.[1];
  return "OpenAI " + window + "rate limit reached." + (delay ? " Retry in " + delay.trim() + "." : " Retry later.");
}
