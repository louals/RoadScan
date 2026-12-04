"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowUpRight, LogOut, MapPin, RefreshCw, ShieldCheck } from "lucide-react";
import { AdminFilters, AdminStats, PhotoLightbox, ReportTable } from "@/components/admin/admin-sections";
import { ReportStatusBanner } from "@/components/report-status-banner";
import { RoadScanMark } from "@/components/roadscan-mark";
import { getAdminReports, getCurrentUser, logoutAccount, Report, RoadScanUser } from "@/lib/roadscan-api";
import { getConfidenceBand } from "@/lib/confidence.mjs";
import { toast } from "sonner";
import "../report.css";

/** Authenticate the admin and keep report-loading state out of presentation components. */
export default function AdminPage() {
  const router = useRouter();
  const [reports, setReports] = useState<Report[]>([]);
  const [admin, setAdmin] = useState<RoadScanUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [selectedPhoto, setSelectedPhoto] = useState<Report | null>(null);
  const refresh = useCallback(async () => {
    setLoading(true);
    try { setReports(await getAdminReports()); setError(""); }
    catch (reason) { const message = reason instanceof Error ? reason.message : "Could not load reports."; setError(message); toast.error("Failed to load reports", { description: message }); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { let active = true; getCurrentUser().then((user) => { if (!active) return; if (user.role !== "admin") return router.replace("/"); setAdmin(user); void refresh(); }).catch(() => { if (active) router.replace("/account"); }); return () => { active = false; }; }, [refresh, router]);
  const filtered = useMemo(() => filterReports(reports, query, filter), [reports, query, filter]);
  if (!admin) return <AdminLoading />;
  return <AdminDashboard {...{ admin, reports, filtered, loading, error, query, filter, selectedPhoto, setQuery, setFilter, setSelectedPhoto, refresh }} />;
}

function filterReports(reports: Report[], query: string, filter: string): Report[] {
  const needle = query.trim().toLowerCase();
  return reports.filter((report) => {
    const searchable = `${report.defect_type || ""} ${report.id} ${report.latitude} ${report.longitude}`.toLowerCase();
    const band = getConfidenceBand(report.confidence_score, report.detection_count, report.status);
    return (!needle || searchable.includes(needle)) && (filter === "all" || band === filter);
  });
}

type DashboardProps = {
  admin: RoadScanUser; reports: Report[]; filtered: Report[]; loading: boolean; error: string;
  query: string; filter: string; selectedPhoto: Report | null;
  setQuery: (value: string) => void; setFilter: (value: string) => void;
  setSelectedPhoto: (report: Report | null) => void; refresh: () => Promise<void>;
};

function AdminDashboard(props: DashboardProps) {
  return <main className="rs-admin-app"><AdminHeader admin={props.admin} loading={props.loading} onRefresh={props.refresh} /><div className="rs-admin-content"><AdminTitle /><ReportStatusBanner message={props.error} onRetry={() => void props.refresh()} /><AdminStats reports={props.reports} loading={props.loading} /><AdminFilters reports={props.reports} query={props.query} filter={props.filter} onQuery={props.setQuery} onFilter={props.setFilter}><ReportTable reports={props.filtered} total={props.reports.length} loading={props.loading} query={props.query} filter={props.filter} onSelect={props.setSelectedPhoto} /></AdminFilters><AdminFooter /></div>{props.selectedPhoto && <PhotoLightbox report={props.selectedPhoto} onClose={() => props.setSelectedPhoto(null)} />}</main>;
}

function AdminHeader({ admin, loading, onRefresh }: { admin: RoadScanUser; loading: boolean; onRefresh: () => Promise<void> }) {
  const router = useRouter();
  const signOut = async () => {
    try { await logoutAccount(); router.push("/"); }
    catch (reason) { toast.error(reason instanceof Error ? reason.message : "Could not sign out."); }
  };
  return <header className="rs-header"><div className="rs-admin-brand"><Link className="rs-brand" href="/" aria-label="RoadScan home"><span className="rs-mark"><RoadScanMark /></span><span className="rs-wordmark">Road<b>Scan</b></span></Link><span className="rs-admin-badge"><ShieldCheck size={14} />ADMIN</span></div><div className="rs-user"><button className="rs-chip-btn" type="button" onClick={() => { void onRefresh(); toast.info("Refreshing reports…"); }} disabled={loading}><RefreshCw size={15} className={loading ? "rs-spinner" : ""} /><span className="rs-label">Refresh</span></button><Link className="rs-chip-btn" href="/"><MapPin size={15} /><span className="rs-label">Public map</span></Link><span className="rs-chip-btn rs-admin-user" title={`Signed in as ${admin.username}`}><b className="rs-admin-avatar">{admin.username.slice(0, 1).toUpperCase()}</b><span className="rs-username">{admin.username}</span></span><button className="rs-chip-btn" type="button" aria-label="Sign out" title="Sign out" onClick={() => void signOut()}><LogOut size={15} /><span className="rs-label">Sign out</span></button></div></header>;
}

function AdminTitle() {
  return <><div className="rs-admin-breadcrumb"><span>ROADSCAN</span><i>/</i><span>ADMIN CONSOLE</span><i>/</i><b>REPORTS</b></div><div className="rs-admin-title-row"><div><h1>Road defect reports</h1><p>Review community submissions, inspect AI detections, and track Algeria road quality.</p></div></div></>;
}

function AdminFooter() {
  return <footer className="rs-admin-footer"><span>RoadScan Vision · Administrator Portal</span><Link href="/">Public community map <ArrowUpRight size={13} /></Link></footer>;
}

function AdminLoading() {
  return <main className="rs-admin-app"><header className="rs-header"><Link className="rs-brand" href="/" aria-label="RoadScan home"><span className="rs-mark"><RoadScanMark /></span><span className="rs-wordmark">Road<b>Scan</b></span><span className="rs-admin-badge"><ShieldCheck size={14} />ADMIN</span></Link></header><div className="rs-admin-content rs-admin-loading"><span className="rs-spinner" /><span>Verifying administrator access…</span></div></main>;
}
