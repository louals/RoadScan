import type { Report } from "./roadscan-api";
import { isAlgeriaCoordinate } from "./validation.mjs";

/** Keep incorrect or non-detection records off the public pothole map. */
export function getVisibleMapReports(reports: Report[]): Report[] {
  return reports.filter((report) =>
    report.status !== "clear"
    && report.detection_count > 0
    && isAlgeriaCoordinate(report.latitude, report.longitude),
  );
}
