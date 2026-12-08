import { useState } from "react";
import type { MessageKey } from "../../i18n/define";
import { useT } from "../../i18n/locale";
import { Button, Notice, Page, Pill } from "../../ui";
import { CameraView } from "./CameraView";
import { CodeList } from "./CodeList";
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
  const [picked, setPicked] = useState<number | undefined>(undefined);
  const cameraLive = camera.status === "starting" || camera.status === "on";
  const problem = READ_PROBLEMS[state.status] ?? CAMERA_PROBLEMS[camera.status];

  const readImage = (image: Blob) => {
    camera.stop();
    setPicked(undefined);
    reader.readImage(image);
  };
  const again = () => {
    setReadAgain(true);
    setPicked(undefined);
    reader.reset();
  };

  const found = state.status === "found" ? state.texts : [];
  const text = found.length === 1 ? found[0] : picked === undefined ? undefined : found[picked];

  return (
    <Page title={t(route.keys.title)} lead={t(keys.lead)} width="narrow">
      {text !== undefined ? (
        <ReadingResult
          key={text}
          text={text}
          onReset={again}
          back={
            found.length > 1 && (
              <Button variant="ghost" onClick={() => setPicked(undefined)}>
                {t(keys.allCodes, { count: found.length })}
              </Button>
            )
          }
        />
      ) : found.length > 1 ? (
        <CodeList
          texts={found}
          onPick={setPicked}
          again={
            <Button variant="ghost" icon="refresh" onClick={again}>
              {t(keys.readAnother)}
            </Button>
          }
        />
      ) : (
        <SourcePicker
          focusUpload={readAgain}
          onImage={readImage}
          onCamera={() => {
            setPicked(undefined);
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
