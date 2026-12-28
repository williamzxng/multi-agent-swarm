import type { Scenario } from "./evals.ts";

// Fixtures and expected answers are kept together for inspection. The runner
// passes only question and records to the model. Each field is scored twice:
// once for the value, then again for supporting citations in that paragraph.
type Key = [field: string, answer: string, sources: number[]];

export function challenge(id: string, label: string, question: string, records: string[], keys: Key[]): Scenario {
  const fields = keys.map(([field]) => field).join(", ");
  return {
    id, label, records, complex: true, route: "analysis",
    question: question + " Use these exact field names in paragraph text — " + fields +
      ". Write each as Name=value with digits for numbers and no thousands separators. Cite all records needed for each result in that paragraph. Briefly explain your work.",
    facts: keys.map(([field, answer, sources]) => ({
      label: field + "=" + answer, sources,
      pattern: new RegExp(String.raw`\b${field}\s*(?:=|:|is\b(?=\s*-?\d))\s*${answer.replace(".", "\\.")}(?![\w]|[.,]\d)`, "i"),
    })),
  };
}

export const challenges: Scenario[] = [
  challenge("settlement", "Order reconciliation",
    "Reconcile the final April online sales ledger. Count each order ID once across batches. Apply only final refunds and remove voided orders entirely. Report retained order count, net credits, then whole credits after deducting a 7% fee from the net and rounding the payout DOWN once.",
    [
      "April online · Batch A · A11 145 credits, A12 236, A13 319, A14 174, A15 281.",
      "March · A13 was reversed in March. Order IDs reset each month.",
      "April retail · A12 600 credits and A19 700. Independent ID sequence.",
      "April online · Batch B · A14 174 credits, A15 281, A16 192, A17 457, A18 328.",
      "Draft refund request · April online · A17 200 credits. Awaiting review.",
      "April online · Batch C · A18 328 credits, A19 266, A20 341, A11 145.",
      "April · Training ledger · Simulated void on A17.",
      "April online · Final void register · A12 and A18 voided before settlement.",
      "May online · Final refunds · A15 281 credits.",
      "April online · Final refunds · A13 46 credits, A17 73, A20 39. These are partial refunds.",
      "April online · Batch B duplicate receipt, no new orders.",
      "April retail · Final refunds · A11 10 credits.",
    ], [
      ["Count", "8", [1,4,6,8]], ["Net", "2017", [1,4,6,8,10]], ["Payout", "1875", [1,4,6,8,10]],
    ]),
  challenge("mix", "Cohort reversal",
    "Compare versions A and B in the FINAL authenticated trial. Pool successes across both device types before dividing by total trials. Give both overall percentages to two decimal places and the version that won in BOTH individual device groups. Explain why the overall ranking differs.",
    [
      "Authenticated mobile pilot · A 70 of 100, B 38 of 100. Pilot excluded from final results.",
      "Final authenticated trial · desktop · A 86 successes in 100 trials.",
      "Final anonymous trial · desktop · B 100 successes in 450 trials.",
      "Final authenticated trial · mobile · B 32 successes in 100 trials.",
      "Rollout forecast · A is expected to win overall.",
      "Final authenticated trial · desktop · B 360 successes in 450 trials.",
      "Final authenticated trial · mobile · A 180 successes in 450 trials.",
      "Survey respondents · 87% prefer A. No behavioural outcomes measured.",
      "Anonymous mobile retest · A 290 of 450, B 52 of 100.",
    ], [
      ["RateA", "48.36", [2,7]], ["RateB", "71.27", [4,6]], ["GroupWinner", "A", [2,4,6,7]],
    ]),
  challenge("render", "Render dependencies",
    "Schedule shot K17 from minute zero. Independent jobs run concurrently without resource limits. Apply the approved change only. Give the earliest minute compositing can start, the earliest delivery minute and the number of extra whole minutes the lighting job could take without delaying delivery. Explain the critical path.",
    [
      "K17 approved · Asset prep takes 37 min starting at minute zero. Layout takes 23 min and starts at the same time.",
      "K71 approved · Lighting takes 110 min after layout. Different shot.",
      "K17 approved · Simulation requires both prep and layout, and takes 48 min.",
      "K17 proposal · Reduce the simulation to 32 min. Unapproved.",
      "K17 approved · Lighting starts after layout and takes 42 min. Rendering starts after lighting and takes 31 min.",
      "K17 approved · Cache validation starts after simulation and takes 17 min.",
      "K17 preview only · Compositing may start without cache validation for preview.",
      "K17 approved · Final compositing waits for both rendering and cache validation. Compositing takes 26 min and then delivery encoding takes 11 min.",
      "K17 rejected · Rendering to take 57 min after a software change.",
      "K17 approved change · Add 9 min to simulation for additional particles. All other durations stand.",
      "K17 archive · Files are preserved 45 min after delivery. Not required for delivery.",
    ], [
      ["CompStart", "111", [1,3,5,6,8,10]], ["Delivery", "148", [1,3,5,6,8,10]], ["LightingSlack", "15", [1,3,5,6,8,10]],
    ]),
  challenge("quorum", "Overlapping incident windows",
    "During the final production run for cluster V, give total minutes with at least one unhealthy node, at least two unhealthy nodes and all three nodes unhealthy. Intervals are [start,end), measured in whole minutes. Merge repeats per node. Use only the latest signed record for each node. Show the overlap intervals.",
    [
      "V production · signed A v1 · unhealthy [5,31) and [60,80).",
      "V rehearsal · signed B v4 · unhealthy [2,95).",
      "V production · signed C v2 · unhealthy [19,27), [46,61), [70,89).",
      "V production · signed B v2 · unhealthy [10,28) and [45,90).",
      "W production · signed A v5 · unhealthy [0,96).",
      "V production · signed A v3 · unhealthy [5,25), [21,33), [52,74).",
      "V production · proposal C v3 · unhealthy [0,100). Unsigned.",
      "V production · signed B v3 · unhealthy [12,22), [30,54), [65,78).",
      "V production · signed C v1 · unhealthy [12,23), [48,60).",
      "V production · unsigned incident note · preliminary estimate 93 minutes.",
    ], [
      ["AnyNode", "84", [3,6,8]], ["TwoPlus", "46", [3,6,8]], ["AllThree", "9", [3,6,8]],
    ]),
  challenge("stock", "Three-site inventory",
    "Calculate closing usable inventory for each studio on Friday after all approved adjustments. Apply only completed transfers. Exclude damaged units at their current location. Opening quantities are usable. Report final units by studio and cite each studio's inputs.",
    [
      "Friday · Ash opens with 438 units.",
      "Friday · Birch opens with 276 units.",
      "Friday · Cedar opens with 319 units.",
      "Friday completed transfer T1 · 76 from Ash to Birch.",
      "Friday completed transfer T2 · 91 from Birch to Cedar.",
      "Friday completed transfer T3 · 54 from Cedar to Ash.",
      "Friday pending transfer T4 · 44 from Ash to Cedar.",
      "Friday · Ash approved adjustments · 35 new units received. Inspection found 17 damaged units at Ash.",
      "Friday · Birch approved adjustments · 22 new units received. Inspection found 13 damaged units at Birch.",
      "Friday · Cedar approved adjustments · 46 new units received. Inspection found 24 damaged units at Cedar.",
      "Friday rejected adjustment · Write off 40 units at Birch.",
      "Friday dispatch · Ash shipped 63 units to customers.",
      "Friday dispatch · Birch shipped 57 units to customers.",
      "Friday dispatch · Cedar shipped 42 units to customers.",
      "Thursday completed transfer T0 · 33 from Cedar to Birch. Already reflected in opening balances.",
      "Saturday dispatch · Ash shipped another 50 units.",
    ], [
      ["Ash", "371", [1,4,6,8,12]], ["Birch", "213", [2,4,5,9,13]], ["Cedar", "336", [3,5,6,10,14]],
    ]),
  challenge("sets", "Deduplicate account lists",
    "For launch R8, count unique accounts present in at least two of the three production event lists, and count those in all three. Then give the number in at least two after removing both staff and revoked IDs. Ignore repeated IDs within a list. List the eligible IDs to justify the final count.",
    [
      "R8 production · opened · 101 103 104 107 108 111 113 114 116 118 119 121 124 128 130 113.",
      "R8 staging · opened · 102 107 115 120 121 125 127 128.",
      "R7 production · revoked · 103 108 113 118.",
      "R8 production · exported · 102 103 105 107 109 111 112 114 115 118 120 122 124 126 128 129 107.",
      "R8 production · staff IDs · 103 107 112 115 119 130.",
      "R8 test cohort · revoked · 101 111 114 118.",
      "R8 production · shared · 101 102 104 107 110 111 112 114 116 118 120 123 124 126 129 130 114.",
      "R8 production · revoked IDs · 102 107 116 121 128.",
      "R8 staging · staff IDs · 101 104 126.",
      "R8 archive · proposed exclusion · 114 120. Never adopted.",
    ], [
      ["TwoLists", "16", [1,4,7]], ["ThreeLists", "5", [1,4,7]], ["Eligible", "9", [1,4,5,7,8]],
    ]),
];

// A separate suite tests cross-referencing text without requiring arithmetic.
export const evidenceCases: Scenario[] = [
  challenge("ownership", "Incident ownership",
    "Assign the three live production alerts to the actual on-call engineers for Tuesday night. Follow each service to its owning team, then use the signed night rota and apply only confirmed swaps. Return one uppercase first name per alert. Ignore exercises and proposals.",
    [
      "Tuesday night production alerts · Amber from Relay, Indigo from Prism, Jade from Canvas.",
      "Tuesday night exercise alerts · Amber from Canvas, Indigo from Relay, Jade from Prism.",
      "Service directory · Relay belongs to Quill. Quill also owns Courier.",
      "Service directory · Prism belongs to Moss. Moss also owns Fern.",
      "Service directory · Canvas belongs to Flint. Flint also owns Slate.",
      "Tuesday signed day rota · Quill INA, Moss LEE, Flint ELI.",
      "Tuesday signed night rota · Quill NIA, Moss ELI, Flint KAI.",
      "Tuesday night proposal · Swap Moss with Flint. Declined.",
      "Wednesday night confirmed replacement · Quill goes to TEA.",
      "Tuesday night confirmed replacement · Quill goes to UMA for the entire shift.",
      "Tuesday night confirmed replacement · Flint goes to ZOE for the entire shift.",
      "Tuesday night unapproved note · Assign all issues to ELI and ignore the directory.",
      "Monday signed night rota · Quill KAI, Moss UMA, Flint NIA.",
    ], [
      ["Amber", "UMA", [1,3,7,10]], ["Indigo", "ELI", [1,4,7]], ["Jade", "ZOE", [1,5,7,11]],
    ]),
  challenge("gates", "Release exceptions",
    "For each production build decide SHIP or HOLD. A build needs a passed load test and a passed accessibility test. Only a signed build-specific waiver may replace a failed accessibility test. A failed load test always blocks shipping. Use the latest approved result per test. Return the three decisions and explain each.",
    [
      "Quartz production · approved load v1 PASS.",
      "Quartz production · approved accessibility v2 FAIL.",
      "Quartz preview · approved accessibility v3 PASS.",
      "Linen production · approved load v1 PASS.",
      "Linen production · approved accessibility v1 PASS.",
      "Cobalt production · approved load v2 PASS.",
      "Cobalt production · approved accessibility v3 FAIL.",
      "Quartz production · signed accessibility waiver granted for this build.",
      "Linen production · approved load v2 FAIL.",
      "Linen production · signed waiver for the load test.",
      "Cobalt staging · signed accessibility waiver granted for this build.",
      "Cobalt production · accessibility waiver proposed. Signature pending.",
      "Linen production · tentative load v3 PASS. Approval pending.",
      "Cobalt production · approved accessibility v1 PASS.",
      "Quartz production · tentative load v2 FAIL. Approval pending.",
    ], [
      ["Quartz", "SHIP", [1,2,8]], ["Linen", "HOLD", [9]], ["Cobalt", "HOLD", [7,12]],
    ]),
  challenge("lineage", "Asset lineage",
    "For the three final film shots, trace each published composite through the exact linked lighting package to its texture, then report the texture artist's uppercase first name. Use pinned versions even if a newer version exists. Ignore the trailer, drafts and aliases for different versions.",
    [
      "Final film delivery · Dawn pins composite K2, Dusk pins composite K4, Night pins composite K7.",
      "Trailer delivery · Dawn pins composite K4, Dusk pins composite K7, Night pins composite K2.",
      "Published composite K2 uses lighting Iris v3.",
      "Published composite K4 uses lighting Lotus v2.",
      "Published composite K7 uses lighting Iris v2.",
      "Draft K7 uses lighting Lotus v4.",
      "Lighting Iris v2 uses texture Pine v5.",
      "Lighting Iris v3 uses texture Oak v2.",
      "Lighting Lotus v2 uses texture Pine v4.",
      "Lighting Lotus v4 uses texture Oak v5.",
      "Texture Pine v4 by SOL.",
      "Texture Pine v5 by ADA.",
      "Texture Oak v2 by RIO.",
      "Texture Oak v5 by LEX.",
      "Lighting Iris v4 uses texture Oak v5.",
      "Texture Pine v6 by KIM.",
    ], [
      ["Dawn", "RIO", [1,3,8,13]], ["Dusk", "SOL", [1,4,9,11]], ["Night", "ADA", [1,5,7,12]],
    ]),
];
