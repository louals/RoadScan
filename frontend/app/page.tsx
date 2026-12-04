"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { LogOut, ShieldCheck } from "lucide-react";
import { CameraCaptureForm } from "@/components/camera-capture-form";
import { ReportStatusBanner } from "@/components/report-status-banner";
import { RoadScanMark } from "@/components/roadscan-mark";
import { PublicMapPin, RoadScanUser } from "@/lib/roadscan-api";
import { usePublicRoadData } from "@/hooks/use-public-road-data";
import "./report.css";

const ReportMap = dynamic(() => import("./ReportMap"), {
  ssr: false,
  loading: () => (
    <div className="rs-map-loading">
      <span className="rs-spinner" />Loading map…
    </div>
  ),
});

/** Compose the public map and citizen report form without owning either workflow. */
export default function Home() {
  const { reports, visibleCount, currentUser, userReady, loading, loadError, refreshReports, handleSignOut } = usePublicRoadData();

  return (
    <main className="rs-app">
      <PublicHeader user={currentUser} userReady={userReady} onSignOut={() => void handleSignOut()} />
      <div className="rs-stage">
        <PublicMap
          reports={reports}
          visibleCount={visibleCount}
          loading={loading}
          error={loadError}
          onRetry={() => void refreshReports()}
        />
        <CameraCaptureForm currentUser={currentUser} onReportSubmitted={refreshReports} />
      </div>
    </main>
  );
}

function PublicHeader({ user, userReady, onSignOut }: {
  user: RoadScanUser | null;
  userReady: boolean;
  onSignOut: () => void;
}) {
  return (
    <header className="rs-header">
      <Link className="rs-brand" href="/" aria-label="RoadScan home">
        <span className="rs-mark"><RoadScanMark /></span>
        <span className="rs-wordmark">Road<b>Scan</b></span>
      </Link>
      <div className="rs-user">
        {user ? (
          <>
            <span className="rs-username">{user.username}</span>
            {user.role === "admin" && (
              <Link className="rs-chip-btn" href="/admin"><ShieldCheck size={16} /><span className="rs-label">Admin</span></Link>
            )}
            <button className="rs-chip-btn" type="button" aria-label="Sign out" onClick={onSignOut}>
              <LogOut size={16} /><span className="rs-label">Sign out</span>
            </button>
          </>
        ) : userReady && <Link className="rs-chip-btn rs-chip-accent" href="/account">Sign in</Link>}
      </div>
    </header>
  );
}

function PublicMap({ reports, visibleCount, loading, error, onRetry }: {
  reports: PublicMapPin[];
  visibleCount: number;
  loading: boolean;
  error: string;
  onRetry: () => void;
}) {
  const countLabel = `${visibleCount} ${visibleCount === 1 ? "pothole" : "potholes"} reported`;
  return (
    <section className="rs-map-wrap" aria-label="Pothole map">
      <ReportMap reports={reports} />
      <div className="rs-count" role="status"><i />{loading ? "Loading reports…" : countLabel}</div>
      <ReportStatusBanner
        message={error ? "Couldn’t load reports." : ""}
        className="rs-map-error"
        onRetry={onRetry}
      />
    </section>
  );
}
