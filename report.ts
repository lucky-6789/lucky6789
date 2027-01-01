/*
 * REPORT · what the client receives.
 * This renders the analysis into a concise Markdown report.
 * The verdict (positive, negative or neutral) is shown first,
 * followed by the key numbers and finally any evidence links.
 */
export type Findings = {
  /** Short title that also serves as the verdict, e.g. "Positive return" */
  title: string;
  /** Human‑readable bullet points with the main numbers */
  points: string[];
  /** URLs or references that back up the numbers */
  evidence: string[];
  /** Optional raw data for debugging or further processing */
  data?: unknown;
};

/**
 * Render a Findings object as Markdown.
 * The format is:
 *   ## <title>
 *   \n
 *   - <point 1>
 *   - <point 2>
 *   ...
 *   \n
 *   Evidence:
 *   - <evidence 1>
 *   - <evidence 2>
 */
export function render(f: Findings): string {
  const header = `## ${f.title}`;
  const points = f.points.map(p => `- ${p}`).join("\n");
  const evidenceHeader = f.evidence.length ? "\nEvidence:" : "";
  const evidence = f.evidence.map(e => `- ${e}`).join("\n");
  return [header, "", points, evidenceHeader, evidence].filter(Boolean).join("\n");
}

/**
 * Helper to create a Findings object with a clear verdict and evidence.
 * @param title - The verdict title.
 * @param points - Key numeric or textual points.
 * @param evidence - Array of URLs or reference strings.
 * @returns A Findings instance ready for rendering.
 */
export function createFindings(
  title: string,
  points: string[],
  evidence: string[] = [],
): Findings {
  return { title, points, evidence };
}
