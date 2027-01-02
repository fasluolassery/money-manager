import { registerSW } from "virtual:pwa-register";

/** Phones keep an app open for days, and the browser looks for a new version only as it opens. */
function checkOnReturn(registration: ServiceWorkerRegistration) {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    // Offline, or the server is restarting: the next return tries again.
    registration.update().catch(() => {});
  });
}

/** Calls `onUpdate` when a new version is ready, with the function that switches to it. */
export function initServiceWorker(onUpdate: (reload: () => void) => void): void {
  const switchVersion = registerSW({
    onNeedRefresh() {
      onUpdate(() => {
        // On a first visit the old version doesn't run the page, so nothing else would reload it.
        if (navigator.serviceWorker.controller === null) window.location.reload();
        else void switchVersion();
      });
    },
    onRegisteredSW(_url, registration) {
      if (registration !== undefined) checkOnReturn(registration);
    },
  });
}
