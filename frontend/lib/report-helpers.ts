import type { PublicMapPin } from "./roadscan-api";
import { isAlgeriaCoordinate } from "./validation.mjs";

/** Keep incorrect or non-detection records off the public pothole map. */
export function getVisibleMapReports(reports: PublicMapPin[]): PublicMapPin[] {
  return reports.filter((report) => isAlgeriaCoordinate(report.latitude, report.longitude));
}
