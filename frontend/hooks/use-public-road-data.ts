"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { getCurrentUser, getReports, logoutAccount, PublicMapPin, RoadScanUser } from "@/lib/roadscan-api";
import { getVisibleMapReports } from "@/lib/report-helpers";

type PublicRoadData = {
  reports: PublicMapPin[];
  visibleCount: number;
  currentUser: RoadScanUser | null;
  userReady: boolean;
  loading: boolean;
  loadError: string;
  refreshReports: () => Promise<void>;
  handleSignOut: () => Promise<void>;
};

/** Load public map data and verify any browser cookie session on the client. */
export function usePublicRoadData(): PublicRoadData {
  const [reports, setReports] = useState<PublicMapPin[]>([]);
  const [currentUser, setCurrentUser] = useState<RoadScanUser | null>(null);
  const [userReady, setUserReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const visibleCount = useMemo(() => getVisibleMapReports(reports).length, [reports]);
  const refreshReports = useCallback(async () => {
    setLoading(true);
    try { setReports(await getReports()); setLoadError(""); }
    catch (reason) { setLoadError(reason instanceof Error ? reason.message : "Could not load reports."); }
    finally { setLoading(false); }
  }, []);
  const handleSignOut = useCallback(async () => {
    try { await logoutAccount(); setCurrentUser(null); }
    catch (reason) { toast.error(reason instanceof Error ? reason.message : "Could not sign out."); }
  }, []);

  useEffect(() => { const timer = window.setTimeout(() => void refreshReports(), 0); return () => window.clearTimeout(timer); }, [refreshReports]);
  useEffect(() => {
    let active = true;
    getCurrentUser().then((user) => { if (active) setCurrentUser(user); }).catch(() => { if (active) setCurrentUser(null); }).finally(() => { if (active) setUserReady(true); });
    return () => { active = false; };
  }, []);

  return { reports, visibleCount, currentUser, userReady, loading, loadError, refreshReports, handleSignOut };
}
