import { holdout } from "./holdout.ts";
import { transfer } from "./transfer.ts";

// Every scenario that failed for any system in the last comparison.
export const regression = [...holdout,...transfer].filter(s =>
  ["timing","access","kiln","relaydesk"].includes(s.id));
