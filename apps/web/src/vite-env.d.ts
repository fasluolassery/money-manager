/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

/** The release version from the root package.json, injected by Vite (DESIGN 10.7). */
declare const __APP_VERSION__: string;

/** Chrome's signal for "close this": Android's back button, or Esc. Not in every browser. */
declare class CloseWatcher extends EventTarget {
  destroy(): void;
  requestClose(): void;
}
