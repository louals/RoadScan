"use client";

import Image from "next/image";
import Link from "next/link";
import { createPortal } from "react-dom";
import { FormEvent, MutableRefObject, RefObject, useEffect, useRef, useState } from "react";
import { Camera, Check, CircleAlert, LocateFixed, TriangleAlert, X } from "lucide-react";
import { toast } from "sonner";
import { ReportStatusBanner } from "@/components/report-status-banner";
import { captureCameraFrame, getDeviceCoordinates } from "@/lib/capture-helpers";
import { isAlgeriaCoordinate, RoadScanUser, submitPotholeReport } from "@/lib/roadscan-api";

type Props = { currentUser: RoadScanUser | null; onReportSubmitted: () => Promise<void> };
type LocationState = "idle" | "reading" | "found" | "missing";
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

/** Own the camera, location fallback, and report submission flow for citizens. */
export function CameraCaptureForm({ currentUser, onReportSubmitted }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [coordinates, setCoordinates] = useState("");
  const [locationState, setLocationState] = useState<LocationState>("idle");
  const [cameraActive, setCameraActive] = useState(false);
  const [error, setError] = useState("");
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useCameraLifecycle(cameraActive, videoRef, streamRef);
  const actions = useCaptureActions({ videoRef, streamRef, setCameraActive, setPhoto, setPreview, setCoordinates, setLocationState, setError });
  const submit = useReportSubmit({ photo, coordinates, currentUser, setError, setSubmitting, onReportSubmitted, reset: actions.reset });
  const locationReady = locationState === "found";

  return (
    <section className="rs-panel" aria-labelledby="report-heading">
      <div className="rs-grabber" aria-hidden="true" />
      <h1 id="report-heading">Report a pothole</h1>
      <p className="rs-lede">Take a photo where it is. We add your location and put it on the map for everyone in Algeria.</p>
      <CaptureFormBody {...{ currentUser, preview, photo, locationState, locationReady, error, locating, submitting, cameraActive, actions, setLocating, submit, setError, setLocationState, setCoordinates }} />
      {cameraActive && createPortal(<CameraDialog videoRef={videoRef} onClose={actions.stopCamera} onCapture={actions.capturePhoto} />, document.body)}
    </section>
  );
}

type ActionSet = ReturnType<typeof useCaptureActions>;
type BodyProps = {
  currentUser: RoadScanUser | null;
  preview: string;
  photo: File | null;
  locationState: LocationState;
  locationReady: boolean;
  error: string;
  locating: boolean;
  submitting: boolean;
  cameraActive: boolean;
  actions: ActionSet;
  setLocating: (value: boolean) => void;
  submit: (event: FormEvent<HTMLFormElement>) => void;
  setError: (value: string) => void;
  setLocationState: (value: LocationState) => void;
  setCoordinates: (value: string) => void;
};

function CaptureFormBody(props: BodyProps) {
  const {
    currentUser, preview, photo, locationState, locationReady, error, locating,
    submitting, cameraActive, actions, submit, setError, setLocationState,
    setCoordinates, setLocating,
  } = props;
  return (
    <form onSubmit={submit}>
      {!preview ? (
        <OpenCameraPrompt currentUser={currentUser} onOpen={actions.startCamera} />
      ) : (
        <CapturedPhoto
          preview={preview}
          locationState={locationState}
          locationReady={locationReady}
          locating={locating}
          cameraActive={cameraActive}
          onRetake={actions.retake}
          onLocate={() => locateFallback(setCoordinates, setLocationState, setError, setLocating)}
        />
      )}
      <ReportStatusBanner message={error} />
      {preview && <SubmitReportButton currentUser={currentUser} photo={photo} submitting={submitting} locationReady={locationReady} />}
      <p className="rs-privacy">Your browser asks before using the camera and location.</p>
    </form>
  );
}

function OpenCameraPrompt({ currentUser, onOpen }: { currentUser: RoadScanUser | null; onOpen: () => void }) {
  return (
    <>
      {currentUser ? (
        <button type="button" className="rs-primary" onClick={onOpen}><Camera size={22} />Open camera</button>
      ) : (
        <Link className="rs-primary" href="/account">Sign in to report</Link>
      )}
      <p className="rs-safe"><TriangleAlert size={16} />Report only when it’s safe to stop.</p>
    </>
  );
}

type CapturedPhotoProps = {
  preview: string;
  locationState: LocationState;
  locationReady: boolean;
  locating: boolean;
  cameraActive: boolean;
  onRetake: () => void;
  onLocate: () => void;
};

function CapturedPhoto(props: CapturedPhotoProps) {
  const { preview, locationState, locationReady, locating, cameraActive, onRetake, onLocate } = props;
  return (
    <>
      <div className="rs-shot">
        <Image src={preview} alt="Photo of the pothole" fill unoptimized className="rs-shot-img" />
        <button type="button" className="rs-retake" aria-label="Retake photo" onClick={onRetake}><Camera size={16} />Retake</button>
      </div>
      <CaptureChecklist state={locationState} locationReady={locationReady} />
      {locationState === "missing" && (
        <button className="rs-secondary" type="button" onClick={onLocate} disabled={locating || cameraActive}>
          <LocateFixed size={18} />{locating ? "Finding your location…" : "Use my current location"}
        </button>
      )}
    </>
  );
}

function CaptureChecklist({ state, locationReady }: { state: LocationState; locationReady: boolean }) {
  const stateName = state === "reading" ? "busy" : locationReady ? "done" : "warn";
  const icon = state === "reading" ? <span className="rs-spinner" /> : locationReady ? <Check size={16} /> : <CircleAlert size={16} />;
  const label = state === "reading" ? "Getting your location…" : locationReady ? "Location attached" : "Location not found";
  return (
    <ul className="rs-checks">
      <li data-state="done"><span className="rs-dot"><Check size={16} /></span>Photo taken</li>
      <li data-state={stateName}><span className="rs-dot">{icon}</span>{label}</li>
    </ul>
  );
}

function SubmitReportButton({ currentUser, photo, submitting, locationReady }: { currentUser: RoadScanUser | null; photo: File | null; submitting: boolean; locationReady: boolean }) {
  const disabled = !currentUser || !photo || submitting || !locationReady;
  return <button className="rs-primary" type="submit" disabled={disabled}>{submitting ? "Sending…" : "Send report"}</button>;
}

function CameraDialog({ videoRef, onClose, onCapture }: { videoRef: RefObject<HTMLVideoElement | null>; onClose: () => void; onCapture: () => void }) {
  return (
    <div className="rs-cam" role="dialog" aria-modal="true" aria-label="Camera">
      <video ref={videoRef} className="rs-cam-view" autoPlay muted playsInline aria-label="Live camera preview" />
      <div className="rs-cam-top">
        <button type="button" className="rs-cam-close" onClick={onClose}><X size={18} />Close</button>
        <span className="rs-cam-hint">Frame the pothole clearly</span>
      </div>
      <div className="rs-cam-bottom"><button type="button" className="rs-cam-shutter" aria-label="Take photo" onClick={onCapture} /></div>
    </div>
  );
}

type CaptureSetters = Pick<BodyProps, "setError" | "setLocationState" | "setCoordinates">;
type CaptureRefs = { videoRef: RefObject<HTMLVideoElement | null>; streamRef: MutableRefObject<MediaStream | null>; setCameraActive: (value: boolean) => void; setPhoto: (value: File | null) => void; setPreview: (value: string) => void } & CaptureSetters;

function useCaptureActions(refs: CaptureRefs) {
  const { videoRef, streamRef, setCameraActive, setPhoto, setPreview, setCoordinates, setLocationState, setError } = refs;
  const stopCamera = () => { streamRef.current?.getTracks().forEach((track) => track.stop()); streamRef.current = null; setCameraActive(false); };
  const reset = () => { setPhoto(null); setPreview(""); setCoordinates(""); setLocationState("idle"); setError(""); };
  const startCamera = async () => {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) return setError("The camera needs a secure page. Open RoadScan on HTTPS or localhost.");
    try { streamRef.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }); setCameraActive(true); }
    catch (reason) { setError(reason instanceof Error && reason.name === "NotAllowedError" ? "Camera access was blocked. Allow the camera in your browser settings, then try again." : "No camera available. Check that another app isn’t using it, then try again."); }
  };
  const capturePhoto = async () => {
    if (!videoRef.current) return setError("The camera is still starting. Try again in a moment.");
    setError(""); setLocationState("reading");
    try {
      const location = getDeviceCoordinates();
      const nextPhoto = await captureCameraFrame(videoRef.current, MAX_IMAGE_SIZE);
      setPhoto(nextPhoto); setPreview(URL.createObjectURL(nextPhoto)); stopCamera();
      const point = await location;
      if (point) { setCoordinates(`${point.latitude},${point.longitude}`); setLocationState("found"); }
      else { setLocationState("missing"); setError("Your location wasn’t available. Use the fallback below to continue."); }
    } catch (reason) { setLocationState("idle"); setError(reason instanceof Error ? reason.message : "Couldn’t capture the photo. Try again."); }
  };
  return { stopCamera, reset, startCamera, capturePhoto, retake: () => { reset(); void startCamera(); } };
}

function useCameraLifecycle(active: boolean, videoRef: RefObject<HTMLVideoElement | null>, streamRef: MutableRefObject<MediaStream | null>) {
  useEffect(() => { if (active && videoRef.current && streamRef.current) videoRef.current.srcObject = streamRef.current; }, [active, videoRef, streamRef]);
  useEffect(() => () => streamRef.current?.getTracks().forEach((track) => track.stop()), [streamRef]);
  useEffect(() => {
    if (!active) return;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = oldOverflow; };
  }, [active]);
}

function useReportSubmit({ photo, coordinates, currentUser, setError, setSubmitting, onReportSubmitted, reset }: { photo: File | null; coordinates: string; currentUser: RoadScanUser | null; setError: (value: string) => void; setSubmitting: (value: boolean) => void; onReportSubmitted: () => Promise<void>; reset: () => void }) {
  return async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError("");
    if (!currentUser) return setError("Sign in before submitting a report.");
    if (!photo) return setError("Take a photo of the pothole first.");
    const [latitude, longitude] = coordinates.split(",");
    if (!isAlgeriaCoordinate(Number(latitude), Number(longitude))) return setError("Attach a location in Algeria before sending.");
    setSubmitting(true);
    try { const result = await submitPotholeReport(photo, Number(latitude), Number(longitude)); toast.success("Report sent", { description: `RS-${String(result.report_id).padStart(4, "0")} is now on the map. Thank you.` }); await onReportSubmitted(); reset(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Couldn’t send your report. Try again."); }
    finally { setSubmitting(false); }
  };
}

async function locateFallback(setCoordinates: (value: string) => void, setLocationState: (value: LocationState) => void, setError: (value: string) => void, setLocating: (value: boolean) => void) {
  setError(""); setLocating(true);
  try {
    const point = await getDeviceCoordinates();
    if (!point || !isAlgeriaCoordinate(point.latitude, point.longitude)) throw new Error("Location access failed. Allow location in your browser settings, then try again.");
    setCoordinates(`${point.latitude},${point.longitude}`); setLocationState("found");
  } catch (reason) { setError(reason instanceof Error ? reason.message : "Couldn’t find your location."); }
  finally { setLocating(false); }
}
