import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { decodeBitmap } from "./decode/reader";

export type CameraStatus =
  | "off"
  | "starting"
  | "on"
  | "denied"
  | "missing"
  | "unsupported"
  | "failed";

export interface Camera {
  readonly status: CameraStatus;
  readonly videoRef: RefObject<HTMLVideoElement | null>;
  start(): void;
  stop(): void;
}

const FRAME_INTERVAL_MS = 200;
const FRAME_WIDTH = 960;

function statusOf(error: unknown): CameraStatus {
  if (!(error instanceof DOMException)) return "failed";
  if (error.name === "NotAllowedError" || error.name === "SecurityError") return "denied";
  if (error.name === "NotFoundError" || error.name === "OverconstrainedError") return "missing";
  return "failed";
}

export function cameraSupported(): boolean {
  return typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
}

/** The rear camera, read a frame at a time until a code turns up; it never outlives the page. */
export function useCamera(onText: (texts: readonly string[]) => void): Camera {
  const [status, setStatus] = useState<CameraStatus>("off");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const session = useRef<{ stream?: MediaStream; controller: AbortController } | undefined>(
    undefined,
  );

  const stop = useCallback(() => {
    const current = session.current;
    session.current = undefined;
    current?.controller.abort();
    for (const track of current?.stream?.getTracks() ?? []) track.stop();
    if (videoRef.current) videoRef.current.srcObject = null;
    setStatus((previous) => (previous === "on" || previous === "starting" ? "off" : previous));
  }, []);

  const scan = useCallback(
    async (video: HTMLVideoElement, signal: AbortSignal) => {
      while (!signal.aborted) {
        await new Promise((resolve) => setTimeout(resolve, FRAME_INTERVAL_MS));
        if (signal.aborted || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) continue;
        // Some browsers report a ready video before its first frame has a size.
        if (video.videoWidth === 0 || video.videoHeight === 0) continue;
        const scale = Math.min(1, FRAME_WIDTH / video.videoWidth);
        const bitmap = await createImageBitmap(video, {
          resizeWidth: Math.round(video.videoWidth * scale),
          resizeHeight: Math.round(video.videoHeight * scale),
        }).catch(() => undefined);
        if (!bitmap) continue;
        if (signal.aborted) {
          bitmap.close();
          break;
        }
        const texts = await decodeBitmap(bitmap, signal).catch(() => []);
        if (texts.length > 0 && !signal.aborted) {
          stop();
          onText(texts);
        }
      }
    },
    [onText, stop],
  );

  const start = useCallback(() => {
    if (!cameraSupported()) {
      setStatus("unsupported");
      return;
    }
    stop();
    const controller = new AbortController();
    const current: { stream?: MediaStream; controller: AbortController } = { controller };
    session.current = current;
    setStatus("starting");
    navigator.mediaDevices
      .getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" } } })
      .then(async (stream) => {
        current.stream = stream;
        const video = videoRef.current;
        if (controller.signal.aborted || !video) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        video.srcObject = stream;
        await video.play();
        setStatus("on");
        await scan(video, controller.signal);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        stop();
        setStatus(statusOf(error));
      });
  }, [scan, stop]);

  useEffect(() => {
    const hide = () => {
      if (document.visibilityState === "hidden") stop();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      stop();
    };
  }, [stop]);

  return { status, videoRef, start, stop };
}
