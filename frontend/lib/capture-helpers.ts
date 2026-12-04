import { isAlgeriaCoordinate } from "./validation.mjs";

export type DeviceCoordinates = { latitude: number; longitude: number };

/** Request a fresh GPS fix at capture time so the pin refers to the photographed spot. */
export function getDeviceCoordinates(): Promise<DeviceCoordinates | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve(isAlgeriaCoordinate(coords.latitude, coords.longitude)
        ? { latitude: coords.latitude, longitude: coords.longitude }
        : null),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  });
}

/** Render the camera frame as a bounded JPEG suitable for upload and preview. */
export function captureCameraFrame(video: HTMLVideoElement, maxBytes: number): Promise<File> {
  if (!video.videoWidth || !video.videoHeight) throw new Error("The camera is still starting. Try again in a moment.");
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1920 / video.videoWidth, 1440 / video.videoHeight);
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Couldn’t capture the photo. Try again.");
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error("Couldn’t capture the photo. Try again."));
      if (blob.size > maxBytes) return reject(new Error("The photo is over 10 MB. Retake it at a lower resolution."));
      resolve(new File([blob], `roadscan-${Date.now()}.jpg`, { type: "image/jpeg", lastModified: Date.now() }));
    }, "image/jpeg", 0.9);
  });
}
