import { Wordmark } from "@/components/Wordmark";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <section className="relative hidden overflow-hidden bg-court text-paper lg:block">
        {/* Esquema de cancha de pádel: líneas finas, sin ilustraciones */}
        <svg viewBox="0 0 200 400" className="absolute left-1/2 top-12 h-[58%] -translate-x-1/2 opacity-25" fill="none" stroke="currentColor" strokeWidth="1.2">
          <rect x="10" y="10" width="180" height="380" />
          <line x1="10" y1="200" x2="190" y2="200" strokeWidth="2.5" />
          <line x1="10" y1="80" x2="190" y2="80" />
          <line x1="10" y1="320" x2="190" y2="320" />
          <line x1="100" y1="80" x2="100" y2="320" />
        </svg>
        <div className="relative flex h-full flex-col justify-end p-12">
          <p className="max-w-sm text-3xl font-bold leading-tight" style={{ fontStretch: "85%" }}>
            Rondas, marcadores y ranking del Americano, sin hojas de cálculo.
          </p>
        </div>
      </section>
      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <Wordmark className="mb-10" />
          {children}
          <p className="mt-16 text-center text-xs text-muted">Creado por TamApp 2026</p>
        </div>
      </section>
    </div>
  );
}
