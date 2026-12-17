import Link from "next/link";
import { logout } from "@/app/actions";
import { Nav } from "@/components/Nav";
import { Avatar } from "@/components/Avatar";
import { InstallApp } from "@/components/InstallApp";
import { NotificationsBanner } from "@/components/Notifications";
import { getVapid } from "@/lib/push";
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
            <div className="flex items-center gap-2 text-sm">
              <Link
                href="/perfil"
                aria-label="Mi perfil"
                className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-1 transition-colors hover:bg-white/10 sm:pr-3"
              >
                <Avatar player={{ id: user.playerId ?? user.id, name: user.name, avatarVersion: user.avatarVersion }} size={36} className="ring-2 ring-lime/70" />
                <span className="hidden text-white/80 sm:inline">
                  {user.name}
                  {user.role === "organizer" && <span className="label ml-2 text-lime">Organizador</span>}
                </span>
              </Link>
              <form action={logout} className="hidden sm:block">
                <button className="rounded-md px-3 py-2 text-white/60 hover:bg-white/10 hover:text-white">Salir</button>
              </form>
            </div>
          </div>
          <Nav items={items} />
        </div>
      </header>
      <InstallApp />
      <NotificationsBanner vapidKey={(await getVapid()).publicKey} />
      <main className="mx-auto max-w-5xl px-5 py-8 sm:py-10">{children}</main>
      <footer className="mx-auto max-w-5xl border-t border-line px-5 py-6 text-xs text-muted">Creado por TamApp 2026</footer>
    </div>
  );
}
