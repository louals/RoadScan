import L from "leaflet";
/** Draw a small, non-interactive red dot with no report popup or image. */
export function createReportPin(latitude: number, longitude: number): L.CircleMarker {
  return L.circleMarker([latitude, longitude], {
    radius: 4,
    color: "#fff",
    weight: 1.5,
    fillColor: "#e5484d",
    fillOpacity: 1,
    interactive: false,
  });
}
