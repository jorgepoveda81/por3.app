import { redirect } from "next/navigation";
import { login } from "@/app/actions";
import { AuthForm } from "@/components/AuthForm";
import { getUser } from "@/lib/auth";

export const metadata = { title: "Entrar" };

export default async function LoginPage() {
  if (await getUser()) redirect("/");
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">Entrar</h1>
      <AuthForm
        action={login}
        submit="Entrar"
        fields={[
          { name: "email", label: "Correo", type: "email", autoComplete: "email" },
          { name: "password", label: "Contraseña", type: "password", autoComplete: "current-password" },
        ]}
        footer={{ text: "¿No tienes cuenta?", href: "/registro", link: "Regístrate" }}
      />
    </>
  );
}
