import { redirect } from "next/navigation";
import { register } from "@/app/actions";
import { AuthForm } from "@/components/AuthForm";
import { getUser } from "@/lib/auth";
import { inviteFor } from "@/lib/invite";

export const metadata = { title: "Crear cuenta" };

export default async function RegisterPage({ searchParams }: PageProps<"/registro">) {
  const raw = (await searchParams).next;
  const next = typeof raw === "string" && raw.startsWith("/") && !raw.startsWith("//") ? raw : undefined;
  if (await getUser()) redirect(next ?? "/");
  const invite = await inviteFor(next);
  return (
    <>
      {invite && (
        <div className="mb-6 rounded-md border border-navy bg-navy px-4 py-3 text-white">
          <div className="label text-lime">Te invitaron</div>
          <div className="font-semibold">{invite}</div>
          <div className="text-sm text-white/70">Crea tu cuenta y quedas a un toque de inscribirte.</div>
        </div>
      )}
      <h1 className="mb-2 text-2xl font-bold">Crear cuenta</h1>
      <p className="mb-6 text-sm text-muted">Usa el mismo correo que le diste al organizador para ver tu historial.</p>
      <AuthForm
        action={register}
        submit="Crear cuenta"
        fields={[
          { name: "name", label: "Nombre", autoComplete: "name" },
          { name: "email", label: "Correo", type: "email", autoComplete: "email" },
          { name: "password", label: "Contraseña (mín. 8)", type: "password", autoComplete: "new-password" },
        ]}
        next={next}
        footer={{ text: "¿Ya tienes cuenta?", href: "/login", link: "Entra" }}
      />
    </>
  );
}
