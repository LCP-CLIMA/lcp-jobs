import "@fontsource/fraunces/latin-600.css";
import "@fontsource/outfit/latin-400.css";
import "@fontsource/outfit/latin-600.css";
import "@fontsource/outfit/latin-700.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { App } from "./App";
import "./index.css";

let dirty = false;
let reloaded = false;
const hadController = Boolean(navigator.serviceWorker?.controller);

function typingOrUnsaved(): boolean {
  if (dirty) return true;
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

function markDirty() {
  dirty = true;
}

document.addEventListener("input", markDirty, true);
document.addEventListener("change", markDirty, true);

function safeReload() {
  if (reloaded || !hadController || typingOrUnsaved()) return;
  try {
    if (sessionStorage.getItem("lcp-sw-reload") === "1") return;
    sessionStorage.setItem("lcp-sw-reload", "1");
  } catch {
    return;
  }
  reloaded = true;
  location.reload();
}

registerSW({
  immediate: true,
  onNeedRefresh() {
    safeReload();
  },
  onRegisteredSW(_url, registration) {
    if (!registration) return;
    const check = () => {
      registration.update().catch(() => undefined);
    };
    check();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") check();
    });
  },
});

navigator.serviceWorker?.addEventListener("controllerchange", () => {
  safeReload();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
