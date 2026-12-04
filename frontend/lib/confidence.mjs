/** Keep citizen-facing confidence labels aligned with the public map cutoff. */
export function getConfidenceBand(confidence, detectionCount, status) {
  if (status === "clear" || detectionCount < 1) return "clear";
  const percent = confidence <= 1 ? confidence * 100 : confidence;
  if (percent >= 70) return "flagged";
  if (percent >= 30) return "review";
  return "low-confidence";
}
