"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AuthForm } from "@/components/auth-form";
import { RoadScanMark } from "@/components/roadscan-mark";
import { getCurrentUser } from "@/lib/roadscan-api";
import "../report.css";

/** Redirect an existing cookie session and otherwise display the focused auth form. */
export default function AccountPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((user) => { if (active) router.replace(user.role === "admin" ? "/admin" : "/"); })
      .catch(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, [router]);

  return <main className="rs-account-app"><AccountHeader />{checking ? <SessionLoader /> : <div className="rs-account-main"><AuthForm /></div>}</main>;
}

function AccountHeader() {
  return <header className="rs-header"><Link className="rs-brand" href="/" aria-label="RoadScan home"><span className="rs-mark"><RoadScanMark /></span><span className="rs-wordmark">Road<b>Scan</b></span></Link><div className="rs-user"><Link className="rs-chip-btn" href="/"><ArrowLeft size={16} /><span className="rs-label">Public map</span></Link></div></header>;
}

function SessionLoader() {
  return <div className="rs-account-main" style={{ minHeight: "60vh" }}><div className="rs-map-loading" style={{ position: "static", color: "var(--dim)" }}><span className="rs-spinner" /><span>Checking session…</span></div></div>;
}
