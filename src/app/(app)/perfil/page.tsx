import { categoryLabel } from "@/lib/format";
import Link from "next/link";
import { logout } from "@/app/actions";
import { avatarUrl } from "@/components/Avatar";
import { NotificationsSettings } from "@/components/Notifications";
import { ProfileForm } from "@/components/ProfileForm";
import { getVapid } from "@/lib/push";
import { requireUser } from "@/lib/auth";
import { ageFrom, getProfile } from "@/lib/queries";

export const metadata = { title: "Mi perfil" };

const SIDE_LABEL = { drive: "Drive", reves: "Revés", ambos: "Drive y revés" } as const;

export default async function ProfilePage() {
  const user = await requireUser();
  const profile = user.playerId ? await getProfile(user.playerId) : null;
  if (!profile) return <p className="text-muted">Tu cuenta no tiene un jugador asociado.</p>;
  const age = ageFrom(profile.birthDate);
  const facts = [profile.nickname && `“${profile.nickname}”`, categoryLabel(profile.category), profile.side && SIDE_LABEL[profile.side], age != null && `${age} años`].filter(Boolean);

  return (
    <div className="max-w-2xl">
      <p className="label mb-1">{facts.length ? facts.join(" · ") : "Completa tu perfil de padelista"}</p>
      <h1 className="mb-8 text-3xl font-bold tracking-tight" style={{ fontStretch: "85%" }}>
        Mi perfil
      </h1>
      <div className="panel p-5 sm:p-8">
        <ProfileForm
          name={profile.name}
          nickname={profile.nickname}
          birthDate={profile.birthDate ? new Date(profile.birthDate).toISOString().slice(0, 10) : null}
          side={profile.side}
          category={profile.category}
          avatarUrl={avatarUrl(profile)}
          email={user.email}
        />
      </div>
      <p className="mt-3 text-xs text-muted">
        Todo es opcional excepto el nombre.{" "}
        <Link href={`/perfil/${profile.id}`} className="font-semibold text-ink underline underline-offset-4">
          Ver cómo lo ven los demás
        </Link>
      </p>

      <NotificationsSettings vapidKey={(await getVapid()).publicKey} />

      <form action={logout} className="mt-12 border-t border-line pt-6">
        <button className="btn-ghost h-12 w-full sm:w-auto">Cerrar sesión</button>
      </form>
    </div>
  );
}
