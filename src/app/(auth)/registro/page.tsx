import { redirect } from "next/navigation";
import { register } from "@/app/actions";
import { AuthForm } from "@/components/AuthForm";
import { getUser } from "@/lib/auth";

export const metadata = { title: "Crear cuenta" };

export default async function RegisterPage() {
  if (await getUser()) redirect("/");
  return (
    <>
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
        footer={{ text: "¿Ya tienes cuenta?", href: "/login", link: "Entra" }}
      />
    </>
  );
}
