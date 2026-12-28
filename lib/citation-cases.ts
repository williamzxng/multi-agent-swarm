import { blind } from "./blind.ts";
import { scale } from "./scale.ts";

// Every case with a correct value missing evidence in the matched 12
// or the expanded 36. This is a regression check, never a fresh sample.
export const citationCases = [...blind,...scale].filter(s =>
  ["wards","masters","poster"].includes(s.id));
