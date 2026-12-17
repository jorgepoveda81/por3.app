import { setRole } from "@/app/actions";
import { AddPlayerForm } from "@/components/AddPlayerForm";
import { Avatar } from "@/components/Avatar";
import { requireOrganizer } from "@/lib/auth";
import { GuestRow } from "@/components/GuestRow";
import { listGuests, listPlayers } from "@/lib/queries";

export const metadata = { title: "Jugadores" };

export default async function PlayersPage() {
  const me = await requireOrganizer();
  const [all, guests] = await Promise.all([listPlayers(), listGuests()]);
  const players = all.filter((p) => p.userId);
  const registered = players.map((p) => ({ id: p.id, name: p.name }));
  return (
    <>
      <p className="label mb-1">
        {players.length} con cuenta · {guests.length} invitados
      </p>
      <h1 className="mb-8 text-3xl font-bold tracking-tight" style={{ fontStretch: "85%" }}>
        Jugadores
      </h1>
      <AddPlayerForm />
      <p className="mb-8 mt-2 text-xs text-muted">
        Si agregas el correo, cuando esa persona se registre con él verá su historial automáticamente.
      </p>
      <ul className="panel divide-y divide-line text-sm">
        {players.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar player={p} size={36} />
              <div className="min-w-0">
                <div className="font-medium">{p.name}</div>
                <div className="text-xs text-muted">{p.email ?? "Sin correo"}</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {p.userId ? (
                p.userId === me.id ? (
                  <span className="label">Organizador (tú)</span>
                ) : (
                  <form action={setRole} className="flex items-center gap-2">
                    <input type="hidden" name="userId" value={p.userId} />
                    <select name="role" defaultValue={p.role ?? "player"} className="input h-9 w-auto py-0 text-sm">
                      <option value="player">Jugador</option>
                      <option value="premium">Premium (crea torneos)</option>
                      <option value="organizer">Organizador (administra todo)</option>
                    </select>
                    <button className="btn-ghost h-9 px-3 text-xs">Guardar</button>
                  </form>
                )
              ) : (
                <span className="label text-muted/70">Sin cuenta</span>
              )}
            </div>
          </li>
        ))}
      </ul>

      {guests.length > 0 && (
        <details className="group mt-10">
          <summary className="flex cursor-pointer list-none items-center justify-between border-b border-line pb-3">
            <span>
              <span className="font-semibold">Invitados sin cuenta · {guests.length}</span>
              <span className="block text-xs text-muted">
                Si alguien ya se registró, únelo a su cuenta y su historial pasa a ella. Los que no jugaron nada se pueden borrar.
              </span>
            </span>
            <span className="text-xl text-muted transition-transform group-open:rotate-45">+</span>
          </summary>
          <ul className="panel mt-4 divide-y divide-line text-sm">
            {guests.map((g) => (
              <GuestRow key={g.id} guest={g} registered={registered} />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
