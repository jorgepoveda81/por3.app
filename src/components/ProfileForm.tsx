"use client";

/* eslint-disable @next/next/no-img-element */
import { useActionState, useRef, useState } from "react";
import { updateProfile, type FormState } from "@/app/actions";

type Props = {
  name: string;
  nickname: string | null;
  birthDate: string | null;
  side: "drive" | "reves" | "ambos" | null;
  category: number | null;
  avatarUrl: string | null;
  email: string;
};

const SIDES = [
  { value: "drive", label: "Drive" },
  { value: "reves", label: "Revés" },
  { value: "ambos", label: "Ambos" },
] as const;

// Recorta al centro y reduce a 256×256 JPEG en el navegador, así la foto pesa ~20 KB.
async function resize(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  canvas.getContext("2d")!.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, 256, 256);
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("No se pudo procesar"))), "image/jpeg", 0.85));
}

export function ProfileForm(p: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateProfile, undefined);
  const [preview, setPreview] = useState<string | null>(p.avatarUrl);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [removed, setRemoved] = useState(false);
  const [side, setSide] = useState<string>(p.side ?? "");
  const [category, setCategory] = useState<number | null>(p.category);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setPhotoError(null);
    try {
      const b = await resize(f);
      setBlob(b);
      setRemoved(false);
      setPreview(URL.createObjectURL(b));
    } catch {
      setPhotoError("No pudimos leer esa imagen. Prueba con otra.");
    }
  };

  const submit = (fd: FormData) => {
    fd.delete("photoInput");
    if (blob) fd.set("photo", blob, "avatar.jpg");
    if (removed) fd.set("removePhoto", "1");
    fd.set("side", side);
    fd.set("category", category ? String(category) : "");
    return action(fd);
  };

  const initials = p.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

  return (
    <form action={submit} className="space-y-8">
      <div className="flex items-center gap-5">
        {preview ? (
          <img src={preview} alt="" className="size-24 rounded-full object-cover ring-2 ring-navy" />
        ) : (
          <span className="inline-flex size-24 items-center justify-center rounded-full bg-navy text-3xl font-bold text-lime">{initials}</span>
        )}
        <div className="space-y-2">
          <input ref={fileRef} name="photoInput" type="file" accept="image/*" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
          <button type="button" className="btn-ghost h-11" onClick={() => fileRef.current?.click()}>
            {preview ? "Cambiar foto" : "Subir foto"}
          </button>
          {preview && (
            <button
              type="button"
              className="block text-sm text-muted underline underline-offset-4 hover:text-ink"
              onClick={() => {
                setPreview(null);
                setBlob(null);
                setRemoved(true);
              }}
            >
              Quitar foto
            </button>
          )}
          {photoError && <p className="text-sm text-alert">{photoError}</p>}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className="label">Nombre</span>
          <input name="name" className="input" defaultValue={p.name} required autoComplete="name" />
        </label>
        <label className="space-y-1.5">
          <span className="label">Apodo</span>
          <input name="nickname" className="input" defaultValue={p.nickname ?? ""} placeholder="Opcional" maxLength={30} />
        </label>
        <label className="space-y-1.5">
          <span className="label">Fecha de nacimiento</span>
          <input name="birthDate" type="date" className="input" defaultValue={p.birthDate ?? ""} />
          <span className="block text-xs text-muted">Solo mostramos tu edad, no la fecha.</span>
        </label>
        <label className="space-y-1.5">
          <span className="label">Correo</span>
          <input className="input text-muted" value={p.email} disabled />
        </label>
      </div>

      <fieldset>
        <legend className="label mb-2">¿De qué lado juegas?</legend>
        <div className="inline-grid grid-cols-3 overflow-hidden rounded-md border border-line bg-card">
          {SIDES.map((s) => (
            <button
              type="button"
              key={s.value}
              aria-pressed={side === s.value}
              onClick={() => setSide(side === s.value ? "" : s.value)}
              className={`h-11 px-5 text-sm font-semibold transition-colors ${
                side === s.value ? "bg-navy text-white" : "text-muted hover:text-ink"
              } [&:not(:first-child)]:border-l [&:not(:first-child)]:border-line`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label mb-2">Categoría</legend>
        <div className="grid grid-cols-4 overflow-hidden rounded-md border border-line bg-card sm:inline-grid sm:grid-cols-8">
          {[8, 7, 6, 5, 4, 3, 2, 1].map((c, i) => (
            <button
              type="button"
              key={c}
              aria-pressed={category === c}
              aria-label={`${c}.ª categoría`}
              onClick={() => setCategory(category === c ? null : c)}
              className={`h-11 px-4 font-mono text-sm font-semibold transition-colors ${
                category === c ? "bg-navy text-white" : "text-muted hover:text-ink"
              } ${i % 4 ? "border-l border-line" : ""} ${i >= 4 ? "border-t border-line sm:border-t-0 sm:border-l" : ""}`}
            >
              {c}.ª
            </button>
          ))}
        </div>
        <span className="mt-1.5 block text-xs text-muted">De 8.ª (inicio) a 1.ª. Toca de nuevo para quitarla.</span>
      </fieldset>

      <div className="flex items-center gap-4">
        <button className="btn h-11 px-6" disabled={pending}>
          {pending ? "Guardando…" : "Guardar perfil"}
        </button>
        {state?.error && <p className="text-sm text-alert">{state.error}</p>}
        {state?.ok && !pending && <p className="text-sm text-muted">{state.ok}</p>}
      </div>
    </form>
  );
}
