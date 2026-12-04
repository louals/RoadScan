import { Check, CircleAlert } from "lucide-react";

type Props = { message: string; tone?: "error" | "success"; onRetry?: () => void; className?: string };

/** Use one accessible visual pattern for report, map, and location feedback. */
export function ReportStatusBanner({ message, tone = "error", onRetry, className = "" }: Props) {
  if (!message) return null;
  const Icon = tone === "success" ? Check : CircleAlert;
  return (
    <div className={`rs-msg ${tone === "success" ? "rs-msg-ok" : "rs-msg-error"} ${className}`} role={tone === "success" ? "status" : "alert"}>
      <Icon size={16} />
      <span style={{ flex: 1 }}>{message}</span>
      {onRetry && <button type="button" onClick={onRetry}>Retry</button>}
    </div>
  );
}
