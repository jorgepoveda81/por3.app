/* eslint-disable @next/next/no-img-element */
import { Wordmark } from "@/components/Wordmark";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <section className="hidden flex-col justify-between bg-navy p-12 text-white lg:flex">
        <img src="/brand/svg/por3-logo-vertical-oscuro.svg" alt="POR3" className="mx-auto mt-10 w-full max-w-sm" />
        <p className="max-w-sm text-3xl font-bold leading-tight" style={{ fontStretch: "85%" }}>
          Rondas, marcadores y ranking del Americano, <span className="text-lime">sin hojas de cálculo.</span>
        </p>
      </section>
      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <Wordmark variant="claro" className="mb-10 h-10" />
          {children}
          <p className="mt-16 text-center text-xs text-muted">Creado por TamApp 2026</p>
        </div>
      </section>
    </div>
  );
}
