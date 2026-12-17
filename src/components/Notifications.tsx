"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { removePushSubscription, savePushSubscription, sendTestPush } from "@/app/actions";

const DISMISS_KEY = "por3-push-dismissed";

function b64ToBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

// "unsupported" | "ios-install" | "denied" | "default" | "granted"
function usePushEnv() {
  return useSyncExternalStore(
    () => () => {},
    () => {
      const ua = navigator.userAgent;
      const ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Mac") && "ontouchend" in document);
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
      const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      if (!supported) return ios && !standalone ? "ios-install" : "unsupported";
      return Notification.permission;
    },
    () => "unsupported",
  );
}

async function subscribe(vapidKey: string) {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return false;
  const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(vapidKey) }));
  const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  const res = await savePushSubscription(json);
  return !("error" in res);
}

/** Bloque en Mi perfil para activar o desactivar notificaciones. */
export function NotificationsSettings({ vapidKey }: { vapidKey: string }) {
  const env = usePushEnv();
  const [state, setState] = useState<"idle" | "busy" | "on" | "off" | "error" | "test">("idle");
  const [hasSub, setHasSub] = useState(false);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .getRegistration()
      .then((r) => r?.pushManager.getSubscription())
      .then((sub) => setHasSub(!!sub))
      .catch(() => {});
  }, []);
  const on = state === "on" || state === "test" || (state === "idle" && env === "granted" && hasSub);

  const enable = async () => {
    setState("busy");
    try {
      setState((await subscribe(vapidKey)) ? "on" : "error");
    } catch {
      setState("error");
    }
  };
  const disable = async () => {
    setState("busy");
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await removePushSubscription(sub.endpoint);
      await sub.unsubscribe();
    }
    setState("off");
  };

  return (
    <div id="notificaciones" className="panel mt-8 scroll-mt-24 p-5 sm:p-8">
      <h2 className="mb-1 text-lg font-bold">Notificaciones</h2>
      <p className="mb-4 text-sm text-muted">Torneo nuevo, inicio del torneo, cuándo te toca jugar y tu posición final.</p>
      {env === "ios-install" ? (
        <p className="text-sm">En iPhone primero instala POR3: en Safari toca Compartir y luego “Agregar a inicio”. Ábrela desde el ícono y activa aquí.</p>
      ) : env === "unsupported" ? (
        <p className="text-sm text-muted">Este navegador no admite notificaciones.</p>
      ) : env === "denied" ? (
        <p className="text-sm">Las bloqueaste en este dispositivo. Actívalas en los ajustes del navegador para por3.app.</p>
      ) : on ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold">Activas en este dispositivo ✓</span>
          <button
            type="button"
            className="btn-ghost h-11"
            onClick={async () => {
              setState("busy");
              await sendTestPush();
              setState("test");
            }}
          >
            Probar
          </button>
          <button type="button" className="btn-ghost h-11" onClick={disable}>
            Desactivar
          </button>
          {state === "test" && <span className="text-sm text-muted">Enviada. Debería llegarte en segundos.</span>}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn h-11" disabled={state === "busy"} onClick={enable}>
            {state === "busy" ? "Activando…" : "Activar notificaciones"}
          </button>
          {state === "error" && <span className="text-sm text-alert">No se pudo activar. Intenta de nuevo.</span>}
        </div>
      )}
    </div>
  );
}

/** Aviso corto arriba de la app para activar notificaciones (una vez). */
export function NotificationsBanner({ vapidKey }: { vapidKey: string }) {
  const env = usePushEnv();
  // Solo dentro de la app instalada, para no sumar otro aviso al de "Instala POR3".
  const dismissedStored = useSyncExternalStore(
    () => () => {},
    () =>
      localStorage.getItem(DISMISS_KEY) === "1" ||
      !(window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true),
    () => true,
  );
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  if (hidden || dismissedStored || env !== "default") return null;

  const close = () => {
    localStorage.setItem(DISMISS_KEY, "1");
    setHidden(true);
  };

  return (
    <div className="border-b border-line bg-card">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3">
        <div className="min-w-0 flex-1 text-sm">
          <div className="font-semibold">Activa las notificaciones</div>
          <div className="text-muted">Te avisamos cuándo te toca jugar y cómo quedaste.</div>
        </div>
        <button
          type="button"
          className="btn h-10 shrink-0 px-4"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await subscribe(vapidKey);
            } catch {}
            close();
          }}
        >
          Activar
        </button>
        <button type="button" onClick={close} aria-label="Cerrar" className="grid size-10 shrink-0 place-items-center text-xl text-muted">
          ×
        </button>
      </div>
    </div>
  );
}
