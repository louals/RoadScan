import Image from "next/image";
import { ReactNode } from "react";
import {
  Activity,
  ArrowUpRight,
  Clock3,
  ExternalLink,
  MapPin,
  Search,
  Shield,
  TriangleAlert,
  X,
  ZoomIn,
} from "lucide-react";
import { formatReportDate, Report } from "@/lib/roadscan-api";
import { getConfidenceBand } from "@/lib/confidence.mjs";

/** Summarize report totals and review state for the admin overview. */
export function AdminStats({ reports, loading }: { reports: Report[]; loading: boolean }) {
  const flagged = reports.filter((report) => getConfidenceBand(report.confidence_score, report.detection_count, report.status) === "flagged").length;
  const review = reports.filter((report) => getConfidenceBand(report.confidence_score, report.detection_count, report.status) === "review").length;
  const latest = reports[0] ? formatReportDate(reports[0].created_at) : "—";
  return (
    <section className="rs-metrics-grid" aria-label="Overview metrics">
      <Metric label="Total reports" value={loading ? "—" : reports.length} note="Community submissions" icon={<Activity size={16} />} />
      <Metric label="Flagged · 70%+" value={loading ? "—" : flagged} note="Eligible for public map" icon={<TriangleAlert size={16} style={{ color: "var(--paint)" }} />} accent="rs-highlight-amber" />
      <Metric label="Needs review · 30–69%" value={loading ? "—" : review} note="Not shown on public map" icon={<Shield size={16} style={{ color: "var(--ok)" }} />} accent="rs-highlight-green" />
      <Metric label="Latest submission" value={loading ? "—" : latest} note="Most recent report" icon={<Clock3 size={16} />} compact />
    </section>
  );
}

function Metric({ label, value, note, icon, accent = "", compact = false }: {
  label: string; value: string | number; note: string; icon: ReactNode; accent?: string; compact?: boolean;
}) {
  const valueClass = [accent, compact ? "rs-text-small" : ""].filter(Boolean).join(" ");
  return (
    <article className="rs-metric-card">
      <div className="rs-metric-top"><span>{label}</span>{icon}</div>
      <b className={valueClass}>{value}</b>
      <div className="rs-metric-bottom"><span>{note}</span></div>
    </article>
  );
}

type FiltersProps = {
  reports: Report[];
  query: string;
  filter: string;
  onQuery: (value: string) => void;
  onFilter: (value: string) => void;
  children: ReactNode;
};

/** Keep search and status controls adjacent to the rows they filter. */
export function AdminFilters({ reports, query, filter, onQuery, onFilter, children }: FiltersProps) {
  const countBand = (band: string) => reports.filter((report) => getConfidenceBand(report.confidence_score, report.detection_count, report.status) === band).length;
  return (
    <section className="rs-panel-card" aria-labelledby="reports-panel-heading">
      <div className="rs-panel-header">
        <div className="rs-panel-heading">
          <h2 id="reports-panel-heading">Community reports <span className="rs-panel-count-tag">{reports.length}</span></h2>
          <p>Ordered by newest submission first</p>
        </div>
        <AdminFilterControls {...{ query, filter, reports, onQuery, onFilter }} counts={{ flagged: countBand("flagged"), review: countBand("review"), low: countBand("low-confidence"), clear: countBand("clear") }} />
      </div>
      {children}
    </section>
  );
}

type FilterControlsProps = Omit<FiltersProps, "children"> & { counts: { flagged: number; review: number; low: number; clear: number } };

function AdminFilterControls({ query, filter, reports, counts, onQuery, onFilter }: FilterControlsProps) {
  return (
    <div className="rs-admin-toolbar">
      <div className="rs-search-bar">
        <Search size={15} />
        <input value={query} onChange={(event) => onQuery(event.target.value)} placeholder="Search ID, defect, coordinates…" aria-label="Search reports" />
        {query && <button type="button" className="rs-search-clear" onClick={() => onQuery("")} aria-label="Clear search"><X size={14} /></button>}
      </div>
      <select className="rs-select" value={filter} onChange={(event) => onFilter(event.target.value)} aria-label="Filter report status">
        <option value="all">All statuses ({reports.length})</option>
        <option value="flagged">Flagged · 70%+ ({counts.flagged})</option>
        <option value="review">Needs review · 30–69% ({counts.review})</option>
        <option value="low-confidence">Low confidence · under 30% ({counts.low})</option>
        <option value="clear">Clear scans ({counts.clear})</option>
      </select>
    </div>
  );
}

/** Render one report as a compact review row with map and photo actions. */
export function ReportReviewCard({ report, onSelect }: { report: Report; onSelect: (report: Report) => void }) {
  const confidence = Math.round(report.confidence_score <= 1 ? report.confidence_score * 100 : report.confidence_score);
  const mapUrl = `https://www.openstreetmap.org/?mlat=${report.latitude}&mlon=${report.longitude}#map=16/${report.latitude}/${report.longitude}`;
  return (
    <tr>
      <td><ReportIdentity report={report} /></td>
      <td><ReportThumbnail report={report} onSelect={onSelect} /></td>
      <td><ReportLocation report={report} mapUrl={mapUrl} /></td>
      <td><ReportDefect report={report} /></td>
      <td><ConfidenceMeter report={report} value={confidence} /></td>
      <td><ReportStatus report={report} /></td>
      <td style={{ color: "var(--dim)" }}>{formatReportDate(report.created_at)}</td>
    </tr>
  );
}

function ReportIdentity({ report }: { report: Report }) {
  return <div className="rs-report-id"><b>RS-{String(report.id).padStart(4, "0")}</b><small>#{report.id}</small></div>;
}

function ReportThumbnail({ report, onSelect }: { report: Report; onSelect: (report: Report) => void }) {
  if (!report.image_url) return <span className="rs-no-photo">No image</span>;
  return (
    <button type="button" className="rs-photo-thumb" onClick={() => onSelect(report)} title="Click to view full photo">
      <Image src={report.image_url} alt={`Report ${report.id}`} width={44} height={44} unoptimized />
      <span><ZoomIn size={14} /></span>
    </button>
  );
}

function ReportLocation({ report, mapUrl }: { report: Report; mapUrl: string }) {
  return <a className="rs-coord-link" href={mapUrl} target="_blank" rel="noreferrer" title="Open in OpenStreetMap">
    <MapPin size={13} /><span>{report.latitude.toFixed(5)}, {report.longitude.toFixed(5)}</span>
    <ArrowUpRight size={12} style={{ color: "var(--dim)" }} />
  </a>;
}

function ReportDefect({ report }: { report: Report }) {
  return <div className="rs-defect-badge"><b>{report.defect_type || "Unknown"}</b><small>{report.detection_count} {report.detection_count === 1 ? "detection" : "detections"}</small></div>;
}

function ConfidenceMeter({ report, value }: { report: Report; value: number }) {
  const fillStyle = { width: `${Math.min(value, 100)}%`, background: report.status === "clear" ? "var(--ok)" : "var(--paint)" };
  return <div className="rs-confidence-meter"><div className="rs-confidence-track"><div className="rs-confidence-fill" style={fillStyle} /></div><span style={{ fontSize: 12, fontWeight: 700 }}>{value}%</span></div>;
}

function ReportStatus({ report }: { report: Report }) {
  const band = getConfidenceBand(report.confidence_score, report.detection_count, report.status);
  const labels = { flagged: "Flagged · 70%+", review: "Needs review · 30–69%", "low-confidence": "Low confidence", clear: "Clear" };
  return <span className={`rs-status-tag rs-status-${band}`}><i />{labels[band]}</span>;
}

type ReportTableProps = { reports: Report[]; total: number; loading: boolean; query: string; filter: string; onSelect: (report: Report) => void };

/** Keep table states and filtered report rows readable on the admin screen. */
export function ReportTable({ reports, total, loading, query, filter, onSelect }: ReportTableProps) {
  const empty = query || filter !== "all" ? "No reports match the selected filters." : "No community reports have been submitted yet.";
  return <>
    <div className="rs-table-container"><table className="rs-table"><ReportTableHeader /><ReportTableBody {...{ reports, loading, empty, onSelect }} /></table></div>
    <div className="rs-panel-footer"><span>Showing <b>{reports.length}</b> of <b>{total}</b> reports</span><span>Report defect status is evaluated by the RoadScan AI detection model.</span></div>
  </>;
}

function ReportTableHeader() {
  return <thead><tr><th>REPORT</th><th>PHOTO</th><th>LOCATION</th><th>AI RESULT</th><th>CONFIDENCE</th><th>STATUS</th><th>SUBMITTED</th></tr></thead>;
}

function ReportTableBody({ reports, loading, empty, onSelect }: { reports: Report[]; loading: boolean; empty: string; onSelect: (report: Report) => void }) {
  if (loading) return <tbody><tr><td colSpan={7} className="rs-table-state"><span className="rs-spinner" /> Loading community reports…</td></tr></tbody>;
  if (!reports.length) return <tbody><tr><td colSpan={7} className="rs-table-state">{empty}</td></tr></tbody>;
  return <tbody>{reports.map((report) => <ReportReviewCard key={report.id} report={report} onSelect={onSelect} />)}</tbody>;
}

/** Show a selected report image with direct photo and map links. */
export function PhotoLightbox({ report, onClose }: { report: Report; onClose: () => void }) {
  const mapUrl = `https://www.openstreetmap.org/?mlat=${report.latitude}&mlon=${report.longitude}#map=16/${report.latitude}/${report.longitude}`;
  return <div className="rs-lightbox-overlay" role="dialog" aria-modal="true" aria-label="Photo inspection" onClick={onClose}>
    <div className="rs-lightbox-modal" onClick={(event) => event.stopPropagation()}>
      <button type="button" className="rs-lightbox-close" onClick={onClose} aria-label="Close photo preview"><X size={18} /></button>
      <div className="rs-lightbox-img-wrap">{report.image_url && <Image src={report.image_url} alt={`Report ${report.id}`} fill unoptimized style={{ objectFit: "contain" }} />}</div>
      <div className="rs-lightbox-body"><div><b className="rs-lightbox-id">RS-{String(report.id).padStart(4, "0")}</b><span className="rs-lightbox-description">{report.defect_type || "Road defect"} · {report.detection_count} detection(s)</span></div><PhotoLinks report={report} mapUrl={mapUrl} /></div>
    </div>
  </div>;
}

function PhotoLinks({ report, mapUrl }: { report: Report; mapUrl: string }) {
  return <div className="rs-lightbox-actions">{report.image_url && <a className="rs-chip-btn" href={report.image_url} target="_blank" rel="noreferrer"><ExternalLink size={14} />Open full photo</a>}<a className="rs-chip-btn rs-chip-accent" href={mapUrl} target="_blank" rel="noreferrer"><MapPin size={14} />View on map</a></div>;
}
