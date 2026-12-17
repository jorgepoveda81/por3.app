import Link from "next/link";
import { logout } from "@/app/actions";
import { Nav } from "@/components/Nav";
import { Wordmark } from "@/components/Wordmark";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const items = [
    { href: "/", label: "Torneos" },
    { href: "/ranking", label: "Ranking" },
    { href: "/mis-resultados", label: "Mis resultados" },
    ...(user.role === "organizer" ? [{ href: "/jugadores", label: "Jugadores" }] : []),
  ];
  return (
    <div className="min-h-dvh">
      <header className="bg-navy text-white">
        <div className="mx-auto max-w-5xl px-5">
          <div className="flex h-16 items-center justify-between">
            <Link href="/" aria-label="Inicio">
              <Wordmark className="h-9 sm:h-8" />
            </Link>
            <div className="flex items-center gap-4 text-sm">
              <span className="hidden text-white/70 sm:inline">
                {user.name}
                {user.role === "organizer" && <span className="label ml-2 text-lime">Organizador</span>}
              </span>
              <form action={logout}>
                <button className="text-white/60 underline-offset-4 hover:text-white hover:underline">Salir</button>
              </form>
            </div>
          </div>
          <Nav items={items} />
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-8 sm:py-10">{children}</main>
      <footer className="mx-auto max-w-5xl border-t border-line px-5 py-6 text-xs text-muted">Creado por TamApp 2026</footer>
    </div>
  );
}
