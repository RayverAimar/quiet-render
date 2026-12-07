import { useRegisterSW } from "virtual:pwa-register/react";
import { useEffect } from "react";
import { useT } from "../i18n/locale";
import { app } from "../i18n/messages/app";
import { showToast } from "../ui/Toast";
import { offlineReady as offlineStore } from "./offline";

/** Registers the service worker and asks before swapping in a new version. */
export function UpdatePrompt() {
  const t = useT();
  const {
    needRefresh: [needRefresh],
    offlineReady: [offlineReady],
    updateServiceWorker,
  } = useRegisterSW();

  // biome-ignore lint/correctness/useExhaustiveDependencies: a language switch must not repeat the toast
  useEffect(() => {
    if (!needRefresh) return;
    showToast({
      message: t(app.keys.updateReady),
      sticky: true,
      dismissLabel: t(app.keys.updateLater),
      action: { label: t(app.keys.updateAction), run: () => void updateServiceWorker(true) },
    });
  }, [needRefresh]);

  // Announced on About: a toast would cover the scan verdict on a first visit.
  useEffect(() => {
    if (offlineReady) offlineStore.set(true);
  }, [offlineReady]);

  return null;
}
