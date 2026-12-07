import { useState } from "react";
import type { MessageKey } from "../../i18n/define";
import { useT } from "../../i18n/locale";
import { Notice, Page, Pill } from "../../ui";
import { CameraView } from "./CameraView";
import messages from "./messages";
import { route } from "./messages/route";
import { ReadingResult } from "./ReadingResult";
import { SourcePicker } from "./SourcePicker";
import { type CameraStatus, useCamera } from "./useCamera";
import { type ReaderState, useReader } from "./useReader";
import "./read.css";

const { keys } = messages;

const CAMERA_PROBLEMS: Partial<Record<CameraStatus, MessageKey>> = {
  denied: keys.cameraDenied,
  missing: keys.cameraMissing,
  unsupported: keys.cameraUnsupported,
  failed: keys.cameraFailed,
};

const READ_PROBLEMS: Partial<Record<ReaderState["status"], MessageKey>> = {
  not_found: keys.notFound,
  not_an_image: keys.notAnImage,
};

export default function ReadPage() {
  const t = useT();
  const reader = useReader();
  const camera = useCamera(reader.accept);
  const { state } = reader;
  const [readAgain, setReadAgain] = useState(false);
  const cameraLive = camera.status === "starting" || camera.status === "on";
  const problem = READ_PROBLEMS[state.status] ?? CAMERA_PROBLEMS[camera.status];

  const readImage = (image: Blob) => {
    camera.stop();
    reader.readImage(image);
  };

  return (
    <Page title={t(route.keys.title)} lead={t(keys.lead)} width="narrow">
      {state.status === "found" ? (
        <ReadingResult
          text={state.text}
          onReset={() => {
            setReadAgain(true);
            reader.reset();
          }}
        />
      ) : (
        <SourcePicker
          focusUpload={readAgain}
          onImage={readImage}
          onCamera={() => {
            reader.reset();
            camera.start();
          }}
          camera={cameraLive ? <CameraView camera={camera} /> : undefined}
        >
          <div aria-live="polite">
            {state.status === "reading" && <Pill tone="busy">{t(keys.reading)}</Pill>}
            {problem && <Notice tone="caution">{t(problem)}</Notice>}
          </div>
        </SourcePicker>
      )}
    </Page>
  );
}
