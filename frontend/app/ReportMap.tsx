"use client";

import { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import type { Report } from "@/lib/roadscan-api";
import { createReportPin, createReportPopup } from "@/lib/map-helpers";
import { getVisibleMapReports } from "@/lib/report-helpers";

type Props = { reports: Report[] };
const ALGERIA_BOUNDS = L.latLngBounds([18.85, -8.75], [37.2, 12.15]);

/** Display the reported defects while keeping the camera and form independent of Leaflet. */
export default function ReportMap({ reports }: Props) {
  const mapElement = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const mapReports = useMemo(() => getVisibleMapReports(reports), [reports]);

  useEffect(() => {
    const element = mapElement.current;
    if (!element) return;
    const map = createMap(element);
    mapRef.current = map;
    layerRef.current = L.layerGroup().addTo(map);
    const resizeObserver = new ResizeObserver(() => map.invalidateSize());
    resizeObserver.observe(element);
    const frame = requestAnimationFrame(() => fitAlgeria(map));
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer || !mapRef.current) return;
    layer.clearLayers();
    mapReports.forEach((report) => {
      L.marker([report.latitude, report.longitude], { icon: createReportPin(), keyboard: true })
        .bindPopup(createReportPopup(report), { maxWidth: 240 })
        .addTo(layer);
    });
  }, [mapReports]);

  return (
    <div className="rs-map-frame" aria-label="Map of submitted pothole reports in Algeria">
      <div ref={mapElement} className="rs-map" role="application" aria-label="Interactive map of Algeria" />
    </div>
  );
}

/** Set up Leaflet with OSM tiles and initial bounds focused on Algeria. */
function createMap(element: HTMLDivElement): L.Map {
  const map = L.map(element, {
    center: [28.2, 2.7], zoom: 5, zoomSnap: 0.1, maxZoom: 18,
    maxBounds: ALGERIA_BOUNDS.pad(0.1), maxBoundsViscosity: 1,
    scrollWheelZoom: true, zoomControl: false, attributionControl: true,
  });
  L.control.zoom({ position: "topright" }).addTo(map);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    noWrap: true, minZoom: 3, maxZoom: 19,
  }).addTo(map);
  return map;
}

/** Fit the whole country once the browser has laid out the map container. */
function fitAlgeria(map: L.Map): void {
  map.invalidateSize();
  map.fitBounds(ALGERIA_BOUNDS, { animate: false });
  map.setMinZoom(map.getZoom());
}
