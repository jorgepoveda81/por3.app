/* eslint-disable @next/next/no-img-element */
// Logo oficial POR3 (brand/). "oscuro" = para fondos oscuros, "claro" = para fondos claros.
export function Wordmark({ variant = "oscuro", className = "h-8" }: { variant?: "oscuro" | "claro"; className?: string }) {
  return <img src={`/brand/svg/por3-logo-horizontal-${variant}.svg`} alt="POR3" className={`w-auto ${className}`} />;
}
