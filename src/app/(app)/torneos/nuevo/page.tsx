import { NewTournamentForm } from "@/components/NewTournamentForm";
import { requireOrganizer } from "@/lib/auth";
import { listPlayers } from "@/lib/queries";

export const metadata = { title: "Nuevo torneo" };

export default async function NewTournamentPage() {
  await requireOrganizer();
  const players = await listPlayers();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
  return (
    <>
      <p className="label mb-1">Americano</p>
      <h1 className="mb-8 text-3xl font-bold tracking-tight" style={{ fontStretch: "85%" }}>
        Nuevo torneo
      </h1>
      <NewTournamentForm players={players.map((p) => ({ id: p.id, name: p.name }))} today={today} />
    </>
  );
}
