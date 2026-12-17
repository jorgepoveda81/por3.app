/* eslint-disable @next/next/no-img-element */
import { Wordmark } from "@/components/Wordmark";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <section className="hidden flex-col justify-between bg-navy p-12 text-white lg:flex">
        <img src="/brand/svg/por3-logo-vertical-oscuro.svg" alt="POR3" className="mx-auto mt-10 w-full max-w-sm" />
        <div className="max-w-md">
          <p className="text-3xl font-bold leading-tight" style={{ fontStretch: "85%" }}>
            Tu pádel, <span className="text-lime">organizado.</span>
          </p>
          <p className="mt-3 text-base leading-relaxed text-white/70">
            Torneos de todos los formatos, comunidades y rankings entre amigos. Arma el cuadro, carga los marcadores y mira quién va
            arriba.
          </p>
        </div>
      </section>
      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <img src="/brand/svg/por3-logo-vertical-claro.svg" alt="POR3" className="mx-auto mb-4 w-56 lg:hidden" />
          <p className="mb-10 text-center text-sm text-muted lg:hidden">Torneos, comunidades y rankings de pádel.</p>
          <Wordmark variant="claro" className="mb-10 hidden h-12 lg:block" />
          {children}
          <p className="mt-16 text-center text-xs text-muted">Creado por TamApp 2026</p>
        </div>
      </section>
    </div>
  );
}
