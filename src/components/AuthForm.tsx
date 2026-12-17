"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { FormState } from "@/app/actions";

type Field = { name: string; label: string; type?: string; autoComplete?: string };

export function AuthForm({
  action,
  fields,
  submit,
  footer,
  next,
}: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  fields: Field[];
  submit: string;
  footer: { text: string; href: string; link: string };
  next?: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      {fields.map((f) => (
        <label key={f.name} className="block space-y-1.5">
          <span className="label">{f.label}</span>
          <input className="input" name={f.name} type={f.type ?? "text"} autoComplete={f.autoComplete} required />
        </label>
      ))}
      {state?.error && <p className="text-sm text-alert">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>
        {pending ? "Un momento…" : submit}
      </button>
      <p className="pt-2 text-center text-sm text-muted">
        {footer.text}{" "}
        <Link href={next ? `${footer.href}?next=${encodeURIComponent(next)}` : footer.href} className="font-semibold text-ink underline underline-offset-4">
          {footer.link}
        </Link>
      </p>
    </form>
  );
}
