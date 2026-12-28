// Fictional records for a collaborative design tool. IDs are assigned by the server.
export const sample = [
  "Exit survey · 24 of 60 departing trial users said they could not invite a teammate. Another 12 cited price.",
  "Onboarding funnel · Of 500 new users, 390 created a board, 210 opened sharing and 120 sent an invitation.",
  "Usability study · Six of eight participants looked for Invite on the board. It was in workspace settings.",
  "Support inbox · 31 of 80 tickets concerned invitation links expiring after one hour. Nine requested more export formats.",
  "Retention cohort · 54% of users who invited a teammate returned after a month, compared with 22% of those who did not. Users chose whether to invite.",
  "Customer survey · 46 of 70 respondents named live comments as their favourite feature. Fast exports came second with 15 votes.",
  "Design lead interview · Live comments cut our weekly review from two meetings to one. We still need to export boards for clients.",
  "Usage logs · 72% of active teams used live comments last week and 38% exported a board.",
];

export const suggestions = [
  "What should we build next?",
  "Why do users leave?",
  "What do users love?",
];

export const roles = {
  Orchestrator: "Splits the question into research tasks and chooses which specialists to involve.",
  Researcher: "Finds relevant passages in your dataset and preserves their source IDs.",
  Analyst: "Compares the selected passages and turns them into evidence-backed insights.",
  Writer: "Organises the insights into a concise report with clickable citations.",
  Critic: "Checks the draft against each cited passage and requests specific corrections.",
};
export type Name = keyof typeof roles;
export const names = Object.keys(roles) as Name[];

// Only these optional specialisations can be enabled by a request.
export const focusLabels = {
  Orchestrator: "Prioritise the smallest suitable team",
  Researcher: "Look for counterexamples",
  Analyst: "Highlight limitations in the evidence",
  Writer: "Write a one-section brief",
  Critic: "Double-check numbers and denominators",
} satisfies Record<Name, string>;
export type Focus = Partial<Record<Name, boolean>>;

export const limits = { question: 1000, records: 16, record: 600 };
export function identify(records: string[]) {
  return records.map((text, index) => ({ id: index + 1, text }));
}

export const modes = ["auto", "single", "reviewed", "decentralised", "orchestrated", "parallel", "sequential", "original"] as const;
export type Mode = typeof modes[number];
export const modeLabels = { auto: "Auto", single: "Single", reviewed: "Reviewed", decentralised: "Decentralised", orchestrated: "Orchestrated", parallel: "Parallel", sequential: "Sequential", original: "Original" };
export const maxConcurrent = 2;

// Number before splitting so every citation still points into the original dataset.
export function splitSources(records: string[], mode: Mode) {
  const sources = identify(records);
  const count = mode === "original" ? 1 : Math.min(3, sources.length);
  const size = Math.floor(sources.length / count);
  const extra = sources.length % count;
  return Array.from({ length: count }, (_, i) => {
    const start = i * size + Math.min(i, extra);
    return sources.slice(start, start + size + (i < extra ? 1 : 0));
  });
}
