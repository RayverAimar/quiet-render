import { useT } from "../../i18n/locale";
import { Button } from "../../ui";
import messages from "./messages";
import type { Camera } from "./useCamera";

/** The live camera with a frame to aim with; only mounted while the camera is starting or on. */
export function CameraView({ camera }: { readonly camera: Camera }) {
  const t = useT();
  const { keys } = messages;
  return (
    <div className="read-camera">
      <div className="read-camera__frame">
        <video
          ref={camera.videoRef}
          className="read-camera__video"
          aria-label={t(keys.cameraLabel)}
          muted
          playsInline
        />
        <span className="read-camera__target" aria-hidden="true" />
      </div>
      <div className="read-camera__bar">
        <p className="read-camera__status" aria-live="polite">
          {t(camera.status === "on" ? keys.cameraLooking : keys.cameraStarting)}
        </p>
        <Button size="sm" icon="x" onClick={camera.stop}>
          {t(keys.cameraStop)}
        </Button>
      </div>
    </div>
  );
}
