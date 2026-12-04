import { isAlgeriaCoordinate } from "./validation.mjs";
export { isAlgeriaCoordinate, parseAlgeriaCoordinates } from "./validation.mjs";

export type Report = {
  id: number;
  latitude: number;
  longitude: number;
  defect_type: string;
  confidence_score: number;
  detection_count: number;
  description?: string | null;
  image_url?: string | null;
  status: string;
  created_at?: string | null;
};

/** Coarse public map data; the API deliberately omits images and report details. */
export type PublicMapPin = { id: number; latitude: number; longitude: number };

export type Prediction = {
  status: string;
  report_id: number;
  image_url?: string;
  defect_type: string;
  confidence_score: number;
  detection_count: number;
  detections: unknown[];
};

export type RoadScanUser = {
  id: number;
  email: string;
  username: string;
  points: number;
  level: string;
  role: "admin" | "citizen";
  created_at?: string | null;
};
export type AuthSession = { expires_in: number; user: RoadScanUser };

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

/** Load the map in one bounded request to avoid repeated pagination traffic. */
export async function getReports(): Promise<PublicMapPin[]> {
  const response = await fetch(`${API_URL}/api/v1/reports?skip=0&limit=500`, {
    cache: "no-store",
    credentials: "include",
  });
  if (!response.ok) throw new Error(`Could not load reports (${response.status}).`);
  return response.json() as Promise<PublicMapPin[]>;
}

/** Cookie authentication is sent by the browser; no token is readable by frontend code. */
export async function getCurrentUser(): Promise<RoadScanUser> {
  const response = await fetch(`${API_URL}/api/v1/auth/me`, {
    cache: "no-store",
    credentials: "include",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || "Your session has expired.");
  return data as RoadScanUser;
}

/** Admin routes still rely on server-side role checks, independent of UI state. */
export async function getAdminReports(): Promise<Report[]> {
  const response = await fetch(`${API_URL}/api/v1/admin/reports?skip=0&limit=250`, {
    cache: "no-store",
    credentials: "include",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || `Could not load admin reports (${response.status}).`);
  return data as Report[];
}

export async function submitPotholeReport(
  file: File,
  latitude: number,
  longitude: number,
): Promise<Prediction> {
  if (!isAlgeriaCoordinate(latitude, longitude)) {
    throw new Error("Coordinates must be a valid location within Algeria.");
  }
  const body = new FormData();
  body.append("file", file);
  body.append("latitude", String(latitude));
  body.append("longitude", String(longitude));
  const response = await fetch(`${API_URL}/api/v1/predict`, {
    method: "POST",
    body,
    credentials: "include",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || `Report submission failed (${response.status}).`);
  return data as Prediction;
}

/** Sign out on the API so it clears the HttpOnly cookie using matching attributes. */
export async function logoutAccount(): Promise<void> {
  const response = await fetch(`${API_URL}/api/v1/auth/logout`, {
    method: "POST",
    credentials: "include",
  });
  if (!response.ok) throw new Error("Could not sign out. Please try again.");
}

export function registerAccount(email: string, username: string, password: string): Promise<AuthSession> {
  return authRequest("/api/v1/auth/register", { email, username, password });
}

export function loginAccount(email: string, password: string): Promise<AuthSession> {
  return authRequest("/api/v1/auth/login", new URLSearchParams({ username: email, password }), true);
}

async function authRequest(
  path: string,
  body: object | URLSearchParams,
  form = false,
): Promise<AuthSession> {
  const response = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: form ? { "Content-Type": "application/x-www-form-urlencoded" } : { "Content-Type": "application/json" },
    body: form ? body.toString() : JSON.stringify(body),
    credentials: "include",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || `Account request failed (${response.status}).`);
  return data as AuthSession;
}

export function formatReportDate(value?: string | null): string {
  if (!value) return "Just now";
  const date = new Date(value);
  return Number.isNaN(date.valueOf())
    ? "Recently"
    : new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(date);
}
