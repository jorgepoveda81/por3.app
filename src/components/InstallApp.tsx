"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const DISMISS_KEY = "por3-install-dismissed";

// Detecta plataforma y si ya está instalada (solo en el navegador).
function useEnv() {
  return useSyncExternalStore(
    () => () => {},
    () => {
      const ua = navigator.userAgent;
      const ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Mac") && "ontouchend" in document);
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
      const dismissed = localStorage.getItem(DISMISS_KEY) === "1";
      return `${ios ? 1 : 0}${standalone ? 1 : 0}${dismissed ? 1 : 0}`;
    },
    () => "011",
  );
}

/** Registra el service worker y ofrece instalar POR3 como app. */
export function InstallApp() {
  const env = useEnv();
  const [ios, standalone, dismissedStored] = env.split("").map((c) => c === "1");
  const [deferred, setDeferred] = useState<BIPEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [showIosHelp, setShowIosHelp] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BIPEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (standalone || dismissed || dismissedStored) return null;
  if (!deferred && !ios) return null;

  const close = () => {
    localStorage.setItem(DISMISS_KEY, "1");
    setDismissed(true);
  };

  return (
    <div className="border-b border-line bg-card">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/pwa/por3-app-icon-192.png" alt="" className="size-10 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1 text-sm">
          <div className="font-semibold">Instala POR3 en tu celular</div>
          <div className="text-muted">Ábrela como app, sin buscar el link.</div>
        </div>
        {deferred ? (
          <button
            className="btn h-10 shrink-0 px-4"
            onClick={async () => {
              await deferred.prompt();
              const { outcome } = await deferred.userChoice;
              setDeferred(null);
              if (outcome === "accepted") close();
            }}
          >
            Instalar
          </button>
        ) : (
          <button className="btn h-10 shrink-0 px-4" onClick={() => setShowIosHelp(true)}>
            Cómo
          </button>
        )}
        <button onClick={close} aria-label="Cerrar" className="flex size-10 shrink-0 items-center justify-center rounded-md text-xl text-muted hover:bg-paper">
          ×
        </button>
      </div>

      {showIosHelp && (
        <div className="fixed inset-0 z-50 flex items-end bg-navy/60" onClick={() => setShowIosHelp(false)}>
          <div className="w-full rounded-t-2xl bg-card p-6 pb-10" onClick={(e) => e.stopPropagation()}>
            <h2 className="mb-4 text-lg font-bold">Instalar en iPhone</h2>
            <ol className="space-y-3 text-sm">
              <li className="flex gap-3">
                <Num n={1} />
                <span>
                  Abre esta página en <b>Safari</b>.
                </span>
              </li>
              <li className="flex gap-3">
                <Num n={2} />
                <span>
                  Toca el botón <b>Compartir</b> (el cuadro con la flecha hacia arriba).
                </span>
              </li>
              <li className="flex gap-3">
                <Num n={3} />
                <span>
                  Elige <b>Agregar a inicio</b> y luego <b>Agregar</b>.
                </span>
              </li>
            </ol>
            <button className="btn mt-6 h-12 w-full" onClick={() => setShowIosHelp(false)}>
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Num({ n }: { n: number }) {
  return <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-lime">{n}</span>;
}
