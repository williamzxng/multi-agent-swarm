import type { Evidence } from "../calculator.ts";

// A metric is an observation, not a report field. The Writer maps the user's
// labels to observations. The server owns their values and provenance.
export type Metric = {
  key: string;
  value: string | number;
  method: string;
  references: number[];
  formula?: string;
};
export type Table = Evidence[];
export type Collect = (
  key: string,
  value: string | number,
  method: string,
  ids: number[],
  formula?: string,
) => void;

export function scoped(question: string, label: string) {
  const tokens: string[] =
    question
      .replace(/\bignore [^.]*/gi, "")
      .toLowerCase()
      .match(/[a-z0-9]+/g) ?? [];
  return label
    .toLowerCase()
    .split(/\s+/)
    .every((word) => tokens.includes(word));
}

export function unique<T>(items: T[]) {
  return [...new Set(items)];
}
