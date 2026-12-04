export type ConfidenceBand = "flagged" | "review" | "low-confidence" | "clear";
export function getConfidenceBand(
  confidence: number,
  detectionCount: number,
  status: string,
): ConfidenceBand;
