import L from "leaflet";
import type { Report } from "./roadscan-api";
import { formatReportDate } from "./roadscan-api";

/** Create the app's compact custom pin without relying on external icon images. */
export function createReportPin(): L.DivIcon {
  return L.divIcon({
    className: "rs-pin",
    html: "<span><i></i></span>",
    iconSize: [28, 36],
    iconAnchor: [14, 34],
    popupAnchor: [0, -32],
  });
}

/** Build popup nodes with textContent so report text cannot inject markup. */
export function createReportPopup(report: Report): HTMLDivElement {
  const container = document.createElement("div");
  container.className = "rs-pop";
  if (report.image_url) {
    const image = document.createElement("img");
    image.src = report.image_url;
    image.alt = "Submitted road issue";
    container.append(image);
  }
  const title = document.createElement("b");
  title.textContent = report.defect_type || "Pothole";
  const description = document.createElement("p");
  description.textContent = report.description || `${report.detection_count} road defect${report.detection_count === 1 ? "" : "s"} reported`;
  const date = document.createElement("small");
  date.textContent = formatReportDate(report.created_at);
  container.append(title, description, date);
  return container;
}
