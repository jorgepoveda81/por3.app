import { redirect } from "next/navigation";
import { login } from "@/app/actions";
import { AuthForm } from "@/components/AuthForm";
import { getUser } from "@/lib/auth";
import { inviteFor } from "@/lib/invite";

export const metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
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
        </div>
      )}
      <h1 className="mb-6 text-2xl font-bold">Entrar</h1>
      <AuthForm
        action={login}
        submit="Entrar"
        fields={[
          { name: "email", label: "Correo", type: "email", autoComplete: "email" },
          { name: "password", label: "Contraseña", type: "password", autoComplete: "current-password" },
        ]}
        next={next}
        footer={{ text: "¿No tienes cuenta?", href: "/registro", link: "Regístrate" }}
      />
    </>
  );
}
