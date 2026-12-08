import { useT } from "../i18n/locale";
import { app } from "../i18n/messages/app";
import { showToast } from "./Toast";

export function useCopyText(): (text: string) => Promise<void> {
  const t = useT();
  return async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast({ message: t(app.keys.copied) });
    } catch {
      showToast({ message: t(app.keys.copyFailed) });
    }
  };
}
